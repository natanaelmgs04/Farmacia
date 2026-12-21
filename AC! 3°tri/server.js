const express = require('express');
const path = require('path');
const { MongoClient, ObjectId } = require('mongodb');
const methodOverride = require('method-override');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride('_method'));

// Config MongoDB
const url = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017';
const dbName = process.env.MONGO_DB || 'farmacia';

// Collections
const PACIENTES = 'pacientes';
const MEDICAMENTOS = 'medicamentos';
const VENDAS = 'vendas';

// Uma conexão só para o servidor inteiro. O driver reconecta sozinho se o banco cair e voltar.
const client = new MongoClient(url, { serverSelectionTimeoutMS: 3000 });
const colecao = (nome) => client.db(dbName).collection(nome);

class ErroDePedido extends Error {
  constructor(mensagem, status = 400) {
    super(mensagem);
    this.status = status;
  }
}

function idValido(id) {
  if (typeof id !== 'string' || !ObjectId.isValid(id)) throw new ErroDePedido('Registro inválido.');
  return new ObjectId(id);
}

function texto(valor, rotulo) {
  const limpo = ['string', 'number'].includes(typeof valor) ? String(valor).trim() : '';
  if (!limpo) throw new ErroDePedido(`Preencha ${rotulo}.`);
  return limpo;
}

// Depois de salvar: o formulário comum volta para o sistema; quem chamou por fetch recebe JSON.
function concluir(req, res, aba, aviso) {
  const destino = `/app?ok=${aviso}#${aba}`;
  if (req.accepts(['html', 'json']) === 'json') return res.json({ ok: true, destino });
  res.redirect(destino);
}

// Arquivos do site e bibliotecas (servidas do node_modules, sem depender de CDN)
app.use(express.static(path.join(__dirname, 'public')));
const bibliotecas = {
  three: 'three',
  gsap: 'gsap',
  lenis: 'lenis',
  unbounded: '@fontsource-variable/unbounded',
  onest: '@fontsource-variable/onest',
};
for (const [nome, pacote] of Object.entries(bibliotecas)) {
  app.use(`/vendor/${nome}`, express.static(path.join(__dirname, 'node_modules', pacote), { maxAge: '7d' }));
}

// Rotas principais - páginas
const pagina = (arquivo) => (req, res) => res.sendFile(path.join(__dirname, arquivo));
app.get('/', pagina('index.html'));
app.get('/app', pagina('app.html'));
app.get('/cadastro/paciente', pagina('cadastro_paciente.html'));
app.get('/cadastro/medicamento', pagina('cadastro_medicamento.html'));
app.get('/cadastro/venda', pagina('cadastro_venda.html'));
app.get('/atualizar/paciente', pagina('atualizar_paciente.html'));
app.get('/atualizar/medicamento', pagina('atualizar_medicamento.html'));
app.get('/atualizar/venda', pagina('atualizar_venda.html'));

// Busca um registro pelo id e responde 404 quando ele não existe mais
const buscarUm = (nome) => async (req, res) => {
  const doc = await colecao(nome).findOne({ _id: idValido(req.params.id) });
  if (!doc) throw new ErroDePedido('Esse registro não existe mais.', 404);
  res.json(doc);
};

async function atualizar(nome, id, campos) {
  const r = await colecao(nome).updateOne({ _id: idValido(id) }, { $set: campos });
  if (!r.matchedCount) throw new ErroDePedido('Esse registro não existe mais.', 404);
}

// Pacientes - Crud
const lerPaciente = (b) => ({
  nome: texto(b.nome, 'o nome do paciente'),
  data_nasc: texto(b.data_nasc, 'a data de nascimento'),
  documento: texto(b.documento, 'o documento'),
});

app.post('/pacientes', async (req, res) => {
  await colecao(PACIENTES).insertOne(lerPaciente(req.body));
  concluir(req, res, 'pacientes', 'paciente-salvo');
});

app.get('/pacientes', async (req, res) => {
  res.json(await colecao(PACIENTES).find({}).toArray());
});

app.get('/paciente/:id', buscarUm(PACIENTES));

app.post('/pacientes/atualizar', async (req, res) => {
  await atualizar(PACIENTES, req.body.id, lerPaciente(req.body));
  concluir(req, res, 'pacientes', 'paciente-atualizado');
});

app.post('/pacientes/deletar', async (req, res) => {
  await colecao(PACIENTES).deleteOne({ _id: idValido(req.body.id) });
  concluir(req, res, 'pacientes', 'paciente-excluido');
});

// Medicamentos - Crud
const lerMedicamento = (b) => ({
  nome: texto(b.nome, 'o nome do medicamento'),
  codigo: texto(b.codigo, 'o código'),
  dosagem: texto(b.dosagem, 'a dosagem'),
});

app.post('/medicamentos', async (req, res) => {
  await colecao(MEDICAMENTOS).insertOne(lerMedicamento(req.body));
  concluir(req, res, 'medicamentos', 'medicamento-salvo');
});

// ?q= filtra por nome, código ou dosagem
app.get('/medicamentos', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  let filtro = {};
  if (q) {
    const trecho = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    filtro = { $or: [{ nome: trecho }, { codigo: trecho }, { dosagem: trecho }] };
  }
  res.json(await colecao(MEDICAMENTOS).find(filtro).toArray());
});

app.get('/medicamento/:id', buscarUm(MEDICAMENTOS));

app.post('/medicamentos/atualizar', async (req, res) => {
  await atualizar(MEDICAMENTOS, req.body.id, lerMedicamento(req.body));
  concluir(req, res, 'medicamentos', 'medicamento-atualizado');
});

app.post('/medicamentos/deletar', async (req, res) => {
  await colecao(MEDICAMENTOS).deleteOne({ _id: idValido(req.body.id) });
  concluir(req, res, 'medicamentos', 'medicamento-excluido');
});

// Vendas - Crud
async function lerVenda(b) {
  const data_compra = texto(b.data_compra, 'a data da compra');
  const quantidade = Number(b.quantidade);
  if (!Number.isInteger(quantidade) || quantidade < 1) throw new ErroDePedido('A quantidade precisa ser 1 ou mais.');
  const [paciente, medicamento] = await Promise.all([
    colecao(PACIENTES).findOne({ _id: idValido(b.pacienteId) }),
    colecao(MEDICAMENTOS).findOne({ _id: idValido(b.medicamentoId) }),
  ]);
  if (!paciente) throw new ErroDePedido('Escolha um paciente cadastrado.');
  if (!medicamento) throw new ErroDePedido('Escolha um medicamento cadastrado.');
  return { data_compra, paciente, medicamento, quantidade };
}

app.post('/vendas', async (req, res) => {
  await colecao(VENDAS).insertOne(await lerVenda(req.body));
  concluir(req, res, 'vendas', 'venda-salva');
});

app.get('/vendas', async (req, res) => {
  res.json(await colecao(VENDAS).find({}).toArray());
});

app.get('/venda/:id', buscarUm(VENDAS));

app.post('/vendas/atualizar', async (req, res) => {
  await atualizar(VENDAS, req.body.id, await lerVenda(req.body));
  concluir(req, res, 'vendas', 'venda-atualizada');
});

app.post('/vendas/deletar', async (req, res) => {
  await colecao(VENDAS).deleteOne({ _id: idValido(req.body.id) });
  concluir(req, res, 'vendas', 'venda-excluida');
});

// Erros: o que a pessoa pode corrigir volta com a mensagem; banco fora do ar vira 503.
app.use((erro, req, res, next) => {
  if (res.headersSent) return next(erro);
  const semBanco = /^Mongo(ServerSelection|Network|Topology|NotConnected)/.test(erro.name || '');
  const status = semBanco ? 503 : erro.status || 500;
  if (status >= 500) console.error(erro.message);
  const mensagem = semBanco
    ? 'O banco de dados não respondeu. Confira se o MongoDB está ligado.'
    : status < 500 && erro instanceof ErroDePedido ? erro.message : 'Algo deu errado no servidor.';
  if (req.method === 'POST' && req.accepts(['html', 'json']) === 'html') {
    return res.redirect(`/app?erro=${encodeURIComponent(mensagem)}`);
  }
  res.status(status).json({ erro: mensagem });
});

app.listen(port, () => console.log(`Servidor rodando em http://localhost:${port}`));
