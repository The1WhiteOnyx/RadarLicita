// Persistência simples em arquivo JSON (sem dependências nativas, roda em qualquer hospedagem gratuita).
const fs = require('fs');
const path = require('path');

const DB_FILE = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'db.json');

let state = null;

function load() {
  if (state) return state;
  try {
    state = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    state = { usuarios: [], editais: [], pipeline: [], certidoes: [], alertasEnviados: [] };
  }
  return state;
}

function save() {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

function reset(novo) {
  state = novo;
  save();
}

let seq = Date.now();
const novoId = (prefixo) => `${prefixo}_${(seq++).toString(36)}`;

module.exports = { load, save, reset, novoId, DB_FILE };
