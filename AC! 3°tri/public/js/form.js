// Um script para os seis formulários: carrega o registro, mostra a prévia e salva sem perder o que foi digitado.
import { esc, caixinha, cupom, cartela, dataCurta, idade, iniciais, hojeISO, pedir, enviar, estoqueDe, separar, prazo, unidades } from '/js/pecas.js';

const { tipo, modo } = document.body.dataset;
const form = document.getElementById('form');
const previa = document.getElementById('previa');
const falha = document.getElementById('falha');
const botao = form.querySelector('.botao');
const q = new URLSearchParams(location.search);
let pacientes = [];
let medicamentos = [];
let lotes = [];
let original = null; // o registro como estava antes da edição
const dica = document.getElementById('dica');

function ficha(p) {
  const anos = idade(p.data_nasc);
  return `<div class="ficha"><div class="sigla">${esc(p.nome ? iniciais(p.nome) : '')}</div><div class="texto"><strong>${esc(p.nome || 'Nome do paciente')}</strong>
    <span>${p.data_nasc ? `${esc(dataCurta(p.data_nasc))}${anos === null ? '' : `, ${anos} ${anos === 1 ? 'ano' : 'anos'}`}` : 'Nascimento'}</span><span>${esc(p.documento || 'Documento')}</span></div></div>`;
}

let corAtual = null;
function mostrar() {
  const d = Object.fromEntries(new FormData(form));
  if (tipo === 'paciente') previa.innerHTML = ficha(d);
  if (tipo === 'venda') {
    const medicamento = medicamentos.find((m) => m._id === d.medicamentoId);
    previa.innerHTML = cupom({ ...d, medicamento, paciente: pacientes.find((p) => p._id === d.pacienteId), baixas: contarEstoque(medicamento, d) });
  }
  if (tipo === 'lote') {
    const m = medicamentos.find((x) => x._id === (d.medicamentoId || original?.medicamentoId));
    previa.innerHTML = `${cartela({ ...d, lote: (d.lote || '').toUpperCase() })}<p class="cartela-nome">${esc(m ? [m.nome, m.dosagem].join(' ') : '')}</p><p>${d.quantidade ? esc(unidades(d.quantidade)) : ''}</p>`;
    dica.hidden = !d.validade || d.validade >= hojeISO();
    dica.textContent = 'Este lote já venceu. Ele entra no estoque só para ser descartado, não para vender.';
  }
  if (tipo === 'medicamento') {
    // Troca só as faces, para a caixinha não recomeçar o giro a cada tecla
    const nova = document.createElement('div');
    nova.innerHTML = caixinha(d);
    const antiga = previa.querySelector('.caixinha');
    if (!antiga) previa.replaceChildren(...nova.children);
    else {
      const c = nova.querySelector('.caixinha');
      if (corAtual !== c.getAttribute('style')) antiga.setAttribute('style', corAtual = c.getAttribute('style'));
      antiga.querySelector('.frente').innerHTML = c.querySelector('.frente').innerHTML;
    }
  }
}

// Diz quanto resta e de qual lote vai sair. Devolve os lotes para o cupom.
function contarEstoque(m, d) {
  dica.hidden = true;
  const data = d.data_compra || hojeISO();
  const n = Number(d.quantidade) || 0;
  const mesmo = original && original.medicamento?._id === m?._id;
  if (!m || (mesmo && !original.baixas?.length)) return [];
  if (!m.estoque) return [];
  dica.hidden = false;
  const livre = estoqueDe(m, lotes, data).disponivel;
  const ja = mesmo ? original.quantidade : 0;
  if (n > livre + ja) {
    dica.innerHTML = `${livre + ja ? `Só há ${esc(unidades(livre + ja))} dentro da validade.` : 'Sem estoque dentro da validade.'} <a href="/cadastro/lote?medicamento=${esc(m._id)}">Dar entrada em um lote</a>`;
    return [];
  }
  if (mesmo && n <= ja) {
    dica.textContent = n < ja ? `${unidades(ja - n)} ${ja - n === 1 ? 'volta' : 'voltam'} para o estoque.` : `Restam ${unidades(livre)} no estoque.`;
    return n === ja ? original.baixas : [];
  }
  const saida = separar(m, lotes, n - ja, data);
  dica.textContent = `Restam ${unidades(livre)}. ${saida.length ? `Sai do lote ${saida.map((l) => `${l.lote}, que ${prazo(l.validade)}`).join(', e do lote ')}.` : ''}`;
  return [...(mesmo ? original.baixas.filter((b) => !saida.some((s) => s.lote === b.lote)) : []), ...saida];
}

function dizer(html) {
  falha.innerHTML = html;
  falha.hidden = !html;
}

function opcoes(select, lista, rotulo, convite) {
  const ordem = [...lista].sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
  select.innerHTML = `<option value="">${convite}</option>` + ordem.map((d) => `<option value="${esc(d._id)}">${esc(rotulo(d))}</option>`).join('');
}

async function preparar() {
  mostrar();
  try {
    if (tipo === 'venda') {
      [pacientes, medicamentos, lotes] = await Promise.all([pedir('/pacientes'), pedir('/medicamentos'), pedir('/lotes')]);
      opcoes(form.pacienteId, pacientes, (p) => [p.nome, p.documento].filter(Boolean).join(', '), 'Escolha o paciente');
      opcoes(form.medicamentoId, medicamentos, (m) => [m.nome, m.dosagem].filter(Boolean).join(' '), 'Escolha o medicamento');
      if (modo === 'cadastro') {
        form.data_compra.value = hojeISO();
        form.quantidade.value = 1;
        form.pacienteId.value = q.get('paciente') || '';
        form.medicamentoId.value = q.get('medicamento') || '';
        if (form.pacienteId.selectedIndex < 0) form.pacienteId.value = '';
        if (form.medicamentoId.selectedIndex < 0) form.medicamentoId.value = '';
        const falta = [!pacientes.length && '<a href="/cadastro/paciente">cadastre um paciente</a>', !medicamentos.length && '<a href="/cadastro/medicamento">cadastre um medicamento</a>'].filter(Boolean);
        if (falta.length) dizer(`Antes da venda, ${falta.join(' e ')}.`);
      }
    }
    if (tipo === 'lote') {
      medicamentos = await pedir('/medicamentos');
      if (modo === 'cadastro') {
        opcoes(form.medicamentoId, medicamentos, (m) => [m.nome, m.dosagem].filter(Boolean).join(' '), 'Escolha o medicamento');
        form.medicamentoId.value = q.get('medicamento') || '';
        if (form.medicamentoId.selectedIndex < 0) form.medicamentoId.value = '';
        if (!medicamentos.length) dizer('Antes do lote, <a href="/cadastro/medicamento">cadastre um medicamento</a>.');
      }
    }
    if (modo === 'atualizar') {
      const d = original = await pedir(`/${tipo}/${encodeURIComponent(q.get('id') || '')}`);
      form.id.value = d._id;
      if (tipo === 'venda') {
        form.data_compra.value = d.data_compra || '';
        form.quantidade.value = d.quantidade || '';
        form.pacienteId.value = d.paciente?._id || '';
        form.medicamentoId.value = d.medicamento?._id || '';
        // Quem foi excluído dos cadastros não está mais na lista: a pessoa precisa escolher de novo
        const sumiu = [form.pacienteId.selectedIndex < 0 && `o paciente ${d.paciente?.nome ?? ''}`, form.medicamentoId.selectedIndex < 0 && `o medicamento ${d.medicamento?.nome ?? ''}`].filter(Boolean);
        if (form.pacienteId.selectedIndex < 0) form.pacienteId.value = '';
        if (form.medicamentoId.selectedIndex < 0) form.medicamentoId.value = '';
        if (sumiu.length) dizer(esc(`Não está mais nos cadastros: ${sumiu.join(' e ')}. Escolha outro para salvar.`));
      } else {
        for (const campo of form.elements) if (campo.name && campo.name !== 'id') campo.value = d[campo.name] ?? '';
        if (tipo === 'lote') form.vista.value = d.quantidade;
      }
    }
  } catch (e) {
    dizer(esc(e.message));
    if (modo === 'atualizar') botao.disabled = true;
  }
  mostrar();
}

form.addEventListener('input', mostrar);
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  botao.disabled = true;
  dizer('');
  try {
    const r = await enviar(form.getAttribute('action'), Object.fromEntries(new FormData(form)));
    location.href = r.destino;
  } catch (erro) {
    dizer(esc(erro.message));
    botao.disabled = false;
  }
});
preparar();
