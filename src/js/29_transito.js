// ==== 29_transito.js ====
// ---------- trânsito e pedestres da Cidade aberta ----------
// Só existe gente e carro perto do jogador: quem fica longe some e nasce de novo adiante, sempre fora da tela.
// Os carros andam pela mão das ruas (GEO_MAOS), freiam atrás do que estiver na frente e seguem um ponto adiante na
// faixa, o que já arredonda as esquinas. São desenhados com as rotações prontas, como o trem: quase não pesam.
const TRANS = {
  carros: 30, gente: 44, longe: 900, some: 960,
  vel: (larg) => larg >= 11 ? 115 : larg >= 9 ? 95 : 72, esquina: 45, freio: 190, arranca: 70,
  passo: 15, corre: 36, toque: 25, // pedestre: andando, correndo; e a velocidade do jogador que derruba alguém
};

// os modelos: carros comuns, táxi do Rio e ônibus
[[0, 0xf0ede4], [1, 0xc7352e], [0, 0x2f5fa8], [2, 0x3b3f4a], [0, 0x9aa3ad], [1, 0x23262e], [2, 0xb9b4a4], [0, 0x4d7a4a]].forEach(([c, cor], i) =>
  def('carro' + i, { N: 64, col: [13, 6.5] }, () => buildCarVox(Object.assign({}, CARS[c], { spoiler: '', scoop: 0 }), { body: cor, acc: cor, style: 'none' })));
def('taxi', { N: 64, col: [13, 6.5] }, () => buildCarVox(Object.assign({}, CARS[0], { spoiler: '' }), { body: 0xf6c42d, acc: 0x2456c9, style: 'side' }));
[[0xf3f0e6, 0x2f6fc0], [0xf3f0e6, 0xe0622a]].forEach(([cor, faixa], i) => def('onibus' + i, { N: 64, col: [29, 8] }, () => {
  const v = new Vox(60, 16, 19), VI = 0x27364f, P = 0x16161b;
  v.box(0, 0, 2, 60, 16, 17, (x, y, z) => z < 6 ? faixa : z > 8 && z < 14 && (y === 0 || y === 15) && x > 2 && x < 57 && x % 8 > 0 ? VI : z > 7 && z < 15 && (x === 59 || x === 0) && y > 0 && y < 15 ? VI : z === 16 && (x < 1 || x > 58) ? 0xf6c42d : cor);
  for (const x of [9, 44]) for (const y of [0, 15]) { v.box(x, y, 0, x + 7, y + 1, 5, P); v.box(x + 2, y, 1, x + 5, y + 1, 4, 0x9a9aa6); }
  v.box(14, 4, 17, 24, 12, 19, 0xc9c5ba); v.box(59, 2, 4, 60, 5, 6, 0xfff2b0, 2); v.box(59, 11, 4, 60, 14, 6, 0xfff2b0, 2); v.box(0, 1, 5, 1, 4, 7, 0xe0262c, 2); v.box(0, 12, 5, 1, 15, 7, 0xe0262c, 2);
  return v;
}));
// a mesma pessoa, deitada no chão
for (let i = 0; i < 8; i++) def('p' + i + 'c', { N: 16, col: 1.5 }, () => { const p = vPerson(i, false), v = new Vox(12, 5, 4); for (let z = 0; z < 12; z++) for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) if (p.get(x, y, z)) v.set(z, x, y, p.col(x, y, z)); return v; });
const FROTA = [['carro0', 5], ['carro1', 2], ['carro2', 2], ['carro3', 2], ['carro4', 4], ['carro5', 2], ['carro6', 2], ['carro7', 1], ['taxi', 5], ['onibus0', 3], ['onibus1', 2]];

const temTransito = () => typeof Save === 'undefined' || Save.d.set.transito !== 0;
const temGente = () => typeof Save === 'undefined' || Save.d.set.gente !== 0;

// no fim do cenário: os trechos de rua com sentido e largura, e onde eles ficam (células de 400)
function montaRede(W) {
  const G = W.missao.grafo, R = W.rede = { sai: G.x.map(() => []), trechos: [], cel: new Map() }, larg = W.geo.def.ruas;
  for (const [a, b, ri] of G.trechos) {
    if (!G.ok[a]) continue;
    const m = GEO_MAOS[ri], hw = W.geo.ruas[ri].hw;
    for (const [de, pa] of m === '>' ? [[a, b]] : m === '<' ? [[b, a]] : [[a, b], [b, a]]) {
      const dx = G.x[pa] - G.x[de], dy = G.y[pa] - G.y[de], L = Math.hypot(dx, dy);
      const t = { de, pa, x: G.x[de], y: G.y[de], ux: dx / L, uy: dy / L, L, hw, larg: larg[ri].larg, mao: m !== '-', ponte: larg[ri].ponte || 0 };
      R.sai[de].push(t); R.trechos.push(t);
      let ant = null; for (let s = 0; s <= L; s += Math.min(200, L || 1)) { const k = Math.floor((t.x + t.ux * s) / 400) * 10007 + Math.floor((t.y + t.uy * s) / 400); if (k !== ant) { ant = k; let l = R.cel.get(k); if (!l) R.cel.set(k, l = []); l.push(t); } }
    }
  }
  // trânsito só onde há saída sem dar meia-volta: tira, até não sobrar nenhum, os trechos que acabam em nada
  for (const t of R.trechos) t.vai = t.larg >= 6;
  for (let mudou = true; mudou;) { mudou = false; for (const t of R.trechos) if (t.vai && !R.sai[t.pa].some(q => q.vai && q.pa !== t.de)) { t.vai = false; mudou = true; } }
  // sentidos proibidos, para o GPS não mandar entrar na contramão
  const pode = new Set(R.trechos.map(t => t.de * G.x.length + t.pa)); G.veda = (de, pa) => !pode.has(de * G.x.length + pa);
  // na rua estreita, carro parado e trânsito não cabem juntos
  for (let i = 0; i < W.on; i++) if (W.om[i] >= 0 && /^parked/.test(W.models[W.om[i]].name)) { const l = geoCell(W.geo, W.ox[i], W.oy[i]); if (l && l.some(s => s.kind === 0 && s.hw < 28 && Math.abs((W.ox[i] - s.ax) * s.dy - (W.oy[i] - s.ay) * s.dx) / Math.sqrt(s.l2) < s.hw)) { W.om[i] = -1; W.ofl[i] = 0; } }
  for (const [n] of FROTA) W.models.push(getModel(n, false)); // entram na fila de rotações do carregamento
  for (let i = 0; i < 8; i++) W.models.push(getModel('p' + i + 'a', false), getModel('p' + i + 'c', false));
}

const meioLado = (c, t) => t.mao ? c.faixa * t.hw * 0.42 : t.hw * (t.hw > 34 ? 0.42 : 0.3); // quanto à direita do meio da rua
const raioTela = () => typeof V === 'undefined' ? 480 : Math.hypot(V.W / 2, V.ay / SQ) + 60;
function sorteia(l, peso) { let s = 0; for (const e of l) s += peso(e); let r = Math.random() * s; for (const e of l) { r -= peso(e); if (r <= 0) return e; } return l[l.length - 1]; }
// um trecho qualquer perto do jogador, num ponto fora da tela (ou em qualquer lugar, na largada)
function lugarNovo(run, serve, inicio) {
  const car = run.car, R = run.W.rede, adiante = Math.min(500, car.speed * 3.5); // andando, nascem mais à frente, para cruzar com o jogador
  const cx = Math.floor((car.x + Math.cos(car.a) * adiante) / 400), cy = Math.floor((car.y + Math.sin(car.a) * adiante) / 400), min = inicio ? 130 : raioTela();
  for (let n = 0; n < 14; n++) {
    const l = R.cel.get((cx + (Math.random() * 5 | 0) - 2) * 10007 + cy + (Math.random() * 5 | 0) - 2); if (!l) continue;
    const t = l[Math.random() * l.length | 0]; if (!serve(t)) continue;
    const s = Math.random() * t.L, d = Math.hypot(t.x + t.ux * s - car.x, t.y + t.uy * s - car.y);
    if (d > min && d < TRANS.longe) return { t, s };
  }
  return null;
}
function proximo(R, t) {
  const l = R.sai[t.pa].filter(q => q.vai && q.pa !== t.de);
  if (!l.length) return null;
  return sorteia(l, q => { const c = q.ux * t.ux + q.uy * t.uy; return (c > 0.8 ? 5 : c < -0.5 ? 0.2 : 1.5) * q.larg; });
}
function nasceCarro(run, c, inicio) {
  const p = lugarNovo(run, t => t.vai && (t.larg >= 9 || t.larg >= 7 && Math.random() < 0.45), inicio); if (!p) return false;
  const nome = sorteia(FROTA, f => f[0][0] === 'o' && p.t.larg < 9 ? 0 : f[1])[0];
  c.faixa = Math.random() < 0.6 ? 1 : -1;
  const o = meioLado(c, p.t), x = p.t.x + p.t.ux * p.s - p.t.uy * o, y = p.t.y + p.t.uy * p.s + p.t.ux * o;
  for (const q of run.transito.carros) if (q.vivo && q !== c && Math.hypot(q.x - x, q.y - y) < 80) return false;
  Object.assign(c, { vivo: true, m: getModel(nome, false), hl: nome[0] === 'o' ? 30 : 14, x, y, a: Math.atan2(p.t.uy, p.t.ux), v: TRANS.vel(p.t.larg) * 0.8, quer: 0, t: p.t, s: p.s, plano: [], mx: undefined, parado: 0, preso: 0, ignora: 0, contorna: 0, espera: 0, gosto: 0.85 + Math.random() * 0.3 });
  return true;
}
function nasceGente(run, g, inicio) {
  const p = lugarNovo(run, t => !t.ponte && t.hw > 20 && t.L > 170, inicio); if (!p) return false;
  const k = Math.random() * 8 | 0;
  Object.assign(g, { vivo: true, m: getModel('p' + k + 'a', false), deitado: getModel('p' + k + 'c', false), t: p.t, s: clamp(p.s, 50, p.t.L - 50), lado: Math.random() < 0.5 ? 1 : -1, dir: Math.random() < 0.5 ? 1 : -1, est: 'anda', tempo: 4 + Math.random() * 14, z: 0, f: Math.random() * 9, v: TRANS.passo * (0.8 + Math.random() * 0.5) });
  g.off = g.lado * (g.t.hw + 3.5); poeGente(g); return true;
}
function poeGente(g) { const t = g.t; g.x = t.x + t.ux * g.s - t.uy * g.off; g.y = t.y + t.uy * g.s + t.ux * g.off; }

function iniciaTransito(run) { run.transito = { carros: [], gente: [], vez: 0, inicio: true, atropelos: 0 }; }
function povoa(run, l, n, nasce) {
  while (l.length > n) l.pop(); while (l.length < n) l.push({ vivo: false });
  for (const q of l) {
    if (q.vivo && Math.hypot(q.x - run.car.x, q.y - run.car.y) > TRANS.some) q.vivo = false;
    if (!q.vivo) for (let k = run.transito.inicio ? 6 : 1; k > 0 && !nasce(run, q, run.transito.inicio); k--);
  }
}
// quem anda na rua e pode bater: o trânsito, o jogador e a viatura
const naRua = (run) => run.transito.carros.filter(c => c.vivo).concat({ x: run.car.x, y: run.car.y, a: run.car.a, v: run.car.speed, hl: 15, eu: true, fixo: true }, run.viaturas.filter(n => n.estado !== 'fora').map(n => ({ x: n.car.x, y: n.car.y, a: n.car.a, v: n.car.speed, hl: 15, fixo: true })));

function stepTransito(run, fx) {
  const T = run.transito, dt = DT;
  if (T.vez++ % 4 === 0) { // 30 vezes por segundo: quem existe e o que cada um quer fazer
    if (T.vez % 24 === 1) { povoa(run, T.carros, temTransito() ? TRANS.carros : 0, nasceCarro); povoa(run, T.gente, temGente() ? TRANS.gente : 0, nasceGente); T.inicio = false; }
    const rua = naRua(run);
    for (const c of T.carros) if (c.vivo) pensaCarro(run, c, rua, dt * 4);
    for (const g of T.gente) if (g.vivo) pensaGente(run, g, rua, dt * 4);
  }
  for (const c of T.carros) if (c.vivo) {
    c.v += clamp(c.quer - c.v, -TRANS.freio * dt, TRANS.arranca * dt); if (c.v < 0.5 && c.quer === 0) c.v = 0;
    const e = angDiff(Math.atan2(c.my - c.y, c.mx - c.x), c.a); c.a += clamp(e * 7, -1, 1) * Math.min(3.2, c.v / 13) * dt;
    c.x += Math.cos(c.a) * c.v * dt; c.y += Math.sin(c.a) * c.v * dt;
    batePlayer(run, c, fx);
  }
  for (const g of T.gente) if (g.vivo) andaGente(run, g, dt, fx);
}
function pensaCarro(run, c, rua, dt) {
  // em que trecho está, e os próximos
  // o avanço vem do quanto ele andou: só pela posição, quem corta a esquina ficaria rodando em volta do mesmo ponto
  const mira = 20 + c.hl * 0.5 + c.v * 0.12; let t = c.t;
  c.s = Math.max(c.s + (c.mx === undefined || Math.hypot(c.mx - c.x, c.my - c.y) < mira + 10 ? c.v * dt : 0), Math.min(t.L, (c.x - t.x) * t.ux + (c.y - t.y) * t.uy));
  for (let n = 0; n < 6 && c.s >= t.L; n++) { const q = c.plano.shift() || proximo(run.W.rede, t); if (!q) { c.vivo = false; return; } c.s -= t.L; c.t = t = q; }
  const ponto = (d) => { let q = t, s = Math.max(0, c.s) + d, i = 0; while (s > q.L && i < 6) { if (!c.plano[i]) { const n = proximo(run.W.rede, q); if (!n) break; c.plano.push(n); } s -= q.L; q = c.plano[i++]; } const o = meioLado(c, q) - (c.contorna > 0 ? 19 : 0); s = Math.min(s, q.L); return [q.x + q.ux * s - q.uy * o, q.y + q.uy * s + q.ux * o, q]; };
  const m = ponto(mira); c.mx = m[0]; c.my = m[1];
  const longe = ponto(48 + c.v * 0.55), vira = Math.max(Math.abs(angDiff(Math.atan2(longe[2].uy, longe[2].ux), c.a)), Math.abs(angDiff(Math.atan2(m[1] - c.y, m[0] - c.x), c.a)));
  let quer = TRANS.vel(t.larg) * c.gosto; if (vira > 0.4) quer = Math.min(quer, TRANS.esquina); if (vira > 1.2) quer = Math.min(quer, 32);
  c.parado = Math.max(0, c.parado - dt); c.ignora = Math.max(0, c.ignora - dt); c.contorna = Math.max(0, c.contorna - dt); if (c.parado > 0) quer = 0;
  // o que está na frente
  const ca = Math.cos(c.a), sa = Math.sin(c.a), vista = 46 + c.v * c.v / (2 * TRANS.freio) + c.v * 0.25; let trava = false, parou = false;
  for (const o of rua) {
    if (o === c || (c.ignora > 0 && !o.eu)) continue;
    const dx = o.x - c.x, dy = o.y - c.y; if (dx * dx + dy * dy > 32400) continue;
    const u = dx * ca + dy * sa, w = Math.abs(-dx * sa + dy * ca), cd = Math.cos(o.a - c.a), folga = 11 + (Math.abs(cd) < 0.7 ? o.hl * 0.8 : 0), vao = u - c.hl - o.hl * Math.max(0.5, Math.abs(cd));
    if (u <= 0 || w > folga || vao > vista) continue;
    if (c.contorna > 0 && o.v < 5) { quer = Math.min(quer, 24); continue; } // passando por fora de quem está parado
    if (o.fixo && o.v < 5 && vao < 20) parou = true;
    const vo = Math.max(0, o.v * cd); quer = Math.min(quer, vao < 9 ? 0 : Math.sqrt(vo * vo + 2 * TRANS.freio * 0.5 * (vao - 9))); if (vao < 16) trava = true;
  }
  for (const g of run.transito.gente) if (g.vivo && g.est !== 'anda' && g.est !== 'espera') { // alguém no asfalto
    const dx = g.x - c.x, dy = g.y - c.y, u = dx * ca + dy * sa, w = Math.abs(-dx * sa + dy * ca), vao = u - c.hl; if (u > 0 && w < 15 && vao < vista) quer = Math.min(quer, vao < 12 ? 0 : Math.sqrt(TRANS.freio * (vao - 12)));
  }
  c.quer = quer;
  // dois carros esperando um pelo outro na esquina: depois de um tempo, um deles passa
  // o jogador parado na faixa: espera um pouco e contorna. Fila parada fora da tela se desfaz
  c.espera = c.v < 3 ? c.espera + dt : 0; if (parou && c.espera > 2.5) { c.contorna = 3.5; c.espera = 0; }
  if (c.espera > 9 && Math.hypot(c.x - run.car.x, c.y - run.car.y) > raioTela()) c.vivo = false;
  c.preso = trava && c.v < 4 ? c.preso + dt : 0; if (c.preso > 3 + c.gosto * 2) { c.ignora = 1.6; c.preso = 0; }
}
// alguém vem vindo perto do ponto s da rua t? (segundos até chegar)
function vemCarro(t, s, rua, seg) {
  for (const o of rua) {
    const dx = o.x - t.x, dy = o.y - t.y, u = dx * t.ux + dy * t.uy - s, w = -dx * t.uy + dy * t.ux; if (Math.abs(w) > t.hw + 12) continue;
    const vu = o.v * (Math.cos(o.a) * t.ux + Math.sin(o.a) * t.uy); if (Math.abs(u) < o.hl + 12 || (u * vu < 0 && Math.abs(u) < Math.abs(vu) * seg + o.hl)) return true;
  }
  return false;
}
function pensaGente(run, g, rua, dt) {
  g.tempo -= dt;
  if (g.est === 'anda') {
    const fim = (g.dir > 0 && g.s > g.t.L - 46) || (g.dir < 0 && g.s < 46);
    if (fim || g.tempo < 0) { if (Math.random() < 0.6) { g.est = 'espera'; g.tempo = 9; } else { g.dir = -g.dir; g.tempo = 6 + Math.random() * 14; } if (fim && g.est === 'espera') g.dir = -g.dir; }
  } else if (g.est === 'espera') { if (!vemCarro(g.t, g.s, rua, 2.6)) { g.est = 'cruza'; g.lado = -g.lado; } else if (g.tempo < 0) { g.est = 'anda'; g.tempo = 8 + Math.random() * 10; } }
  else if (g.est === 'caido') { if (g.tempo < 0) { g.est = 'foge'; g.lado = g.off >= 0 ? 1 : -1; } }
  g.pressa = (g.est === 'cruza' && Math.hypot(g.x - run.car.x, g.y - run.car.y) < 60 + run.car.speed * 0.9 && run.car.speed > 30) || g.est === 'foge';
}
function andaGente(run, g, dt, fx) {
  const car = run.car, dx = g.x - car.x, dy = g.y - car.y;
  if (g.est === 'anda') g.s += g.dir * g.v * dt;
  else if (g.est === 'cruza' || g.est === 'foge') { const alvo = g.lado * (g.t.hw + 3.5), v = g.pressa ? TRANS.corre : g.v; g.off += clamp(alvo - g.off, -v * dt, v * dt); if (Math.abs(alvo - g.off) < 0.1) { g.est = 'anda'; g.tempo = 6 + Math.random() * 14; } }
  if (g.est === 'caido') { if (g.voo > 0) { g.voo -= dt; g.s += g.vs * dt; g.off = clamp(g.off + g.vo * dt, -g.t.hw - 5, g.t.hw + 5); } }
  poeGente(g);
  if (dx * dx + dy * dy > 900 || car.air) return;
  const ca = Math.cos(car.a), sa = Math.sin(car.a), u = dx * ca + dy * sa, w = -dx * sa + dy * ca; if (Math.abs(u) > 15.5 || Math.abs(w) > 8.5 || g.est === 'caido') return;
  if (car.speed > TRANS.toque) { // só um susto: cai, fica um pouco no chão e levanta
    g.est = 'caido'; g.tempo = 2.4; g.voo = 0.35; g.vs = clamp(car.vx * g.t.ux + car.vy * g.t.uy, -90, 90) * 0.6; g.vo = clamp(-car.vx * g.t.uy + car.vy * g.t.ux, -90, 90) * 0.6 + sign(w) * 20;
    car.vx *= 0.45; car.vy *= 0.45; if (fx && fx.susto) fx.susto(car); atropelou(run, fx);
  } else { g.off += (w >= 0 ? 1 : -1) * (ca * g.t.ux + sa * g.t.uy >= 0 ? 1 : -1) * 30 * dt; car.vx *= 0.9; car.vy *= 0.9; } // devagar, a pessoa só sai da frente
}
// o carro do jogador contra um do trânsito: círculos ao longo de cada um
function batePlayer(run, c, fx) {
  const car = run.car, dx0 = car.x - c.x, dy0 = car.y - c.y, al = c.hl + 26; if (dx0 * dx0 + dy0 * dy0 > al * al || car.air) return;
  const ca = Math.cos(car.a), sa = Math.sin(car.a), cc = Math.cos(c.a), sc = Math.sin(c.a), n = c.hl > 20 ? 6 : 3, R = c.hl > 20 ? 14 : 12.6;
  for (let i = 0; i < n; i++) for (const k of _carC) {
    const o = (i / (n - 1) * 2 - 1) * (c.hl - 6.5), dx = car.x + ca * k - c.x - cc * o, dy = car.y + sa * k - c.y - sc * o, d = Math.hypot(dx, dy); if (d >= R) continue;
    const nx = d > 0.01 ? dx / d : 1, ny = d > 0.01 ? dy / d : 0, pen = R - d, leve = c.hl > 20 ? 0 : 0.35;
    car.x += nx * pen * (1 - leve); car.y += ny * pen * (1 - leve); c.x -= nx * pen * leve; c.y -= ny * pen * leve;
    const vn = (car.vx - cc * c.v) * nx + (car.vy - sc * c.v) * ny;
    if (vn < 0) { const j = -vn * (leve ? 0.8 : 1.15); car.vx += nx * j; car.vy += ny * j; if (vn < -12) { c.parado = 1.4; c.v *= 0.3; } if (vn < -25 && car.hitT <= 0) { car.hitT = 0.25; run.hits++; if (fx) fx.crash(car, -vn, car.x - nx * 6, car.y - ny * 6, -1); } }
  }
}
// derrubou alguém: a ronda vem conversar. Enquanto ela está atrás, não chega outra
function atropelou(run, fx) {
  const n = run.viaturas[0]; run.transito.atropelos++;
  if (!n || perseguido(run)) return;
  chamaRonda(run, n); if (fx) fx.msg('Você derrubou uma pessoa: ' + n.nome + ' vem aí');
}
// desenho: poe(modelo, x, y, ângulo, altura, sombra) guarda na fila da ordem de profundidade
function desenhaTransito(run, tempo, poe) {
  const T = run.transito; if (!T) return;
  for (const c of T.carros) if (c.vivo) poe(c.m, c.x, c.y, c.a, 0);
  for (const g of T.gente) if (g.vivo) {
    if (g.est === 'caido') { poe(g.deitado, g.x, g.y, g.f, g.voo > 0 ? Math.sin(g.voo / 0.35 * Math.PI) * 9 : 0); continue; }
    const rua = Math.atan2(g.t.uy, g.t.ux), rumo = g.est === 'anda' ? rua + (g.dir > 0 ? 0 : Math.PI) : rua + (g.est === 'espera' ? -g.lado : g.lado) * Math.PI / 2;
    poe(g.m, g.x, g.y, rumo - Math.PI / 2, g.est === 'espera' ? 0 : Math.abs(Math.sin(tempo * (g.pressa ? 15 : 8) + g.f)) * 1.4);
  }
}
