// RadarLicita — API REST + frontend estático.
const express = require('express');
const crypto = require('crypto');
const path = require('path');
const db = require('./src/db');
const { gerarSeed, hashSenha } = require('./src/seed');
const { calcularAderencia, situacaoHabilitacao, diasAte } = require('./src/score');
const pncp = require('./src/pncp');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Cria a base de demonstração na primeira execução
if (!db.load().usuarios.length) db.reset(gerarSeed());

// ---------- Autenticação (token simples em memória) ----------
const sessoes = new Map();

function conferirSenha(senha, armazenada) {
  const [sal, hash] = armazenada.split(':');
  const teste = crypto.scryptSync(senha, sal, 32).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(teste, 'hex'));
}

function autenticar(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const usuarioId = sessoes.get(token);
  const usuario = usuarioId && db.load().usuarios.find((u) => u.id === usuarioId);
  if (!usuario) return res.status(401).json({ erro: 'Faça login novamente.' });
  req.usuario = usuario;
  next();
}

const publico = ({ senha, ...u }) => u;

app.post('/api/login', (req, res) => {
  const { email, senha } = req.body || {};
  const u = db.load().usuarios.find((x) => x.email === (email || '').trim().toLowerCase());
  if (!u || !conferirSenha(senha || '', u.senha)) return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
  const token = crypto.randomBytes(24).toString('hex');
  sessoes.set(token, u.id);
  res.json({ token, usuario: publico(u) });
});

app.post('/api/cadastro', (req, res) => {
  const { nome, email, senha, empresa, cnpj, whatsapp } = req.body || {};
  if (!nome || !email || !senha || senha.length < 6)
    return res.status(400).json({ erro: 'Informe nome, e-mail e senha com 6+ caracteres.' });
  const st = db.load();
  const emailNorm = email.trim().toLowerCase();
  if (st.usuarios.some((u) => u.email === emailNorm)) return res.status(409).json({ erro: 'E-mail já cadastrado.' });
  const u = {
    id: db.novoId('usr'), nome, email: emailNorm, senha: hashSenha(senha), empresa: empresa || '', cnpj: cnpj || '',
    whatsapp: (whatsapp || '').replace(/\D/g, ''),
    perfil: { palavrasChave: [], ufs: [], valorMin: 0, valorMax: 1000000, meEpp: true },
  };
  st.usuarios.push(u);
  db.save();
  const token = crypto.randomBytes(24).toString('hex');
  sessoes.set(token, u.id);
  res.status(201).json({ token, usuario: publico(u) });
});

app.get('/api/me', autenticar, (req, res) => res.json(publico(req.usuario)));

app.put('/api/perfil', autenticar, (req, res) => {
  const p = req.body || {};
  req.usuario.perfil = {
    palavrasChave: (p.palavrasChave || []).map((s) => String(s).trim()).filter(Boolean),
    ufs: (p.ufs || []).map((s) => String(s).trim().toUpperCase()).filter(Boolean),
    valorMin: Number(p.valorMin) || 0,
    valorMax: Number(p.valorMax) || 1000000,
    meEpp: !!p.meEpp,
  };
  if (p.whatsapp !== undefined) req.usuario.whatsapp = String(p.whatsapp).replace(/\D/g, '');
  db.save();
  res.json(publico(req.usuario));
});

// ---------- Radar de editais ----------
function enriquecer(edital, usuario) {
  const st = db.load();
  const certidoes = st.certidoes.filter((c) => c.usuarioId === usuario.id);
  const { score, motivos } = calcularAderencia(usuario.perfil, edital);
  const noPipeline = st.pipeline.find((p) => p.usuarioId === usuario.id && p.editalId === edital.id);
  return {
    ...edital,
    score,
    motivos,
    diasParaSessao: diasAte(edital.dataSessao),
    habilitacao: situacaoHabilitacao(certidoes, edital.dataSessao),
    statusPipeline: noPipeline ? noPipeline.status : null,
  };
}

app.get('/api/radar', autenticar, (req, res) => {
  const minScore = Number(req.query.minScore ?? 1);
  const uf = req.query.uf;
  const agora = new Date();
  const lista = db
    .load()
    .editais.filter((e) => new Date(e.dataSessao) > agora)
    .filter((e) => !uf || e.uf === uf)
    .map((e) => enriquecer(e, req.usuario))
    .filter((e) => e.score >= minScore)
    .sort((a, b) => b.score - a.score || a.diasParaSessao - b.diasParaSessao);
  res.json(lista);
});

app.get('/api/editais/:id', autenticar, (req, res) => {
  const e = db.load().editais.find((x) => x.id === req.params.id);
  if (!e) return res.status(404).json({ erro: 'Edital não encontrado.' });
  res.json(enriquecer(e, req.usuario));
});

app.post('/api/pncp/atualizar', autenticar, async (req, res) => {
  const ufs = req.usuario.perfil.ufs.length ? req.usuario.perfil.ufs : [undefined];
  try {
    const st = db.load();
    let novos = 0;
    for (const uf of ufs) {
      for (const modalidade of [6, 8]) {
        const lista = await pncp.buscarAbertas({ uf, modalidade });
        for (const e of lista) {
          if (!st.editais.some((x) => x.id === e.id)) {
            st.editais.push(e);
            novos++;
          }
        }
      }
    }
    db.save();
    res.json({ novos, mensagem: `${novos} edital(is) novo(s) importado(s) do PNCP.` });
  } catch (err) {
    res.status(502).json({ erro: `Não foi possível consultar o PNCP agora (${err.message}). A base local continua disponível.` });
  }
});

// ---------- Pipeline (minhas licitações) ----------
const STATUS = ['Em análise', 'Proposta enviada', 'Em disputa', 'Ganhou', 'Perdeu'];

app.get('/api/pipeline', autenticar, (req, res) => {
  const st = db.load();
  const itens = st.pipeline
    .filter((p) => p.usuarioId === req.usuario.id)
    .map((p) => {
      const e = st.editais.find((x) => x.id === p.editalId);
      return e ? { ...p, edital: enriquecer(e, req.usuario) } : null;
    })
    .filter(Boolean);
  res.json({ status: STATUS, itens });
});

app.post('/api/pipeline', autenticar, (req, res) => {
  const { editalId } = req.body || {};
  const st = db.load();
  if (!st.editais.some((e) => e.id === editalId)) return res.status(404).json({ erro: 'Edital não encontrado.' });
  let item = st.pipeline.find((p) => p.usuarioId === req.usuario.id && p.editalId === editalId);
  if (!item) {
    item = { id: db.novoId('pip'), usuarioId: req.usuario.id, editalId, status: STATUS[0], atualizadoEm: new Date().toISOString() };
    st.pipeline.push(item);
    db.save();
  }
  res.status(201).json(item);
});

app.put('/api/pipeline/:id', autenticar, (req, res) => {
  const item = db.load().pipeline.find((p) => p.id === req.params.id && p.usuarioId === req.usuario.id);
  if (!item) return res.status(404).json({ erro: 'Item não encontrado.' });
  if (!STATUS.includes(req.body.status)) return res.status(400).json({ erro: 'Status inválido.' });
  item.status = req.body.status;
  item.atualizadoEm = new Date().toISOString();
  db.save();
  res.json(item);
});

app.delete('/api/pipeline/:id', autenticar, (req, res) => {
  const st = db.load();
  st.pipeline = st.pipeline.filter((p) => !(p.id === req.params.id && p.usuarioId === req.usuario.id));
  db.save();
  res.status(204).end();
});

// ---------- Cofre de certidões ----------
const TIPOS_CERTIDAO = ['Federal (Receita/PGFN)', 'FGTS', 'Trabalhista (CNDT)', 'Estadual', 'Municipal'];

app.get('/api/certidoes', autenticar, (req, res) => {
  const lista = db
    .load()
    .certidoes.filter((c) => c.usuarioId === req.usuario.id)
    .map((c) => ({ ...c, diasRestantes: diasAte(c.validade + 'T23:59:59') }))
    .sort((a, b) => a.diasRestantes - b.diasRestantes);
  res.json({ tipos: TIPOS_CERTIDAO, lista });
});

app.post('/api/certidoes', autenticar, (req, res) => {
  const { tipo, validade } = req.body || {};
  if (!TIPOS_CERTIDAO.includes(tipo) || !/^\d{4}-\d{2}-\d{2}$/.test(validade || ''))
    return res.status(400).json({ erro: 'Informe o tipo e a data de validade.' });
  const st = db.load();
  // Uma certidão por tipo: a nova substitui a antiga (renovação)
  st.certidoes = st.certidoes.filter((c) => !(c.usuarioId === req.usuario.id && c.tipo === tipo));
  const c = { id: db.novoId('cert'), usuarioId: req.usuario.id, tipo, validade };
  st.certidoes.push(c);
  db.save();
  res.status(201).json(c);
});

// ---------- Alertas ----------
function montarAlertas(usuario) {
  const st = db.load();
  const agora = new Date();
  const compativeis = st.editais
    .filter((e) => new Date(e.dataSessao) > agora)
    .map((e) => enriquecer(e, usuario))
    .filter((e) => e.score >= 60 && !e.statusPipeline)
    .sort((a, b) => a.diasParaSessao - b.diasParaSessao);
  const certidoesVencendo = st.certidoes
    .filter((c) => c.usuarioId === usuario.id)
    .map((c) => ({ ...c, diasRestantes: diasAte(c.validade + 'T23:59:59') }))
    .filter((c) => c.diasRestantes <= 7);
  const sessoesProximas = st.pipeline
    .filter((p) => p.usuarioId === usuario.id && ['Proposta enviada', 'Em disputa', 'Em análise'].includes(p.status))
    .map((p) => ({ ...p, edital: st.editais.find((e) => e.id === p.editalId) }))
    .filter((p) => p.edital && diasAte(p.edital.dataSessao) <= 7 && new Date(p.edital.dataSessao) > agora);

  const fmt = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const linhas = [`*RadarLicita* — resumo de ${agora.toLocaleDateString('pt-BR')}`];
  if (compativeis.length) {
    linhas.push('', `📢 ${compativeis.length} edital(is) compatível(is):`);
    compativeis.slice(0, 5).forEach((e) =>
      linhas.push(`• ${e.numero} – ${e.orgao}/${e.uf} – ${fmt(e.valorEstimado)} – sessão em ${e.diasParaSessao} dia(s) (aderência ${e.score}%)`)
    );
  }
  if (certidoesVencendo.length) {
    linhas.push('', '⚠️ Certidões vencendo:');
    certidoesVencendo.forEach((c) => linhas.push(`• ${c.tipo}: vence em ${c.diasRestantes} dia(s)`));
  }
  if (sessoesProximas.length) {
    linhas.push('', '⏰ Sessões das suas licitações:');
    sessoesProximas.forEach((p) => linhas.push(`• ${p.edital.numero} (${p.status}) em ${diasAte(p.edital.dataSessao)} dia(s)`));
  }
  const texto = linhas.join('\n');
  return {
    compativeis, certidoesVencendo, sessoesProximas, texto,
    whatsappLink: `https://wa.me/${usuario.whatsapp || ''}?text=${encodeURIComponent(texto)}`,
  };
}

app.get('/api/alertas', autenticar, (req, res) => res.json(montarAlertas(req.usuario)));

// ---------- Utilidades de demonstração ----------
app.post('/api/demo/reset', (req, res) => {
  db.reset(gerarSeed());
  sessoes.clear();
  res.json({ ok: true });
});

app.get('/api/saude', (req, res) => res.json({ ok: true, versao: require('./package.json').version }));

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`RadarLicita rodando em http://localhost:${PORT}`));
}

module.exports = { app, montarAlertas };
