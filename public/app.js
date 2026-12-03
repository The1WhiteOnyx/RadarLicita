// RadarLicita — frontend (JavaScript puro, sem build).
const $ = (s) => document.querySelector(s);
const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = (d) => new Date(d).toLocaleDateString('pt-BR');
const dataHoraBR = (d) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let token = localStorage.getItem('rl_token');
let usuario = null;

async function api(caminho, opcoes = {}) {
  const resp = await fetch(caminho, {
    ...opcoes,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(opcoes.headers || {}) },
    body: opcoes.body ? JSON.stringify(opcoes.body) : undefined,
  });
  if (resp.status === 401) { sair(); throw new Error('Sessão expirada'); }
  if (resp.status === 204) return null;
  const json = await resp.json();
  if (!resp.ok) throw new Error(json.erro || 'Erro inesperado');
  return json;
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('oculto');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.add('oculto'), 3500);
}

// ---------- Login ----------
$('#form-login').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const dados = Object.fromEntries(new FormData(ev.target));
  try {
    const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados) });
    const json = await r.json();
    if (!r.ok) throw new Error(json.erro);
    token = json.token;
    localStorage.setItem('rl_token', token);
    iniciar(json.usuario);
  } catch (e) {
    $('#erro-login').textContent = e.message;
  }
});

function sair() {
  localStorage.removeItem('rl_token');
  token = null;
  $('#tela-app').classList.add('oculto');
  $('#tela-login').classList.remove('oculto');
}
$('#sair').addEventListener('click', sair);

function iniciar(u) {
  usuario = u;
  $('#nome-usuario').textContent = `${u.nome} · ${u.empresa}`;
  $('#tela-login').classList.add('oculto');
  $('#tela-app').classList.remove('oculto');
  const ufs = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
  $('#filtro-uf').innerHTML = '<option value="">Todas as UFs</option>' + ufs.map((x) => `<option>${x}</option>`).join('');
  abrirAba('radar');
  atualizarBadge();
}

// ---------- Abas ----------
document.querySelectorAll('#abas button').forEach((b) => b.addEventListener('click', () => abrirAba(b.dataset.aba)));

function abrirAba(nome) {
  document.querySelectorAll('#abas button').forEach((b) => b.classList.toggle('ativa', b.dataset.aba === nome));
  document.querySelectorAll('.aba').forEach((a) => a.classList.add('oculto'));
  $(`#aba-${nome}`).classList.remove('oculto');
  ({ radar: carregarRadar, pipeline: carregarPipeline, certidoes: carregarCertidoes, alertas: carregarAlertas, perfil: carregarPerfil })[nome]();
}

// ---------- Radar ----------
const classeScore = (s) => (s >= 80 ? 'alto' : s >= 60 ? 'medio' : 'baixo');

async function carregarRadar() {
  const params = new URLSearchParams({ minScore: $('#filtro-score').value });
  if ($('#filtro-uf').value) params.set('uf', $('#filtro-uf').value);
  const lista = await api(`/api/radar?${params}`);
  const total = lista.reduce((s, e) => s + e.valorEstimado, 0);
  $('#resumo-radar').textContent = `${lista.length} edital(is) aberto(s) · ${brl(total)} em oportunidades · palavras-chave: ${usuario.perfil.palavrasChave.join(', ') || '—'}`;
  $('#lista-radar').innerHTML = lista.length
    ? lista.map(cardEdital).join('')
    : '<div class="vazio">Nenhum edital com esses filtros. Ajuste o perfil ou reduza a aderência mínima.</div>';
  document.querySelectorAll('#lista-radar .card').forEach((c) => c.addEventListener('click', () => abrirEdital(c.dataset.id)));
}

function cardEdital(e) {
  const urgente = e.diasParaSessao <= 3;
  return `
    <div class="card" data-id="${e.id}">
      <div class="score ${classeScore(e.score)}">${e.score}%</div>
      <div>
        <h3>${esc(e.numero)} · ${esc(e.orgao)}</h3>
        <div class="meta">${esc(e.municipio)}/${esc(e.uf)} · ${esc(e.modalidade)} · fonte: ${esc(e.fonte)}</div>
        <div>${esc(e.objeto)}</div>
        <div class="tags">
          ${e.exclusivoMeEpp ? '<span class="tag verde">Exclusiva ME/EPP</span>' : ''}
          ${e.habilitacao.ok ? '<span class="tag verde">Habilitação em dia</span>' : '<span class="tag vermelho">Certidão pendente</span>'}
          ${e.statusPipeline ? `<span class="tag">${esc(e.statusPipeline)}</span>` : ''}
        </div>
      </div>
      <div class="direita">
        <div class="valor">${brl(e.valorEstimado)}</div>
        <div class="prazo ${urgente ? 'urgente' : ''}">Sessão em ${e.diasParaSessao} dia(s)</div>
        <div class="meta">${dataHoraBR(e.dataSessao)}</div>
      </div>
    </div>`;
}

$('#filtro-score').addEventListener('change', carregarRadar);
$('#filtro-uf').addEventListener('change', carregarRadar);
$('#btn-pncp').addEventListener('click', async () => {
  const b = $('#btn-pncp');
  b.disabled = true; b.textContent = 'Consultando PNCP…';
  try {
    const r = await api('/api/pncp/atualizar', { method: 'POST' });
    toast(r.mensagem);
    carregarRadar();
  } catch (e) { toast(e.message); }
  b.disabled = false; b.textContent = '↻ Buscar no PNCP';
});

// ---------- Detalhe do edital ----------
async function abrirEdital(id) {
  const e = await api(`/api/editais/${id}`);
  $('#conteudo-modal').innerHTML = `
    <div class="tags"><span class="score ${classeScore(e.score)}" style="width:54px;height:54px">${e.score}%</span></div>
    <h2>${esc(e.numero)} · ${esc(e.orgao)}</h2>
    <p>${esc(e.objeto)}</p>
    <div class="grade">
      <div><span>Modalidade</span>${esc(e.modalidade)}</div>
      <div><span>Local</span>${esc(e.municipio)}/${esc(e.uf)}</div>
      <div><span>Valor estimado</span><b>${brl(e.valorEstimado)}</b></div>
      <div><span>Sessão pública</span>${dataHoraBR(e.dataSessao)} (em ${e.diasParaSessao} dia(s))</div>
      <div><span>Publicado em</span>${dataBR(e.dataPublicacao)}</div>
      <div><span>Exclusiva ME/EPP</span>${e.exclusivoMeEpp ? 'Sim' : 'Não'}</div>
    </div>
    ${e.itens && e.itens.length ? `<p><b>Principais itens:</b> ${e.itens.map(esc).join(' · ')}</p>` : ''}
    <p><b>Por que apareceu para você:</b> ${e.motivos.map(esc).join(' · ')}</p>
    <div class="hab ${e.habilitacao.ok ? 'ok' : 'pend'}">
      ${e.habilitacao.ok
        ? '✔ Suas certidões estarão válidas na data da sessão.'
        : '✖ Atenção à habilitação:<br>' + e.habilitacao.pendencias.map(esc).join('<br>')}
    </div>
    <div class="acoes">
      ${e.statusPipeline
        ? `<span class="tag">Já está em Minhas licitações: ${esc(e.statusPipeline)}</span>`
        : `<button class="btn primario" id="btn-acompanhar">+ Acompanhar esta licitação</button>`}
      <a class="btn" href="${esc(e.link)}" target="_blank" rel="noopener">Abrir edital na fonte</a>
    </div>`;
  $('#modal').classList.remove('oculto');
  const b = $('#btn-acompanhar');
  if (b) b.addEventListener('click', async () => {
    await api('/api/pipeline', { method: 'POST', body: { editalId: e.id } });
    toast('Licitação adicionada em "Minhas licitações".');
    fecharModal();
    carregarRadar();
    atualizarBadge();
  });
}
function fecharModal() { $('#modal').classList.add('oculto'); }
$('#fechar-modal').addEventListener('click', fecharModal);
$('#modal').addEventListener('click', (ev) => { if (ev.target.id === 'modal') fecharModal(); });

// ---------- Pipeline ----------
async function carregarPipeline() {
  const { status, itens } = await api('/api/pipeline');
  $('#kanban').innerHTML = status.map((s) => `
    <div class="coluna">
      <h4>${s} (${itens.filter((i) => i.status === s).length})</h4>
      ${itens.filter((i) => i.status === s).map((i) => `
        <div class="mini">
          <b>${esc(i.edital.numero)}</b>
          ${esc(i.edital.orgao)}/${esc(i.edital.uf)}<br>
          ${brl(i.edital.valorEstimado)} · sessão ${dataBR(i.edital.dataSessao)}
          ${i.edital.habilitacao.ok ? '' : '<div class="tags"><span class="tag vermelho">Certidão pendente</span></div>'}
          <select data-id="${i.id}">${status.map((o) => `<option ${o === i.status ? 'selected' : ''}>${o}</option>`).join('')}</select>
        </div>`).join('')}
    </div>`).join('');
  document.querySelectorAll('#kanban select').forEach((sel) => sel.addEventListener('change', async () => {
    await api(`/api/pipeline/${sel.dataset.id}`, { method: 'PUT', body: { status: sel.value } });
    toast(`Status atualizado: ${sel.value}`);
    carregarPipeline();
  }));
}

// ---------- Certidões ----------
async function carregarCertidoes() {
  const { tipos, lista } = await api('/api/certidoes');
  $('#tipo-certidao').innerHTML = tipos.map((t) => `<option>${t}</option>`).join('');
  $('#lista-certidoes').innerHTML = lista.map((c) => {
    const tag = c.diasRestantes < 0 ? '<span class="tag vermelho">Vencida</span>'
      : c.diasRestantes <= 7 ? `<span class="tag amarelo">Vence em ${c.diasRestantes} dia(s)</span>`
      : `<span class="tag verde">Válida · ${c.diasRestantes} dias</span>`;
    return `<tr><td>${esc(c.tipo)}</td><td>${dataBR(c.validade + 'T12:00:00')}</td><td>${tag}</td></tr>`;
  }).join('');
}
$('#form-certidao').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  try {
    await api('/api/certidoes', { method: 'POST', body: Object.fromEntries(new FormData(ev.target)) });
    toast('Certidão salva.');
    ev.target.reset();
    carregarCertidoes();
    atualizarBadge();
  } catch (e) { toast(e.message); }
});

// ---------- Alertas ----------
async function carregarAlertas() {
  const a = await api('/api/alertas');
  $('#btn-whatsapp').href = a.whatsappLink;
  $('#conteudo-alertas').innerHTML = `
    <div class="bloco"><h3>📢 Editais novos compatíveis (${a.compativeis.length})</h3>
      ${a.compativeis.length ? `<ul>${a.compativeis.map((e) => `<li><b>${esc(e.numero)}</b> – ${esc(e.orgao)}/${esc(e.uf)} – ${brl(e.valorEstimado)} – sessão em ${e.diasParaSessao} dia(s) – aderência ${e.score}%</li>`).join('')}</ul>` : '<p class="sub">Nada novo por enquanto.</p>'}
    </div>
    <div class="bloco"><h3>⚠️ Certidões vencendo em até 7 dias (${a.certidoesVencendo.length})</h3>
      ${a.certidoesVencendo.length ? `<ul>${a.certidoesVencendo.map((c) => `<li>${esc(c.tipo)}: vence em ${c.diasRestantes} dia(s)</li>`).join('')}</ul>` : '<p class="sub">Todas em dia.</p>'}
    </div>
    <div class="bloco"><h3>⏰ Sessões das suas licitações nos próximos 7 dias (${a.sessoesProximas.length})</h3>
      ${a.sessoesProximas.length ? `<ul>${a.sessoesProximas.map((p) => `<li>${esc(p.edital.numero)} – ${esc(p.edital.orgao)} – ${esc(p.status)} – ${dataHoraBR(p.edital.dataSessao)}</li>`).join('')}</ul>` : '<p class="sub">Nenhuma sessão próxima.</p>'}
    </div>
    <div class="bloco"><h3>Prévia da mensagem</h3><pre class="previa">${esc(a.texto)}</pre></div>`;
}

async function atualizarBadge() {
  try {
    const a = await api('/api/alertas');
    const n = a.compativeis.length + a.certidoesVencendo.length + a.sessoesProximas.length;
    const b = $('#badge-alertas');
    b.textContent = n;
    b.classList.toggle('oculto', n === 0);
  } catch {}
}

// ---------- Perfil ----------
async function carregarPerfil() {
  usuario = await api('/api/me');
  const f = $('#form-perfil');
  f.palavrasChave.value = usuario.perfil.palavrasChave.join(', ');
  f.ufs.value = usuario.perfil.ufs.join(', ');
  f.valorMin.value = usuario.perfil.valorMin;
  f.valorMax.value = usuario.perfil.valorMax;
  f.whatsapp.value = usuario.whatsapp || '';
  f.meEpp.checked = usuario.perfil.meEpp;
}
$('#form-perfil').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.target;
  const lista = (v) => v.split(',').map((s) => s.trim()).filter(Boolean);
  usuario = await api('/api/perfil', {
    method: 'PUT',
    body: { palavrasChave: lista(f.palavrasChave.value), ufs: lista(f.ufs.value), valorMin: f.valorMin.value, valorMax: f.valorMax.value, meEpp: f.meEpp.checked, whatsapp: f.whatsapp.value },
  });
  $('#ok-perfil').textContent = '✔ Perfil salvo. O radar já foi recalculado.';
  setTimeout(() => ($('#ok-perfil').textContent = ''), 3000);
  atualizarBadge();
});

// ---------- Início ----------
(async () => {
  if (!token) return;
  try { iniciar(await api('/api/me')); } catch { sair(); }
})();
