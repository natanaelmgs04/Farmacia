import { esc, semAcento, caixinha, dataCurta, dataLonga, idade, unidades, iniciais, pedir, enviar, estoqueDe, prazo, diasAte, DIAS_DE_AVISO } from '/js/pecas.js';

const $ = (id) => document.getElementById(id);
const ABAS = {
  medicamentos: { titulo: 'Medicamentos', novo: ['/cadastro/medicamento', 'Cadastrar medicamento'], um: 'medicamento' },
  pacientes: { titulo: 'Pacientes', novo: ['/cadastro/paciente', 'Cadastrar paciente'], um: 'paciente' },
  vendas: { titulo: 'Vendas', novo: ['/cadastro/venda', 'Registrar venda'], um: 'venda' },
  estoque: { titulo: 'Estoque', novo: ['/cadastro/lote', 'Dar entrada em lote'], um: 'lote' },
};
const AVISOS = {
  'medicamento-salvo': 'Medicamento cadastrado', 'medicamento-atualizado': 'Medicamento atualizado', 'medicamento-excluido': 'Medicamento excluído',
  'paciente-salvo': 'Paciente cadastrado', 'paciente-atualizado': 'Paciente atualizado', 'paciente-excluido': 'Paciente excluído',
  'venda-salva': 'Venda registrada', 'venda-atualizada': 'Venda atualizada', 'venda-excluida': 'Venda excluída',
  'lote-salvo': 'Lote no estoque', 'lote-atualizado': 'Lote atualizado', 'lote-descartado': 'Lote descartado',
};
const dados = { medicamentos: [], pacientes: [], vendas: [], lotes: [], get estoque() { return this.medicamentos; } };
let filtro = 'tudo';
let aba = ABAS[location.hash.slice(1)] ? location.hash.slice(1) : 'medicamentos';
let termo = '';
let falha = '';
let pronto = false;

// ---------- busca ----------
const textoDe = {
  medicamentos: (m) => [m.nome, m.codigo, m.dosagem],
  pacientes: (p) => [p.nome, p.documento, String(p.documento ?? '').replace(/\D/g, ''), dataCurta(p.data_nasc)],
  vendas: (v) => [v.paciente?.nome, v.paciente?.documento, v.medicamento?.nome, v.medicamento?.codigo, dataCurta(v.data_compra), ...(v.baixas || []).map((b) => b.lote)],
  estoque: (m) => [m.nome, m.codigo, m.dosagem, ...estoqueDe(m, dados.lotes).comSaldo.flatMap((l) => [l.lote, dataCurta(l.validade)])],
};
function filtrar(nome) {
  const palavras = semAcento(termo).split(/\s+/).filter(Boolean);
  if (!palavras.length) return dados[nome];
  return dados[nome].filter((d) => {
    const alvo = semAcento(textoDe[nome](d).filter(Boolean).join(' '));
    return palavras.every((p) => alvo.includes(p));
  });
}
const porNome = (a, b) => String(a.nome ?? '').localeCompare(String(b.nome ?? ''), 'pt-BR');
const maisNova = (a, b) => String(b.data_compra ?? '').localeCompare(String(a.data_compra ?? '')) || String(b._id).localeCompare(String(a._id));
const comprasDe = (id) => dados.vendas.filter((v) => v.paciente?._id === id).sort(maisNova);

// ---------- desenho de cada aba ----------
const acoes = (tipo, d, rotulo, antes = '') => `<div class="acoes">${antes}
  <a class="acao" href="/atualizar/${tipo}?id=${esc(d._id)}" aria-label="Editar ${esc(rotulo)}">Editar</a>
  <button class="acao excluir" type="button" data-excluir="${tipo}" data-id="${esc(d._id)}" aria-label="Excluir ${esc(rotulo)}">Excluir</button></div>`;

// Linha curta embaixo da caixinha: só o que mais importa agora
function saldo(m) {
  const e = estoqueDe(m, dados.lotes);
  if (!e.controla) return '';
  const alerta = e.vencidos.length ? 'Tem lote vencido' : e.acabou ? 'Acabou' : e.acabando ? 'Acabando' : e.vencendo.length ? prazo(e.vencendo[0].validade) : '';
  return `<p class="saldo"><b>${esc(unidades(e.disponivel))}</b>${alerta ? `<span class="selo ${e.vencidos.length || e.acabou ? 'grave' : ''}">${esc(alerta[0].toUpperCase() + alerta.slice(1))}</span>` : ''}</p>`;
}

const FILTROS = {
  tudo: ['Tudo', () => true],
  vencidos: ['Vencidos', (e) => e.vencidos.length > 0],
  vencendo: [`Vencem em ${DIAS_DE_AVISO} dias`, (e) => e.vencendo.length > 0],
  acabando: ['Acabando', (e) => e.acabando],
};
const urgencia = (e) => (e.vencidos.length ? 0 : e.acabou ? 1 : e.vencendo.length ? 2 : e.acabando ? 3 : e.controla ? 4 : 5);
const comAviso = () => dados.medicamentos.filter((m) => urgencia(estoqueDe(m, dados.lotes)) < 4).length;

// O estoque de um remédio é uma cápsula: cada lote ocupa o seu pedaço, na ordem em que vai sair
function capsulaDeLotes(m, e) {
  const total = e.comSaldo.reduce((s, l) => s + l.quantidade, 0);
  const cheia = Math.max(total, m.minimo || 0, e.comSaldo.reduce((s, l) => s + Math.max(l.entrada || 0, l.quantidade), 0), 1);
  return `<div class="nivel" aria-hidden="true">${e.comSaldo.map((l) => `<i class="${tomDoLote(l)}" style="width:${(l.quantidade / cheia) * 100}%"></i>`).join('')}${m.minimo ? `<u style="left:${(m.minimo / cheia) * 100}%"></u>` : ''}</div>`;
}
const tomDoLote = (l) => { const d = diasAte(l.validade); return d < 0 ? 'vencido' : d <= DIAS_DE_AVISO ? 'vencendo' : 'bom'; };

const desenhos = {
  estoque: (lista) => {
    const tudo = lista.map((m) => ({ m, e: estoqueDe(m, dados.lotes) }));
    const chips = Object.entries(FILTROS).map(([k, [nome, passa]]) => `<button type="button" data-filtro="${k}" aria-pressed="${k === filtro}">${nome} <b>${tudo.filter((x) => passa(x.e)).length}</b></button>`).join('');
    const mostra = tudo.filter((x) => FILTROS[filtro][1](x.e)).sort((a, b) => urgencia(a.e) - urgencia(b.e) || porNome(a.m, b.m));
    return `<div class="filtros" role="group" aria-label="Filtrar estoque">${chips}</div>
      ${mostra.length ? `<ul class="estoque">${mostra.map(({ m, e }) => `<li>
        <div class="est-nome"><strong>${esc(m.nome)}</strong><small>${esc(m.dosagem)}</small></div>
        <div class="est-meio">${e.controla ? `<p class="est-total"><b>${esc(unidades(e.disponivel))}</b> ${e.acabou ? 'para vender' : e.acabando ? `para vender, o mínimo é ${esc(m.minimo)}` : 'para vender'}</p>${capsulaDeLotes(m, e)}` : '<p class="est-total">Sem lotes ainda. As vendas não dão baixa.</p>'}
          ${e.comSaldo.length ? `<ul class="lotes">${e.comSaldo.map((l) => `<li class="${tomDoLote(l)}"><span class="marca" aria-hidden="true"></span><span><b>${esc(l.lote)}</b> ${esc(prazo(l.validade))}</span><span class="qtd">${esc(unidades(l.quantidade))}</span>
            <span class="acoes"><a class="acao" href="/atualizar/lote?id=${esc(l._id)}" aria-label="Corrigir lote ${esc(l.lote)} de ${esc(m.nome)}">Corrigir</a><button class="acao excluir" type="button" data-excluir="lote" data-id="${esc(l._id)}" aria-label="Descartar lote ${esc(l.lote)} de ${esc(m.nome)}">Descartar</button></span></li>`).join('')}</ul>` : ''}</div>
        <a class="acao vender" href="/cadastro/lote?medicamento=${esc(m._id)}" aria-label="Dar entrada em ${esc(m.nome)}">Dar entrada</a></li>`).join('')}</ul>`
        : '<p class="nada">Nenhum remédio nesta situação.</p>'}`;
  },

  medicamentos: (lista) => `<ul class="prateleira">${[...lista].sort(porNome).map((m) => `<li>${caixinha(m)}${saldo(m)}${acoes('medicamento', m, m.nome, estoqueDe(m, dados.lotes).acabou
    ? `<a class="acao vender" href="/cadastro/lote?medicamento=${esc(m._id)}" aria-label="Repor ${esc(m.nome)}">Repor</a>`
    : `<a class="acao vender" href="/cadastro/venda?medicamento=${esc(m._id)}" aria-label="Vender ${esc(m.nome)}">Vender</a>`)}</li>`).join('')}</ul>`,

  pacientes: (lista) => `<ul class="pessoas">${[...lista].sort(porNome).map((p) => {
    const compras = comprasDe(p._id);
    const anos = idade(p.data_nasc);
    return `<li><span class="sigla" aria-hidden="true">${esc(iniciais(p.nome))}</span>
      <div><strong>${esc(p.nome)}</strong><small>${esc(p.documento || 'Sem documento')}</small></div>
      <div>${anos === null ? '' : `${anos} ${anos === 1 ? 'ano' : 'anos'}`}<small>${p.data_nasc ? esc(dataCurta(p.data_nasc)) : ''}</small></div>
      <div>${compras.length ? `${esc(compras[0].medicamento?.nome ?? 'Medicamento')}<small>Última compra em ${esc(dataCurta(compras[0].data_compra))}</small>` : '<small>Nenhuma compra ainda</small>'}</div>
      ${acoes('paciente', p, p.nome, `<button class="acao" type="button" data-historico="${esc(p._id)}" aria-label="Histórico de ${esc(p.nome)}">Histórico</button>`)}</li>`;
  }).join('')}</ul>`,

  vendas: (lista) => {
    const dias = new Map();
    for (const v of [...lista].sort(maisNova)) {
      const k = v.data_compra || '';
      if (!dias.has(k)) dias.set(k, []);
      dias.get(k).push(v);
    }
    return [...dias].map(([dia, vendas]) => `<section class="dia"><h2>${esc(dataLonga(dia))}</h2><div class="cupom"><ul class="linhas">${vendas.map((v) => `<li>
      <div><strong>${esc(v.medicamento?.nome ?? 'Medicamento removido')}</strong><small>${esc([v.medicamento?.dosagem, v.baixas?.length && `lote ${v.baixas.map((b) => b.lote).join(' e ')}`].filter(Boolean).join(', '))}</small></div>
      <div>${esc(v.paciente?.nome ?? 'Paciente removido')}</div>
      <div class="qtd">${esc(unidades(v.quantidade))}</div>
      ${acoes('venda', v, `venda de ${v.medicamento?.nome ?? 'medicamento'} para ${v.paciente?.nome ?? 'paciente'}`)}</li>`).join('')}</ul></div></section>`).join('');
  },
};

const VAZIO = {
  medicamentos: ['A prateleira está vazia', 'Cadastre o primeiro medicamento com nome, código e dosagem. Ele vira uma caixinha aqui.'],
  pacientes: ['Nenhum paciente ainda', 'Cadastre o primeiro com nome, nascimento e documento. As compras dele aparecem no histórico.'],
  estoque: ['Nada para guardar ainda', 'Cadastre um medicamento primeiro. Depois dê entrada nos lotes com validade e quantidade.'],
  vendas: ['Nenhuma venda registrada', 'Uma venda liga um paciente a um medicamento. Tenha pelo menos um de cada e registre a primeira.'],
};

function desenhar() {
  const info = ABAS[aba];
  document.body.dataset.aba = aba;
  document.title = `${info.titulo} · drágea`;
  $('titulo').textContent = info.titulo;
  $('novo').href = info.novo[0];
  $('novo').textContent = info.novo[1];
  $('conteudo').setAttribute('aria-labelledby', `aba-${aba}`);
  document.querySelectorAll('.abas button').forEach((b) => {
    const nome = b.dataset.aba;
    b.setAttribute('aria-selected', String(nome === aba));
    b.tabIndex = nome === aba ? 0 : -1;
    b.querySelector('b').textContent = !pronto ? '' : nome !== 'estoque' || termo ? filtrar(nome).length : comAviso() ? `${comAviso()} ${comAviso() === 1 ? 'aviso' : 'avisos'}` : 'em dia';
  });
  if (falha) {
    $('situacao').textContent = '';
    $('lista').innerHTML = `<div class="vazio"><h2>Não deu para abrir os cadastros</h2><p>${esc(falha)}</p><button class="botao" type="button" id="de-novo">Tentar de novo</button></div>`;
    $('de-novo').onclick = carregar;
    return;
  }
  if (!pronto) return;
  const lista = filtrar(aba);
  $('situacao').textContent = termo ? `${lista.length} ${lista.length === 1 ? 'resultado' : 'resultados'} para “${termo}”` : '';
  if (lista.length) $('lista').innerHTML = desenhos[aba](lista);
  else if (termo) {
    const outra = Object.keys(ABAS).find((n) => n !== aba && filtrar(n).length);
    $('lista').innerHTML = `<div class="vazio"><h2>Nada com esse nome aqui</h2><p>${outra ? `Mas a busca achou ${filtrar(outra).length} em ${ABAS[outra].titulo.toLowerCase()}.` : 'Confira a grafia ou busque pelo código ou documento.'}</p>${outra ? `<button class="botao" type="button" data-ir="${outra}">Ver em ${ABAS[outra].titulo.toLowerCase()}</button>` : '<button class="botao botao-2" type="button" data-limpar>Limpar busca</button>'}</div>`;
  } else {
    const [t, p] = VAZIO[aba];
    const novo = aba === 'estoque' ? ABAS.medicamentos.novo : info.novo;
    $('lista').innerHTML = `<div class="vazio"><h2>${t}</h2><p>${p}</p><a class="botao" href="${novo[0]}">${novo[1]}</a></div>`;
  }
}

async function carregar() {
  try {
    const [m, p, v, l] = await Promise.all([pedir('/medicamentos'), pedir('/pacientes'), pedir('/vendas'), pedir('/lotes')]);
    Object.assign(dados, { medicamentos: m, pacientes: p, vendas: v, lotes: l });
    falha = '';
    pronto = true;
  } catch (e) {
    falha = e.message;
  }
  desenhar();
}

function trocar(nome, foco) {
  aba = nome;
  history.replaceState(null, '', `#${nome}`);
  desenhar();
  if (foco) $(`aba-${nome}`).focus();
}

// ---------- aviso ----------
let relogio;
function avisar(texto, erro = false) {
  const a = $('aviso');
  a.hidden = true;
  a.textContent = texto;
  a.classList.toggle('erro', erro);
  requestAnimationFrame(() => { a.hidden = false; });
  clearTimeout(relogio);
  relogio = setTimeout(() => { a.hidden = true; }, erro ? 9000 : 3800);
}

// ---------- histórico ----------
function abrirHistorico(id) {
  const p = dados.pacientes.find((x) => x._id === id);
  if (!p) return;
  const compras = comprasDe(id);
  const anos = idade(p.data_nasc);
  $('gaveta-corpo').innerHTML = `<div class="gaveta-topo"><span class="sigla" aria-hidden="true">${esc(iniciais(p.nome))}</span>
    <h2 id="gaveta-nome">${esc(p.nome)}</h2><p>${esc(p.documento || 'Sem documento')}</p><p>${p.data_nasc ? `Nascimento em ${esc(dataCurta(p.data_nasc))}${anos === null ? '' : ` (${anos} ${anos === 1 ? 'ano' : 'anos'})`}` : ''}</p></div>
    <div class="gaveta-lista"><h3>${compras.length ? `${compras.length} ${compras.length === 1 ? 'compra' : 'compras'}` : 'Nenhuma compra registrada'}</h3>
    <ol>${compras.map((v) => `<li><span>${esc(dataCurta(v.data_compra))}</span><span><strong>${esc(v.medicamento?.nome ?? 'Medicamento removido')}</strong> ${esc(v.medicamento?.dosagem ?? '')}</span><span>${esc(v.quantidade)} un.</span></li>`).join('')}</ol>
    <a class="botao" href="/cadastro/venda?paciente=${esc(p._id)}">Registrar venda</a></div>`;
  $('gaveta').showModal();
}

// ---------- excluir ----------
let paraExcluir = null;
function perguntar(tipo, id) {
  const plural = `${tipo}s`;
  const d = dados[plural].find((x) => x._id === id);
  if (!d) return;
  paraExcluir = { tipo, plural, id, vista: d.quantidade };
  const nome = { venda: 'esta venda', lote: `o lote ${d.lote}` }[tipo] || d.nome;
  const verbo = tipo === 'lote' ? 'Descartar' : 'Excluir';
  const temLote = tipo === 'medicamento' && dados.lotes.some((l) => l.medicamentoId === id && l.quantidade > 0);
  $('confirma-titulo').textContent = `${verbo} ${nome}?`;
  $('confirma-sim').textContent = verbo;
  $('confirma-texto').textContent = tipo === 'lote' ? `${unidades(d.quantidade)} de ${dados.medicamentos.find((m) => m._id === d.medicamentoId)?.nome ?? 'medicamento'} saem do estoque sem virar venda. Separe o lote para o descarte correto.`
    : temLote ? 'O medicamento e os lotes dele saem do estoque, e não dá para desfazer. As vendas já registradas continuam guardadas.'
    : tipo === 'venda'
    ? `${unidades(d.quantidade)} de ${d.medicamento?.nome ?? 'medicamento'} para ${d.paciente?.nome ?? 'paciente'}, em ${dataCurta(d.data_compra)}. ${d.baixas?.length ? 'As unidades voltam para o lote. ' : ''}Não dá para desfazer.`
    : 'Sai da lista e não dá para desfazer. As vendas já registradas continuam guardadas.';
  $('confirma-falha').hidden = true;
  $('confirma').showModal();
  $('confirma-nao').focus();
}
$('confirma-nao').onclick = () => $('confirma').close();
$('confirma-sim').onclick = async () => {
  const { tipo, plural, id, vista } = paraExcluir;
  $('confirma-sim').disabled = true;
  try {
    await (tipo === 'lote' ? enviar('/lotes/descartar', { id, vista }) : enviar(`/${plural}/deletar`, { id }));
    $('confirma').close();
    await carregar(); // vendas e lotes mexem um no outro: lê tudo de novo
    $('conteudo').focus({ preventScroll: true });
    avisar(AVISOS[{ venda: 'venda-excluida', lote: 'lote-descartado' }[tipo] || `${tipo}-excluido`]);
  } catch (e) {
    $('confirma-falha').textContent = e.message;
    $('confirma-falha').hidden = false;
  }
  $('confirma-sim').disabled = false;
};
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });

// ---------- eventos ----------
document.querySelector('.abas').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) trocar(b.dataset.aba);
});
document.querySelector('.abas').addEventListener('keydown', (e) => {
  const nomes = Object.keys(ABAS);
  const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (passo) { e.preventDefault(); trocar(nomes[(nomes.indexOf(aba) + passo + nomes.length) % nomes.length], true); }
});
$('lista').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.historico) abrirHistorico(b.dataset.historico);
  if (b.dataset.excluir) perguntar(b.dataset.excluir, b.dataset.id);
  if (b.dataset.filtro) { filtro = b.dataset.filtro; desenhar(); $('lista').querySelector(`[data-filtro="${filtro}"]`).focus(); }
  if (b.dataset.ir) trocar(b.dataset.ir, true);
  if ('limpar' in b.dataset) { $('busca').value = ''; termo = ''; desenhar(); $('busca').focus(); }
});
$('busca').addEventListener('input', (e) => { termo = e.target.value.trim(); desenhar(); });
addEventListener('keydown', (e) => {
  if (e.key === '/' && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName) && !document.querySelector('dialog[open]')) { e.preventDefault(); $('busca').focus(); }
});
addEventListener('hashchange', () => { const n = location.hash.slice(1); if (ABAS[n]) trocar(n); });

const raiz = document.documentElement;
const rotuloTema = () => $('tema').setAttribute('aria-label', raiz.dataset.tema === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro');
rotuloTema();
$('tema').onclick = () => {
  raiz.dataset.tema = raiz.dataset.tema === 'escuro' ? 'claro' : 'escuro';
  try { localStorage.setItem('dragea-tema', raiz.dataset.tema); } catch { /* sem armazenamento, vale só nesta visita */ }
  rotuloTema();
};

const p = new URLSearchParams(location.search);
if (AVISOS[p.get('ok')]) avisar(AVISOS[p.get('ok')]);
if (p.get('erro')) avisar(p.get('erro'), true);
if (p.get('busca')) { termo = p.get('busca').trim(); $('busca').value = termo; }
if (p.size) history.replaceState(null, '', location.pathname + location.hash);
desenhar();
carregar();
