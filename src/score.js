// Cálculo de aderência entre o perfil do fornecedor e um edital (0 a 100).
// Regras transparentes para o usuário entender por que o edital apareceu.

const normalizar = (t) =>
  (t || '')
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

function calcularAderencia(perfil, edital) {
  const motivos = [];
  let pontos = 0;

  // 1) Palavras-chave no objeto (até 60 pontos)
  const objeto = normalizar(edital.objeto + ' ' + (edital.itens || []).join(' '));
  const palavras = (perfil.palavrasChave || []).map(normalizar).filter(Boolean);
  const encontradas = palavras.filter((p) => objeto.includes(p));
  if (encontradas.length) {
    pontos += Math.min(60, 40 + encontradas.length * 10);
    motivos.push(`Palavras-chave: ${encontradas.join(', ')}`);
  }

  // Sem nenhuma palavra-chave, o edital não é do ramo: não interessa.
  if (!encontradas.length) return { score: 0, motivos: ['Fora do seu ramo'] };

  // 2) UF de atuação (20 pontos)
  if (!perfil.ufs || !perfil.ufs.length || perfil.ufs.includes(edital.uf)) {
    pontos += 20;
    motivos.push(`Atende em ${edital.uf}`);
  }

  // 3) Faixa de valor compatível com o porte (10 pontos)
  const min = Number(perfil.valorMin || 0);
  const max = Number(perfil.valorMax || Infinity);
  if (edital.valorEstimado >= min && edital.valorEstimado <= max) {
    pontos += 10;
    motivos.push('Valor dentro da sua faixa');
  }

  // 4) Exclusiva/cota ME-EPP quando o fornecedor é ME/EPP (10 pontos) — LC 123/2006
  if (perfil.meEpp && edital.exclusivoMeEpp) {
    pontos += 10;
    motivos.push('Exclusiva para ME/EPP');
  }

  return { score: Math.min(100, pontos), motivos };
}

// Diz se as certidões cadastradas estarão válidas na data da sessão pública.
function situacaoHabilitacao(certidoes, dataSessao) {
  const sessao = new Date(dataSessao);
  const obrigatorias = ['Federal (Receita/PGFN)', 'FGTS', 'Trabalhista (CNDT)', 'Estadual', 'Municipal'];
  const pendencias = [];
  for (const tipo of obrigatorias) {
    const c = certidoes.find((x) => x.tipo === tipo);
    if (!c) pendencias.push(`${tipo}: não cadastrada`);
    else if (new Date(c.validade) < sessao) pendencias.push(`${tipo}: vence antes da sessão`);
  }
  return { ok: pendencias.length === 0, pendencias };
}

function diasAte(data, agora = new Date()) {
  return Math.ceil((new Date(data) - agora) / 86400000);
}

module.exports = { calcularAderencia, situacaoHabilitacao, diasAte, normalizar };
