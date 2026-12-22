// Peças que aparecem em mais de uma tela: caixinha de remédio, cupom, datas e textos.
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const semAcento = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const CORES = [
  ['#A3123A', '#FFFFFF'], ['#33081A', '#FFFFFF'], ['#E4C4CA', '#33081A'], ['#B84563', '#FFFFFF'],
];
function semente(txt) {
  let h = 2166136261;
  for (const c of String(txt)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}
// O mesmo remédio tem sempre a mesma cor de tarja
export const corDoRemedio = (nome) => CORES[semente(semAcento(nome)) % CORES.length];

function barras(codigo) {
  let h = semente(codigo || '0');
  let x = 0;
  let d = '';
  while (x < 96) {
    h = Math.imul(h ^ (h >>> 13), 1540483477) >>> 0;
    const cheia = 1 + (h & 3);
    d += `M${x} 0h${cheia}v40h-${cheia}z`;
    x += cheia + 1 + ((h >>> 4) & 3);
  }
  return `<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="#33081A"/></svg>`;
}

export function caixinha(m) {
  const [cor, sobre] = corDoRemedio(m.nome || '');
  return `<div class="caixa-moldura"><div class="caixinha" style="--cor:${cor};--sobre:${sobre}"><div class="corpo">
    <div class="face lado esq"></div><div class="face lado"></div><div class="face topo"></div>
    <div class="face frente">
      <div class="rotulo"><span class="nome">${esc(m.nome || 'Nome do remédio')}</span></div>
      <div class="tarja"><span>${esc(m.dosagem || 'Dosagem')}</span></div>
      <div class="codigo">${barras(m.codigo)}<span>${esc(m.codigo || 'Código')}</span></div>
    </div></div></div></div>`;
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const partes = (iso) => /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
export function dataCurta(iso) {
  const p = partes(iso);
  return p ? `${p[3]}/${p[2]}/${p[1]}` : (iso || 'Sem data');
}
export function dataLonga(iso) {
  const p = partes(iso);
  return p ? `${Number(p[3])} de ${MESES[p[2] - 1]} de ${p[1]}` : (iso || 'Sem data');
}
export function idade(iso, hoje = new Date()) {
  const p = partes(iso);
  if (!p) return null;
  let a = hoje.getFullYear() - p[1];
  if (hoje.getMonth() + 1 < +p[2] || (hoje.getMonth() + 1 === +p[2] && hoje.getDate() < +p[3])) a -= 1;
  return a >= 0 && a < 130 ? a : null;
}
export const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const unidades = (n) => `${Number(n) || 0} ${Number(n) === 1 ? 'unidade' : 'unidades'}`;
export const iniciais = (nome) => {
  const p = String(nome || '').trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] || '') + (p.length > 1 ? p.at(-1)[0] : '')).toUpperCase() || '?';
};

// ---------- estoque ----------
export const DIAS_DE_AVISO = 30;
export const diasAte = (iso, hoje = hojeISO()) => Math.round((Date.parse(iso) - Date.parse(hoje)) / 864e5);

// Tudo o que as telas precisam saber do estoque de um remédio
export function estoqueDe(m, lotes, hoje = hojeISO()) {
  const comSaldo = lotes.filter((l) => l.medicamentoId === m._id && l.quantidade > 0).sort((a, b) => a.validade.localeCompare(b.validade) || a._id.localeCompare(b._id));
  const vencidos = comSaldo.filter((l) => l.validade < hoje);
  const bons = comSaldo.filter((l) => l.validade >= hoje);
  const disponivel = bons.reduce((s, l) => s + l.quantidade, 0);
  const controla = !!m.estoque;
  return {
    controla, comSaldo, vencidos, bons, disponivel,
    vencendo: bons.filter((l) => diasAte(l.validade, hoje) <= DIAS_DE_AVISO),
    acabou: controla && disponivel === 0,
    acabando: controla && (disponivel === 0 || (m.minimo != null && disponivel <= m.minimo)),
  };
}
export function prazo(iso, hoje = hojeISO()) {
  const d = diasAte(iso, hoje);
  if (d < -1) return `venceu há ${-d} dias`;
  if (d === -1) return 'venceu ontem';
  if (d === 0) return 'vence hoje';
  if (d === 1) return 'vence amanhã';
  return d <= 90 ? `vence em ${d} dias` : `vence em ${dataCurta(iso)}`;
}
// De quais lotes a venda vai sair: o que vence primeiro sai primeiro (o servidor aplica a mesma regra)
export function separar(m, lotes, n, data) {
  const saida = [];
  let falta = n;
  for (const l of estoqueDe(m, lotes, data).bons) {
    const q = Math.min(falta, l.quantidade);
    if (q > 0) saida.push({ ...l, quantidade: q });
    falta -= q;
  }
  return saida;
}

export function cartela(l) {
  return `<div class="cartela"><div class="bolhas">${'<i></i>'.repeat(10)}</div><p><span>Lote <b>${esc(l.lote || '')}</b></span><span>Validade <b>${l.validade ? esc(dataCurta(l.validade)) : ''}</b></span></p></div>`;
}

export function cupom(v) {
  return `<div class="cupom"><dl>
    <div><dt>Data</dt><dd>${esc(v.data_compra ? dataCurta(v.data_compra) : 'Escolha a data')}</dd></div>
    <div><dt>Paciente</dt><dd>${esc(v.paciente?.nome || 'Escolha o paciente')}</dd></div>
    <div><dt>Medicamento</dt><dd>${esc(v.medicamento ? [v.medicamento.nome, v.medicamento.dosagem].filter(Boolean).join(' ') : 'Escolha o medicamento')}</dd></div>
    <div><dt>Quantidade</dt><dd>${esc(v.quantidade ? unidades(v.quantidade) : 'Quantas unidades')}</dd></div>
    ${v.baixas?.length ? `<div><dt>${v.baixas.length === 1 ? 'Lote' : 'Lotes'}</dt><dd>${esc(v.baixas.map((b) => b.lote).join(', '))}</dd></div>` : ''}
  </dl></div>`;
}

export async function pedir(url, opcoes = {}) {
  let r;
  try {
    r = await fetch(url, { ...opcoes, headers: { Accept: 'application/json', ...opcoes.headers } });
  } catch {
    throw new Error('O servidor não respondeu. Confira se ele está ligado e tente de novo.');
  }
  const corpo = await r.json().catch(() => null);
  if (!r.ok) throw new Error(corpo?.erro || 'Algo deu errado no servidor.');
  return corpo;
}
export const enviar = (url, dados) => pedir(url, { method: 'POST', body: new URLSearchParams(dados) });
