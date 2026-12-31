// ==== 26_passeio.js ====
// ---------- Cidade aberta (stage.passeio): andar sem missão, sem relógio e sem ranking ----------
// Usa o mapa e as regras da fase aberta (24_missao.js), mas `W.missao.alvos` é vazio e a fase nunca acaba.
// É o lugar para experimentar ideias novas antes de levar para as outras fases. A primeira é a gasolina.
// tanque: metros que um tanque cheio anda; reserva: fração em que o GPS passa a mostrar o posto mais perto;
// encher: segundos para encher do zero; raio: distância do ponto do posto em que dá para abastecer;
// parando: velocidade abaixo da qual frear no posto conta como parar.
const GAS = { tanque: 6000, reserva: 0.25, encher: 4, raio: 10 * GEO_UPM, parando: 60, guincho: 0.5 };
const gasLigada = () => typeof Save === 'undefined' || Save.d.set.gas !== 0;

// os postos de gasolina do mapa, presos ao ponto de rua mais perto que se liga à largada
function postosDoMapa(W) {
  const g = W.geo, G = W.missao.grafo;
  return (g.def.lugares || []).filter(l => l.tipo === 'posto').map(l => {
    const q = g.xf(l.p), e = trechoPerto(G, q[0], q[1]), ax = G.x[G.ea[e]], ay = G.y[G.ea[e]], dx = G.x[G.eb[e]] - ax, dy = G.y[G.eb[e]] - ay;
    const t = clamp(((q[0] - ax) * dx + (q[1] - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return { x: ax + dx * t, y: ay + dy * t, a: Math.atan2(dy, dx), nome: l.nome };
  });
}
// no fim do cenário, com o mapa completo: acha os postos e tira os carros parados em cima do lugar de abastecer
function montaPostos(W) {
  const L = W.missao.postos = postosDoMapa(W);
  for (let i = 0; i < W.on; i++) if (W.om[i] >= 0 && /^parked/.test(W.models[W.om[i]].name) && L.some(p => Math.hypot(p.x - W.ox[i], p.y - W.oy[i]) < GAS.raio + 20)) { W.om[i] = -1; W.ofl[i] = 0; }
}
function iniciaPasseio(run) {
  run.viaturas = []; run.alvo = null; run.gps = null;
  run.state = 'run'; run.count = 0; // não é corrida: sai andando, sem contagem
  run.gas = { v: 1, px: run.car.x, py: run.car.y, gpsT: 0, enchendo: false, avisou: false, quadro: false };
}
function postoPerto(run, x, y) {
  let m = null, md = 1e18;
  for (const p of run.W.missao.postos) { const d = Math.hypot(p.x - x, p.y - y); if (d < md) { md = d; m = p; } }
  return m && { p: m, d: md };
}
// o que a gasolina faz com os comandos: abastecendo, o carro espera; vazio, só rola e freia
const _gasInp = { steer: 0, thr: 0, brk: 0, hb: false };
function comandosGas(run, inp) {
  const g = run.gas; if (!g || !gasLigada() || (g.v > 0 && !g.enchendo)) return inp;
  _gasInp.steer = g.enchendo ? 0 : inp.steer; _gasInp.thr = 0; _gasInp.hb = !g.enchendo && inp.hb;
  _gasInp.brk = g.enchendo || run.car.vf < 6 ? 0 : inp.brk; // sem motor não há ré
  return _gasInp;
}
function stepPasseio(run, fx) {
  const car = run.car, g = run.gas;
  if (car.speed > run.topSpeed) run.topSpeed = car.speed;
  const m = Math.hypot(car.x - g.px, car.y - g.py) / run.W.geo.upm; g.px = car.x; g.py = car.y;
  if (!gasLigada()) { g.enchendo = false; run.alvo = run.gps = null; g.avisou = false; return; }
  if (m < 5) g.v = Math.max(0, g.v - m / GAS.tanque); // um salto maior é o carro sendo recolocado
  const perto = postoPerto(run, car.x, car.y);
  if (g.enchendo) {
    const k = Math.max(0, 1 - 9 * DT); car.vx *= k; car.vy *= k; car.w *= k;
    g.v = Math.min(1, g.v + DT / GAS.encher);
    if (g.v >= 1) { g.enchendo = false; g.avisou = false; run.alvo = run.gps = null; if (fx) { fx.msg('Tanque cheio'); if (fx.chime) fx.chime(); } }
    return;
  }
  // chegou ao posto e está parando (ou já sem motor): abastece
  if (perto && perto.d < GAS.raio && g.v < 0.95 && car.speed < GAS.parando && (car.brk > 0 || car.hb || car.speed < 5)) { g.enchendo = true; return; } // sem mensagem: ela cobriria o tanque enchendo
  if (g.v < GAS.reserva && perto) {
    if (!g.avisou) { g.avisou = true; g.gpsT = 0; if (fx) fx.msg('Gasolina na reserva'); }
    g.gpsT -= DT;
    if (g.gpsT <= 0) { g.gpsT = 1; run.alvo = perto.p; run.gps = caminhoPts(run.W.missao.grafo, car.x, car.y, perto.p.x, perto.p.y); }
    run.falta = Math.hypot(run.alvo.x - car.x, run.alvo.y - car.y);
  }
  // acabou: o quadro só abre com o carro já parado
  if (g.v <= 0 && car.speed < 5 && perto) abreQuadro(fx, { selo: 'Cidade aberta', titulo: 'Acabou a gasolina', texto: 'O guincho leva você até o posto mais perto: ' + perto.p.nome + '. Se preferir passear sem se preocupar, desligue a gasolina. Dá para ligar de novo em Ajustes.',
    botoes: [['Chamar o guincho', () => { const p = perto.p; paraCarro(car, p.x, p.y, p.a); g.px = p.x; g.py = p.y; g.v = GAS.guincho; g.avisou = false; run.alvo = run.gps = null; }],
      ['Desligar a gasolina', () => { g.v = 1; g.avisou = false; if (typeof Save !== 'undefined') { Save.d.set.gas = 0; Save.store(); } }]] });
}
// no chão: o lugar de parar em cada posto
function desenhaPostos(ctx, run) {
  const L = run.W.missao && run.W.missao.postos; if (!L || !run.gas || !gasLigada()) return;
  for (const p of L) {
    const x = scrX(p.x, p.y), y = scrY(p.x, p.y), r = GAS.raio; if (x < -r || x > V.W + r || y < -r || y > V.H + r) continue;
    ctx.fillStyle = 'rgba(242,194,48,.22)'; ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * SQ, 0, 0, TAU); ctx.fill(); ctx.stroke();
  }
}
