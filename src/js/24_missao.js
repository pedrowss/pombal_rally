// ==== 24_missao.js ====
// ---------- fase aberta (missão): o mapa inteiro, sem trajeto ----------
// Uma fase com `aberto: true` não tem pista: `W.track` vira um toco invisível no ponto de
// partida, só para o código que espera uma pista continuar funcionando. Quem manda é `W.geo`
// (ruas, áreas e prédios) e `W.missao` (o destino). O norte do mapa fica para cima.
const MISSAO_RAIO = 9 * GEO_UPM; // distância do destino que conta como chegada

// alinha o toco de pista com a primeira rua e tira dele tudo o que é de corrida
function abreTrilha(tr, def) {
  const a = Math.atan2(-(def.rota[1][1] - def.rota[0][1]), def.rota[1][0] - def.rota[0][0]);
  for (let i = 0; i < tr.n; i++) { const d = (i - tr.startI) * STEP; tr.x[i] = Math.cos(a) * d; tr.y[i] = Math.sin(a) * d; tr.a[i] = a; tr.k[i] = 0; tr.surf[i] = SURF.tarmac; }
  tr.marks = []; tr.zones = []; tr.arcs = []; tr.notes = []; tr.splits = [];
  tr.index = { d2: 1e18, nearest: () => -1, cellEmpty: () => true }; // nenhum ponto do mundo está "na pista"
}
function preparaMissao(W) {
  const g = W.geo, R = g.def.rota, p = g.xf(R[R.length - 1]), r = geoRuaPerto(g, p[0], p[1]);
  W.missao = { x: r.x, y: r.y, nome: W.stage.destino, rua: r.nome };
  // a largada olha para o lado do caminho; se houver uma esquina a menos de 40 m, olha para o lado com mais rua
  const tr = W.track, r0 = geoRuaPerto(g, 0, 0), livre = (a) => { let d = 0; while (d < 900 && geoOnStreet(g, Math.cos(a) * (d + 6), Math.sin(a) * (d + 6))) d += 6; return d; };
  const p1 = g.xf(R[1]), ida = Math.abs(angDiff(r0.a, Math.atan2(p1[1], p1[0]))) < Math.PI / 2 ? r0.a : r0.a + Math.PI;
  const a0 = livre(ida) >= 40 * g.upm || livre(ida) >= livre(ida + Math.PI) ? ida : ida + Math.PI;
  for (let i = 0; i < tr.n; i++) { const d = (i - tr.startI) * STEP; tr.x[i] = Math.cos(a0) * d; tr.y[i] = Math.sin(a0) * d; tr.a[i] = a0; }
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of g.segs) if (s.kind === 0) { x0 = Math.min(x0, s.ax, s.bx); x1 = Math.max(x1, s.ax, s.bx); y0 = Math.min(y0, s.ay, s.by); y1 = Math.max(y1, s.ay, s.by); }
  W.limite = [x0, y0, x1, y1];
}

// ponto de rua mais perto. d: distância até o meio da rua; a: direção dela
function geoRuaPerto(g, x, y, filtro) {
  let m = null;
  for (const s of g.segs) {
    if (s.kind !== 0 || (filtro && !filtro(s))) continue;
    let t = ((x - s.ax) * s.dx + (y - s.ay) * s.dy) / s.l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = s.ax + s.dx * t, py = s.ay + s.dy * t, d = Math.hypot(x - px, y - py);
    if (!m || d < m.d) m = { d, x: px, y: py, s };
  }
  return m && { d: m.d, x: m.x, y: m.y, a: Math.atan2(m.s.dy, m.s.dx), hw: m.s.hw, nome: m.s.nome || '' };
}
// nome da rua debaixo do carro ('' fora do asfalto ou em rua sem nome)
function geoNomeRua(g, x, y) {
  let e = 0, nome = '';
  for (const s of geoCell(g, x, y) || []) {
    if (s.kind !== 0) continue;
    let t = ((x - s.ax) * s.dx + (y - s.ay) * s.dy) / s.l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - s.ax - s.dx * t, y - s.ay - s.dy * t) - s.hw;
    if (d < e) { e = d; nome = s.nome || ''; }
  }
  return nome;
}

// superfície sob o carro quando não há pista: asfalto, calçada, estacionamento ou terreno
function surfaceAberta(W, x, y, fi, out) {
  const g = W.geo, l = geoCell(g, x, y), e = l ? geoEdge(l, x, y).e : 1e9;
  const patio = e > 0 && g.areas.some(a => a.t === 'estac' && geoInArea(a, x, y));
  out.fi = fi || 0; out.i = 0; out.d = 0; out.ad = Math.max(0, e); out.half = 0; out.water = 0;
  out.on = e <= 0 || patio; out.edge = patio ? 0 : e;
  out.shoulder = !out.on && e < GEO_CALC;
  out.surf = out.on || out.shoulder ? SURF.tarmac : SURF.rough;
  return out;
}

// põe o carro no meio da rua mais próxima, virado para o lado em que ele já ia
function recolocaAberto(run) {
  const car = run.car, r = geoRuaPerto(run.W.geo, car.x, car.y), a = Math.abs(angDiff(r.a, car.a)) > Math.PI / 2 ? r.a + Math.PI : r.a;
  car.x = r.x; car.y = r.y; car.a = a; car.vx = car.vy = car.w = car.z = car.vz = 0; car.air = false; car.sink = 0; car.steer = 0; car.slip = 0;
}

// regras da missão, uma vez por passo da física
function stepMissao(run, fx) {
  const car = run.car, W = run.W, M = W.missao;
  if (car.speed > run.topSpeed) run.topSpeed = car.speed;
  run.falta = Math.hypot(M.x - car.x, M.y - car.y);
  if (run.falta0 == null) run.falta0 = run.falta;
  if (run.falta < MISSAO_RAIO) { run.finishT = run.t + run.penalty; run.state = 'done'; run.doneT = 0; if (fx) fx.finish(run); return; }
  if (run.tick % 12 === 0) { // o nome da rua aparece depois de firmar nela, não a cada esquina cruzada
    const n = geoNomeRua(W.geo, car.x, car.y);
    if (n && n !== run.rua) { run.ruaN = n === run.ruaV ? run.ruaN + 1 : 1; run.ruaV = n; if (run.ruaN >= 5) { run.rua = n; if (fx) fx.msg(n); } }
    else run.ruaN = 0;
    const L = W.limite, f = 260;
    if (car.x < L[0] - f || car.x > L[2] + f || car.y < L[1] - f || car.y > L[3] + f) { if (fx) fx.msg('Fim do mapa'); resetCar(run, 0); }
  }
}

// planta das ruas em metros do mapa (x leste, y para baixo), para o minimapa e o cartão da fase
function plantaCaixa(def) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const r of def.ruas) for (const p of r.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, -p[1]); y1 = Math.max(y1, -p[1]); }
  return { x0, y0, x1, y1 };
}
function desenhaPlanta(c, def, b, sc, ox, oy) {
  const linha = (o, cor, w) => { c.strokeStyle = cor; c.lineWidth = w; c.beginPath(); o.pts.forEach((p, i) => { const x = ox + (p[0] - b.x0) * sc, y = oy + (-p[1] - b.y0) * sc; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); };
  c.lineJoin = c.lineCap = 'round';
  for (const a of def.agua || []) linha(a, '#4c7a9a', Math.max(1, a.larg * sc));
  for (const t of def.trilhos || []) linha(t, '#8a7a6a', 1);
  for (const r of def.ruas) if (r.larg < 9) linha(r, 'rgba(243,240,230,.55)', Math.max(0.6, r.larg * sc));
  for (const r of def.ruas) if (r.larg >= 9) linha(r, r.larg >= 11 ? '#f2c230' : '#f3f0e6', Math.max(1.4, r.larg * sc));
}
