// A montagem: as peças do 3D Builds, em milímetros, encaixadas uma a uma pela rolagem.
// `passo` vai de 0 a FIM; tudo na cena é função dele, então dá para rolar para trás.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { estudio, rotuloDoFrasco, sorteio, macio, ROSE, CEREJA, VINHO, BRANCO } from './cena.js';

export const FIM = 6.8;
export const INICIOS = [0, 0.7, 1.9, 3.1, 4.4]; // quando cada etapa da lista começa
const entre = (p, a, b) => THREE.MathUtils.clamp((p - a) / (b - a), 0, 1);
const mistura = THREE.MathUtils.lerp;
const pousa = (x) => 1 - (1 - x) ** 3;

// passo, alvo x y z (mm), altura e largura que precisam caber (mm), volta e elevação da câmera (graus)
const VISTAS = [
  [0, -36, 25, 46, 62, 26, -24, 7], [1.8, -36, 25, 46, 52, 26, 4, 9], [2.8, -36, 23, 46, 48, 28, 24, 11],
  [3.5, 58, 5, 42, 112, 118, 14, 42], [4.3, 58, 4, 42, 104, 116, -4, 36],
  [5, 0, 48, 0, 158, 90, -16, 10], [6, 0, 46, 0, 150, 90, 6, 14], [FIM, 31, 38, 20, 172, 208, 12, 17],
];

export async function criarMontagem(canvas, { celular = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const cena = new THREE.Scene();
  cena.environment = estudio(renderer);
  cena.environmentIntensity = 0.82;
  const camera = new THREE.PerspectiveCamera(26, 1, 5, 3000);
  const chave = new THREE.DirectionalLight(0xffffff, 1.6);
  chave.position.set(-90, 210, 130); chave.castShadow = true;
  Object.assign(chave.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 10, far: 480 });
  chave.shadow.mapSize.set(2048, 2048); chave.shadow.radius = 5; chave.shadow.bias = -0.0006; chave.shadow.normalBias = 0.3;
  cena.add(chave);

  const { scene: modelo } = await new GLTFLoader().loadAsync('/modelos/dragea.glb');
  const peca = (nome, material, sombra = true) => {
    const m = modelo.getObjectByName(nome), g = new THREE.Group();
    m.material = material; m.castShadow = sombra; m.receiveShadow = sombra; g.add(m);
    return g;
  };
  const brilho = (cor, extra = {}) => new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.08, ...extra });
  const vidro = (cor, opacity) => brilho(cor, { transparent: true, opacity, roughness: 0.08, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5 });

  const chao = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.ShadowMaterial({ color: VINHO, opacity: 0.2 }));
  chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true;
  cena.add(chao);

  // ---------- cápsula ----------
  const capsula = new THREE.Group();
  const corpo = peca('capsule', vidro(0xfff4f6, 0.4), false);
  corpo.children[0].renderOrder = 3;
  const tampa = peca('capsule_lid', brilho(CEREJA));
  const N = celular ? 260 : 380, r = sorteio(31);
  const graos = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), brilho(BRANCO), N);
  graos.frustumCulled = false; graos.castShadow = true;
  const cores = [BRANCO, BRANCO, ROSE, ROSE, CEREJA, VINHO].map((c) => new THREE.Color(c));
  const destino = [...Array(N)].map(() => {
    const y = -19 + r() * 13.2, a = r() * 6.283;
    const raio = (y < -16.2 ? Math.sqrt(Math.max(0, 1 - ((-16.2 - y) / 3.5) ** 2)) : 1) * 3.05 * Math.sqrt(r());
    return { y, x: Math.cos(a) * raio, z: Math.sin(a) * raio, t: 0.52 + r() * 0.22, dx: r() - 0.5, dz: r() - 0.5 };
  }).sort((a, b) => a.y - b.y); // o fundo enche primeiro
  destino.forEach((_, i) => graos.setColorAt(i, cores[Math.floor(r() * cores.length)]));
  capsula.add(corpo, tampa, graos);
  cena.add(capsula);
  const DEITADA = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.94, 0, -0.34).normalize());
  const EM_PE = new THREE.Quaternion();

  // ---------- cartela ----------
  const cartela = new THREE.Group();
  cartela.position.set(58, 0, 42); cartela.rotation.y = Math.atan2(0.34, 0.94);
  const plastico = peca('blister', vidro(0xe9dde0, 0.46), false);
  plastico.children[0].material.metalness = 0.3; plastico.children[0].renderOrder = 3; plastico.children[0].castShadow = true;
  const perfil = [[0, 2], [3, 1.8], [4.4, 1.1], [4.8, 0], [4.4, -1.1], [3, -1.8], [0, -2]].map(([x, y]) => new THREE.Vector2(x, y));
  const geo = new THREE.LatheGeometry(new THREE.SplineCurve(perfil).getPoints(28), 48);
  const comprimidos = [...Array(10)].map((_, i) => {
    const m = new THREE.Mesh(geo, brilho(CEREJA));
    m.castShadow = true; m.position.set((i % 5 - 2) * 18, 0, (Math.floor(i / 5) - 0.5) * 18);
    cartela.add(m); return m;
  });
  cartela.add(plastico);
  cena.add(cartela);

  // ---------- frasco ----------
  const frasco = new THREE.Group();
  frasco.add(peca('bottle', brilho(BRANCO, { roughness: 0.32 })));
  const rosca = peca('lid', brilho(CEREJA, { roughness: 0.34 }));
  const rotulo = new THREE.Mesh(new THREE.CylinderGeometry(25.75, 25.75, 43, 96, 1, true), new THREE.MeshPhysicalMaterial({ map: rotuloDoFrasco(), roughness: 0.55, clearcoat: 0.12 }));
  rotulo.position.y = 30.5; rotulo.rotation.y = -Math.PI / 2; rotulo.receiveShadow = true;
  frasco.add(rosca, rotulo);
  cena.add(frasco);

  let largo = true, W = 1, H = 1;
  function tamanho(w, h) {
    W = w; H = h; largo = w / h > 0.9;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // o texto fica à esquerda (ou embaixo, no celular): a peça vai para o lado livre
    camera.setViewOffset(w, h, largo ? -w * 0.17 : 0, 0, w, h);
  }

  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), pos = new THREE.Vector3(), esc = new THREE.Vector3(), vista = Array(7).fill(0);
  function desenhar(p, t, mx = 0, my = 0) {
    // cápsula: corpo desce, enche, fecha, sai de cena e volta deitada ao lado do frasco
    const chega = pousa(entre(p, 0, 0.6)), sai = macio(entre(p, 2.75, 3.3)), deita = macio(entre(p, 4.5, 5.1));
    capsula.position.set(-36, mistura(33 + Math.sin(t * 0.9) * 0.5 + sai * 110, 4.55, deita) + (1 - chega) * 46, 46);
    capsula.quaternion.slerpQuaternions(EM_PE, DEITADA, deita);
    capsula.visible = sai < 1 || deita > 0;
    const fecha = entre(p, 1.9, 2.7);
    tampa.visible = p > 1.85;
    tampa.position.y = -7 + (1 - pousa(fecha)) * 40;
    tampa.rotation.y = (1 - pousa(fecha)) * 6;
    let n = 0;
    destino.forEach((g, i) => {
      const u = entre(p, 0.7 + (i / N) * 0.85, 0.7 + (i / N) * 0.85 + g.t * 0.6);
      if (u <= 0) return;
      const cai = u * u, solto = 1 - macio(entre(u, 0.35, 0.8)); // junta antes de passar pela boca
      pos.set(g.x + g.dx * 9 * solto, mistura(34, g.y, cai), g.z + g.dz * 9 * solto);
      graos.setMatrixAt(n, m4.compose(pos, q0, esc.setScalar(0.62 * Math.min(1, u * 8))));
      n++;
    });
    graos.count = n; graos.instanceMatrix.needsUpdate = true;

    // cartela: dez comprimidos caem no lugar e o plástico desce por cima
    cartela.visible = p > 3.05;
    comprimidos.forEach((m, i) => {
      const u = entre(p, 3.1 + i * 0.055, 3.45 + i * 0.055), quica = u < 0.75 ? 1 - (u / 0.75) ** 2 : Math.sin((u - 0.75) * 4 * Math.PI) * 0.05;
      m.visible = u > 0;
      m.position.y = 2.8 + quica * 60; m.rotation.x = (1 - Math.min(1, u / 0.75)) * 5;
    });
    const cobre = pousa(entre(p, 3.9, 4.35));
    plastico.visible = p > 3.88;
    plastico.position.y = (1 - cobre) * 55; plastico.rotation.z = (1 - cobre) * 0.35;

    // frasco: desce, recebe o rótulo e a tampa de rosca
    frasco.visible = p > 4.4;
    frasco.position.y = (1 - pousa(entre(p, 4.4, 5))) * 150;
    const enrola = macio(entre(p, 5, 5.55));
    rotulo.visible = enrola > 0;
    rotulo.geometry.setDrawRange(0, Math.round(enrola * 96) * 6);
    frasco.rotation.y = (1 - macio(entre(p, 5, 6))) * -2.6;
    const enrosca = entre(p, 5.45, 6.15);
    rosca.visible = p > 5.42;
    rosca.position.y = 73.4 + (1 - pousa(enrosca)) * 60; rosca.rotation.y = (1 - pousa(enrosca)) * 9;

    // câmera
    let i = 0;
    while (i < VISTAS.length - 2 && p > VISTAS[i + 1][0]) i++;
    const f = macio(entre(p, VISTAS[i][0], VISTAS[i + 1][0]));
    for (let k = 0; k < 7; k++) vista[k] = mistura(VISTAS[i][k + 1], VISTAS[i + 1][k + 1], f);
    const [x, y, z, alto, larg, volta, sobe] = vista;
    const cabe = largo ? Math.max(alto, larg / (camera.aspect * 0.62)) : Math.max(alto * 1.4, larg / (camera.aspect * 0.94));
    const d = cabe / (2 * Math.tan(THREE.MathUtils.degToRad(13)));
    const a = THREE.MathUtils.degToRad(volta + mx * 7 + Math.sin(t * 0.3) * 2), e = THREE.MathUtils.degToRad(sobe + my * 3);
    camera.position.set(x + Math.sin(a) * Math.cos(e) * d, y + Math.sin(e) * d, z + Math.cos(a) * Math.cos(e) * d);
    camera.lookAt(x, y, z);
    renderer.render(cena, camera);
  }
  return { desenhar, tamanho };
}
