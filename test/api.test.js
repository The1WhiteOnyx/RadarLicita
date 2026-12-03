// Testes automatizados: node --test
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');

process.env.DB_FILE = path.join(os.tmpdir(), `radarlicita-test-${Date.now()}.json`);
const { calcularAderencia, situacaoHabilitacao } = require('../src/score');
const { app } = require('../server');

const perfil = { palavrasChave: ['limpeza', 'papel toalha'], ufs: ['CE'], valorMin: 1000, valorMax: 100000, meEpp: true };
const edital = { objeto: 'Aquisição de material de LIMPEZA', itens: ['papel toalha'], uf: 'CE', valorEstimado: 50000, exclusivoMeEpp: true };

test('aderência máxima quando tudo bate', () => {
  assert.strictEqual(calcularAderencia(perfil, edital).score, 100);
});

test('edital fora do ramo tem aderência zero', () => {
  assert.strictEqual(calcularAderencia(perfil, { ...edital, objeto: 'merenda escolar', itens: [] }).score, 0);
});

test('certidão que vence antes da sessão gera pendência', () => {
  const certs = ['Federal (Receita/PGFN)', 'FGTS', 'Trabalhista (CNDT)', 'Estadual', 'Municipal'].map((tipo) => ({ tipo, validade: '2030-01-01' }));
  certs[1].validade = '2020-01-01';
  const r = situacaoHabilitacao(certs, '2026-12-20');
  assert.strictEqual(r.ok, false);
  assert.match(r.pendencias[0], /FGTS/);
});

test('fluxo completo da API: login → radar → acompanhar → alertas', async () => {
  const srv = app.listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const login = await (await fetch(`${base}/api/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'marcos@limpamais.com.br', senha: 'radar2026' }),
    })).json();
    assert.ok(login.token);
    const h = { 'Content-Type': 'application/json', Authorization: `Bearer ${login.token}` };

    const radar = await (await fetch(`${base}/api/radar?minScore=60`, { headers: h })).json();
    assert.ok(radar.length >= 3);
    assert.ok(radar.every((e) => e.score >= 60));
    assert.ok(!radar.some((e) => /merenda/i.test(e.objeto)));

    const r = await fetch(`${base}/api/pipeline`, { method: 'POST', headers: h, body: JSON.stringify({ editalId: radar[0].id }) });
    assert.strictEqual(r.status, 201);

    const alertas = await (await fetch(`${base}/api/alertas`, { headers: h })).json();
    assert.ok(alertas.certidoesVencendo.some((c) => c.tipo === 'FGTS'));
    assert.match(alertas.whatsappLink, /^https:\/\/wa\.me\//);
  } finally {
    srv.close();
  }
});
