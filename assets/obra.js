/* A capela da Sophia
   Cada etapa da obra é uma brincadeira curta, feita no próprio desenho.

   Onde mexer:
   - textos das etapas ........ lista ETAPAS
   - mensagem do final ........ função telaFinal()
   - cores da parede e vidro .. PAREDES e VIDROS
   Para ver uma etapa direto: index.html#etapa=4   Para ver o final: index.html#fim */
(() => {
'use strict';

/* ================= utilidades ================= */
const $ = (q, r = document) => r.querySelector(q);
const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const NS = 'http://www.w3.org/2000/svg';
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const larga = matchMedia('(min-width:860px), (orientation:landscape) and (max-height:520px)');   // prancha ao lado do desenho
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const sorteia = l => l[Math.floor(Math.random() * l.length)];
const suave = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const espera = ms => new Promise(ok => setTimeout(ok, ms));
const PARTES = 7;
const DEDO = matchMedia('(pointer: coarse)').matches ? 'o dedo' : 'o mouse';

function s(tag, attrs = {}, pai) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) k === 'texto' ? e.textContent = attrs[k] : e.setAttribute(k, attrs[k]);
  if (pai) pai.appendChild(e);
  return e;
}
// apaga e, passada a transição, tira do desenho: o que não aparece não gasta bateria
function opac(q, v) {
  const e = typeof q === 'string' ? $(q) : q; clearTimeout(e.sumico);
  if (v === 0) { e.style.opacity = 0; e.sumico = setTimeout(() => { e.style.display = 'none'; }, calmo ? 0 : 1300); return; }
  if (e.style.display === 'none') { e.style.display = ''; e.getBoundingClientRect(); }
  e.style.opacity = v;
}
const treme = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (_) {} };

const corpo = document.body, cena = $('#cena'), svg = $('#mundo'), prancha = $('#prancha'), quadro = $('#quadro');

/* ================= memória (só no aparelho dela) ================= */
const CHAVE = 'capela-da-sophia';
const nova = () => ({ feitas: 0, assinatura: null, cor: 0, vitral: Array(18).fill(null), prumo: 0, quando: null });
let obra = nova();
try { Object.assign(obra, JSON.parse(localStorage.getItem(CHAVE) || '{}')); } catch (_) {}
const salva = () => { try { localStorage.setItem(CHAVE, JSON.stringify(obra)); } catch (_) {} };

/* ================= som (tudo sintetizado, sem arquivos) ================= */
const som = (() => {
  let ctx, saida, eco, mudo = false, filaAte = 0;
  function abre() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      saida = ctx.createGain(); saida.gain.value = mudo ? 0 : .55;
      const comp = ctx.createDynamicsCompressor(); saida.connect(comp); comp.connect(ctx.destination);
      // eco de capela: ruído que some aos poucos
      const n = ctx.sampleRate * 2.2, buf = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
      const conv = ctx.createConvolver(); conv.buffer = buf;
      eco = ctx.createGain(); eco.gain.value = .22; eco.connect(conv); conv.connect(saida);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return ctx;
  }
  function tom(f, { d = .5, v = .2, tipo = 'sine', em = 0, ate, molhado = true } = {}) {
    if (!abre()) return;
    const t = ctx.currentTime + em, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t);
    if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(saida); if (molhado) g.connect(eco);
    o.start(t); o.stop(t + d + .05);
  }
  function ruido({ d = .2, f = 800, q = .8, v = .3, em = 0, tipo = 'lowpass' } = {}) {
    if (!abre()) return;
    const t = ctx.currentTime + em, n = Math.ceil(ctx.sampleRate * d), b = ctx.createBuffer(1, n, ctx.sampleRate), dd = b.getChannelData(0);
    for (let i = 0; i < n; i++) dd[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = b; fl.type = tipo; fl.frequency.value = f; fl.Q.value = q; g.gain.value = v;
    src.connect(fl); fl.connect(g); g.connect(saida); src.start(t);
  }
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  const caixinha = (n, em = 0, v = .2) => { const f = midi(n); tom(f, { d: 1.3, v, em }); tom(f * 2, { d: .7, v: v * .35, em }); tom(f * 4.02, { d: .25, v: v * .14, em }); };
  const sino = (f = 523, v = .2, em = 0) => [[.5, 1, 4], [1, .9, 3], [1.19, .5, 2.2], [1.5, .35, 1.8], [2, .45, 1.6], [2.74, .22, 1], [3.76, .12, .6]].forEach(([m, a, d]) => tom(f * m, { d, v: v * a, em }));
  const pronto = () => !!ctx && ctx.state === 'running';
  // sai do app ou bloqueia a tela: para a música; volta quando ela voltar
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume().catch(() => {}); });
  return {
    abre, pronto, tom, ruido, caixinha, sino,
    baque: () => { tom(120, { d: .22, v: .5, ate: 45, molhado: false }); ruido({ d: .16, f: 420, v: .35 }); },
    estaca: () => { tom(700, { d: .08, v: .22, tipo: 'triangle', ate: 320 }); ruido({ d: .05, f: 2600, v: .12 }); },
    nao: () => tom(190, { d: .22, v: .2, tipo: 'triangle', ate: 130, molhado: false }),
    // toca uma nota respeitando o ritmo, mesmo que o dedo passe rápido
    naFila(n, dur) { if (!abre()) return; const t = Math.max(ctx.currentTime, filaAte); caixinha(n, t - ctx.currentTime, .2); filaAte = t + dur; },
    muda() { mudo = !mudo; if (abre()) saida.gain.setTargetAtTime(mudo ? 0 : .55, ctx.currentTime, .02); return mudo; }
  };
})();

/* «Les anges dans nos campagnes», cântico tradicional francês.
   As 28 telhas tocam os dois versos; o refrão (Gloria) toca quando a imagem aparece. */
const VERSO = [[69, 1], [69, 1], [69, 1], [72, 1], [72, 1.5], [70, .5], [69, 2], [69, 1], [67, 1], [69, 1], [72, 1], [69, 1.5], [67, .5], [65, 2]];
const CANTICO = [...VERSO, ...VERSO];
const GLORIA = [[72, 2], [74, .5], [72, .5], [70, .5], [69, .5], [70, 2], [72, .5], [70, .5], [69, .5], [67, .5], [69, 2], [70, .5], [69, .5], [67, .5], [65, .5], [67, 1.5], [60, .5], [60, 2], [65, 1], [67, 1], [69, 1], [70, 1]];
const BAIXO = [[53, 4], [55, 4], [53, 4], [48, 4], [53, 4]];
function tocaGloria() {
  const b = .42; let t = .1;
  for (const fim of [[[69, 2], [67, 2]], [[69, 2], [67, 2], [65, 4]]]) {
    let g = t; for (const [n, d] of BAIXO) { som.caixinha(n, g, .13); som.caixinha(n + 7, g + b, .06); g += d * b; }
    som.caixinha(48, g, .13);
    for (const [n, d] of [...GLORIA, ...fim]) { som.caixinha(n, t, .2); som.caixinha(n + 12, t, .05); t += d * b; }
  }
  som.sino(349, .12, t - 4 * b);
}

$('#btnSom').onclick = e => e.currentTarget.setAttribute('aria-pressed', String(!som.muda()));
// o navegador só libera som num gesto completo: no celular, é quando o dedo solta
for (const g of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(g, function libera() { som.pronto() ? removeEventListener(g, libera, true) : som.abre(); }, { capture: true, passive: true });

function falaFrances(t) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(t), v = speechSynthesis.getVoices().find(v => /^fr/i.test(v.lang));
  u.lang = 'fr-FR'; u.rate = .85; if (v) u.voice = v;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

/* ================= animação e escuta, presas à etapa atual ================= */
let ctl = new AbortController();
const limpa = () => { ctl.abort(); ctl = new AbortController(); };
const ouve = (alvo, tipos, fn, opc) => tipos.split(' ').forEach(t => alvo.addEventListener(t, fn, { signal: ctl.signal, ...opc }));
// responde no encostar do dedo: logo depois de um arrasto o navegador pode engolir o "click".
// O click continua valendo para teclado e leitor de tela (detail 0).
function aoTocar(alvo, fn) { ouve(alvo, 'pointerdown', e => { if (!e.button) fn(e); }); ouve(alvo, 'click', e => { if (!e.detail) fn(e); }); }
function laco(fn) {
  const sig = ctl.signal; let antes = performance.now();
  requestAnimationFrame(function f(t) { if (sig.aborted) return; const dt = Math.min(.05, (t - antes) / 1000); antes = t; if (fn(dt, t / 1000) !== false) requestAnimationFrame(f); });
}
function anima(ms, passo, curva = suave) {
  const sig = ctl.signal;
  return new Promise(ok => {
    if (calmo || ms <= 0) { passo(1); return ok(true); }
    const t0 = performance.now();
    requestAnimationFrame(function f(t) {
      if (sig.aborted) return;          // etapa trocada: montar() já deixou tudo no lugar
      const k = lim((t - t0) / ms, 0, 1); passo(curva(k)); k < 1 ? requestAnimationFrame(f) : ok(true);
    });
  });
}
// espera que morre junto com a etapa
const pausa = ms => { const sig = ctl.signal; return new Promise(ok => setTimeout(() => sig.aborted || ok(), ms)); };

/* ================= câmera =================
   O desenho ocupa a tela inteira; a câmera enquadra a parte que sobra fora da prancha. */
const alvo = { x: 200, y: 207, w: 300, h: 404 };
const cam = { ...alvo, t: 60, b: 300, r: 0 };
let camDe, camPara, camT0 = 0, camDur = 0, camViva = false;
function margens() {
  const abertura = corpo.classList.contains('abertura');
  const t = abertura ? $('#titulo').getBoundingClientRect().bottom + 6 : $('.topo').getBoundingClientRect().bottom + 8;
  if (larga.matches) return { t, b: innerHeight > 520 ? 24 : 8, r: innerWidth - prancha.getBoundingClientRect().left + 12 };
  if (corpo.classList.contains('fim')) return { t, b: innerHeight * .38, r: 0 };
  return { t, b: prancha.getBoundingClientRect().height, r: 0 };
}
function enquadra() {
  const W = cena.clientWidth, H = cena.clientHeight, uw = Math.max(60, W - cam.r), uh = Math.max(60, H - cam.t - cam.b);
  const e = Math.min(uw / cam.w, uh / cam.h);
  svg.setAttribute('viewBox', `${cam.x - uw / 2 / e} ${cam.y - (cam.t + uh / 2) / e} ${W / e} ${H / e}`);
}
function moveCam(ms) {
  const agora = performance.now();
  ms = calmo ? 0 : Math.max(ms, camViva ? camT0 + camDur - agora : 0);
  camDe = { ...cam }; camPara = { ...alvo, ...margens() }; camT0 = agora; camDur = ms;
  if (ms <= 0) { Object.assign(cam, camPara); camViva = false; return enquadra(); }
  if (camViva) return;
  camViva = true;
  requestAnimationFrame(function f(t) {
    if (!camViva) return;
    const k = lim((t - camT0) / camDur, 0, 1), q = suave(k);
    for (const p in camPara) cam[p] = (p === 'w' || p === 'h') ? camDe[p] * Math.pow(camPara[p] / camDe[p], q) : camDe[p] + (camPara[p] - camDe[p]) * q;
    enquadra();
    k < 1 ? requestAnimationFrame(f) : camViva = false;
  });
}
const vai = (x, y, w, h, ms = 1300) => { Object.assign(alvo, { x, y, w, h }); moveCam(ms); };
// planta baixa e interior ficam longe da capela; só entra no desenho o lugar onde a câmera está
function mundos(x) { $('#planta').style.display = x < -1000 ? '' : 'none'; $('#interior').style.display = x > 1500 ? '' : 'none'; }
async function corta(x, y, w, h) {       // troca de lugar sem atravessar o mapa
  svg.style.transition = 'opacity .25s'; svg.style.opacity = 0;
  await espera(calmo ? 0 : 260);
  mundos(x); Object.assign(alvo, { x, y, w, h }); camViva = false; Object.assign(cam, alvo, margens()); enquadra();
  svg.style.opacity = 1;
}
new ResizeObserver(() => moveCam(380)).observe(prancha);
addEventListener('resize', () => { camViva = false; moveCam(0); tamanhoFx(); });

function ponto(e) { return new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); }
function naTela(x, y) { return new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()); }

/* ================= partículas ================= */
const fx = $('#fx'), g2 = fx.getContext('2d');
let graos = [], fxVivo = false;
const dpr = () => Math.min(2, devicePixelRatio || 1);
function tamanhoFx() { fx.width = innerWidth * dpr(); fx.height = innerHeight * dpr(); }
tamanhoFx();
function solta(lista) {
  if (calmo) return;
  graos.push(...lista); if (fxVivo) return; fxVivo = true; let antes = performance.now();
  requestAnimationFrame(function f(t) {
    const dt = Math.min(.05, (t - antes) / 1000), d = dpr(); antes = t;
    g2.setTransform(d, 0, 0, d, 0, 0); g2.clearRect(0, 0, innerWidth, innerHeight);
    graos = graos.filter(p => (p.vida -= dt) > 0 && p.y < innerHeight + 40);
    for (const p of graos) {
      p.vy += p.g * dt; p.x += (p.vx + (p.bal ? Math.sin(t / 500 + p.bal) * 26 : 0)) * dt; p.y += p.vy * dt; p.a += p.va * dt;
      g2.save(); g2.globalAlpha = Math.min(1, p.vida / p.some); g2.translate(p.x, p.y); g2.rotate(p.a); g2.fillStyle = p.cor;
      if (p.tipo === 'petala') { g2.beginPath(); g2.ellipse(0, 0, p.r, p.r * .62, 0, 0, 7); g2.fill(); }
      else if (p.tipo === 'brilho') { g2.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? p.r * .32 : p.r; g2.lineTo(Math.cos(i * Math.PI / 4) * q, Math.sin(i * Math.PI / 4) * q); } g2.fill(); }
      else if (p.tipo === 'caco') g2.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      else { g2.beginPath(); g2.arc(0, 0, p.r, 0, 7); g2.fill(); }
      g2.restore();
    }
    graos.length ? requestAnimationFrame(f) : (fxVivo = false, g2.clearRect(0, 0, innerWidth, innerHeight));
  });
}
const rnd = (a, b) => a + Math.random() * (b - a);
function estoura(x, y, n, tipo, cores, forca = 120, g = 260) {
  const p = naTela(x, y);
  solta(Array.from({ length: n }, () => { const a = rnd(0, 6.28), v = rnd(.25, 1) * forca; return { x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - forca * .35, g, a, va: rnd(-5, 5), r: rnd(2.5, 6), cor: sorteia(cores), tipo, vida: rnd(.5, 1.1), some: .4 }; }));
}
function poeira(x1, x2, y) {
  solta(Array.from({ length: 16 }, () => { const p = naTela(rnd(x1, x2), y); return { x: p.x, y: p.y, vx: rnd(-40, 40), vy: rnd(-46, -8), g: 50, a: 0, va: 0, r: rnd(3, 8), cor: 'rgba(240,226,204,.75)', tipo: 'po', vida: rnd(.4, .9), some: .7 }; }));
}
function chuvaDePetalas(n = 60) {
  solta(Array.from({ length: n }, () => ({ x: rnd(0, innerWidth), y: rnd(-innerHeight * .9, -10), vx: rnd(-12, 12), vy: rnd(60, 130), g: 0, a: rnd(0, 6), va: rnd(-2, 2), r: rnd(5, 10), cor: sorteia(['#e0457b', '#c42a62', '#f58aab', '#f7b5c7']), tipo: 'petala', vida: 16, some: 1, bal: rnd(1, 6) })));
}

/* ================= avisos ================= */
let avisoT;
function aviso(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('on'); clearTimeout(avisoT); avisoT = setTimeout(() => a.classList.remove('on'), 1700); }
const diz = t => { const r = $('.retorno'); if (r) r.textContent = t; };

/* ================= construção do desenho ================= */
const PAREDES = [['Ocre', '#e8b04a'], ['Cal', '#f3efe2'], ['Rosa', '#e793a8'], ['Azul', '#6fb3cf'], ['Verde', '#7fbf9f']];
const VIDROS = [['Rosa', '#e0457b'], ['Verde do manto', '#1fa08e'], ['Dourado', '#f5b82e'], ['Azul', '#2f6fc4'], ['Rubi', '#b3243b'], ['Lilás', '#9b6bd1']];
const VIDRO_CRU = '#dcebea';
const TIJOLOS = ['#c4643f', '#b95a38', '#cf7049', '#bd6546', '#d17a55'];
const ESTACAS = [[100, 300], [300, 300], [300, 100], [100, 100]].map(([x, y]) => [x - 2000, y]);
const VELAS = [110, 130, 150, 250, 270, 290];
const telhas = [], vidros = [];

function arco(x, topo, base, w) { const r = w / 2; return `M${x} ${base}V${topo + r}a${r} ${r} 0 0 1 ${w} 0V${base}Z`; }
function estrela8(x, y, r) { let d = ''; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = i % 2 ? r * .42 : (i % 4 ? r * .72 : r); d += `${i ? 'L' : 'M'}${(x + Math.sin(a) * q).toFixed(2)} ${(y - Math.cos(a) * q).toFixed(2)}`; } return d + 'Z'; }

function desenhaFiada(pai, y, seed) {   // uma fiada dupla, com amarração a meio tijolo
  const g = s('g', { class: 'seco' }, pai);
  s('rect', { x: 100, y, width: 200, height: 25, fill: '#ead6c2' }, g);
  for (let r = 0; r < 2; r++) {
    const meio = r % 2; let x = 100;
    const larg = meio ? [12.5, ...Array(7).fill(25), 12.5] : Array(8).fill(25);
    larg.forEach((w, i) => { s('rect', { x: x + .7, y: y + r * 12.5 + .7, width: w - 1.4, height: 11.1, rx: .8, fill: TIJOLOS[(i * 3 + r * 2 + seed * 7) % 5] }, g); x += w; });
  }
  return g;
}

function constroi() {
  /* estrelas: 46, o número que se conta no manto de Guadalupe */
  const ge = s('g', { id: 'estrelas' }); ge.style.opacity = 0; svg.insertBefore(ge, $('#planta'));
  const pos = []; let semente = 7; const prng = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  for (let tent = 0; pos.length < 46 && tent < 9000; tent++) {
    const x = 14 + prng() * 372, y = -78 + prng() * 235;
    const naCapela = Math.abs(x - 200) < 30 + Math.max(0, y - 40) * 1.1 && y > -2;
    if (!naCapela && pos.every(p => Math.hypot(p[0] - x, p[1] - y) > 22 - tent / 700)) pos.push([x, y]);
  }
  pos.forEach(([x, y], i) => s('path', { d: estrela8(x, y, 2.6 + (i * 7 % 5) * .55), fill: '#ffdf8d', class: 'estrela', style: `--t:${-(i % 9) * .7}s` }, ge));

  /* agaves do Tepeyac */
  const agave = (x, y, e) => { const g = s('g', { transform: `translate(${x} ${y}) scale(${e})`, class: 'agave' }, $('#agaves')); for (const a of [-72, -50, -26, 0, 26, 50, 72]) s('path', { d: 'M-2.6 0Q-3.4-12 0-24 3.4-12 2.6 0Z', transform: `rotate(${a})` }, g); };
  agave(40, 374, 1.1); agave(374, 375, .95); agave(-60, 372, 1.3); agave(470, 374, 1.4); agave(-190, 376, 1); agave(620, 376, 1.1);

  /* janelas e rosácea */
  for (const x of [118, 254]) {
    const g = s('g', {}, $('#janelas')), id = 'cj' + x, cp = s('clipPath', { id }, $('#mundo defs')); s('path', { d: arco(x, 262, 318, 28) }, cp);
    const v = s('g', { 'clip-path': `url(#${id})` }, g);
    [[262, 18], [280, 13], [293, 13], [306, 12]].forEach(([y, h], i) => { s('rect', { x, y, width: 14, height: h, 'data-j': i % 3, fill: VIDRO_CRU }, v); s('rect', { x: x + 14, y, width: 14, height: h, 'data-j': (i + 1) % 3, fill: VIDRO_CRU }, v); });
    s('path', { d: `M${x + 14} 262V318M${x} 280h28M${x} 293h28M${x} 306h28`, stroke: '#0b3b44', 'stroke-width': 1.4, fill: 'none' }, v);
    s('path', { d: arco(x, 262, 318, 28), fill: 'none', stroke: '#fffdf4', 'stroke-width': 4 }, g);
    s('path', { d: `M${x - 4} 318h36v5h-36z`, fill: '#fffdf4' }, g);
  }
  const ro = s('g', { transform: 'translate(200 246)' }, $('#rosacea'));
  s('circle', { r: 30, fill: '#fffdf4' }, ro); s('circle', { r: 26.4, fill: '#0b3b44' }, ro);
  const vidro = (tag, a, i) => { const e = s(tag, { ...a, fill: VIDRO_CRU, stroke: '#0b3b44', 'stroke-width': 1.1, 'data-v': i, class: 'seco' }, ro); vidros[i] = e; };
  vidro('circle', { r: 25.2 }, 17);
  for (let k = 0; k < 8; k++) vidro('circle', { cx: (Math.sin((k + .5) * Math.PI / 4) * 20).toFixed(2), cy: (-Math.cos((k + .5) * Math.PI / 4) * 20).toFixed(2), r: 4.1 }, 9 + k);
  for (let k = 0; k < 8; k++) vidro('path', { d: 'M0-6.500C5.600-9.5 6.2-17 0-22.5-6.2-17-5.6-9.5 0-6.500Z', transform: `rotate(${k * 45})` }, 1 + k);
  vidro('circle', { r: 6.2 }, 0);
  s('path', { d: 'M-20-13A24 24 0 0 1 8-22.600C-4-20-14-13-20-13Z', fill: '#fff', opacity: .16, 'pointer-events': 'none' }, ro);

  /* telhas: sete carreiras, de 7 até 1. Desenhadas de baixo pra cima, como se assenta */
  const cores = ['#c8553d', '#d4674a', '#bb4a36', '#da7a55', '#c25f44'];
  for (let r = 7; r >= 1; r--) {
    const topo = 106 + (r - 1) * 14.6, meia = (topo + 14.6 - 104) * 122 / 106, w = 2 * meia / r;
    for (let c = 0; c < r; c++) {
      const x = 200 - meia + c * w, g = s('g', { class: 'seco' }, $('#telhas')); g.style.opacity = 0;
      const t = s('g', {}, g);
      s('path', { d: `M${x} ${topo - 1}h${w}v11q${-w / 2} 11 ${-w} 0z`, fill: cores[(r * 3 + c * 2) % 5], stroke: '#8f3524', 'stroke-width': 1 }, t);
      s('path', { d: `M${x + w * .24} ${topo + 1}v10`, stroke: '#fff', 'stroke-width': 2, opacity: .18, 'stroke-linecap': 'round' }, t);
      telhas.push({ g, t, x: x + w / 2, y: topo + 8, w, linha: r, posta: false });
    }
  }

  /* grua */
  let z = 'M342 372'; for (let y = 372, l = 1; y > 60; y -= 16, l = !l) z += `L${l ? 358 : 342} ${y - 16}`;
  z += 'M60 54'; for (let x = 60, l = 1; x < 388; x += 10, l = !l) z += `L${x + 10} ${l ? 44 : 54}`;
  $('#trelica').setAttribute('d', z);

  /* riscos da betoneira */
  for (let i = 0; i < 5; i++) s('path', {}, $('#riscos'));
  giraTambor(0);

  /* papel picado */
  const cf = ['#e0457b', '#1fa08e', '#f5b82e', '#f2802f', '#9b6bd1'], festa = $('#festa');
  const furo = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const flor = 'M8 3.5 10.5 7 8 10.5 5.5 7Z' + furo(3, 3.4, 1.2) + furo(13, 3.4, 1.2) + furo(3, 11, 1.2) + furo(13, 11, 1.2);
  for (const lado of [-1, 1]) {
    const A = [200 + lado * 17, 76], C = [200 + lado * 176, 178], B = [200 + lado * 92, 176];
    s('path', { d: `M${C[0]} ${C[1] - 6}V374`, stroke: '#7a4326', 'stroke-width': 4, 'stroke-linecap': 'round' }, festa);
    s('path', { d: `M${A}Q${B} ${C}`, fill: 'none', stroke: '#fffdf4', 'stroke-width': 1.2 }, festa);
    for (let i = 0; i < 8; i++) {
      const t = .1 + i * .112, u = 1 - t, x = u * u * A[0] + 2 * u * t * B[0] + t * t * C[0], y = u * u * A[1] + 2 * u * t * B[1] + t * t * C[1];
      const g = s('g', { transform: `translate(${x - 8} ${y})` }, festa);
      s('path', { class: 'bandeira', style: `--t:${-i * .35}s`, d: `M0 0H16V15L13.300 18 10.6 15 8 18 5.3 15 2.7 18 0 15Z${flor}`, fill: cf[(i + (lado > 0 ? 2 : 0)) % 5], 'fill-rule': 'evenodd' }, g);
    }
  }

  /* linhas da abertura, com as cotas na escala do desenho (40 unidades = 1 metro) */
  const L = $('#linhas'), risco = (d, t, dur = 1.2, w) => s('path', { d, pathLength: 1, class: 'desenha', style: `--t:${t}s;--d:${dur}s`, ...(w ? { 'stroke-width': w } : {}) }, L);
  risco('M20 372H380', 0, 1); risco('M88 356H312V372H88Z', .3); risco('M100 356V206H300V356', .7);
  risco('M80 209 200 104 320 209Z', 1.2); risco('M184 118V66H216V118', 1.7, .8); risco('M178 67 200 45 222 67Z', 2, .7); risco('M200 45V16', 2.3, .4); risco('M189 27H211', 2.6, .3);
  risco('M191 108V84a9 9 0 0 1 18 0V108Z', 2.1, .7); risco(arco(174, 286, 356, 52), 1.5); risco(arco(118, 262, 318, 28), 1.8, .8); risco(arco(254, 262, 318, 28), 1.8, .8);
  risco('M170 246a30 30 0 1 1 60 0a30 30 0 1 1-60 0', 2, .9); for (let k = 0; k < 8; k++) { const p = risco('M0-6.500C5.600-9.5 6.2-17 0-22.5-6.2-17-5.6-9.5 0-6.500Z', 2.4 + k * .05, .5, 1); p.setAttribute('transform', `translate(200 246) rotate(${k * 45})`); }
  const cota = (x1, y1, x2, y2, txt, t) => {
    const g = s('g', { class: 'surge', style: `--t:${t}s`, 'stroke-width': .8, opacity: .85 }, L), v = x1 === x2;
    s('path', { d: `M${x1} ${y1}L${x2} ${y2}` + [[x1, y1], [x2, y2]].map(([x, y]) => `M${x - 3} ${y + 3}L${x + 3} ${y - 3}`).join('') }, g);
    s('text', { x: (x1 + x2) / 2 - (v ? 5 : 0), y: (y1 + y2) / 2 - (v ? 0 : 5), fill: '#e9fbff', stroke: 'none', 'font-family': 'Dosis', 'font-weight': 600, 'font-size': 12, 'text-anchor': 'middle', ...(v ? { transform: `rotate(-90 ${x1 - 5} ${(y1 + y2) / 2})` } : {}), texto: txt }, g);
  };
  cota(64, 356, 64, 206, '3,75', 2.8); cota(64, 206, 64, 104, '2,55', 3); cota(100, 392, 300, 392, '5,00', 2.8);

  /* planta baixa da etapa 1 */
  const P = $('#planta');
  const pl = { fill: 'none', stroke: '#e9fbff', 'stroke-width': 1.6, 'stroke-linejoin': 'round' };
  s('path', { id: 'pGuia', ...pl, 'stroke-width': 1.4, 'stroke-dasharray': '3 7', opacity: .55 }, P);
  const dentro = s('g', { id: 'pDentro' }, P); dentro.style.opacity = 0;
  s('path', { ...pl, d: 'M174 288H112V112H288V288H226M174 300V288M226 300V288' }, dentro);
  s('path', { ...pl, 'stroke-width': 1.1, d: 'M174 300V274A26 26 0 0 1 200 300M226 300V274A26 26 0 0 0 200 300' }, dentro);
  s('path', { ...pl, d: 'M168 128H232V146H168ZM150 152H250' }, dentro);
  for (let i = 0; i < 4; i++) s('path', { ...pl, 'stroke-width': 1.1, d: `M126 ${176 + i * 22}h58v8h-58zM216 ${176 + i * 22}h58v8h-58z` }, dentro);
  for (const [x, y, t] of [[200, 141, 'altar'], [200, 226, 'nave']]) s('text', { x, y, fill: '#e9fbff', 'font-family': 'Dosis', 'font-weight': 600, 'font-size': 12, 'text-anchor': 'middle', texto: t }, dentro);
  const esq = s('g', { id: 'pEsquadro' }, P); esq.style.opacity = 0;
  s('path', { d: 'M100 300V140L220 300Z', fill: '#f2b632', 'fill-opacity': .2, stroke: '#f2b632', 'stroke-width': 2, 'stroke-linejoin': 'round' }, esq);
  for (const [x, y, t] of [[158, 294, '3'], [110, 226, '4'], [172, 214, '5']]) s('text', { x, y, fill: '#ffdf8d', 'font-family': 'Dosis', 'font-weight': 700, 'font-size': 17, 'text-anchor': 'middle', texto: t }, esq);
  s('path', { id: 'pFio', fill: 'none', stroke: '#f2b632', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', class: 'seco' }, P);
  s('g', { id: 'pCotas' }, P);
  ESTACAS.forEach(([x, y], i) => { const g = s('g', { class: 'pEstaca', transform: `translate(${x + 2000} ${y})` }, P); s('circle', { r: 13, fill: '#f2b632', opacity: .28, class: 'halo' }, g); s('rect', { x: -5, y: -5, width: 10, height: 10, fill: '#fff', stroke: '#0b3b44', 'stroke-width': 1.5, transform: 'rotate(45)' }, g); });

  /* interior da etapa 6: abside pintada como o manto, com estrelas */
  const I = $('#interior');
  s('rect', { x: -800, y: -500, width: 2000, height: 900, fill: '#e2bd7c' }, I);
  s('path', { d: 'M78 372V178a122 122 0 0 1 244 0V372Z', fill: '#fff4d6' }, I);
  s('path', { d: 'M90 372V178a110 110 0 0 1 220 0V372Z', fill: '#178573' }, I);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 9; c++) { const x = 104 + c * 24 + (r % 2 ? 12 : 0), y = 84 + r * 25; if (x < 304 && Math.hypot(x - 200, Math.min(0, y - 178)) < 100 && !(x > 146 && x < 254 && y > 112)) s('path', { d: estrela8(x, y, 3.4), fill: '#f2b632' }, I); }
  const raios = s('g', { stroke: '#f2b632', 'stroke-width': 2, 'stroke-linecap': 'round' }, I);
  for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * Math.PI, f = i % 2 ? 1.2 : 1.1; s('path', { d: `M${200 + Math.cos(a) * 40} ${194 + Math.sin(a) * 66}L${200 + Math.cos(a) * 44 * f} ${194 + Math.sin(a) * 68 * f}` }, raios); }
  s('path', { d: arco(164, 132, 262, 72), fill: '#0b3b44', stroke: '#f2b632', 'stroke-width': 5 }, I);
  s('path', { d: 'M167 259V168a33 33 0 0 1 66 0V259Z', fill: '#d8c3a0' }, I);
  s('path', { d: 'M178 259C181 220 176 190 180 150M192 259C189 220 195 180 192 138M207 259C210 220 204 180 208 138M221 259C218 220 224 190 220 150', fill: 'none', stroke: '#b79c73', 'stroke-width': 2 }, I);
  s('path', { d: 'M96 280H304V300H96Z', fill: '#fffdf4' }, I); s('path', { d: 'M96 280H304V284H96Z', fill: '#f2b632' }, I);
  s('path', { d: 'M104 300H296V372H104Z', fill: '#f7efe0' }, I); s('path', { d: 'M98 298H302V306H98Z', fill: '#fff' }, I);
  let renda = 'M98 306'; for (let x = 98; x < 302; x += 12) renda += `q6 12 12 0`; s('path', { d: renda + 'Z', fill: '#fff' }, I);
  s('use', { href: '#rosa', x: 184, y: 322, width: 32, height: 32 }, I);
  s('path', { d: 'M200 354v10M150 340h24M226 340h24', stroke: '#178573', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, I);
  s('rect', { x: -800, y: 372, width: 2000, height: 900, fill: '#a94a3a' }, I);
  for (let i = -8; i < 24; i++) for (let j = 0; j < 9; j++) s('path', { d: `M${i * 24} ${372 + j * 24 + 12}l12-12 12 12-12 12z`, fill: (i + j) % 2 ? '#f2d9a6' : '#1f6b66' }, I);
  for (const x of [78, 322]) { s('path', { d: `M${x - 11} 346h22l-4 26h-14z`, fill: '#2f6fc4' }, I); [[-9, 338], [0, 330], [9, 338], [-3, 342], [6, 344]].forEach(([dx, y]) => s('use', { href: '#rosa', x: x + dx - 7, y: y - 7, width: 14, height: 14 }, I)); }
  VELAS.forEach((x, i) => { s('path', { d: `M${x - 6} 280h12l-3.5-4v-6h-5v6z`, fill: '#d99a1c' }, I); s('rect', { x: x - 3, y: 247, width: 6, height: 23, fill: '#fffbea' }, I); s('path', { d: `M${x} 247v-4`, stroke: '#333', 'stroke-width': 1 }, I); });
  s('rect', { id: 'escuro', x: -800, y: -500, width: 2000, height: 1500, fill: 'url(#gEscuro)' }, I);
  VELAS.forEach((x, i) => { const g = s('g', { class: 'vela' }, I); g.style.opacity = 0; s('circle', { cx: x, cy: 238, r: 46, fill: 'url(#gHalo)', opacity: .55 }, g); s('path', { class: 'chama', d: `M${x} 245c-5-6-3-11 0-16 3 5 5 10 0 16z`, fill: '#ffb02e' }, g); s('path', { d: `M${x} 244.500c-2-3-1.5-5.5 0-8 1.5 2.5 2 5 0 8z`, fill: '#fff6d8' }, g); });
  const ac = s('g', { id: 'acendedor', class: 'seco' }, I);
  s('path', { d: 'M0 3 26 420', stroke: '#7a4326', 'stroke-width': 4, 'stroke-linecap': 'round' }, ac); s('circle', { r: 30, fill: 'url(#gHalo)' }, ac);
  s('path', { class: 'chama', d: 'M0 4c-6-7-4-13 0-19 4 6 6 12 0 19z', fill: '#ffb02e' }, ac); s('path', { d: 'M0 3c-2.5-4-2-7 0-10 2 3 2.5 6 0 10z', fill: '#fff6d8' }, ac);
}

function giraTambor(f) { $$('#riscos path').forEach((p, i) => { const y = ((i / 5 + f) % 1) * 2 - 1; p.setAttribute('d', `M-22 ${y * 14}L6 ${y * 21}L24 ${y * 12}`); }); }

/* ================= estado do mundo: montar(k) deixa k etapas prontas ================= */
const TONS = {
  planta: ['#8cc7b4', '#5aa588', '#6fae5f', '#4c9a83'], alba: ['#eab79c', '#c2947c', '#83a066', '#6d9a80'], dia: ['#8cc7b4', '#5aa588', '#6fae5f', '#3f8f7a'],
  tarde: ['#dcae70', '#98a05e', '#82a24f', '#5d8f64'], crepusculo: ['#8a3f78', '#57305f', '#48604a', '#3f5a5c'], noite: ['#17455b', '#0f3449', '#1b4d43', '#1c5450']
};
function hora(h) {
  corpo.dataset.hora = h; const t = TONS[h];
  $('#morro2').style.fill = t[0]; $('#morro1').style.fill = t[1]; $('#grama').style.fill = t[2]; $$('.agave path').forEach(p => p.style.fill = t[3]);
  opac('#sombraNoite', h === 'noite' ? .46 : h === 'crepusculo' ? .26 : 0);
  opac('#luzes', h === 'noite' ? 1 : h === 'crepusculo' ? .8 : 0);
  // de dia somem na hora: a cópia acesa da rosácea ficaria na frente dos vidros e roubaria o toque
  if (h !== 'noite' && h !== 'crepusculo') $('#luzes').style.display = 'none';
  opac('#estrelas', h === 'noite' ? 1 : 0);
}
function concreto(k) { $('#concreto').setAttribute('y', 410 - 55 * k); $('#ondaConcreto').setAttribute('d', `M80 ${410 - 55 * k}h240`); }
function pintaParede() { $$('.corParede').forEach(e => e.style.fill = PAREDES[obra.cor][1]); }
function pintaVidros() {
  vidros.forEach((e, i) => e.style.fill = obra.vitral[i] == null ? VIDRO_CRU : VIDROS[obra.vitral[i]][1]);
  const conta = {}; obra.vitral.forEach(v => v != null && (conta[v] = (conta[v] || 0) + 1));
  const top = Object.keys(conta).sort((a, b) => conta[b] - conta[a]);
  $$('[data-j]').forEach(e => e.style.fill = top.length ? VIDROS[top[e.dataset.j % top.length]][1] : VIDRO_CRU);
}
function reboco(k) { const r = $('#rebocoRect'); r.setAttribute('y', 356 - 152 * k); r.setAttribute('height', 152 * k); }
function portas(k) {     // 0 fechada, 1 aberta
  const e = 1 - .84 * k;
  $('#folhaE').setAttribute('transform', `translate(174 0) scale(${e} 1) translate(-174 0)`);
  $('#folhaD').setAttribute('transform', `translate(226 0) scale(${e} 1) translate(-226 0)`);
  opac('#luzPorta', k); opac('#haloPorta', k); opac('#usoPorta', k);
}
function poeTelha(t, sim) { t.posta = sim; t.g.style.opacity = sim ? 1 : 0; }
function velas(n) { $$('.vela').forEach((g, i) => g.style.opacity = i < n ? 1 : 0); opac('#escuro', 1 - n * .15); }
function floresce(sim) {
  const j = $('#jardim'); j.innerHTML = ''; if (!sim) return;
  const lugares = [[96, 372, 13], [108, 377, 16], [122, 373, 13], [136, 378, 15], [150, 383, 12], [304, 372, 13], [292, 377, 16], [278, 373, 13], [264, 378, 15], [250, 383, 12], [70, 384, 14], [46, 378, 11], [330, 384, 14], [356, 379, 11], [20, 386, 13], [384, 387, 13], [84, 392, 11], [318, 393, 11]];
  lugares.forEach(([x, y, r], i) => { const g = s('g', { class: 'brota', style: `--t:${i * .07}s` }, j); s('path', { d: `M${x} ${y + 12}V${y}M${x} ${y + 8}q-6-1-7-6 6 0 7 6q6-1 7-6-6 0-7 6`, stroke: '#1d6b4d', 'stroke-width': 1.8, fill: '#2b8560' }, g); s('use', { href: '#rosa', x: x - r / 2, y: y - r / 2 - 3, width: r, height: r }, g); });
}
function montar(k) {
  opac('#linhas', k < 0 ? 1 : 0);
  // 2 fundação
  opac('#fundacao', k >= 2 ? 1 : 0); concreto(k >= 2 ? 1 : 0); opac('#armadura', k >= 2 ? 0 : 1);
  opac('#grama', k >= 2 ? 1 : ''); opac('#vala', k >= 2 ? 0 : 1);
  opac('#betoneira', 0); opac('#jorro', 0); $('#voadores').innerHTML = ''; giraTambor(0);
  // 3 paredes
  $('#fiadas').innerHTML = ''; if (k === 3) for (let i = 0; i < 6; i++) desenhaFiada($('#fiadas'), 331 - i * 25, i);
  reboco(k >= 3 ? 1 : 0); opac('#aberturas', k >= 3 ? 1 : 0); opac('#degrausFrente', k >= 3 ? 1 : 0); opac('#grua', 0); pintaParede();
  // 4 telhado
  opac('#madeiramento', 0); opac('#forro', k >= 4 ? 1 : 0); telhas.forEach(t => poeTelha(t, k >= 4)); opac('#arremate', k >= 4 ? 1 : 0);
  opac('#campanario', k >= 4 ? 1 : 0); $('#campanario').removeAttribute('transform'); $('#sino').removeAttribute('transform');
  // 5 a 7
  pintaVidros(); velas(k >= 6 ? 6 : 0); $('#acendedor').style.opacity = 0;
  portas(k >= 7 ? 1 : 0); opac('#fita', 0); for (const q of ['#fitaE', '#fitaD', '#laco']) { $(q).removeAttribute('transform'); opac(q, 1); }
  opac('#festa', k >= 7 ? 1 : 0); floresce(k >= 7);
}

function atualizaEscala(feitas) {
  const b = $('#escala');
  if (!b.children.length) b.innerHTML = '<i></i>'.repeat(PARTES);
  [...b.children].forEach((i, n) => i.classList.toggle('ok', n < feitas));
  b.setAttribute('aria-valuenow', feitas); b.setAttribute('aria-valuetext', `${feitas} de ${PARTES} etapas prontas`);
}

/* ================= sino: toca sempre que ela encostar nele ================= */
let badalando = false;
function badala(v = .22) {
  som.sino(587, v); treme(20); if (badalando) return; badalando = true;
  const t0 = performance.now(), sino = $('#sino');
  requestAnimationFrame(function f(t) { const q = (t - t0) / 1000, a = calmo ? 0 : Math.sin(q * 9) * 26 * Math.exp(-q * 1.3); sino.setAttribute('transform', `rotate(${a} 200 81)`); q < 3 ? requestAnimationFrame(f) : (sino.removeAttribute('transform'), badalando = false); });
}
cena.addEventListener('click', e => {
  if (obra.feitas < 4) return; const p = ponto(e);
  if (Math.abs(p.x - 200) < 18 && p.y > 64 && p.y < 116 && !corpo.dataset.ocupada) badala();
});

/* ================= prancha ================= */
const ICONE_OUVIR = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/></svg>';
function prancheta(n, html) {
  const e = ETAPAS[n];
  quadro.innerHTML = `<div class="cabeca"><div class="nome"><h2 lang="fr" tabindex="-1">${e.fr}</h2><p class="pt">${e.pt}</p></div>` +
    ('speechSynthesis' in window ? `<button class="ouvir" type="button" aria-label="Ouvir ${e.fr} em francês">${ICONE_OUVIR}<span>ouvir</span></button>` : '') +
    `<div class="folha"><span>folha</span><b>${n}/${PARTES}</b></div></div><div class="corpo">${html}</div>`;
  const o = $('.ouvir'); if (o) o.onclick = () => falaFrances(e.fr);
  const p = $('[data-pular]'); if (p) p.onclick = () => concluir(n);
  prancha.scrollTop = 0; $('h2', quadro).focus({ preventScroll: true });
}
const PULAR = '<button class="discreto" type="button" data-pular>Pular</button>';
const RETORNO = '<p class="retorno" role="status"></p>';
const RODAPE = `<div class="recado">${RETORNO}${PULAR}</div>`;

function abrir(n) {
  limpa(); corpo.classList.remove('abertura'); corpo.dataset.ocupada = '1';
  montar(n - 1); atualizaEscala(n - 1); ETAPAS[n].jogar(n);
}
function concluir(n) {
  limpa(); if (n === 7) return abreManto();
  delete corpo.dataset.ocupada;
  obra.feitas = Math.max(obra.feitas, n); salva(); montar(n); atualizaEscala(n);
  const e = ETAPAS[n], html = e.pronto();
  prancheta(n, html + `<div class="acoes"><button class="botao" type="button" id="segue">${e.segue}</button></div>`);
  $('#segue').onclick = () => abrir(n + 1);
  if (e.aoConcluir) e.aoConcluir();
}

/* ================= as etapas ================= */
const ETAPAS = [null,

/* ---------- 1. terreno: esticar a linha nas estacas ---------- */
{ fr: 'Le terrain', pt: 'O terreno', segue: 'Abrir as fundações',
  async jogar(n) {
    prancheta(n, `<p class="ordem">Puxe a linha de estaca em estaca até fechar o quadrado.</p>${RODAPE}`);
    hora('planta'); $('#pCotas').innerHTML = ''; opac('#pDentro', 0); opac('#pEsquadro', 0);
    const fio = $('#pFio'), guia = $('#pGuia'), est = $$('.pEstaca'); fio.setAttribute('d', '');
    let i = 0, dedo = null, pronto = false;
    const E = k => [ESTACAS[k % 4][0] + 2000, ESTACAS[k % 4][1]];
    const traca = () => {
      let d = 'M' + E(0); for (let k = 1; k <= i; k++) d += 'L' + E(k);
      if (dedo && !pronto) d += `L${dedo.x + 2000} ${dedo.y}`;
      fio.setAttribute('d', d + (pronto ? 'Z' : '')); guia.setAttribute('d', pronto ? '' : `M${E(i)}L${E(i + 1)}`);
      est.forEach((g, k) => $('.halo', g).setAttribute('class', 'halo' + (!pronto && (k === (i + 1) % 4 || (!dedo && k === i % 4)) ? ' pulsa' : '')));
    };
    traca(); await corta(-1800, 200, 268, 268);
    const mexe = e => {
      if (pronto || !dedo) return; dedo = ponto(e); const [x, y] = E(i + 1);
      if (Math.hypot(dedo.x + 2000 - x, dedo.y - y) < 24) {
        const [ax, ay] = E(i); i++; som.estaca(); som.caixinha(60 + i * 4, .03, .14); treme(15); estoura(x - 2000, y, 8, 'brilho', ['#ffdf8d', '#fff'], 90, 60);
        const v = ax === x; s('text', { x: (ax + x) / 2 + (v ? (x > 200 ? 16 : -16) : 0), y: (ay + y) / 2 + (v ? 4 : (y > 200 ? 20 : -12)), fill: '#e9fbff', 'font-family': 'Dosis', 'font-weight': 700, 'font-size': 14, 'text-anchor': 'middle', class: 'surge', texto: '5,00' }, $('#pCotas'));
        diz(['', 'Um lado. Faltam três.', 'Metade do contorno.', 'Só falta voltar pro começo.', 'Fechou! Conferindo o esquadro.'][i]);
        if (i === 4) { pronto = true; dedo = null; confere(); }
      }
      traca();
    };
    ouve(cena, 'pointerdown', e => { if (pronto) return; dedo = ponto(e); mexe(e); traca(); });
    ouve(window, 'pointermove', mexe);
    ouve(window, 'pointerup pointercancel', () => { dedo = null; traca(); });
    async function confere() {
      await pausa(500); opac('#pEsquadro', 1); [72, 76, 79].forEach((m, k) => som.caixinha(m, k * .16)); aviso('3, 4, 5: está no esquadro');
      await pausa(1700); opac('#pDentro', 1); opac('#pEsquadro', .55); await pausa(1300); concluir(n);
    }
  },
  pronto: () => `<div class="ficha"><img src="assets/igreja.jpg" alt="Fachada da Paróquia Santo Antônio"><p>Toda grande obra começa com o terreno demarcado e o projeto na mão. O terreno de referência é este aqui: uma igreja que une a comunidade.</p></div>`,
  aoConcluir() { opac('#pDentro', 1); $('#pFio').setAttribute('d', 'M100 300H300V100H100Z'); $('#pGuia').setAttribute('d', ''); $$('.pEstaca .halo').forEach(h => h.setAttribute('class', 'halo')); if (cam.x > -1000) corta(-1800, 200, 268, 268); }
},

/* ---------- 2. fundações: acertar o traço e concretar ---------- */
{ fr: 'Les fondations', pt: 'As fundações', segue: 'Levantar as paredes',
  async jogar(n) {
    const itens = {
      cimento: { nome: 'Cimento', meta: 1, demais: 'Com cimento demais o concreto trinca. Vai só uma parte.', svg: '<path d="M6 8c3-3 25-3 28 0l-2 26H8z" fill="#cbb892" stroke="#0b3b44" stroke-width="2"/><path d="M11 17h18v9H11z" fill="#c42a62"/>' },
      areia: { nome: 'Areia', meta: 2, demais: 'As duas partes de areia já estão lá.', svg: '<path d="M3 33C10 14 16 8 20 8s10 6 17 25z" fill="#e9c27a" stroke="#0b3b44" stroke-width="2"/><path d="M15 22h.1M22 18h.1M24 27h.1M13 29h.1" stroke="#0b3b44" stroke-width="2.5" stroke-linecap="round"/>' },
      brita: { nome: 'Brita', meta: 3, demais: 'Já foram as três partes de brita.', svg: '<path d="M4 33l4-11 10-3 5 14zM22 33l1-13 9-2 5 15zM13 17l6-9 9 2 1 7z" fill="#9fb0b2" stroke="#0b3b44" stroke-width="2" stroke-linejoin="round"/>' },
      agua: { nome: 'Água', meta: 1, demais: 'Mais água enfraquece o concreto.', svg: '<path d="M7 12h26l-4 22H11z" fill="#3fb0b5" stroke="#0b3b44" stroke-width="2" stroke-linejoin="round"/><path d="M7 12C8 0 32 0 33 12" fill="none" stroke="#0b3b44" stroke-width="2"/>' }
    };
    const tem = { cimento: 0, areia: 0, brita: 0, agua: 0 };
    prancheta(n, `<p class="ordem">Traço 1 : 2 : 3 de cimento, areia e brita, e uma medida de água. Encha a betoneira.</p>
      <div id="palco"><div class="traco">${Object.entries(itens).map(([k, v]) => `<button type="button" data-k="${k}"><svg viewBox="0 0 40 40" aria-hidden="true">${v.svg}</svg><span>${v.nome}</span><span class="bolas"></span></button>`).join('')}</div></div>${RODAPE}`);
    hora('alba'); opac('#fundacao', 1); opac('#betoneira', 1); opac('#grama', 0); $('#betoneira').style.transition = 'none';
    corta(140, 336, 366, 176);

    let giro = 0, vel = .12;
    laco(dt => { giro += dt * vel; giraTambor(giro); });
    async function arremessa(desenho) {
      const g = s('g', { class: 'seco' }, $('#voadores')); g.innerHTML = `<g transform="translate(-14 -14) scale(.7)">${desenho}</g>`;
      const a = [110, 430], b = [46, 300];
      await anima(520, k => g.setAttribute('transform', `translate(${a[0] + (b[0] - a[0]) * k} ${a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * 70}) rotate(${k * -260}) scale(${1.5 - k * .7})`), t => t);
      g.remove(); som.ruido({ d: .22, f: 900, v: .3 }); som.tom(150, { d: .12, v: .25, ate: 80, molhado: false }); vel = 1.1; setTimeout(() => vel = .25, 300);
    }
    ouve(quadro, 'click', async e => {
      const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k, it = itens[k];
      if (tem[k] >= it.meta) { som.nao(); return diz(it.demais); }
      tem[k]++; $('.bolas', b).innerHTML = '<i></i>'.repeat(tem[k]); b.setAttribute('aria-label', `${it.nome}, ${tem[k]}`); diz(''); treme(10);
      const cheio = Object.keys(itens).every(q => tem[q] === itens[q].meta);
      await arremessa(it.svg); if (cheio) fe();
    });
    function fe() {
      $('.ordem').textContent = 'Traço certinho. Agora o ingrediente que não vem no saco.';
      $('#palco').innerHTML = '<div class="acoes"><button class="botao" type="button" id="fe">Pôr uma boa pitada de fé</button></div>';
      $('#fe').onclick = async () => {
        $('#fe').disabled = true; await arremessa('<path d="M20 3v34M8 14h24" stroke="#f2b632" stroke-width="6" stroke-linecap="round"/>');
        [65, 69, 72, 77].forEach((m, i) => som.caixinha(m, i * .1)); estoura(46, 300, 22, 'brilho', ['#ffdf8d', '#f2b632', '#fff'], 190, 120);
        $('.ordem').textContent = 'Misturando.'; vel = 2.6; for (let i = 0; i < 4; i++) som.ruido({ d: .4, f: 500, v: .16, em: i * .4 }); await pausa(1500); verte();
      };
    }
    function verte() {
      vel = .8; $('.ordem').textContent = 'Concreto no ponto. Segure o botão pra concretar.';
      $('#palco').innerHTML = '<div class="acoes"><button class="botao" type="button" id="segura">Segure pra concretar</button></div>';
      const b = $('#segura'), j = $('#jorro'); let nivel = 0, aberto = false, chia = 0; b.focus({ preventScroll: true });
      const abre = v => { aberto = v; b.classList.toggle('apertado', v); j.style.display = ''; j.style.opacity = v ? 1 : 0; j.setAttribute('class', v ? 'correndo' : ''); };
      ouve(b, 'pointerdown', e => { e.preventDefault(); abre(true); }); ouve(window, 'pointerup pointercancel', () => abre(false)); ouve(b, 'contextmenu', e => e.preventDefault());
      ouve(b, 'keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); abre(true); } }); ouve(b, 'keyup blur', () => abre(false));
      j.style.transition = 'none';
      laco((dt, t) => {
        if (!aberto) return; nivel = Math.min(1, nivel + dt * .36); concreto(nivel);
        if (t > chia) { chia = t + .18; som.ruido({ d: .3, f: 620 + nivel * 500, v: .15 }); if (Math.random() < .4) treme(8); }
        if (nivel >= 1) { abre(false); som.baque(); poeira(90, 310, 358); aviso('Fundação concretada'); pausa(900).then(() => concluir(n)); return false; }
      });
    }
  },
  pronto: () => '<p>Sem fundação firme, nada fica de pé. E o que sustenta tudo fica escondido debaixo da terra, então é aqui que a grama cobre o seu trabalho.</p>',
  aoConcluir() { if (corpo.dataset.hora === 'planta' || cam.x < -1000) { hora('alba'); corta(190, 330, 300, 190); } else vai(190, 330, 300, 190, 1600); }
},

/* ---------- 3. paredes: soltar as fiadas com a grua ---------- */
{ fr: 'Les murs', pt: 'As paredes', segue: 'Cobrir com o telhado',
  async jogar(n) {
    prancheta(n, `<p class="ordem">A grua traz seis fiadas de tijolo. Solte cada uma quando ela estiver bem em cima da parede.</p>${RETORNO}<div class="acoes"><button class="botao" type="button" id="soltar">Soltar a fiada</button>${PULAR}</div>`);
    hora('dia'); opac('#grua', 1); vai(222, 204, 344, 376);
    const carga = $('#carga'), cabo = $('#cabo'), sus = $('#fiadaSuspensa'), fiadas = $('#fiadas'); carga.setAttribute('class', 'seco');
    let i = 0, fase = -1.2, lento = 1, x = 0, caindo = false; obra.prumo = 0;
    const pendura = () => { sus.innerHTML = ''; const g = desenhaFiada(sus, 88, i); g.setAttribute('transform', 'translate(-200 0)'); cabo.setAttribute('d', 'M-5 59L-72 88M5 59L72 88'); };
    pendura();
    laco(dt => { if (!caindo) { fase += dt * (1.75 + i * .16) * lento; x = Math.sin(fase) * 84; } carga.setAttribute('transform', `translate(${200 + x * .62} 0)`); if (sus.firstChild) sus.firstChild.setAttribute('transform', `translate(${-200 + x * .38} 0)`); });
    async function larga_() {
      if (caindo || i >= 6) return; caindo = true; const off = x, y = 331 - i * 25, perfeito = Math.abs(off) <= 9, serve = Math.abs(off) <= 30;
      sus.innerHTML = ''; cabo.setAttribute('d', 'M0 59V76'); som.tom(420, { d: .12, v: .1, tipo: 'triangle', ate: 260 });
      const g = desenhaFiada(fiadas, y, i), de = 88 - y, dur = 260 + (y - 88) * 1.2;
      await anima(dur, k => g.setAttribute('transform', `translate(${off} ${de * (1 - k)})`), t => t * t);
      if (serve) {
        som.baque(); treme(perfeito ? 30 : 15); poeira(100 + off, 300 + off, y + 25); i++;
        if (perfeito) { obra.prumo++; som.caixinha(72 + i * 2, .05); estoura(200, y + 12, 14, 'brilho', ['#ffdf8d', '#fff'], 200, 120); diz(['No prumo!', 'Nem precisou de nível.', 'Assentou lisinha.'][i % 3]); }
        else { diz('Quase. O pedreiro ajeitou.'); }
        await anima(240, k => g.setAttribute('transform', `translate(${off * (1 - k)} 0)`)); g.removeAttribute('transform');
        if (i === 6) { await pausa(450); return concluir(n); }
      } else {
        som.ruido({ d: .4, f: 1500, v: .4 }); som.tom(160, { d: .3, v: .3, ate: 60, molhado: false }); treme([20, 40, 20]);
        estoura(200 + off * 1.4, y + 14, 30, 'caco', TIJOLOS, 230, 620); g.remove(); lento = Math.max(.55, lento * .84); diz('Essa quebrou. A próxima vem mais devagar.');
        await pausa(350);
      }
      pendura(); caindo = false;
    }
    aoTocar($('#soltar'), larga_);
    ouve(cena, 'pointerdown', larga_);
  },
  pronto: () => `<p>${obra.prumo ? `Paredes de pé, com <b>${obra.prumo} de 6</b> fiadas no prumo.` : 'Paredes de pé.'} Reboco feito, porta de madeira no lugar. Que cor ela vai ter?</p>
    <div class="cores parede" role="radiogroup" aria-label="Cor da parede">${PAREDES.map(([nome, c], i) => `<button type="button" role="radio" data-c="${i}" aria-checked="${i === obra.cor}" style="background:${c}">${nome}</button>`).join('')}</div>`,
  async aoConcluir() {
    if (corpo.dataset.hora !== 'dia') hora('dia'); cam.x < -1000 ? corta(200, 276, 280, 220) : vai(200, 276, 280, 220);
    const rebocar = () => { pintaParede(); som.ruido({ d: .5, f: 1100, v: .16 }); return anima(900, reboco); };
    aoTocar(quadro, e => { const b = e.target.closest('[data-c]'); if (!b) return; obra.cor = +b.dataset.c; salva(); $$('[data-c]').forEach(q => q.setAttribute('aria-checked', q === b)); rebocar(); som.caixinha(67 + obra.cor * 2); });
    reboco(0); opac('#aberturas', 0); await pausa(700); await rebocar(); opac('#aberturas', 1); som.baque();
  }
},

/* ---------- 4. telhado: telhas que tocam um cântico, campanário e sino ---------- */
{ fr: 'Le toit', pt: 'O telhado', segue: 'Fazer os vitrais',
  async jogar(n) {
    prancheta(n, `<p class="ordem">Passe ${DEDO} no madeiramento pra assentar as telhas. Pelo beiral, de baixo pra cima, é o jeito certo.</p>${RODAPE}`);
    hora('dia'); opac('#madeiramento', 1); opac('#arremate', 0); cam.x < -1000 ? corta(200, 160, 262, 130) : vai(200, 160, 262, 130);
    let postas = 0, dedo = null, primeira = null, fim = false;
    const passa = p => {
      for (const t of telhas) if (!t.posta && Math.abs(p.x - t.x) < t.w * .62 && Math.abs(p.y - t.y) < 11) {
        poeTelha(t, true); t.t.setAttribute('class', 'assenta'); if (primeira == null) primeira = t.linha;
        const [nota, d] = CANTICO[postas]; som.naFila(nota, d * .3); som.ruido({ d: .05, f: 2200, v: .1 }); treme(6); postas++;
        if (postas === 1) diz(primeira === 7 ? 'Começou pelo beiral, como se deve.' : 'Começou por cima? Tudo bem, a gente encaixa.');
        else if (postas === 14) diz('Metade coberta. Está reconhecendo a música?'); else if (postas === 23) diz('Faltam só cinco.');
        if (postas === telhas.length) return cobriu();
      }
    };
    const mexe = e => { if (fim || !dedo) return; const p = ponto(e), m = Math.ceil(Math.hypot(p.x - dedo.x, p.y - dedo.y) / 8) || 1; for (let i = 1; i <= m && !fim; i++) passa({ x: dedo.x + (p.x - dedo.x) * i / m, y: dedo.y + (p.y - dedo.y) * i / m }); dedo = p; };
    ouve(cena, 'pointerdown', e => { if (fim) return; dedo = ponto(e); passa(dedo); }); ouve(window, 'pointermove', mexe); ouve(window, 'pointerup pointercancel', () => dedo = null);

    async function cobriu() {
      fim = true; dedo = null; opac('#arremate', 1); opac('#forro', 1); opac('#madeiramento', 0); diz(''); await pausa(700);
      const c = $('#campanario'), ini = [-104, 22]; let pos = [...ini], pega = null, posto = false; c.setAttribute('class', 'seco');
      const poe = () => c.setAttribute('transform', `translate(${pos[0]} ${pos[1]})`); poe(); opac(c, 1);
      vai(196, 116, 276, 218); $('.ordem').textContent = 'Agora o campanário. Arraste até a ponta do telhado.';
      ouve(cena, 'pointerdown', e => { if (posto) return; const p = ponto(e); if (Math.abs(p.x - 200 - pos[0]) < 42 && Math.abs(p.y - 70 - pos[1]) < 74) pega = [p.x - pos[0], p.y - pos[1]]; });
      ouve(window, 'pointermove', async e => {
        if (!pega || posto) return; const p = ponto(e); pos = [p.x - pega[0], p.y - pega[1]]; poe();
        if (Math.hypot(...pos) < 15) {
          posto = true; pega = null; const a = [...pos]; await anima(160, k => { pos = [a[0] * (1 - k), a[1] * (1 - k)]; poe(); });
          c.removeAttribute('transform'); som.baque(); treme(35); poeira(180, 220, 116); testaSino();
        }
      });
      ouve(window, 'pointerup pointercancel', async () => { if (!pega || posto) return; pega = null; const a = [...pos]; await anima(320, k => { if (pega || posto) return; pos = [a[0] + (ini[0] - a[0]) * k, a[1] + (ini[1] - a[1]) * k]; poe(); }); });
    }
    function testaSino() {
      $('.ordem').textContent = 'Falta testar o sino. Toque nele.'; vai(200, 78, 120, 130); let tocou = false;
      ouve(cena, 'pointerdown', async e => { const p = ponto(e); if (tocou || Math.abs(p.x - 200) > 34 || p.y < 40 || p.y > 130) return; tocou = true; badala(.3); estoura(200, 92, 18, 'brilho', ['#ffdf8d', '#fff'], 190, 60); await pausa(1900); concluir(n); });
    }
  },
  pronto: () => '<p>Telhado coberto, cruz no alto e sino funcionando. E as telhas cantaram: era <span lang="fr">«Les anges dans nos campagnes»</span>, um cântico de Natal francês.</p>',
  aoConcluir() { hora('tarde'); cam.x < -1000 ? corta(200, 196, 300, 384) : vai(200, 196, 300, 384, 1700); }
},

/* ---------- 5. vitrais: pintar a rosácea ---------- */
{ fr: 'Les vitraux', pt: 'Os vitrais', segue: 'Entrar na capela',
  async jogar(n) {
    let cor = 0;
    prancheta(n, `<p class="ordem">Escolha uma cor e passe ${DEDO} nos vidros da rosácea.</p>
      <div class="cores" role="radiogroup" aria-label="Cor do vidro">${VIDROS.map(([nome, c], i) => `<button type="button" role="radio" data-c="${i}" aria-label="${nome}" aria-checked="${!i}" style="background:${c}"></button>`).join('')}</div>
      <div class="acoes"><button class="botao" type="button" id="instala" disabled>Instalar o vitral</button><button class="discreto" type="button" id="completa">Completar</button></div>`);
    hora('tarde'); cam.x < -1000 ? corta(200, 246, 66, 66) : vai(200, 246, 66, 66, 1500);
    obra.vitral = Array(18).fill(null); pintaVidros();
    const confere = () => { const falta = obra.vitral.filter(v => v == null).length; $('#instala').disabled = falta > 0; $('#completa').style.visibility = falta ? '' : 'hidden'; };
    const pinta = (i, c) => { if (obra.vitral[i] === c) return; obra.vitral[i] = c; pintaVidros(); som.caixinha([72, 74, 77, 79, 81, 84][c] - (i > 8 ? 12 : 0), 0, .15); treme(6); confere(); };
    aoTocar(quadro, e => { const b = e.target.closest('[data-c]'); if (!b) return; cor = +b.dataset.c; $$('[data-c]').forEach(q => q.setAttribute('aria-checked', q === b)); });
    let pintando = false;
    const no = e => { const q = document.elementFromPoint(e.clientX, e.clientY), v = q && q.closest && q.closest('[data-v]'); if (v) pinta(+v.dataset.v, cor); };
    ouve(cena, 'pointerdown', e => { pintando = true; no(e); }); ouve(window, 'pointermove', e => pintando && no(e)); ouve(window, 'pointerup pointercancel', () => pintando = false);
    $('#completa').onclick = async () => {
      const usadas = [...new Set(obra.vitral.filter(v => v != null))], resto = [0, 1, 2, 3, 4, 5].filter(c => !usadas.includes(c)), p = [...usadas, ...resto.sort(() => Math.random() - .5)];
      for (let i = 0; i < 18; i++) if (obra.vitral[i] == null) { pinta(i, i === 0 ? p[2] : i <= 8 ? p[i % 2] : i < 17 ? p[2] : p[3]); await pausa(70); }
    };
    $('#instala').onclick = () => { salva(); som.sino(784, .14); concluir(n); };
  },
  pronto() {
    if (obra.vitral.some(v => v == null)) { obra.vitral = obra.vitral.map((v, i) => v ?? (i === 0 ? 2 : i <= 8 ? i % 2 : i < 17 ? 2 : 3)); salva(); pintaVidros(); }
    return '<p>Esse vitral não existe em nenhuma outra capela do mundo: as cores são suas. As janelas do lado saíram do mesmo vidro.</p>';
  },
  aoConcluir() { if (corpo.dataset.hora !== 'tarde') hora('tarde'); cam.x < -1000 ? corta(200, 200, 262, 372) : vai(200, 200, 262, 372, 1700); estoura(200, 246, 26, 'brilho', VIDROS.map(v => v[1]), 260, 80); }
},

/* ---------- 6. serviço: acender as velas do altar ---------- */
{ fr: 'Le service', pt: 'O serviço', segue: 'Ir pra inauguração',
  async jogar(n) {
    prancheta(n, `<p class="ordem">Aqui dentro está escuro. Leve a chama até as seis velas do altar.</p>${RODAPE}`);
    velas(0); const ac = $('#acendedor'); let p = { x: 2200, y: 330 }, acesas = new Set(), pronto = false;
    const poe = () => ac.setAttribute('transform', `translate(${p.x - 2000} ${p.y})`); poe(); ac.style.opacity = 1;
    await corta(2200, 246, 236, 262);
    const mexe = e => {
      if (pronto) return; const q = ponto(e), toque = e.pointerType === 'touch'; p = { x: q.x, y: q.y - (toque ? 22 : 0) }; poe();
      VELAS.forEach((x, i) => {
        if (acesas.has(i) || Math.hypot(p.x - 2000 - x, (p.y - 240) * .7) > 10) return; acesas.add(i);
        $$('.vela')[i].style.opacity = 1; opac('#escuro', 1 - acesas.size * .15); som.ruido({ d: .18, f: 3000, v: .1, tipo: 'highpass' }); som.caixinha([60, 65, 69, 72, 77, 81][acesas.size - 1], .04, .18); treme(12);
        estoura(2000 + x, 238, 8, 'brilho', ['#ffdf8d', '#ffb02e'], 90, -30); diz(acesas.size < 6 ? `${acesas.size} de 6 acesas.` : 'Altar pronto.');
        if (acesas.size === 6) { pronto = true; ac.style.opacity = 0; [0, .14, .28, .42].forEach(t => som.sino(1318, .07, t)); pausa(1500).then(() => concluir(n)); }
      });
    };
    ouve(cena, 'pointerdown', mexe); ouve(window, 'pointermove', e => { if (e.pointerType === 'mouse' ? e.target.closest && e.target.closest('#cena') : e.buttons || e.pressure) mexe(e); });
  },
  pronto: () => `<div class="ficha"><img src="assets/coroinha.jpg" alt="Sophia de coroinha, com a túnica branca"><dl><div><dt>Escalada para esta noite</dt><dd>Sophia Teixeira</dd></div><div><dt>Função</dt><dd>receber o presente</dd></div><div><dt>Traje</dt><dd>alva, sorriso e boa vontade</dd></div></dl></div>`,
  aoConcluir() { if (cam.x < 1500) corta(2200, 246, 236, 262); else vai(2200, 246, 236, 262); }
},

/* ---------- 7. inauguração: cortar a fita ---------- */
{ fr: 'L’inauguration', pt: 'A inauguração',
  async jogar(n) {
    prancheta(n, `<p class="ordem">As velas estão acesas e a rua está enfeitada. Passe ${DEDO} no laço pra cortar a fita.</p>${RODAPE}`);
    hora('crepusculo'); opac('#festa', 1); opac('#fita', 1); await corta(200, 214, 372, 372);
    let cortou = false, baixo = false;
    const tenta = async e => {
      if (cortou || !baixo) return; const p = ponto(e); if (Math.abs(p.x - 200) > 42 || p.y < 312 || p.y > 372) return; cortou = true;
      for (const t of [0, .12]) som.ruido({ d: .07, f: 4200, v: .35, em: t, tipo: 'highpass' }); treme([15, 60, 15]); estoura(200, 340, 34, 'petala', ['#e0457b', '#f2b632', '#1fa08e', '#fff'], 280, 420);
      $('.ordem').textContent = 'Está inaugurada!'; $('.recado').style.visibility = 'hidden';
      await anima(900, k => { $('#fitaE').setAttribute('transform', `rotate(${k * 74} 150 335)`); $('#fitaD').setAttribute('transform', `rotate(${-k * 74} 250 335)`); $('#laco').setAttribute('transform', `translate(0 ${k * 34}) rotate(${k * 24} 200 341)`); opac('#laco', 1 - k); }, t => 1 - Math.pow(1 - t, 3));
      opac('#fita', 0); badala(.26); som.sino(440, .16, .6); som.sino(587, .16, 1.2);
      await anima(1500, portas); await pausa(250); vai(200, 326, 34, 34, 1900); await pausa(1350); concluir(n);
    };
    ouve(cena, 'pointerdown', e => { baixo = true; tenta(e); }); ouve(window, 'pointermove', tenta); ouve(window, 'pointerup pointercancel', () => baixo = false);
  }
}];

/* ================= as rosas do manto ================= */
function fazRosa(R, pal) {
  const d = dpr(), c = document.createElement('canvas'); c.width = c.height = Math.ceil(2 * R * d); const g = c.getContext('2d'); g.scale(d, d); g.translate(R, R);
  g.fillStyle = '#1f6b4d'; for (const a of [.5, 2.5, 4.4]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(R * .4, 0); g.quadraticCurveTo(R * .75, -R * .3, R * .99, 0); g.quadraticCurveTo(R * .75, R * .3, R * .4, 0); g.fill(); g.restore(); }
  [[6, .44, .4], [5, .34, .34], [5, .22, .27], [3, .1, .19]].forEach(([n, dist, r], i) => {
    for (let j = 0; j < n; j++) {
      const a = j / n * 6.283 + i * .7, x = Math.cos(a) * dist * R, y = Math.sin(a) * dist * R, gr = g.createRadialGradient(x * .5, y * .5, 0, x, y, r * R);
      gr.addColorStop(0, pal[i]); gr.addColorStop(.75, pal[i + 1]); gr.addColorStop(1, pal[i + 2] || pal[i + 1]);
      g.fillStyle = gr; g.strokeStyle = 'rgba(70,5,28,.3)'; g.lineWidth = R * .025; g.beginPath(); g.arc(x, y, r * R, 0, 7); g.fill(); g.stroke();
    }
  });
  g.strokeStyle = 'rgba(70,5,28,.5)'; g.lineWidth = R * .045; g.lineCap = 'round'; g.beginPath();
  for (let t = 0; t < 8.5; t += .25) { const q = R * .02 + t * R * .022; g.lineTo(Math.cos(t) * q, Math.sin(t) * q); } g.stroke();
  return c;
}

async function abreManto() {
  limpa(); corpo.dataset.ocupada = '1'; obra.feitas = 7; if (!obra.quando) obra.quando = new Date().toISOString(); salva(); atualizaEscala(7);
  const m = $('#manto'), cv = $('#rosas'), g = cv.getContext('2d'), img = $('#virgem'), leg = $('#legenda');
  m.hidden = false; m.classList.remove('aberto'); cv.style.display = '';
  leg.innerHTML = `<p>Dezembro de 1531. Juan Diego abre o manto cheio de rosas, colhidas em pleno inverno no alto do Tepeyac.</p><p><b>Passe ${DEDO} e deixe as rosas caírem.</b></p>`;
  try { await img.decode(); } catch (_) {}
  const d = dpr(); cv.width = innerWidth * d; cv.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0);
  const q = img.getBoundingClientRect(), passo = lim(q.width / 7.5, 30, 48), R = passo * .94;
  const tipos = [['#8c1239', '#c42a62', '#e0457b', '#f58aab', '#ffc2d3'], ['#6d0c1d', '#a3162c', '#c9283d', '#e35560', '#f79a98'], ['#a81d4a', '#d94a78', '#ef7d9e', '#fbb1c4', '#ffe1e9']].map(p => fazRosa(R, p));
  const rosas = [];
  for (let y = q.top - R * .1; y < q.bottom + R * .5; y += passo * .86) for (let x = q.left + (Math.round(y / passo) % 2 ? 0 : passo / 2); x < q.right + passo * .4; x += passo) {
    const ry = q.width / 2, cx = (q.left + q.right) / 2; if (y < q.top + ry && Math.hypot(x - cx, y - q.top - ry) > ry + R * .6) continue;   // acompanha o arco
    rosas.push({ x: x + rnd(-6, 6), y: y + rnd(-6, 6), vx: 0, vy: 0, a: rnd(0, 6.28), va: 0, e: rnd(.88, 1.14), c: sorteia(tipos), cai: false });
  }
  rosas.sort(() => Math.random() - .5);
  const pinta = () => { g.clearRect(0, 0, innerWidth, innerHeight); for (const r of rosas) if (r.y < innerHeight + R * 2) { g.save(); g.translate(r.x, r.y); g.rotate(r.a); g.scale(r.e, r.e); g.drawImage(r.c, -R, -R, 2 * R, 2 * R); g.restore(); } };
  pinta(); requestAnimationFrame(() => m.classList.add('on'));

  let antes = null, aberto = false, nota = 0; const total = rosas.length;
  const derruba = (r, vx, vy) => { r.cai = true; r.vx = vx + rnd(-60, 60); r.vy = vy - rnd(40, 190); r.va = rnd(-4, 4); };
  const mexe = e => {
    if (aberto || !antes) return; const x = e.clientX, y = e.clientY, dx = x - antes.x, dy = y - antes.y, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 16)); let caiu = 0;
    for (let i = 1; i <= n; i++) for (const r of rosas) if (!r.cai && Math.hypot(r.x - antes.x - dx * i / n, r.y - antes.y - dy * i / n) < R * 1.05) { derruba(r, lim(dx * 14, -320, 320), lim(dy * 9, -260, 160)); caiu++; }
    antes = { x, y };
    if (caiu) { som.caixinha([65, 67, 69, 72, 74, 77, 79, 81][nota++ % 8], 0, .1); treme(5); }
    if (rosas.filter(r => r.cai).length > total * .72) revela();
  };
  ouve(m, 'pointerdown', e => { antes = { x: e.clientX, y: e.clientY }; mexe(e); }); ouve(window, 'pointermove', mexe); ouve(window, 'pointerup pointercancel', () => antes = null);
  laco(dt => {
    let vivas = false;
    for (const r of rosas) if (r.cai && r.y < innerHeight + R * 2) { vivas = true; r.vy += 1150 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.a += r.va * dt; }
    if (vivas) pinta(); else if (aberto && rosas.every(r => r.cai)) { cv.style.display = 'none'; return false; }
  });
  // saída para quem não usa o dedo nem o mouse
  ouve(window, 'keydown', e => { if (!aberto && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); revela(); } });

  async function revela() {
    if (aberto) return; aberto = true;
    rosas.filter(r => !r.cai).forEach((r, i) => setTimeout(() => derruba(r, 0, 0), i * 16));
    if (calmo) cv.style.display = 'none';
    som.sino(523, .2); tocaGloria(); treme([20, 60, 20]); m.classList.add('aberto');
    leg.innerHTML = '<h2>Nossa Senhora de Guadalupe</h2><button class="botao" type="button" id="ler">Ler a mensagem</button>'; await espera(50);
    $('#ler').onclick = () => { fim(); m.classList.remove('on'); setTimeout(() => { m.hidden = true; }, calmo ? 0 : 900); };
    $('#ler').focus({ preventScroll: true });
  }
}

/* ================= final ================= */
function rubrica() {
  const a = obra.assinatura; if (!a) return '<span>Sophia Teixeira</span>';
  return `<svg class="rubrica" viewBox="0 0 ${a.w} ${a.h}" role="img" aria-label="Assinatura da Sophia"><path d="${tracoAssinatura()}" fill="none" stroke="#0b3b44" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
const tracoAssinatura = () => obra.assinatura.t.map(l => 'M' + l.map(p => p.join(' ')).join('L') + (l.length === 1 ? 'l.1 .1' : '')).join('');
const dataObra = () => new Date(obra.quando || Date.now()).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

function telaFinal() {
  quadro.innerHTML = `
  <div class="final">
    <h2 lang="fr" tabindex="-1">Joyeux Noël, Sophia</h2>
    <img class="virgem" src="assets/virgem.jpg" alt="Nossa Senhora de Guadalupe">
    <p>Sophia, esta capela foi feita só pra você, e quem levantou cada parede foi você mesma.</p>
    <p>Em toda obra, e na vida, quem constrói com paciência e com fé chega longe. Que Nossa Senhora de Guadalupe cuide dos seus estudos, do seu serviço no altar e de todos os seus projetos.</p>
    <p class="fr" lang="fr">Que Notre-Dame de Guadalupe veille sur toi et bénisse tes études et tes projets.</p>
    <p class="trad">Que Nossa Senhora de Guadalupe cuide de você e abençoe seus estudos e seus projetos.</p>
    <p><b>Assinado: Nicollas, seu amigo secreto 🎁</b></p>
  </div>
  <div class="palavras"><p>“Não estou eu aqui, que sou a tua Mãe?”</p><small>Palavras de Nossa Senhora a São Juan Diego. As estrelas no céu da sua capela são 46, o número que se conta no manto dela.</small></div>
  <div class="placa">
    <dl>
      <div class="larga"><dt>Obra</dt><dd>Capela de Nossa Senhora de Guadalupe</dd></div>
      <div><dt>Inaugurada em</dt><dd>${dataObra()}</dd></div>
      <div><dt>Fiadas no prumo</dt><dd>${obra.prumo} de 6</dd></div>
      <div class="larga"><dt>Responsável técnica</dt><dd>${rubrica()}</dd></div>
    </dl>
    <div class="acoes"><button class="botao" type="button" id="guarda">Guardar a foto da capela</button><button class="contorno" type="button" id="denovo">Construir outra vez</button></div>
  </div>
  <p class="rodape">Feito à mão, tijolo por tijolo. Ad Majorem Dei Gloriam.</p>`;
  $('#guarda').onclick = guardaFoto;
  $('#denovo').onclick = () => { const a = obra.assinatura; obra = nova(); obra.assinatura = a; salva(); corpo.classList.remove('fim'); scrollTo(0, 0); abrir(1); };
}
function fim() {
  limpa(); delete corpo.dataset.ocupada; corpo.classList.remove('abertura'); corpo.classList.add('fim'); atualizaEscala(7);
  montar(7); hora('noite'); telaFinal(); scrollTo(0, 0); prancha.scrollTop = 0; corta(200, 190, 372, 404); $('h2', quadro).focus({ preventScroll: true }); setTimeout(() => chuvaDePetalas(), 500);
}

/* foto da capela: desenho + placa num PNG só, pra ela guardar */
async function guardaFoto() {
  const b = $('#guarda'), rotulo = b.textContent; b.disabled = true; b.textContent = 'Revelando a foto';
  try {
    const W = 1080, A = 1300, H = 1640, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const ceu = g.createLinearGradient(0, 0, 0, A); ceu.addColorStop(0, '#061429'); ceu.addColorStop(.5, '#0e3350'); ceu.addColorStop(.85, '#1f6a72'); g.fillStyle = ceu; g.fillRect(0, 0, W, A);
    const k = svg.cloneNode(true); ['#planta', '#linhas', '#interior', '#grua', '#betoneira', '#jorro', '#voadores', '#fita'].forEach(q => $(q, k).remove());
    k.setAttribute('viewBox', '0 -86 400 481.48'); k.setAttribute('width', W); k.setAttribute('height', A); k.removeAttribute('style'); k.setAttribute('xmlns', NS);
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(k)); await im.decode(); g.drawImage(im, 0, 0, W, A);
    g.fillStyle = '#fafdfc'; g.fillRect(0, A, W, H - A); g.strokeStyle = '#0b3b44'; g.lineWidth = 5; g.strokeRect(24, A + 24, W - 48, H - A - 48);
    await Promise.all([document.fonts.load('600 92px "Grenze Gotisch"'), document.fonts.load('600 34px Dosis')]);
    g.fillStyle = '#0b3b44'; g.font = '600 96px "Grenze Gotisch"'; g.fillText('A capela da Sophia', 64, A + 136);
    g.font = '600 36px Dosis'; g.fillText('Capela de Nossa Senhora de Guadalupe', 66, A + 196); g.fillStyle = '#178573'; g.fillText(`Inaugurada em ${dataObra()}`, 66, A + 246);
    if (obra.assinatura) {   // recorta a sobra de papel em volta da assinatura
      const pt = obra.assinatura.t.flat(), xs = pt.map(q => q[0]), ys = pt.map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, alt = Math.max(...ys) - y0 || 1, e = Math.min(310 / w, 150 / alt, 2.6);
      g.save(); g.translate(W - 62 - w * e, A + 172 - alt * e / 2); g.scale(e, e); g.translate(-x0, -y0); g.strokeStyle = '#0b3b44'; g.lineWidth = 3; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(tracoAssinatura())); g.restore();
    }
    mostraFoto(await new Promise(ok => c.toBlob(ok, 'image/png')));
    b.textContent = rotulo;
  } catch (_) { b.textContent = 'Não deu certo. Tentar de novo'; }
  b.disabled = false;
}

const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function mostraFoto(blob) {
  const arq = new File([blob], 'capela-da-sophia.png', { type: 'image/png' }), url = URL.createObjectURL(blob), manda = !!(navigator.canShare && navigator.canShare({ files: [arq] }));
  const d = document.createElement('dialog'); d.className = 'foto'; d.setAttribute('aria-label', 'Foto da capela');
  d.innerHTML = `<img src="${url}" alt="A capela pronta, à noite, com a placa da obra"><p>${DEDO === 'o dedo' ? 'Se o botão não responder, segure o dedo na foto pra salvar.' : 'A foto fica na sua pasta de downloads.'}</p>
    <div class="acoes"><button class="botao" type="button" data-f="salva">Salvar a foto</button>${manda && !IOS ? '<button class="contorno" type="button" data-f="manda">Mandar pra alguém</button>' : ''}<button class="contorno" type="button" data-f="fecha">Fechar</button></div>`;
  const envia = () => navigator.share({ files: [arq] }).catch(() => {});
  d.onclick = e => {
    const f = e.target.dataset.f; if (e.target === d || f === 'fecha') return d.close(); if (f === 'manda') return envia(); if (f !== 'salva') return;
    if (IOS && manda) return envia();          // no iPhone, "Salvar imagem" fica dentro de compartilhar
    const l = document.createElement('a'); l.href = url; l.download = arq.name; document.body.append(l); l.click(); l.remove();
  };
  d.onclose = () => { d.remove(); URL.revokeObjectURL(url); };
  document.body.append(d); d.showModal();
}

/* ================= abertura: ela assina o projeto ================= */
function abertura() {
  limpa(); corpo.classList.add('abertura'); montar(-1); hora('planta'); atualizaEscala(obra.feitas);
  const volta = obra.feitas > 0 && obra.assinatura;
  quadro.innerHTML = `
    <div class="carimbo"><img class="retrato" src="assets/sophia.jpg" alt="Sophia Teixeira">
      <dl><div><dt>Obra</dt><dd>Capela de N. Sra. de Guadalupe</dd></div><div><dt>Resp.</dt><dd>Sophia Teixeira</dd></div><div><dt>Curso</dt><dd>Téc. em Edificações, 1º&nbsp;ano</dd></div><div><dt>Prazo</dt><dd>até o amigo secreto</dd></div></dl></div>
    <div class="assinatura"><canvas id="papel" aria-label="Espaço da assinatura"></canvas><span class="linha"></span><span class="dica">Engenheira, assine aqui com ${DEDO}</span><div class="selo" id="selo"><img src="assets/etec.png" alt="Etec">Projeto aprovado</div></div>
    <div><div class="acoes" style="margin-top:0">${volta
      ? `<button class="botao" type="button" id="aprova">${obra.feitas >= 7 ? 'Visitar a capela' : 'Continuar a obra'}</button><button class="discreto" type="button" id="zera">Começar de novo</button>`
      : '<button class="botao" type="button" id="aprova" disabled>Aprovar o projeto</button><button class="discreto" type="button" id="apaga">Apagar</button>'}</div></div>`;
  const cv = $('#papel'), g = cv.getContext('2d'), caixa = $('.assinatura'); let tracos = [], atual = null, tam = 0;
  const prepara = () => { const d = dpr(); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; g.setTransform(d, 0, 0, d, 0, 0); g.lineWidth = 3; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#0b3b44'; };
  prepara();
  if (volta) {
    caixa.classList.add('assinada'); const a = obra.assinatura, e = Math.min(cv.clientWidth / a.w, cv.clientHeight / a.h); g.save(); g.scale(e, e); g.stroke(new Path2D(tracoAssinatura())); g.restore();
    $('#aprova').onclick = () => { som.abre(); obra.feitas >= 7 ? fim() : abrir(obra.feitas + 1); };
    $('#zera').onclick = () => { obra = nova(); salva(); abertura(); };
    return;
  }
  const p = e => { const r = cv.getBoundingClientRect(); return [+(e.clientX - r.left).toFixed(1), +(e.clientY - r.top).toFixed(1)]; };
  ouve(cv, 'pointerdown', e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} atual = [p(e)]; tracos.push(atual); caixa.classList.add('assinada'); });
  ouve(cv, 'pointermove', e => { if (!atual) return; const a = atual[atual.length - 1], b = p(e), d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < 1.5) return; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); atual.push(b); tam += d; if (tam > 70) $('#aprova').disabled = false; });
  ouve(cv, 'pointerup pointercancel', () => atual = null);
  $('#apaga').onclick = () => { tracos = []; tam = 0; g.clearRect(0, 0, cv.width, cv.height); caixa.classList.remove('assinada'); $('#aprova').disabled = true; };
  $('#aprova').onclick = async () => {
    $('#aprova').disabled = true; $('#apaga').style.visibility = 'hidden';
    obra = nova(); obra.assinatura = { w: cv.clientWidth, h: cv.clientHeight, t: tracos }; salva();
    $('#selo').classList.add('on'); setTimeout(() => { som.baque(); treme(40); }, calmo ? 0 : 200); await pausa(1500); abrir(1);
  };
}

// na leitura da mensagem o desenho sai da vista: as animações dele param
addEventListener('scroll', () => corpo.classList.toggle('lendo', scrollY > innerHeight * .6), { passive: true });

/* ================= começa ================= */
constroi();
s('use', { href: '#janelas' }, $('#vidrosAcesos')); s('use', { href: '#rosacea' }, $('#vidrosAcesos')); s('use', { href: '#porta', id: 'usoPorta' }, $('#vidrosAcesos'));
$('#luzes path').id = 'luzPorta'; $('#luzes circle').id = 'haloPorta';

mundos(200);
const atalho = location.hash.match(/^#(?:etapa=([1-7])|(fim))$/);
if (atalho && atalho[2]) { if (obra.vitral.some(v => v == null)) obra.vitral = obra.vitral.map((v, i) => v ?? (i === 0 ? 2 : i <= 8 ? i % 2 : i < 17 ? 2 : 3)); obra.feitas = 7; fim(); }
else if (atalho) { obra.feitas = +atalho[1] - 1; abrir(+atalho[1]); }
else abertura();
document.fonts && document.fonts.ready.then(() => moveCam(0));
moveCam(0);
})();
