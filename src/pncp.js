// Integração com a API pública de consulta do PNCP (Portal Nacional de Contratações Públicas, Lei 14.133/2021).
// Endpoint: contratações com recebimento de propostas em aberto.
// Documentação: https://pncp.gov.br/api/consulta/swagger-ui/index.html

const BASE = 'https://pncp.gov.br/api/consulta/v1/contratacoes/proposta';
const MODALIDADES = { 6: 'Pregão Eletrônico', 8: 'Dispensa Eletrônica' };

function ymd(d) {
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}

async function buscarAbertas({ uf, modalidade = 6, pagina = 1, tamanho = 50 } = {}) {
  const fim = new Date(Date.now() + 30 * 86400000);
  const params = new URLSearchParams({
    dataFinal: ymd(fim),
    codigoModalidadeContratacao: String(modalidade),
    pagina: String(pagina),
    tamanhoPagina: String(tamanho),
  });
  if (uf) params.set('uf', uf);

  const resp = await fetch(`${BASE}?${params}`, { signal: AbortSignal.timeout(15000) });
  if (!resp.ok) throw new Error(`PNCP respondeu ${resp.status}`);
  const json = await resp.json();
  return (json.data || []).map((c) => ({
    id: `pncp_${c.numeroControlePNCP}`,
    fonte: 'PNCP',
    numero: `${c.numeroCompra}/${c.anoCompra}`,
    orgao: c.orgaoEntidade?.razaoSocial || 'Órgão não informado',
    municipio: c.unidadeOrgao?.municipioNome || '',
    uf: c.unidadeOrgao?.ufSigla || uf || '',
    modalidade: c.modalidadeNome || MODALIDADES[modalidade],
    objeto: c.objetoCompra || '',
    itens: [],
    valorEstimado: Number(c.valorTotalEstimado || 0),
    dataPublicacao: c.dataPublicacaoPncp,
    dataSessao: c.dataEncerramentoProposta,
    exclusivoMeEpp: false,
    link: c.linkSistemaOrigem || `https://pncp.gov.br/app/editais/${(c.numeroControlePNCP || '').replace(/[-/]/g, '/')}`,
  }));
}

module.exports = { buscarAbertas };
