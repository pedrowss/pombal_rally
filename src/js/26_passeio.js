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
  const g = W.geo;
  return (g.def.lugares || []).filter(l => l.tipo === 'posto').map(l => { const q = g.xf(l.p); return Object.assign(naRede(W, q[0], q[1]), { nome: l.nome }); });
}
// no fim do cenário, com o mapa completo: acha os postos e tira os carros parados em cima do lugar de abastecer
function montaPostos(W) {
  const L = W.missao.postos = postosDoMapa(W); W.missao.destinos = destinosDoMapa(W);
  for (let i = 0; i < W.on; i++) if (W.om[i] >= 0 && /^parked/.test(W.models[W.om[i]].name) && L.some(p => Math.hypot(p.x - W.ox[i], p.y - W.oy[i]) < GAS.raio + 20)) { W.om[i] = -1; W.ofl[i] = 0; }
}
function iniciaPasseio(run) {
  const pol = typeof Save !== 'undefined' && Save.d.char === 'policia' ? 'federal' : 'policia';
  run.viaturas = [fazViatura(run, pol, 'atropelo', null)]; run.alvo = null; run.gps = null; run.destino = null; run.gpsT = 0;
  run.ms = { k: 0, posto: 'liberado', batidas: 0, hits0: 0, rondas: 0 }; // o que a viatura espera encontrar
  iniciaTransito(run);
  run.state = 'run'; run.count = 0; // não é corrida: sai andando, sem contagem
  run.nitro = novoNitro(); // só aqui, porque a Cidade aberta não tem ranking
  run.gas = { v: 1, px: run.car.x, py: run.car.y, enchendo: false, avisou: false, quadro: false };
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
  stepDestino(run, fx);
  if (!gasLigada()) { g.enchendo = false; g.avisou = false; return; }
  if (m < 5) g.v = Math.max(0, g.v - m / GAS.tanque); // um salto maior é o carro sendo recolocado
  const perto = postoPerto(run, car.x, car.y);
  if (g.enchendo) {
    const k = Math.max(0, 1 - 9 * DT); car.vx *= k; car.vy *= k; car.w *= k;
    g.v = Math.min(1, g.v + DT / GAS.encher);
    if (g.v >= 1) { g.enchendo = false; g.avisou = false; run.gpsT = 0; if (fx) { fx.msg('Tanque cheio'); if (fx.chime) fx.chime(); } }
    return;
  }
  // chegou ao posto e está parando (ou já sem motor): abastece
  if (perto && perto.d < GAS.raio && g.v < 0.95 && car.speed < GAS.parando && (car.brk > 0 || car.hb || car.speed < 5)) { g.enchendo = true; return; } // sem mensagem: ela cobriria o tanque enchendo
  if (g.v < GAS.reserva && !g.avisou) { g.avisou = true; run.gpsT = 0; if (fx) fx.msg('Gasolina na reserva'); }
  // acabou: o quadro só abre com o carro já parado
  if (g.v <= 0 && car.speed < 5 && perto) abreQuadro(fx, { selo: 'Cidade aberta', titulo: 'Acabou a gasolina', texto: 'O guincho leva você até o posto mais perto: ' + perto.p.nome + '. Se preferir passear sem se preocupar, desligue a gasolina. Dá para ligar de novo em Ajustes.',
    botoes: [['Chamar o guincho', () => { const p = perto.p; paraCarro(car, p.x, p.y, p.a); g.px = p.x; g.py = p.y; g.v = GAS.guincho; g.avisou = false; run.gpsT = 0; }],
      ['Desligar a gasolina', () => { g.v = 1; g.avisou = false; if (typeof Save !== 'undefined') { Save.d.set.gas = 0; Save.store(); } }]] });
}
// para onde a seta e o GPS apontam: o lugar escolhido no mapa grande ou, na reserva, o posto mais perto
// (a não ser que a gasolina ainda dê para chegar ao destino). Uma vez por segundo o caminho é refeito
const comprimentoPts = (r) => { let L = 0; for (let i = 2; i < r.length; i += 2) L += Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]); return L; };
function stepDestino(run, fx) {
  const car = run.car, g = run.gas, G = run.W.missao.grafo; let D = run.destino;
  if (D && Math.hypot(D.x - car.x, D.y - car.y) < CHEGOU) { run.destino = D = null; run.gpsT = 0; if (fx) { fx.msg('Você chegou'); if (fx.chime) fx.chime(); } }
  run.gpsT -= DT;
  if (run.gpsT <= 0) {
    run.gpsT = 1; run.alvo = run.gps = null;
    if (D) { run.alvo = D; run.gps = caminhoPts(G, car.x, car.y, D.x, D.y); }
    if (gasLigada() && g.v < GAS.reserva && !g.enchendo && !(D && comprimentoPts(run.gps) / run.W.geo.upm < g.v * GAS.tanque * 0.9)) {
      const p = postoPerto(run, car.x, car.y); if (p) { run.alvo = p.p; run.gps = caminhoPts(G, car.x, car.y, p.p.x, p.p.y); }
    }
  }
  if (run.alvo) run.falta = Math.hypot(run.alvo.x - car.x, run.alvo.y - car.y);
}
// os pontos importantes do mapa grande. nome: como está em `lugares`; diz: como aparece; p: entrada, quando o ponto do lugar não serve
const CHEGOU = 15 * GEO_UPM;
const DESTINOS = [
  { nome: 'Estádio Moça Bonita' }, { nome: 'Mocidade Independente', diz: 'Quadra da Mocidade' }, { nome: 'Bangu Shopping', p: [-6.2, -1428.4] }, { nome: 'Estação Bangu' },
  { nome: 'UPA Bangu' }, { nome: 'Hospital da Mulher', p: [-626.3, -1399.4] }, { nome: 'Museu de Bangu' }, { nome: 'Areninha Hermeto Pascoal', diz: 'Areninha Hermeto' },
  { nome: 'Praça Guilherme da Silveira', diz: 'Praça Guilherme' }, { nome: "Praça Santa Joana d'Arc", diz: 'Praça Santa Joana' }, { nome: 'Praça 1º de Maio' }, { nome: 'Guanabara', diz: 'Mercado Guanabara' },
];
// um ponto do mundo levado para o meio da rua mais perto que se liga à largada
function naRede(W, x, y) {
  const G = W.missao.grafo, e = trechoPerto(G, x, y), ax = G.x[G.ea[e]], ay = G.y[G.ea[e]], dx = G.x[G.eb[e]] - ax, dy = G.y[G.eb[e]] - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return { x: ax + dx * t, y: ay + dy * t, a: Math.atan2(dy, dx) };
}
function destinosDoMapa(W) {
  return DESTINOS.map(d => { const l = W.geo.def.lugares.find(q => q.nome === d.nome); if (!l && !d.p) return null; const q = W.geo.xf(d.p || l.p); return Object.assign(naRede(W, q[0], q[1]), { nome: d.diz || d.nome }); }).filter(Boolean);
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
