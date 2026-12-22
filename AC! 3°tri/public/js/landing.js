// A rolagem conta a história: cada trecho troca o tom, a palavra e a forma dos grânulos.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { cartela, prazo } from '/js/pecas.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const q = new URLSearchParams(location.search);
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const temGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();

// ---------- a palavra gigante ocupa a largura da tela ----------
function ajustarPalavras() {
  const estreita = innerWidth < 760;
  for (const el of $$('.palavra, .fim-nome')) {
    const span = el.firstElementChild;
    el.style.fontSize = '100px';
    const porLargura = (innerWidth * (estreita ? 0.93 : 0.9)) / span.getBoundingClientRect().width * 100;
    const teto = el.classList.contains('palavra') ? innerHeight * 0.52 : Infinity;
    el.style.fontSize = `${Math.min(porLargura, teto)}px`;
  }
}

// ---------- filme ----------
const video = $('#video');
const tocar = $('#tocar');
tocar.onclick = () => { video.controls = true; tocar.hidden = true; video.play(); video.focus(); };

// ---------- vitrine dos lotes ----------
const daqui = (dias) => new Date(Date.now() + dias * 864e5).toISOString().slice(0, 10);
const vitrine = [['L2107', 18], ['L2291', 130], ['L2440', 310]].map(([lote, d]) => ({ lote, validade: daqui(d) }));
$('#lotes-vitrine').innerHTML = vitrine.map((l) => `<li>${cartela(l)}<p></p></li>`).join('');
const bolhas = $$('#lotes-vitrine .bolhas i');
const restos = $$('#lotes-vitrine > li > p');
function esvaziar(n) {
  bolhas.forEach((b, i) => b.classList.toggle('vazia', i < n));
  restos.forEach((p, i) => {
    const resta = Math.min(10, Math.max(0, (i + 1) * 10 - n));
    p.textContent = resta ? `${resta} ${resta === 1 ? 'unidade' : 'unidades'}, ${prazo(vitrine[i].validade)}` : 'Lote encerrado';
  });
}
esvaziar(calmo ? 6 : 0);

const TINTAS = ['#33081A', '#33081A', '#FFFFFF', '#F7E9EC', '#33081A'];
const pintar = (i) => document.body.style.setProperty('--tinta-cena', TINTAS[i]);

function semAnimacao() {
  document.body.classList.add('parada');
  ajustarPalavras();
}

// ---------- a montagem: só carrega quando a pessoa chega perto ----------
async function montar(alvo) {
  const secao = $('#montagem'), palco = $('.montagem-palco'), etapas = $$('#etapas li');
  await new Promise((ok) => new IntersectionObserver(([x], o) => { if (x.isIntersecting) { o.disconnect(); ok(); } }, { rootMargin: '120% 0px' }).observe(secao));
  const { criarMontagem, FIM, INICIOS } = await import('./montagem.js');
  const m = await criarMontagem($('#montagem3d'), { celular: innerWidth < 760 });
  const medir = () => m.tamanho(palco.clientWidth, palco.clientHeight);
  medir(); addEventListener('resize', medir);
  let passo = 0, mx = 0, my = 0, visivel = false;
  new IntersectionObserver(([x]) => { visivel = x.isIntersecting; }).observe(palco);
  gsap.ticker.add((t) => {
    if (!visivel || document.hidden) return;
    const c = secao.getBoundingClientRect(), curso = c.height - innerHeight;
    // o corpo da cápsula já chega enquanto a seção sobe; o conjunto pronto fica um pouco na tela
    const quer = Math.min(FIM, Math.max(0, (innerHeight * 0.35 - c.top) / (curso * 0.94 + innerHeight * 0.35)) * FIM);
    passo += (quer - passo) * 0.12; mx += (alvo.x - mx) * 0.06; my += (alvo.y - my) * 0.06;
    m.desenhar(passo, t, mx, my);
    const agora = INICIOS.findLastIndex((i) => passo >= i);
    etapas.forEach((li, i) => { li.classList.toggle('feita', i < agora); li.classList.toggle('agora', i === agora); });
  });
}

async function comecar() {
  await Promise.race([Promise.all([document.fonts.load('900 100px "Unbounded"', 'drágea'), document.fonts.load('600 50px "Onest"')]), new Promise((ok) => setTimeout(ok, 2500))]);
  ajustarPalavras();
  const canvas = $('#cena3d');
  const palco = $('#palco');
  const celular = innerWidth < 760;
  const { criarCena } = await import('./cena.js');
  const cena = await criarCena(canvas, { celular });
  const E = cena.estado;
  const medir = () => cena.tamanho(palco.clientWidth, palco.clientHeight);
  medir();

  // letras separadas para a palavra subir em onda
  $$('.palavra > span').forEach((s) => {
    for (const n of [...s.childNodes]) {
      if (n.nodeType !== 3) { n.classList.add('l'); continue; }
      n.replaceWith(...[...n.textContent].map((c) => { const l = document.createElement('span'); l.className = 'l'; l.textContent = c === ' ' ? '\u00a0' : c; return l; }));
    }
  });
  ajustarPalavras();

  const lenis = new Lenis({ lerp: 0.09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  // ---------- linha do tempo da rolagem ----------
  const PASSO = 2;
  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  const letras = (i) => $$(`.p-${i} .l`);
  const pontos = $$('.ponto');
  const visivel = [0, 0, 0, 0, 0];
  for (let i = 1; i <= 4; i++) {
    const T = i * PASSO - 1.35;
    tl.to(`.c-${i - 1}`, { autoAlpha: 0, y: -30, duration: 0.3, ease: 'power2.in' }, T);
    if (i > 1) tl.to(visivel, { [i - 1]: 0, duration: 0.15 }, T - 0.05);
    tl.to(letras(i - 1), { yPercent: -70, autoAlpha: 0, duration: 0.4, stagger: 0.025, ease: 'power2.in' }, T + 0.05);
    tl.fromTo(`.cor-${i}`, { clipPath: 'circle(0% at 50% 46%)' }, { clipPath: 'circle(125% at 50% 46%)', duration: 0.85, ease: 'power2.inOut' }, T + 0.2);
    tl.set(`.p-${i}`, { visibility: 'visible' }, T + 0.5);
    tl.fromTo(letras(i), { yPercent: 75, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.45, stagger: 0.03, ease: 'power3.out' }, T + 0.55);
    tl.fromTo(`.c-${i}`, { autoAlpha: 0, y: 34 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, T + 0.85);
    tl.to(visivel, { [i]: 1, duration: 0.2 }, T + 1.15);
  }
  const em = (i, d = 0) => i * PASSO - 1.35 + d;
  // abre
  tl.to(E, { soltos: 1, duration: 0.8, ease: 'power2.in' }, em(1, -0.1));
  tl.to('.perto', { autoAlpha: 0, scale: 1.7, duration: 0.6, ease: 'power2.in' }, em(1, 0));
  tl.to(E, { giro: 2.6, duration: 1.2, ease: 'power2.inOut' }, em(1, 0));
  tl.to(E, { abre: 1, duration: 0.7, ease: 'back.out(1.6)' }, em(1, 0.35));
  tl.to(E, { forma: 1, duration: 0.8 }, em(1, 0.45));
  // cartela
  tl.to(E, { some: 1, duration: 0.7, ease: 'power2.in' }, em(2, 0));
  tl.to(E, { cartela: 1, duration: 0.8 }, em(2, 0.2));
  tl.to(E, { forma: 2, duration: 0.95 }, em(2, 0.2));
  // batimento
  tl.to(E, { cartela: 2, duration: 0.8 }, em(3, 0.05));
  tl.to(E, { forma: 3, duration: 1 }, em(3, 0));
  // frasco
  tl.to(E, { frasco: 1, duration: 0.6, ease: 'power1.out' }, em(4, 0));
  tl.to(E, { forma: 4, duration: 1.15 }, em(4, 0.3));
  tl.to(E, { tampa: 1, duration: 0.5 }, em(4, 1.35));
  tl.to({}, { duration: 0.55 }, em(4, 1.85));

  const total = tl.duration();
  const paradas = [0, 1, 2, 3, 4].map((i) => (i ? em(i, i === 4 ? 2.05 : 1.5) : 0) / total);
  const trilho = $('.trilho');
  const topo = $('.topo');
  const historia = $('#historia');
  let ativa = true;
  const st = ScrollTrigger.create({
    trigger: historia, start: 'top top', end: 'bottom bottom', scrub: 0.7, animation: tl,
    onUpdate: (s) => trilho.style.setProperty('--cheio', `${5 + s.progress * 95}%`),
  });
  // A cor da tinta do topo e do trilho acompanha a cena que está na tela
  let tinta = 0;
  const conferirTinta = () => {
    let n = 0;
    const agora = tl.time();
    for (let i = 1; i <= 4; i++) if (agora > em(i, 0.62)) n = i;
    // depois da história o topo sai do caminho do conteúdo
    topo.classList.toggle('guardado', scrollY > historia.offsetHeight - innerHeight * 0.6);
    if (n !== tinta) pintar(tinta = n);
    palco.dataset.cena = n;
  };
  new IntersectionObserver(([x]) => { ativa = x.isIntersecting; }).observe(palco);

  const irPara = (i) => lenis.scrollTo(historia.offsetTop + paradas[i] * (historia.offsetHeight - innerHeight), { duration: 1.6 });
  document.addEventListener('click', (e) => {
    const p = e.target.closest('[data-parada]');
    if (p) { e.preventDefault(); irPara(Number(p.dataset.parada)); return; }
    const a = e.target.closest('a[href^="#"]');
    if (a) { e.preventDefault(); const alvo = $(a.getAttribute('href')); lenis.scrollTo(alvo, { duration: a.classList.contains('pular') ? 0.01 : 1.8 }); alvo.setAttribute('tabindex', '-1'); alvo.focus({ preventScroll: true }); }
  });

  // ponteiro inclina a peça
  const alvo = { x: 0, y: 0 };
  if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => { alvo.x = (e.clientX / innerWidth) * 2 - 1; alvo.y = (e.clientY / innerHeight) * 2 - 1; });

  const quadro = (t) => {
    conferirTinta();
    if (!ativa || document.hidden) return;
    E.mx += (alvo.x - E.mx) * 0.06; E.my += (alvo.y - E.my) * 0.06;
    cena.desenhar(t);
    pontos.forEach((p, n) => {
      const i = n + 1, o = visivel[i];
      p.style.opacity = o;
      if (o > 0.01) {
        const [x, y] = cena.naTela(i);
        // a etiqueta vai para o lado com espaço e nunca sai da tela
        const rot = p.lastElementChild, lw = rot.offsetWidth + 62, larg = palco.clientWidth;
        const esq = x + lw > larg - 40 && x > larg / 2;
        const passa = esq ? Math.min(0, x - lw - 20) : Math.max(0, x + lw - (larg - 20));
        p.classList.toggle('esq', esq);
        rot.style.marginLeft = esq ? '' : `${-passa}px`;
        rot.style.marginRight = esq ? `${passa}px` : '';
        p.style.transform = `translate(${x}px, ${y}px)`;
      }
    });
  };

  // ---------- entrada ----------
  if (q.has('em')) { // ?em=3.2 congela a história num momento, para conferir a cena
    st.kill(false, true); tl.seek(Number(q.get('em')), false); quadro(4); window.__cena = cena; window.__tl = tl; window.__quadro = quadro; return;
  }
  if (scrollY < innerHeight * 0.3) {
    E.entrada = 0;
    gsap.to(E, { entrada: 1, duration: 1.7, ease: 'expo.out' });
    gsap.from('.p-0', { yPercent: 40, opacity: 0, duration: 1.2, ease: 'expo.out' });
    gsap.from('.perto i', { opacity: 0, scale: 0.5, duration: 1.4, ease: 'power3.out', stagger: 0.1 });
  }
  gsap.ticker.add(quadro);

  // ---------- depois da história ----------
  const pilula = () => { const c = $('#capsula-filme'), h = c.offsetHeight, w = c.offsetWidth; const y = h * 0.3, x = w * 0.2; return `inset(${y}px ${x}px ${y}px ${x}px round ${h}px)`; };
  gsap.fromTo('#capsula-filme', { clipPath: pilula }, { clipPath: 'inset(0px 0px 0px 0px round 40px)', ease: 'none', scrollTrigger: { trigger: '#capsula-filme', start: 'top 92%', end: 'top 30%', scrub: 0.5, invalidateOnRefresh: true } });
  // os comprimidos saem do lote que vence antes; só depois o próximo começa
  ScrollTrigger.create({ trigger: '#validade', start: 'top top', end: '+=140%', pin: '.validade-palco', scrub: true, onUpdate: (s) => esvaziar(Math.round(s.progress * 1.08 * 16)) });
  ScrollTrigger.refresh();
  gsap.fromTo('#tela', { rotateY: -26, xPercent: 12 }, { rotateY: 0, xPercent: 0, ease: 'none', scrollTrigger: { trigger: '.tela', start: 'top 90%', end: 'top 15%', scrub: 0.5 } });

  montar(alvo).catch((e) => { console.error(e); $('#montagem').classList.add('quieta'); ScrollTrigger.refresh(); });

  let largura = innerWidth;
  addEventListener('resize', () => {
    medir();
    if (innerWidth !== largura) { largura = innerWidth; ajustarPalavras(); ScrollTrigger.refresh(); }
  });
}

addEventListener('resize', () => { if (document.body.classList.contains('parada')) ajustarPalavras(); });
if (calmo || !temGL || q.has('parada')) semAnimacao();
else comecar().catch((e) => { console.error(e); semAnimacao(); });
