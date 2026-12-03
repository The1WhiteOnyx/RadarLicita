// Base de demonstração: datas calculadas a partir de "hoje" para a demo sempre parecer atual.
const crypto = require('crypto');

const dia = 86400000;
const em = (dias, hora = 9) => {
  const d = new Date(Date.now() + dias * dia);
  d.setHours(hora, 0, 0, 0);
  return d.toISOString();
};
const dataSo = (dias) => new Date(Date.now() + dias * dia).toISOString().slice(0, 10);

function hashSenha(senha, sal = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(senha, sal, 32).toString('hex');
  return `${sal}:${hash}`;
}

function gerarSeed() {
  const usuario = {
    id: 'usr_demo',
    nome: 'Marcos Andrade',
    email: 'marcos@limpamais.com.br',
    senha: hashSenha('radar2026'),
    empresa: 'LimpaMais Distribuidora ME',
    cnpj: '12.345.678/0001-90',
    whatsapp: '5585999990000',
    perfil: {
      palavrasChave: ['limpeza', 'higiene', 'descartave', 'papel toalha', 'saneante', 'copo'],
      ufs: ['CE', 'RN', 'PI'],
      valorMin: 5000,
      valorMax: 500000,
      meEpp: true,
    },
  };

  const editais = [
    {
      id: 'ed_001', fonte: 'Demonstração', numero: 'PE 045/2026', orgao: 'Prefeitura Municipal de Caucaia',
      municipio: 'Caucaia', uf: 'CE', modalidade: 'Pregão Eletrônico',
      objeto: 'Registro de preços para aquisição de material de limpeza e higiene para as unidades de saúde',
      itens: ['água sanitária 1L', 'detergente neutro 500ml', 'papel toalha interfolhado', 'sabonete líquido 5L'],
      valorEstimado: 187450.0, dataPublicacao: em(-2), dataSessao: em(9), exclusivoMeEpp: true,
      link: 'https://pncp.gov.br',
    },
    {
      id: 'ed_002', fonte: 'Demonstração', numero: 'DE 112/2026', orgao: 'Universidade Federal do Ceará',
      municipio: 'Fortaleza', uf: 'CE', modalidade: 'Dispensa Eletrônica',
      objeto: 'Aquisição de copos descartáveis biodegradáveis e guardanapos para o restaurante universitário',
      itens: ['copo descartável 200ml biodegradável', 'guardanapo de papel'],
      valorEstimado: 42300.0, dataPublicacao: em(-1), dataSessao: em(3, 10), exclusivoMeEpp: true,
      link: 'https://pncp.gov.br',
    },
    {
      id: 'ed_003', fonte: 'Demonstração', numero: 'PE 090/2026', orgao: 'Secretaria de Estado da Educação do Rio Grande do Norte',
      municipio: 'Natal', uf: 'RN', modalidade: 'Pregão Eletrônico',
      objeto: 'Registro de preços de saneantes domissanitários e material de higiene para escolas estaduais',
      itens: ['desinfetante 2L', 'álcool 70% 1L', 'papel higiênico folha dupla'],
      valorEstimado: 412800.0, dataPublicacao: em(-3), dataSessao: em(14), exclusivoMeEpp: false,
      link: 'https://pncp.gov.br',
    },
    {
      id: 'ed_004', fonte: 'Demonstração', numero: 'PE 017/2026', orgao: 'Prefeitura Municipal de Teresina',
      municipio: 'Teresina', uf: 'PI', modalidade: 'Pregão Eletrônico',
      objeto: 'Contratação de empresa para fornecimento de material de limpeza para a Secretaria de Assistência Social',
      itens: ['vassoura', 'rodo', 'pano de chão', 'saco de lixo 100L'],
      valorEstimado: 68900.0, dataPublicacao: em(-4), dataSessao: em(6, 14), exclusivoMeEpp: true,
      link: 'https://pncp.gov.br',
    },
    {
      id: 'ed_005', fonte: 'Demonstração', numero: 'PE 203/2026', orgao: 'Prefeitura Municipal de Recife',
      municipio: 'Recife', uf: 'PE', modalidade: 'Pregão Eletrônico',
      objeto: 'Aquisição de material de higiene e limpeza para hospitais municipais',
      itens: ['sabonete líquido', 'papel toalha', 'luva de procedimento'],
      valorEstimado: 950000.0, dataPublicacao: em(-1), dataSessao: em(11), exclusivoMeEpp: false,
      link: 'https://pncp.gov.br',
    },
    {
      id: 'ed_006', fonte: 'Demonstração', numero: 'PE 031/2026', orgao: 'Prefeitura Municipal de Sobral',
      municipio: 'Sobral', uf: 'CE', modalidade: 'Pregão Eletrônico',
      objeto: 'Aquisição de gêneros alimentícios para a merenda escolar',
      itens: ['arroz', 'feijão', 'leite em pó'],
      valorEstimado: 1200000.0, dataPublicacao: em(-2), dataSessao: em(8), exclusivoMeEpp: false,
      link: 'https://pncp.gov.br',
    },
    {
      id: 'ed_007', fonte: 'Demonstração', numero: 'PE 058/2026', orgao: 'Câmara Municipal de Mossoró',
      municipio: 'Mossoró', uf: 'RN', modalidade: 'Pregão Eletrônico',
      objeto: 'Contratação de serviços de manutenção de ar-condicionado',
      itens: ['manutenção preventiva', 'recarga de gás'],
      valorEstimado: 95000.0, dataPublicacao: em(-5), dataSessao: em(5), exclusivoMeEpp: true,
      link: 'https://pncp.gov.br',
    },
    {
      id: 'ed_008', fonte: 'Demonstração', numero: 'DE 077/2026', orgao: 'Instituto Federal do Piauí – Campus Parnaíba',
      municipio: 'Parnaíba', uf: 'PI', modalidade: 'Dispensa Eletrônica',
      objeto: 'Aquisição de papel toalha, papel higiênico e copos descartáveis',
      itens: ['papel toalha', 'papel higiênico', 'copo descartável 50ml'],
      valorEstimado: 18750.0, dataPublicacao: em(0, 8), dataSessao: em(2, 9), exclusivoMeEpp: true,
      link: 'https://pncp.gov.br',
    },
  ];

  const certidoes = [
    { id: 'cert_1', usuarioId: 'usr_demo', tipo: 'Federal (Receita/PGFN)', validade: dataSo(120) },
    { id: 'cert_2', usuarioId: 'usr_demo', tipo: 'FGTS', validade: dataSo(4) },
    { id: 'cert_3', usuarioId: 'usr_demo', tipo: 'Trabalhista (CNDT)', validade: dataSo(150) },
    { id: 'cert_4', usuarioId: 'usr_demo', tipo: 'Estadual', validade: dataSo(45) },
    { id: 'cert_5', usuarioId: 'usr_demo', tipo: 'Municipal', validade: dataSo(28) },
  ];

  const pipeline = [
    { id: 'pip_1', usuarioId: 'usr_demo', editalId: 'ed_004', status: 'Proposta enviada', atualizadoEm: em(-1) },
  ];

  return { usuarios: [usuario], editais, pipeline, certidoes, alertasEnviados: [] };
}

module.exports = { gerarSeed, hashSenha };
