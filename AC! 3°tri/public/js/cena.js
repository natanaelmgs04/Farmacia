// A cena 3D: cápsula, cartela e frasco (modelados no 3D Builds) e os grânulos que trocam de forma.
// Tudo é função de `estado` e do tempo, então a rolagem e o filme usam a mesma cena.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const ROSE = 0xe3b3be, CEREJA = 0xa30f36, VINHO = 0x3d0a1f, BRANCO = 0xffffff;
const mistura = THREE.MathUtils.lerp;
const limite = THREE.MathUtils.clamp;
export const macio = (x) => { const t = limite(x, 0, 1); return t * t * (3 - 2 * t); };

export function sorteio(s) { // números sempre iguais: a cena é a mesma em toda visita e em todo quadro do filme
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Estúdio de luz para os reflexos: caixas claras num quarto rosé
export function estudio(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0xd2c5c8);
  const luz = (w, h, x, y, z, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  luz(7, 3, 0, 8, 2, 5); luz(2, 9, -8, 1, 4, 4.2); luz(1.2, 8, 8, 2, 3, 3.4); luz(8, 1, 2, -7, 4, 1.4);
  const escuro = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshBasicMaterial({ color: 0x4a2733, side: THREE.DoubleSide }));
  escuro.position.set(3, -2, 9); escuro.lookAt(0, 0, 0); s.add(escuro);
  const p = new THREE.PMREMGenerator(renderer);
  const t = p.fromScene(s, 0.03).texture;
  p.dispose();
  return t;
}

export function rotuloDoFrasco() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 560;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 2048, 560);
  g.fillStyle = '#A3123A'; g.fillRect(0, 430, 2048, 78);
  for (const x of [512, 1536]) {
    g.fillStyle = '#33081A';
    g.font = '900 128px "Unbounded", sans-serif'; g.letterSpacing = '-8px';
    g.textAlign = 'center';
    g.fillText('dragea', x, 246);
    const meia = g.measureText('dragea').width / 2, antes = g.measureText('dr').width, a = g.measureText('a').width;
    g.save(); g.translate(x - meia + antes + a * 0.62, 134); g.rotate(-0.66); g.scale(0.72, 0.72);
    g.fillStyle = '#E4C4CA'; g.beginPath(); g.roundRect(-44, -18, 88, 36, 18); g.fill();
    g.fillStyle = '#A3123A'; g.beginPath(); g.roundRect(0, -18, 44, 36, [0, 18, 18, 0]); g.fill(); g.restore();
    g.letterSpacing = '0px'; g.fillStyle = '#33081A'; g.font = '600 36px "Onest", sans-serif';
    g.fillText('paciente, remédio, data e quantidade', x, 346);
    g.fillStyle = '#fff'; g.font = '700 46px "Onest", sans-serif'; g.fillText('venda registrada', x, 485);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export async function criarCena(canvas, { celular = false, dpr = Math.min(devicePixelRatio, 2), preservar = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: preservar });
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;

  const cena = new THREE.Scene();
  cena.environment = estudio(renderer);
  cena.environmentIntensity = 0.82;
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  const chave = new THREE.DirectionalLight(0xffffff, 1.5); chave.position.set(-5, 8, 9); cena.add(chave);
  const contra = new THREE.DirectionalLight(0xffe9ee, 1.1); contra.position.set(6, 3, -6); cena.add(contra);

  const { scene: modelo } = await new GLTFLoader().loadAsync('/modelos/dragea.glb');
  // A malha vem quantizada: a escala do nó fica nela, por isso cada peça entra dentro de um grupo
  const peca = (nome, material) => { const m = modelo.getObjectByName(nome); m.material = material; const g = new THREE.Group(); g.add(m); return g; };
  const brilho = (cor, extra = {}) => new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, ...extra });

  // ---------- cápsula ----------
  const capsula = new THREE.Group();
  const corpo = peca('capsule', brilho(0xfff4f6, { transparent: true, opacity: 0.34, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5 }));
  const tampa = peca('capsule_lid', brilho(CEREJA));
  corpo.children[0].renderOrder = 3;
  capsula.add(corpo, tampa);
  cena.add(capsula);

  // ---------- cartela ----------
  const cartela = peca('blister', brilho(0xe6dadd, { transparent: true, opacity: 0.42, metalness: 0.35, roughness: 0.16, depthWrite: false, envMapIntensity: 1.35 }));
  cartela.children[0].renderOrder = 3;
  cena.add(cartela);

  // ---------- frasco ----------
  const frasco = new THREE.Group();
  frasco.add(peca('bottle', brilho(BRANCO, { roughness: 0.32 })));
  const tampaFrasco = peca('lid', brilho(CEREJA, { roughness: 0.34 }));
  frasco.add(tampaFrasco);
  const rotulo = new THREE.Mesh(new THREE.CylinderGeometry(25.75, 25.75, 43, 96, 1, true), new THREE.MeshPhysicalMaterial({ map: rotuloDoFrasco(), roughness: 0.55, clearcoat: 0.12 }));
  rotulo.position.y = 30.5; rotulo.rotation.y = -Math.PI / 2;
  frasco.add(rotulo);
  cena.add(frasco);

  // ---------- comprimidos soltos da abertura ----------
  const soltos = new THREE.Group();
  const perfil = [[0, 0.17], [0.4, 0.15], [0.5, 0.1], [0.54, 0.02], [0.54, -0.02], [0.5, -0.1], [0.4, -0.15], [0, -0.17]].map(([x, y]) => new THREE.Vector2(x, y));
  const geoComprimido = new THREE.LatheGeometry(new THREE.SplineCurve(perfil).getPoints(28), 48);
  const geoMeia = new THREE.CapsuleGeometry(0.24, 0.5, 12, 28);
  const lista = [
    // x, y, z, tamanho, tipo, cor
    [-5.9, 2.5, -1.5, 1.15, 0, BRANCO], [5.6, 2.9, -2.5, 1.2, 1, CEREJA], [-0.5, -3.75, 1.2, 0.9, 1, VINHO], [4.4, -2.3, 2.2, 1, 0, BRANCO],
    [6.9, -0.6, -1, 0.95, 1, BRANCO], [-7.2, -0.7, -2, 1.05, 0, CEREJA], [1.9, 3.4, 0.6, 0.72, 0, BRANCO], [-1.9, 3.5, -2.2, 0.8, 1, ROSE], [2.4, -3.5, -2, 0.85, 0, CEREJA],
  ].map(([x, y, z, s, tipo, cor], i) => {
    const m = new THREE.Mesh(tipo ? geoMeia : geoComprimido, brilho(cor));
    m.scale.setScalar(s); m.userData = { x, y, z, i }; soltos.add(m); return m;
  });
  cena.add(soltos);

  // ---------- grânulos ----------
  const N = celular ? 620 : 980;
  const r = sorteio(77);
  const graos = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 14), new THREE.MeshPhysicalMaterial({ roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.15 }), N);
  graos.frustumCulled = false; graos.renderOrder = 1;
  const paleta = [BRANCO, BRANCO, BRANCO, ROSE, ROSE, CEREJA, CEREJA, VINHO].map((c) => new THREE.Color(c));
  const formas = [0, 1, 2, 3, 4].map(() => new Float32Array(N * 3));
  const [emCapsula, estouro, comprimidos, , noFrasco] = formas;
  const acaso = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    graos.setColorAt(i, paleta[Math.floor(r() * paleta.length)]);
    for (let k = 0; k < 4; k++) acaso[i * 4 + k] = r();
    let a = r() * Math.PI * 2, q = Math.sqrt(r());
    // dentro do corpo da cápsula (mm)
    const y = -19.2 + r() * 13.5;
    const raio = (y < -16.4 ? Math.sqrt(Math.max(0, 1 - ((-16.4 - y) / 3.5) ** 2)) : 1) * 3.45 * q;
    emCapsula.set([Math.cos(a) * raio, y, Math.sin(a) * raio], i * 3);
    // estouro: casca em volta da cápsula aberta (mundo)
    const u = r() * 2 - 1, f = r() * Math.PI * 2, d = 1.5 + 7.6 * r() ** 0.7, w = Math.sqrt(1 - u * u);
    estouro.set([Math.cos(f) * w * d * 1.35, u * d * 0.82, Math.sin(f) * w * d], i * 3);
    // dez comprimidos (mm na cartela)
    a = r() * Math.PI * 2; q = Math.sqrt(r());
    const col = (i % 10) % 5, lin = Math.floor((i % 10) / 5);
    comprimidos.set([(col - 2) * 18 + Math.cos(a) * q * 4.9, 1.2 + r() * 3.3, (lin - 0.5) * 18 + Math.sin(a) * q * 4.9], i * 3);
    // fundo do frasco (mm)
    a = r() * Math.PI * 2; q = Math.sqrt(r()) * 20;
    noFrasco.set([Math.cos(a) * q, 6 + r() * 34, Math.sin(a) * q], i * 3);
  }
  cena.add(graos);

  // Batimento: uma volta por unidade
  const batida = (x) => {
    const t = x - Math.floor(x), g = (c, l, h) => h * Math.exp(-(((t - c) / l) ** 2));
    return g(0.2, 0.035, 0.32) - g(0.335, 0.012, 0.45) + g(0.37, 0.014, 2.6) - g(0.41, 0.015, 0.95) + g(0.62, 0.05, 0.55);
  };

  const estado = {
    entrada: 1, // 0 fora da tela, 1 no lugar
    abre: 0, some: 0, forma: 0, soltos: 0, cartela: 0, frasco: 0, tampa: 0, perto: 0, mx: 0, my: 0, giro: 0, dx: 0,
  };
  let W = 1, H = 1, k = 1, alturaVista = 9.2, sobe = 0;
  function tamanho(w, h) {
    W = w; H = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const dist = 20;
    camera.position.set(0, 0, dist);
    alturaVista = 2 * dist * Math.tan(THREE.MathUtils.degToRad(13));
    const largura = alturaVista * camera.aspect;
    k = limite(largura / 13, 0.42, 1);
    sobe = camera.aspect < 0.8 ? 1.25 : 0.35;
    camera.updateProjectionMatrix();
  }

  const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), de = new THREE.Vector3(), ate = new THREE.Vector3(), boca = new THREE.Vector3(), quat = new THREE.Quaternion(), esc3 = new THREE.Vector3();
  const TAM = [0.082, 0.115, 0.088, 0.088, 0.09];
  const marcas = [null, new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  const fase = () => (camera.aspect < 0.8 ? 0.42 : -0.13); // no celular o batimento fica no meio da tela

  function lugar(f, i, t, alvo) {
    const o = formas[f];
    alvo.set(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]);
    if (f === 0) return alvo.applyMatrix4(corpo.matrixWorld);
    if (f === 2) return alvo.applyMatrix4(cartela.matrixWorld);
    if (f === 4) return alvo.applyMatrix4(frasco.matrixWorld);
    if (f === 1) {
      const g = t * 0.1, c = Math.cos(g), s = Math.sin(g), x = alvo.x, z = alvo.z;
      alvo.set((x * c - z * s) * k, (alvo.y + Math.sin(t * 0.7 + i) * 0.09) * k + sobe, (x * s + z * c) * k);
      // abre espaço para o texto, que fica embaixo à direita
      if (camera.aspect > 0.8) alvo.y = mistura(alvo.y, Math.abs(alvo.y - 0.2) * 0.85 - 0.1, macio((alvo.x + 0.4) / 2));
      if (camera.aspect > 0.8 && alvo.y > 3) alvo.y = 3 - (alvo.y - 3) * 0.6; // e para o menu, em cima
      return alvo;
    }
    const largura = alturaVista * camera.aspect * 1.12;
    const u = i / N, x = (u - 0.5) * largura, escala = Math.max(k, 0.6);
    const a = acaso[i * 4] * 6.283, q = acaso[i * 4 + 1] * 0.11 * escala;
    const onda = batida(x / (7.4 * escala) + fase() + 10);
    return alvo.set(x + Math.cos(a) * q, onda * escala * 0.92 + sobe - 0.5 + Math.sin(a) * q, Math.sin(a * 3) * q + 0.4);
  }

  function desenhar(t) {
    const e = estado, px = e.mx, py = e.my;
    // cápsula
    const chega = 1 - e.entrada;
    capsula.visible = e.some < 0.999;
    const s = 0.235 * k * (1 - e.abre * 0.17);
    capsula.scale.setScalar(s);
    capsula.rotation.set(0.22 + py * 0.16 + Math.sin(t * 0.55) * 0.04, 0.35 + px * 0.3 + t * 0.12 + chega * 5 + e.giro, -0.62 + Math.sin(t * 0.4) * 0.05 + chega * 2.2 + e.abre * 0.32, 'ZXY');
    v.set(0, 7.7 * s, 0).applyEuler(capsula.rotation);
    capsula.position.set(v.x + px * 0.18 + e.dx, v.y + sobe + Math.sin(t * 0.8) * 0.09 + chega * 8 - e.abre * 0.85 * k, 0);
    corpo.position.y = -e.abre * 6 - e.some * 44;
    tampa.position.y = -7 + e.abre * 11.5 + e.some * 44;
    tampa.rotation.y = e.abre * 1.4;

    // comprimidos da abertura
    soltos.visible = e.soltos < 0.999;
    if (soltos.visible) lista.forEach((m) => {
      const { x, y, z, i } = m.userData, fora = 1 + e.soltos * 2.4 + chega * 1.6 * (1 - e.perto);
      const lx = celular ? 0.44 : Math.min(1, k + 0.02);
      m.position.set(x * lx * fora + px * (0.2 + (z + 3) * 0.09), (y * (celular ? 0.8 : 1) + Math.sin(t * 0.7 + i * 1.7) * 0.14) * fora + (celular ? 1.7 : sobe) - py * 0.15, z + e.soltos * 9);
      m.scale.setScalar(([1.15, 1.2, 0.9, 1, 0.95, 1.05, 0.72, 0.8, 0.85][i]) * (celular ? 0.62 : 1));
      m.rotation.set(1.1 + i + t * 0.16, i * 2.1 + t * 0.11, i * 1.3 + e.soltos * 3);
    });

    // cartela
    cartela.visible = e.cartela > 0.001 && e.cartela < 1.999;
    const ent = macio(e.cartela), sai = macio(e.cartela - 1);
    cartela.scale.setScalar(0.088 * (camera.aspect < 0.8 ? 0.53 : Math.max(k, 0.6)));
    cartela.rotation.set(1.18 + py * 0.14 - (1 - ent) * 1.5 + sai * 1.2, 0, 0.26 + px * 0.16 + Math.sin(t * 0.5) * 0.03 - (1 - ent) * 0.5, 'XYZ');
    cartela.rotation.z *= -1;
    cartela.position.set(px * 0.2, sobe + Math.sin(t * 0.7) * 0.07 - (1 - ent) * 8 + sai * 9, 0);

    // frasco
    frasco.visible = e.frasco > 0.001;
    const fz = macio(e.frasco), fs = 0.069 * (camera.aspect < 0.8 ? 0.54 : Math.max(k, 0.72));
    frasco.scale.setScalar(fs);
    frasco.rotation.set(0.14 + py * 0.08, px * 0.25 + (1 - fz) * 2.4 + Math.sin(t * 0.35) * 0.16, -0.06);
    frasco.position.set(e.dx, sobe - 45 * fs - (1 - fz) * 9 + Math.sin(t * 0.6) * 0.05, 0);
    const fecha = macio(e.tampa);
    tampaFrasco.position.y = 73.4 + (1 - fecha) * 62;
    tampaFrasco.rotation.set((1 - fecha) * 0.5, -(1 - fecha) * 7, (1 - fecha) * 0.3);

    cena.updateMatrixWorld(true);

    // grânulos: cada um viaja num ritmo próprio entre a forma atual e a próxima
    const f0 = Math.min(3, Math.floor(e.forma)), p = e.forma - f0;
    boca.set(0, 104, 0).applyMatrix4(frasco.matrixWorld);
    let vistos = 0;
    for (let i = 0; i < N; i++) {
      const atraso = f0 === 3 ? (i / N) * 0.62 : acaso[i * 4 + 2] * 0.45;
      const u = limite((p * (1 + (f0 === 3 ? 0.62 : 0.45)) - atraso), 0, 1);
      lugar(f0, i, t, de);
      let tam = TAM[f0];
      if (u > 0) {
        lugar(f0 + 1, i, t, ate);
        if (f0 === 3) { // despeja: vai até a boca e cai lá dentro
          const a = macio(u / 0.62), b = limite((u - 0.62) / 0.38, 0, 1);
          v.copy(boca); v.x += (acaso[i * 4] - 0.5) * 0.5 * k; v.z += (acaso[i * 4 + 1] - 0.5) * 0.5 * k;
          de.lerp(v, a); de.y += Math.sin(a * Math.PI) * (0.5 + acaso[i * 4 + 3] * 1.1) * k;
          if (b > 0) de.lerp(ate, b * b);
        } else {
          const a = f0 === 0 ? 1 - (1 - u) ** 3 : macio(u);
          de.lerp(ate, a);
          if (f0 > 0) { de.z += Math.sin(a * Math.PI) * (acaso[i * 4 + 3] - 0.3) * 4; de.y += Math.sin(a * Math.PI) * (acaso[i * 4] - 0.5) * 2.4; }
        }
        tam = mistura(TAM[f0], TAM[f0 + 1], macio(u));
      }
      let forca = 0.78 + acaso[i * 4 + 3] * 0.44;
      // no estouro, parte dos grânulos encolhe para a palavra continuar legível
      if (acaso[i * 4 + 1] > 0.55) forca *= 1 - 0.68 * (f0 === 0 ? macio(p) : f0 === 1 ? 1 - macio(p) : 0);
      const peso = f0 === 2 ? macio(p) : f0 === 3 ? 1 - macio(p * 2) : 0;
      if (peso > 0) { // o pulso corre pela linha
        const d = ((i / N - t * 0.3) % 1 + 1) % 1;
        forca *= 1 + peso * 0.95 * Math.exp(-(((d - 0.5) / 0.055) ** 2));
      }
      esc3.setScalar(tam * forca * (f0 === 0 && p === 0 ? k : Math.max(k, 0.55)));
      graos.setMatrixAt(vistos++, m4.compose(de, quat, esc3));
    }
    graos.instanceMatrix.needsUpdate = true;
    renderer.render(cena, camera);

    // onde ficam os pontos que marcam a peça
    marcas[1].set(3, 4, 3).applyMatrix4(tampa.matrixWorld);
    marcas[2].set(18, 5, -9).applyMatrix4(cartela.matrixWorld);
    const escala = Math.max(k, 0.6);
    marcas[3].set((0.37 - fase() - (camera.aspect < 0.8 ? 0 : 1)) * 7.4 * escala, 2.35 * escala + sobe - 0.5, 0.4);
    marcas[4].set(22, 50, 14).applyMatrix4(frasco.matrixWorld);
  }

  function naTela(i) {
    v.copy(marcas[i]).project(camera);
    return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H];
  }
  return { estado, desenhar, tamanho, naTela, renderer, camera, cena };
}
