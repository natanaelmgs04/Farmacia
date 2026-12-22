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
const LOTES = 'lotes';

// Uma conexão só para o servidor inteiro. O driver reconecta sozinho se o banco cair e voltar,
// mas a primeira conexão precisa ser tentada de novo quando o MongoDB liga depois do servidor.
const client = new MongoClient(url, { serverSelectionTimeoutMS: 3000 });
let conexao = null;
const conectar = () => (conexao ??= client.connect().catch((erro) => { conexao = null; throw erro; }));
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

function inteiro(valor, minimo, mensagem) {
  const n = Number(valor);
  if (String(valor ?? '').trim() === '' || !Number.isSafeInteger(n) || n < minimo) throw new ErroDePedido(mensagem);
  return n;
}

function dia(valor, rotulo) {
  const d = texto(valor, rotulo);
  const real = /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00Z`) : null;
  if (!real || Number.isNaN(real.getTime()) || real.toISOString().slice(0, 10) !== d) throw new ErroDePedido(`Confira ${rotulo}.`);
  return d;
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
app.get('/cadastro/lote', pagina('cadastro_lote.html'));
app.get('/atualizar/lote', pagina('atualizar_lote.html'));
app.get('/atualizar/paciente', pagina('atualizar_paciente.html'));
app.get('/atualizar/medicamento', pagina('atualizar_medicamento.html'));
app.get('/atualizar/venda', pagina('atualizar_venda.html'));

// Daqui para baixo, tudo usa o banco
app.use(async (req, res, next) => { await conectar(); next(); });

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
function lerMedicamento(b) {
  const m = {
    nome: texto(b.nome, 'o nome do medicamento'),
    codigo: texto(b.codigo, 'o código'),
    dosagem: texto(b.dosagem, 'a dosagem'),
  };
  // Estoque mínimo é opcional: em branco, não avisa quando está acabando
  if (b.minimo !== undefined) m.minimo = b.minimo === '' ? null : inteiro(b.minimo, 0, 'O estoque mínimo precisa ser um número inteiro.');
  return m;
}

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
  const id = idValido(req.body.id);
  await colecao(MEDICAMENTOS).deleteOne({ _id: id });
  await colecao(LOTES).deleteMany({ medicamentoId: id });
  concluir(req, res, 'medicamentos', 'medicamento-excluido');
});

// Lotes - estoque com validade
// O medicamento passa a ter estoque controlado (estoque: true) na primeira entrada.
const lerLote = (b) => ({
  lote: texto(b.lote, 'o número do lote').toUpperCase(),
  validade: dia(b.validade, 'a data de validade'),
});

app.get('/lotes', async (req, res) => {
  res.json(await colecao(LOTES).find({}).sort({ validade: 1, _id: 1 }).toArray());
});

app.get('/lote/:id', buscarUm(LOTES));

// Entrada. Se o mesmo lote já existe com a mesma validade, soma nele.
app.post('/lotes', async (req, res) => {
  const { lote, validade } = lerLote(req.body);
  const quantidade = inteiro(req.body.quantidade, 1, 'A quantidade precisa ser 1 ou mais.');
  const medicamentoId = idValido(req.body.medicamentoId);
  const achou = await colecao(MEDICAMENTOS).updateOne({ _id: medicamentoId }, { $set: { estoque: true } });
  if (!achou.matchedCount) throw new ErroDePedido('Escolha um medicamento cadastrado.');
  await colecao(LOTES).updateOne({ medicamentoId, lote, validade }, { $inc: { quantidade, entrada: quantidade } }, { upsert: true });
  concluir(req, res, 'estoque', 'lote-salvo');
});

// "vista" é a quantidade que a pessoa tinha na tela: se uma venda mexeu no lote nesse meio tempo, a correção não passa por cima.
async function mudarLote(id, vista, mudanca) {
  const _id = idValido(id);
  const r = await colecao(LOTES).updateOne({ _id, quantidade: inteiro(vista, 0, 'Abra o lote de novo e repita.') }, mudanca);
  if (r.matchedCount) return;
  if (await colecao(LOTES).findOne({ _id })) throw new ErroDePedido('O estoque deste lote mudou enquanto você editava. Abra de novo para ver a quantidade atual.', 409);
  throw new ErroDePedido('Esse lote não existe mais.', 404);
}

app.post('/lotes/atualizar', async (req, res) => {
  const quantidade = inteiro(req.body.quantidade, 0, 'A quantidade precisa ser um número inteiro.');
  await mudarLote(req.body.id, req.body.vista, { $set: { ...lerLote(req.body), quantidade } });
  concluir(req, res, 'estoque', 'lote-atualizado');
});

app.post('/lotes/descartar', async (req, res) => {
  const n = inteiro(req.body.vista, 1, 'Este lote já está zerado.');
  await mudarLote(req.body.id, n, { $set: { quantidade: 0 }, $inc: { descartado: n } });
  concluir(req, res, 'estoque', 'lote-descartado');
});

async function devolver(baixas) {
  for (const b of baixas || []) await colecao(LOTES).updateOne({ _id: b.loteId }, { $inc: { quantidade: b.quantidade } });
}

// Tira n unidades começando pelo lote que vence primeiro. Lote vencido no dia da venda não entra.
// Cada baixa só acontece se o lote ainda tem a quantidade, então duas vendas ao mesmo tempo não deixam estoque negativo.
async function baixar(medicamento, n, data) {
  if (!medicamento.estoque) return [];
  const baixas = [];
  let falta = n;
  try {
    while (falta > 0) {
      const lotes = await colecao(LOTES).find({ medicamentoId: medicamento._id, quantidade: { $gt: 0 }, validade: { $gte: data } }).sort({ validade: 1, _id: 1 }).toArray();
      const tem = lotes.reduce((s, l) => s + l.quantidade, 0);
      if (tem < falta) {
        const total = tem + (n - falta);
        throw new ErroDePedido(total ? `O estoque de ${medicamento.nome} não alcança: ${total === 1 ? 'resta 1 unidade' : `restam ${total} unidades`} dentro da validade.` : `${medicamento.nome} está sem estoque dentro da validade. Dê entrada em um lote antes de vender.`, 409);
      }
      for (const l of lotes) {
        const q = Math.min(falta, l.quantidade);
        if (!q) break;
        const r = await colecao(LOTES).updateOne({ _id: l._id, quantidade: { $gte: q } }, { $inc: { quantidade: -q } });
        if (!r.modifiedCount) break; // outra venda chegou antes: lê os lotes de novo
        baixas.push({ loteId: l._id, lote: l.lote, validade: l.validade, quantidade: q });
        falta -= q;
      }
    }
  } catch (erro) {
    await devolver(baixas);
    throw erro;
  }
  return baixas;
}

function juntar(a, b) {
  const soma = a.map((x) => ({ ...x }));
  for (const x of b) {
    const igual = soma.find((y) => y.loteId.equals(x.loteId));
    if (igual) igual.quantidade += x.quantidade; else soma.push({ ...x });
  }
  return soma;
}

// Vendas - Crud
async function lerVenda(b) {
  const data_compra = dia(b.data_compra, 'a data da compra');
  const quantidade = inteiro(b.quantidade, 1, 'A quantidade precisa ser 1 ou mais.');
  const [paciente, medicamento] = await Promise.all([
    colecao(PACIENTES).findOne({ _id: idValido(b.pacienteId) }),
    colecao(MEDICAMENTOS).findOne({ _id: idValido(b.medicamentoId) }),
  ]);
  if (!paciente) throw new ErroDePedido('Escolha um paciente cadastrado.');
  if (!medicamento) throw new ErroDePedido('Escolha um medicamento cadastrado.');
  return { data_compra, paciente, medicamento, quantidade };
}

app.post('/vendas', async (req, res) => {
  const venda = await lerVenda(req.body);
  venda.baixas = await baixar(venda.medicamento, venda.quantidade, venda.data_compra);
  try {
    await colecao(VENDAS).insertOne(venda);
  } catch (erro) {
    await devolver(venda.baixas);
    throw erro;
  }
  concluir(req, res, 'vendas', 'venda-salva');
});

app.get('/vendas', async (req, res) => {
  res.json(await colecao(VENDAS).find({}).toArray());
});

app.get('/venda/:id', buscarUm(VENDAS));

app.post('/vendas/atualizar', async (req, res) => {
  const _id = idValido(req.body.id);
  const [antes, venda] = await Promise.all([colecao(VENDAS).findOne({ _id }), lerVenda(req.body)]);
  if (!antes) throw new ErroDePedido('Esse registro não existe mais.', 404);
  const jaBaixado = antes.baixas || [];
  let novas = []; // o que sai agora
  let voltam = []; // o que volta para a prateleira
  if (!antes.medicamento?._id?.equals(venda.medicamento._id)) {
    novas = await baixar(venda.medicamento, venda.quantidade, venda.data_compra);
    voltam = jaBaixado;
    venda.baixas = novas;
  } else if (!jaBaixado.length) {
    venda.baixas = []; // venda de antes do estoque: continua sem mexer nele
  } else if (venda.quantidade >= antes.quantidade) {
    if (venda.quantidade > antes.quantidade) novas = await baixar(venda.medicamento, venda.quantidade - antes.quantidade, venda.data_compra);
    venda.baixas = juntar(jaBaixado, novas);
  } else { // vendeu menos: devolve primeiro o que vence por último
    let sobra = antes.quantidade - venda.quantidade;
    venda.baixas = jaBaixado.map((b) => ({ ...b }));
    for (const b of [...venda.baixas].reverse()) {
      const q = Math.min(sobra, b.quantidade);
      if (q) voltam.push({ ...b, quantidade: q });
      b.quantidade -= q;
      sobra -= q;
    }
    venda.baixas = venda.baixas.filter((b) => b.quantidade > 0);
  }
  try {
    // só grava se ninguém alterou a mesma venda nesse intervalo
    const r = await colecao(VENDAS).updateOne({ _id, quantidade: antes.quantidade, 'medicamento._id': antes.medicamento?._id }, { $set: venda });
    if (!r.matchedCount) throw new ErroDePedido('Esta venda mudou enquanto você editava. Abra de novo.', 409);
  } catch (erro) {
    await devolver(novas);
    throw erro;
  }
  await devolver(voltam);
  concluir(req, res, 'vendas', 'venda-atualizada');
});

app.post('/vendas/deletar', async (req, res) => {
  const venda = await colecao(VENDAS).findOneAndDelete({ _id: idValido(req.body.id) });
  await devolver(venda?.baixas);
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
