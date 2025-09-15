const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const methodOverride = require('method-override');

const app = express();
const port = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride('_method'));

// Config MongoDB
const url = 'mongodb://127.0.0.1:27017';
const dbName = 'farmacia';

// Collections
const PACIENTES = 'pacientes';
const MEDICAMENTOS = 'medicamentos';
const VENDAS = 'vendas';

// Rotas principais - páginas
app.get('/', (req, res) => res.sendFile(__dirname + '/index.html'));
app.get('/cadastro/paciente', (req, res) => res.sendFile(__dirname + '/cadastro_paciente.html'));
app.get('/cadastro/medicamento', (req, res) => res.sendFile(__dirname + '/cadastro_medicamento.html'));
app.get('/cadastro/venda', (req, res) => res.sendFile(__dirname + '/cadastro_venda.html'));
app.get('/atualizar/paciente', (req, res) => res.sendFile(__dirname + '/atualizar_paciente.html'));
app.get('/atualizar/medicamento', (req, res) => res.sendFile(__dirname + '/atualizar_medicamento.html'));
app.get('/atualizar/venda', (req, res) => res.sendFile(__dirname + '/atualizar_venda.html'));

// Pacientes - Crud
app.post('/pacientes', async (req, res) => {
  const novo = req.body;
  const client = new MongoClient(url);
  try {
    await client.connect();
    const db = client.db(dbName);
    await db.collection(PACIENTES).insertOne(novo);
    res.redirect('/');
  } finally {
    client.close();
  }
});

app.get('/pacientes', async (req, res) => {
  const client = new MongoClient(url);
  try {
    await client.connect();
    const db = client.db(dbName);
    const pacientes = await db.collection(PACIENTES).find({}).toArray();
    res.json(pacientes);
  } finally {
    client.close();
  }
});

app.get('/paciente/:id', async (req, res) => {
  const client = new MongoClient(url);
  try {
    await client.connect();
    const paciente = await client.db(dbName).collection(PACIENTES).findOne({ _id: new ObjectId(req.params.id) });
    res.json(paciente);
  } finally {
    client.close();
  }
});

app.post('/pacientes/atualizar', async (req, res) => {
  const { id, nome, data_nasc, documento } = req.body;
  const client = new MongoClient(url);
  try {
    await client.connect();
    await client.db(dbName).collection(PACIENTES).updateOne(
      { _id: new ObjectId(id) },
      { $set: { nome, data_nasc, documento } }
    );
    res.redirect('/');
  } finally {
    client.close();
  }
});

app.post('/pacientes/deletar', async (req, res) => {
  const client = new MongoClient(url);
  try {
    await client.connect();
    await client.db(dbName).collection(PACIENTES).deleteOne({ _id: new ObjectId(req.body.id) });
    res.redirect('/');
  } finally {
    client.close();
  }
});

// Medicamentos - Crud
app.post('/medicamentos', async (req, res) => {
  const novo = req.body;
  const client = new MongoClient(url);
  try {
    await client.connect();
    await client.db(dbName).collection(MEDICAMENTOS).insertOne(novo);
    res.redirect('/');
  } finally {
    client.close();
  }
});

app.get('/medicamentos', async (req, res) => {
  const client = new MongoClient(url);
  try {
    await client.connect();
    const meds = await client.db(dbName).collection(MEDICAMENTOS).find({}).toArray();
    res.json(meds);
  } finally {
    client.close();
  }
});

app.get('/medicamento/:id', async (req, res) => {
  const client = new MongoClient(url);
  try {
    await client.connect();
    const med = await client.db(dbName).collection(MEDICAMENTOS).findOne({ _id: new ObjectId(req.params.id) });
    res.json(med);
  } finally {
    client.close();
  }
});

app.post('/medicamentos/atualizar', async (req, res) => {
  const { id, nome, codigo, dosagem } = req.body;
  const client = new MongoClient(url);
  try {
    await client.connect();
    await client.db(dbName).collection(MEDICAMENTOS).updateOne(
      { _id: new ObjectId(id) },
      { $set: { nome, codigo, dosagem } }
    );
    res.redirect('/');
  } finally {
    client.close();
  }
});

app.post('/medicamentos/deletar', async (req, res) => {
  const client = new MongoClient(url);
  try {
    await client.connect();
    await client.db(dbName).collection(MEDICAMENTOS).deleteOne({ _id: new ObjectId(req.body.id) });
    res.redirect('/');
  } finally {
    client.close();
  }
});
// Vendas - Crud
app.post('/vendas', async (req, res) => {
  const { data_compra, pacienteId, medicamentoId, quantidade } = req.body;
  const client = new MongoClient(url);
  try {
    await client.connect();
    const db = client.db(dbName);
    const paciente = await db.collection(PACIENTES).findOne({ _id: new ObjectId(pacienteId) });
    const medicamento = await db.collection(MEDICAMENTOS).findOne({ _id: new ObjectId(medicamentoId) });
    const venda = {
      data_compra,
      paciente,
      medicamento,
      quantidade: Number(quantidade)
    };
    await db.collection(VENDAS).insertOne(venda);
    res.redirect('/');
  } finally {
    client.close();
  }
});

app.get('/vendas', async (req, res) => {
  const client = new MongoClient(url);
  try {
    await client.connect();
    const vendas = await client.db(dbName).collection(VENDAS).find({}).toArray();
    res.json(vendas);
  } finally {
    client.close();
  }
});

app.get('/venda/:id', async (req, res) => {
  const client = new MongoClient(url);
  try {
    await client.connect();
    const venda = await client.db(dbName).collection(VENDAS).findOne({ _id: new ObjectId(req.params.id) });
    res.json(venda);
  } finally {
    client.close();
  }
});

app.post('/vendas/atualizar', async (req, res) => {
  const { id, data_compra, pacienteId, medicamentoId, quantidade } = req.body;
  const client = new MongoClient(url);
  try {
    await client.connect();
    const db = client.db(dbName);
    const paciente = await db.collection(PACIENTES).findOne({ _id: new ObjectId(pacienteId) });
    const medicamento = await db.collection(MEDICAMENTOS).findOne({ _id: new ObjectId(medicamentoId) });
    const update = {
      data_compra,
      paciente,
      medicamento,
      quantidade: Number(quantidade)
    };
    await db.collection(VENDAS).updateOne({ _id: new ObjectId(id) }, { $set: update });
    res.redirect('/');
  } finally {
    client.close();
  }
});

app.post('/vendas/deletar', async (req, res) => {
  const client = new MongoClient(url);
  try {
    await client.connect();
    await client.db(dbName).collection(VENDAS).deleteOne({ _id: new ObjectId(req.body.id) });
    res.redirect('/');
  } finally {
    client.close();
  }
});

app.listen(port, () => console.log(`Servidor rodando em http://localhost:${port}`));