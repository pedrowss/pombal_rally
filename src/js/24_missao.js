// ==== 24_missao.js ====
// ---------- fase aberta (missão): o mapa inteiro, sem trajeto ----------
// Uma fase com `aberto: true` não tem pista: `W.track` vira um toco invisível no ponto de
// partida, só para o código que espera uma pista continuar funcionando. Quem manda é `W.geo`
// (ruas, áreas e prédios) e `W.missao`: os objetivos em ordem, o posto da Federal e o grafo
// das ruas, que serve ao GPS do minimapa e à viatura. O norte do mapa fica para cima.
const MISSAO_RAIO = 9 * GEO_UPM; // distância do objetivo que conta como chegada
// o posto e a ronda: tamanho da zona de parada, segundos parado, batidas toleradas (antes da primeira ronda e antes das
// seguintes) e como a fuga termina
const BLITZ = { zona: 60, saiu: 115, espera: 5, batidas: 10, batidasDepois: 30, longe: 80 * GEO_UPM, longeT: 4, multa: 10 };

// alinha o toco de pista com a primeira rua e tira dele tudo o que é de corrida
function abreTrilha(tr, def) {
  const a = Math.atan2(-(def.rota[1][1] - def.rota[0][1]), def.rota[1][0] - def.rota[0][0]);
  for (let i = 0; i < tr.n; i++) { const d = (i - tr.startI) * STEP; tr.x[i] = Math.cos(a) * d; tr.y[i] = Math.sin(a) * d; tr.a[i] = a; tr.k[i] = 0; tr.surf[i] = SURF.tarmac; }
  tr.marks = []; tr.zones = []; tr.arcs = []; tr.notes = []; tr.splits = [];
  tr.index = { d2: 1e18, nearest: () => -1, cellEmpty: () => true }; // nenhum ponto do mundo está "na pista"
}
function preparaMissao(W) {
  const g = W.geo, def = g.def, R = def.rota;
  const naRua = (p) => { const q = g.xf(p); return geoRuaPerto(g, q[0], q[1]); };
  const alvos = def.objetivos.map(o => { const r = naRua(o.p); return { x: r.x, y: r.y, nome: o.nome, rua: r.nome }; });
  const pr = def.posto && naRua(def.posto), posto = pr && { x: pr.x, y: pr.y, a: pr.a, ca: Math.cos(pr.a), sa: Math.sin(pr.a), hw: pr.hw, rua: pr.nome, antes: def.postoAntes };
  if (posto) g.lombadas.push({ x: posto.x, y: posto.y, ca: posto.ca, sa: posto.sa, hw: posto.hw }); // faixa amarela e preta no chão, na linha da cancela
  W.missao = { alvos, posto, grafo: null, desafios: marcaDesafios(W) };
  // a largada olha para o lado do caminho; se houver uma esquina a menos de 40 m, olha para o lado com mais rua
  const tr = W.track, r0 = geoRuaPerto(g, 0, 0), livre = (a) => { let d = 0; while (d < 900 && geoOnStreet(g, Math.cos(a) * (d + 6), Math.sin(a) * (d + 6))) d += 6; return d; };
  const p1 = g.xf(R[1]), ida = Math.abs(angDiff(r0.a, Math.atan2(p1[1], p1[0]))) < Math.PI / 2 ? r0.a : r0.a + Math.PI;
  const a0 = livre(ida) >= 40 * g.upm || livre(ida) >= livre(ida + Math.PI) ? ida : ida + Math.PI;
  for (let i = 0; i < tr.n; i++) { const d = (i - tr.startI) * STEP; tr.x[i] = Math.cos(a0) * d; tr.y[i] = Math.sin(a0) * d; tr.a[i] = a0; }
  limitaMapa(W);
  if (!def.antes) W.missao.grafo = fazGrafo(g); // o mapa que ainda vai crescer faz o grafo no fim (placeScenery)
}
function limitaMapa(W) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of W.geo.segs) if (s.kind === 0) { x0 = Math.min(x0, s.ax, s.bx); x1 = Math.max(x1, s.ax, s.bx); y0 = Math.min(y0, s.ay, s.by); y1 = Math.max(y1, s.ay, s.by); }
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

// ---------- grafo das ruas: um nó em cada ponto das ruas do mapa; ruas que se cruzam dividem o nó ----------
function fazGrafo(g) {
  const id = new Map(), G = { x: [], y: [], adj: [], trechos: [] };
  const no = (p, q) => { const k = p[0] + ',' + p[1]; let i = id.get(k); if (i === undefined) { i = G.x.length; id.set(k, i); G.x.push(q[0]); G.y.push(q[1]); G.adj.push([]); } return i; };
  g.def.ruas.forEach((r, ri) => {
    if (r.ped) return;
    const w = g.ruas[ri]; let a = -1;
    r.pts.forEach((p, k) => { const b = no(p, w.pts[k]); if (a >= 0 && a !== b) { const L = Math.hypot(G.x[a] - G.x[b], G.y[a] - G.y[b]); G.adj[a].push(b, L); G.adj[b].push(a, L); G.trechos.push([a, b, ri]); } a = b; });
  });
  // só valem os nós ligados à largada: pedaços soltos do mapa não entram em caminho nenhum
  const n = G.x.length; G.ok = new Uint8Array(n); G.d = new Float64Array(n); G.ant = new Int32Array(n);
  let s = 0; for (let i = 1; i < n; i++) if (G.x[i] * G.x[i] + G.y[i] * G.y[i] < G.x[s] * G.x[s] + G.y[s] * G.y[s]) s = i;
  const fila = [s]; G.ok[s] = 1;
  while (fila.length) { const u = fila.pop(), l = G.adj[u]; for (let k = 0; k < l.length; k += 2) if (!G.ok[l[k]]) { G.ok[l[k]] = 1; fila.push(l[k]); } }
  // as arestas dos nós válidos, uma vez cada
  G.ea = []; G.eb = [];
  for (let u = 0; u < n; u++) if (G.ok[u]) { const l = G.adj[u]; for (let k = 0; k < l.length; k += 2) if (l[k] > u) { G.ea.push(u); G.eb.push(l[k]); } }
  return G;
}
// o trecho de rua (aresta do grafo) mais perto de um ponto: devolve os dois nós das pontas
function trechoPerto(G, x, y) {
  let m = -1, md = 1e18;
  for (let e = 0; e < G.ea.length; e++) {
    const a = G.ea[e], b = G.eb[e], ax = G.x[a], ay = G.y[a], dx = G.x[b] - ax, dy = G.y[b] - ay;
    let t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - ax - dx * t, ey = y - ay - dy * t, d = ex * ex + ey * ey;
    if (d < md) { md = d; m = e; }
  }
  return m;
}
// caminho mais curto pelas ruas de um ponto a outro, em pontos [x, y, x, y, ...].
// Os dois pontos entram pelo trecho de rua em que estão, e não pelo nó mais próximo, que pode
// ficar em outra rua. A busca (Dijkstra) parte do destino e cobre o grafo inteiro.
// Com G.veda (Cidade aberta) respeita a mão das ruas; se assim não houver caminho, vale qualquer sentido.
function caminhoPts(G, x0, y0, x1, y1, livre) {
  const veda = !livre && G.veda;
  const d = G.d, ant = G.ant, hd = [], hn = [], out = [x0, y0];
  const poe = (v, nd, de) => { if (nd >= d[v]) return; d[v] = nd; ant[v] = de; let i = hn.length; hd.push(nd); hn.push(v); while (i > 0) { const p = (i - 1) >> 1; if (hd[p] <= nd) break; hd[i] = hd[p]; hn[i] = hn[p]; i = p; } hd[i] = nd; hn[i] = v; };
  d.fill(1e18);
  const e1 = trechoPerto(G, x1, y1), e0 = trechoPerto(G, x0, y0);
  for (const v of [G.ea[e1], G.eb[e1]]) if (!veda || !veda(v, v === G.ea[e1] ? G.eb[e1] : G.ea[e1])) poe(v, Math.hypot(G.x[v] - x1, G.y[v] - y1), -1);
  while (hn.length) {
    const du = hd[0], u = hn[0], ld = hd.pop(), ln = hn.pop(); // tira o menor e desce o último
    if (hn.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn.length) break; if (c + 1 < hn.length && hd[c + 1] < hd[c]) c++; if (hd[c] >= ld) break; hd[i] = hd[c]; hn[i] = hn[c]; i = c; } hd[i] = ld; hn[i] = ln; }
    if (du > d[u]) continue;
    const l = G.adj[u];
    for (let k = 0; k < l.length; k += 2) if (!veda || !veda(l[k], u)) poe(l[k], du + l[k + 1], u);
  }
  if (e0 !== e1) { // no mesmo trecho o caminho é a linha reta
    const a = G.ea[e0], b = G.eb[e0];
    const custo = (v, w) => veda && veda(w, v) ? 1e18 : Math.hypot(G.x[v] - x0, G.y[v] - y0) + d[v], ka = custo(a, b), kb = custo(b, a);
    if (veda && Math.min(ka, kb) >= 1e18) return caminhoPts(G, x0, y0, x1, y1, true);
    let u = ka <= kb ? a : b;
    for (; u >= 0; u = ant[u]) out.push(G.x[u], G.y[u]);
  }
  out.push(x1, y1);
  return out;
}

// superfície sob o carro quando não há pista: asfalto, calçada, estacionamento ou terreno
function surfaceAberta(W, x, y, fi, out) {
  const g = W.geo, l = geoCell(g, x, y), e = l ? geoEdge(l, x, y).e : 1e9;
  const patio = e > 0 && geoVizinhos(g, x, y).areas.some(a => a.t === 'estac' && geoInArea(a, x, y));
  out.fi = fi || 0; out.i = 0; out.d = 0; out.ad = Math.max(0, e); out.half = 0; out.water = 0;
  out.on = e <= 0 || patio; out.edge = patio ? 0 : e;
  out.shoulder = !out.on && e < GEO_CALC;
  out.surf = out.on || out.shoulder ? SURF.tarmac : SURF.rough;
  if (out.on && g.buracos.length && geoBuraco(g, x, y)) out.surf = SURF.rough;
  return out;
}

function paraCarro(car, x, y, a) { car.x = x; car.y = y; car.a = a; car.vx = car.vy = car.w = car.z = car.vz = 0; car.air = false; car.sink = 0; car.steer = 0; car.slip = 0; }
// põe o carro no meio da rua mais próxima, virado para o lado em que ele já ia
function recolocaAberto(run) {
  const car = run.car, r = geoRuaPerto(run.W.geo, car.x, car.y);
  paraCarro(car, r.x, r.y, Math.abs(angDiff(r.a, car.a)) > Math.PI / 2 ? r.a + Math.PI : r.a);
}

// ---------- a missão: objetivos em ordem, o posto da Federal e a polícia das batidas ----------
// Duas viaturas: a da Federal, encostada no posto, e a da ronda, que só aparece quando o jogador
// bate demais. A ronda é o Puliça; se o jogador estiver jogando de Puliça, quem vem é a Federal.
function fazViatura(run, quem, motivo, casa) {
  const c = makeCar('tundra', CHAR_BY_ID[quem].paint), sp = run.car.spec;
  // arranca mais forte e vira melhor que o jogador, mas perde um pouco na velocidade final: na reta comprida dá para abrir
  const normal = Object.assign({}, c.spec, { top: sp.top * 0.9, power: sp.power * 1.3, grip: 1.3, steer: 1.25, drive: 'awd' });
  // até chegar perto e fazer a pergunta ela vem mais rápida que o jogador, para alcançar quem passou embalado
  const arranque = Object.assign({}, normal, { top: sp.top * 1.3, power: sp.power * 1.8 });
  c.spec = normal; if (casa) paraCarro(c, casa.x, casa.y, casa.a);
  // a viatura anda com a mesma física do jogador, mas não bate no cenário, para nunca ficar presa
  return { car: c, quem, nome: CHAR_BY_ID[quem].name, motivo, casa, normal, arranque, estado: casa ? 'parado' : 'fora', rota: [], rotaT: 0, longeT: 0, pertoT: 0, espera: 0, perguntou: false, sirene: false,
    inp: { steer: 0, thr: 0, brk: 0, hb: false }, pr: { W: run.W, state: 'run', livre: true, wet: false, atravessa: 1, hits: 0 } };
}
function iniciaMissao(run) {
  if (run.W.stage.passeio) return iniciaPasseio(run);
  const M = run.W.missao, P = M.posto;
  run.ms = { k: 0, posto: 'pendente', dentro: false, parado: 0, avisou: false, gpsT: 0, falta0: 0, naoT: 0, batidas: 0, hits0: 0, rondas: 0 };
  run.alvo = M.alvos[0]; run.gps = null;
  const dePolicia = typeof Save !== 'undefined' && Save.d.char === 'policia';
  run.viaturas = [];
  if (P) run.viaturas.push(fazViatura(run, 'federal', 'posto', { x: P.x + P.ca * 38 - P.sa * (P.hw - 9), y: P.y + P.sa * 38 + P.ca * (P.hw - 9), a: P.a })); // encostada logo depois da cancela
  run.viaturas.push(fazViatura(run, dePolicia ? 'federal' : 'policia', 'batidas', null));
  if (run.W.stage.correio) { run.ms.noPrazo = 0; abrePrazo(run, 0, 0); }
  if (DEPURA.etapa) pulaEtapa(run);
}
// modo debug (só local, ligado pelo admin): começa a missão numa etapa adiante, ou logo antes do posto.
// etapa: 1, 2, 3... (0 = desligado); posto: true põe o carro a 70 m da cancela.
const DEPURA = { etapa: 0, posto: false };
function pulaEtapa(run) {
  const M = run.W.missao, ms = run.ms, P = M.posto, k = clamp(DEPURA.etapa - 1, 0, M.alvos.length - 1);
  ms.k = k; run.alvo = M.alvos[k]; ms.falta0 = 0; ms.gpsT = 0;
  if (P && k > P.antes) { ms.posto = 'liberado'; abreBarreira(run.W); }
  if (P && DEPURA.posto && k === P.antes) paraCarro(run.car, P.x - P.ca * 420, P.y - P.sa * 420, P.a);
  else if (k > 0) { const r = geoRuaPerto(run.W.geo, M.alvos[k - 1].x, M.alvos[k - 1].y); paraCarro(run.car, r.x, r.y, r.a); if (run.W.stage.correio) abrePrazo(run, r.x, r.y); }
}
const abreQuadro = (fx, o) => { if (fx && fx.quadro) fx.quadro(o); else o.botoes[0][1](); };
const perseguido = (run) => run.viaturas.find(n => n.estado === 'atras');

// regras da missão, uma vez por passo da física
function stepMissao(run, fx) {
  if (run.W.stage.passeio) {
    stepPasseio(run, fx); stepTransito(run, fx);
    for (const n of run.viaturas) if (n.estado === 'atras' || n.estado === 'volta') stepViatura(run, n, fx);
    return passaRua(run, fx);
  }
  const car = run.car, W = run.W, M = W.missao, ms = run.ms, dt = DT, alvo = run.alvo;
  if (car.speed > run.topSpeed) run.topSpeed = car.speed;
  run.falta = Math.hypot(alvo.x - car.x, alvo.y - car.y);
  if (!ms.falta0) ms.falta0 = run.falta;
  run.prog = (ms.k + clamp(1 - run.falta / ms.falta0, 0, 1)) / M.alvos.length; // barra de progresso
  if (M.posto) stepPosto(run, fx);
  if (W.stage.correio) stepCorreio(run, fx);
  stepBatidas(run, fx);
  for (const n of run.viaturas) if (n.estado === 'atras' || n.estado === 'volta') stepViatura(run, n, fx);
  // chegada ao objetivo
  ms.naoT = Math.max(0, ms.naoT - dt);
  if (run.falta < MISSAO_RAIO && run.alvo === alvo) {
    const atras = perseguido(run);
    if (atras) { if (ms.naoT <= 0) { ms.naoT = 4; if (fx) fx.msg(atras.nome + ' ainda está atrás de você'); } }
    else if (W.stage.correio && car.speed > CORREIO.parado) { if (ms.naoT <= 0) { ms.naoT = 3; if (fx) fx.msg('Pare no círculo'); } }
    else if (M.posto && ms.k === M.posto.antes && ms.posto !== 'liberado') { if (ms.naoT <= 0) { ms.naoT = 4; if (fx) fx.msg('Antes, passe pelo posto da Federal'); } }
    else if (W.stage.correio && entregaCarta(run, fx)) { /* o quadro da entrega já abriu */ }
    else if (ms.k === M.alvos.length - 1) { run.finishT = run.t + run.penalty; run.state = 'done'; run.doneT = 0; run.prog = 1; if (fx) fx.finish(run); return; }
    else {
      ms.k++; ms.falta0 = 0; ms.gpsT = 0; run.alvo = M.alvos[ms.k];
      if (fx && fx.chime) fx.chime();
      abreQuadro(fx, { selo: 'Objetivo ' + ms.k + ' de ' + M.alvos.length + ' concluído', titulo: 'Você chegou: ' + alvo.nome, texto: 'Próxima missão: vá até ' + run.alvo.nome + (run.alvo.rua ? ', na ' + run.alvo.rua : '') + '. O mapa mostra um caminho, mas você escolhe as ruas.', botoes: [['Seguir', () => { }]] });
    }
  }
  // GPS: o caminho sugerido até o objetivo, passando pelo posto enquanto ele for obrigatório
  ms.gpsT -= dt;
  if (ms.gpsT <= 0) {
    ms.gpsT = 1; const a = run.alvo;
    if (M.posto && ms.k === M.posto.antes && ms.posto === 'pendente') run.gps = caminhoPts(M.grafo, car.x, car.y, M.posto.x, M.posto.y).concat(caminhoPts(M.grafo, M.posto.x, M.posto.y, a.x, a.y).slice(2));
    else run.gps = caminhoPts(M.grafo, car.x, car.y, a.x, a.y);
  }
  passaRua(run, fx);
}
// o nome da rua debaixo do carro e a borda do mapa
function passaRua(run, fx) {
  const car = run.car, W = run.W;
  if (run.tick % 12 === 0) { // o nome da rua só troca depois de o carro firmar nela, não a cada esquina cruzada
    const n = geoNomeRua(W.geo, car.x, car.y);
    if (n && n !== run.rua) { run.ruaN = n === run.ruaV ? run.ruaN + 1 : 1; run.ruaV = n; if (run.ruaN >= 5) run.rua = n; }
    else run.ruaN = 0;
    const L = W.limite, f = 260;
    if (car.x < L[0] - f || car.x > L[2] + f || car.y < L[1] - f || car.y > L[3] + f) { if (fx) fx.msg('Fim do mapa'); resetCar(run, 0); }
  }
}

// o posto: quem para dentro da zona por alguns segundos é liberado; quem rompe a barreira é perseguido.
// Nada disso é avisado antes; a pista dá os sinais (cabine, cancela, cones, barreiras, faixa no chão, viatura).
function stepPosto(run, fx) {
  const car = run.car, ms = run.ms, P = run.W.missao.posto;
  if (ms.posto !== 'pendente') return;
  const dx = car.x - P.x, dy = car.y - P.y, u = dx * P.ca + dy * P.sa, v = -dx * P.sa + dy * P.ca;
  if (Math.abs(u) < BLITZ.zona && Math.abs(v) < P.hw + 6) {
    ms.dentro = true;
    if (car.speed < 5) {
      ms.parado += DT;
      if (ms.parado > 0.8 && !ms.avisou) { ms.avisou = true; if (fx) fx.msg('Documentos, por favor'); }
      if (ms.parado >= BLITZ.espera) { ms.posto = 'liberado'; ms.gpsT = 0; abreBarreira(run.W); if (fx) { fx.msg('Liberado. Pode seguir'); if (fx.chime) fx.chime(); } }
    } else { ms.parado = 0; ms.avisou = false; }
  } else if (ms.dentro && Math.hypot(dx, dy) > BLITZ.saiu) { // passou direto
    ms.dentro = false; ms.parado = 0; ms.posto = 'fugindo'; soltaViatura(run.viaturas[0]);
  }
}
// liberado: as barreiras saem da frente
function abreBarreira(W) { for (const o of W.missao.barreiras || []) W.ofl[o] |= OB_GONE; }
// batidas: passou do limite, a ronda é chamada e aparece numa rua atrás do jogador.
// Depois da primeira ronda o limite sobe e a contagem continua sem aparecer na tela, até o fim da partida
function stepBatidas(run, fx) {
  const ms = run.ms, n = run.viaturas.find(v => v.motivo === 'batidas'), car = run.car;
  if (run.hits <= ms.hits0) return;
  const novas = run.hits - ms.hits0; ms.hits0 = run.hits;
  if (perseguido(run)) return; // já tem polícia atrás
  ms.batidas += novas;
  if (ms.batidas <= (ms.rondas ? BLITZ.batidasDepois : BLITZ.batidas)) { if (fx && !ms.rondas) fx.msg('Batida ' + ms.batidas + ' de ' + BLITZ.batidas); return; }
  ms.rondas++;
  chamaRonda(run, n);
  if (fx) fx.msg('Bateu demais: ' + n.nome + ' vem aí');
}
// a viatura aparece numa rua perto, de preferência atrás do jogador
function chamaRonda(run, n) {
  const car = run.car;
  const G = run.W.missao.grafo, ca = Math.cos(car.a), sa = Math.sin(car.a);
  let m = -1, mp = 1e18;
  for (let i = 0; i < G.x.length; i++) {
    if (!G.ok[i]) continue;
    const dx = G.x[i] - car.x, dy = G.y[i] - car.y, d = Math.hypot(dx, dy), p = Math.abs(d - 800) + (dx * ca + dy * sa > 0 ? 500 : 0); // uns 130 m, de preferência por trás
    if (p < mp) { mp = p; m = i; }
  }
  n.casa = { x: G.x[m], y: G.y[m], a: Math.atan2(car.y - G.y[m], car.x - G.x[m]) };
  paraCarro(n.car, n.casa.x, n.casa.y, n.casa.a); soltaViatura(n);
}
function soltaViatura(n) { n.estado = 'atras'; n.rota = []; n.rotaT = 0; n.longeT = 0; n.pertoT = 0; n.espera = 0; n.perguntou = false; n.sirene = false; }
// a perseguição acabou sem prisão (parou, levou a bronca ou despistou): a viatura vai embora
function fimDaFuga(run, n) {
  const ms = run.ms;
  if (n.motivo === 'posto') { ms.posto = 'liberado'; ms.dentro = false; ms.parado = 0; abreBarreira(run.W); } else ms.batidas = 0;
  ms.gpsT = 0; n.estado = 'volta'; n.sirene = false; n.rota = []; n.rotaT = 0;
}
// uma viatura: vem pelas ruas, pergunta se o jogador vai parar e, se ele fugir, liga a sirene. Um toque prende
function stepViatura(run, n, fx) {
  const car = run.car, c = n.car, G = run.W.missao.grafo, dt = DT, inp = n.inp;
  const atras = n.estado === 'atras', tx = atras ? car.x : n.casa.x, ty = atras ? car.y : n.casa.y;
  const dist = Math.hypot(tx - c.x, ty - c.y);
  // para onde apontar: de perto, direto no alvo; de longe, pelo caminho das ruas
  let ax = tx, ay = ty;
  if (dist > 300) {
    n.rotaT -= dt;
    if (n.rotaT <= 0 || !n.rota.length) { n.rotaT = 0.6; n.rota = caminhoPts(G, c.x, c.y, tx, ty, true); n.rota.splice(0, 2); }
    while (n.rota.length > 2 && Math.hypot(n.rota[0] - c.x, n.rota[1] - c.y) < 55) n.rota.splice(0, 2);
    ax = n.rota[0]; ay = n.rota[1];
  } else n.rota.length = 0;
  const err = angDiff(Math.atan2(ay - c.y, ax - c.x), c.a), v = c.speed;
  let quer = atras ? 400 : 130;
  if (Math.abs(err) > 0.45) quer = Math.min(quer, 70); if (Math.abs(err) > 1.3) quer = 35;
  if (!atras && dist < 160) quer = Math.min(quer, 30 + dist * 0.4);
  if (atras && !n.perguntou && dist < 220) quer = Math.min(quer, car.speed + 30); // chega perto sem atropelar
  n.espera = Math.max(0, n.espera - dt);
  if (n.espera > 0) quer = 0; // depois do "não", dá um instante para o jogador arrancar
  inp.steer = clamp(err * 3, -1, 1); inp.thr = v < quer ? 1 : 0; inp.brk = v > quer + 18 ? 1 : 0;
  c.spec = atras && !n.perguntou ? n.arranque : n.normal;
  stepCar(n.pr, c, inp, dt, null);
  if (!atras) { if (dist < 30) { paraCarro(c, n.casa.x, n.casa.y, n.casa.a); n.estado = n.motivo === 'posto' ? 'parado' : 'fora'; } return; }
  const dx = car.x - c.x, dy = car.y - c.y, d = Math.hypot(dx, dy) || 1;
  if (d < 17) { // as duas latarias se encostam
    const nx = dx / d, ny = dy / d, pen = (17 - d) / 2;
    car.x += nx * pen; car.y += ny * pen; c.x -= nx * pen; c.y -= ny * pen;
    if (n.perguntou && n.espera <= 0) { if (fx && fx.crash) fx.crash(car, 70, (car.x + c.x) / 2, (car.y + c.y) / 2, -1); return prisao(run, n, fx); }
  }
  // a pergunta: um momento depois de chegar na traseira. Antes dela, encostar não conta
  if (!n.perguntou) {
    if (d < 110) n.pertoT += dt;
    if (n.pertoT > 0.7 || d < 17) {
      n.perguntou = true;
      const posto = n.motivo === 'posto', passeio = !!run.W.stage.passeio, sinal = n.motivo === 'sinal', multa = () => { car.vx = car.vy = car.w = 0; run.penalty += BLITZ.multa; fimDaFuga(run, n); if (fx) fx.msg(passeio ? 'Levou uma bronca' : 'Bronca: +' + BLITZ.multa + ' s'); };
      abreQuadro(fx, { retrato: n.quem, selo: n.nome, titulo: sinal ? 'Você furou o sinal' : passeio ? 'Você derrubou uma pessoa' : posto ? 'Você passou da barreira' : 'Você está batendo em tudo',
        texto: (sinal ? 'Foram ' + TRANS.furos + ' sinais vermelhos.' : passeio ? 'Foi só um susto, ela já levantou. Mas pedestre tem a preferência.' : posto ? 'Era para parar no posto e esperar a liberação.' : 'Já foram mais de ' + (run.ms.rondas > 1 ? BLITZ.batidasDepois : BLITZ.batidas) + ' batidas.') + ' Vai parar? Se não parar, eu ligo a sirene e vou atrás. Se eu encostar, acabou.',
        botoes: [['Sim, vou parar', multa], ['Não', () => { n.sirene = true; n.espera = 2; }]] });
    }
    return;
  }
  // despistou: longe da viatura por alguns segundos
  n.longeT = d > BLITZ.longe ? n.longeT + dt : 0;
  if (n.longeT > BLITZ.longeT) { fimDaFuga(run, n); if (fx) fx.msg('Você despistou: ' + n.nome); }
}
// preso: o carro para de vez. Recomeça só este objetivo, do ponto onde ele começou, com o posto de novo pela frente
function prisao(run, n, fx) {
  const ms = run.ms, M = run.W.missao, de = ms.k > 0 ? M.alvos[ms.k - 1] : { x: 0, y: 0 };
  for (const v of run.viaturas) { v.sirene = false; if (v.motivo === 'posto') { paraCarro(v.car, v.casa.x, v.casa.y, v.casa.a); v.estado = 'parado'; } else v.estado = 'fora'; }
  if (ms.posto === 'fugindo') ms.posto = 'pendente';
  ms.dentro = false; ms.parado = 0; ms.batidas = 0; ms.hits0 = run.hits; ms.gpsT = 0; ms.falta0 = 0;
  const r = geoRuaPerto(run.W.geo, de.x, de.y);
  paraCarro(run.car, r.x, r.y, r.a); run.prisoes = (run.prisoes || 0) + 1;
  if (run.W.stage.passeio) return abreQuadro(fx, { retrato: n.quem, selo: n.nome, titulo: 'Você foi preso', texto: 'A viatura encostou. Você volta para onde o passeio começou.', botoes: [['Voltar a passear', () => { }]] });
  if (run.W.stage.correio) run.car.a = abrePrazo(run, r.x, r.y); // a mesma carta, com o prazo inteiro de novo e já virado para o caminho
  abreQuadro(fx, { retrato: n.quem, selo: n.nome, titulo: 'Você foi preso', texto: 'A viatura encostou e o carro não sai mais do lugar. ' + (run.W.stage.correio ? 'Você volta para onde pegou esta carta' + (ms.atrasada ? '.' : ', com o prazo inteiro de novo.') : 'Você volta para ' + (ms.k > 0 ? de.nome : 'a largada') + ' e recomeça este objetivo: ' + run.alvo.nome + '.'), botoes: [['Recomeçar o objetivo', () => { }]] });
}

// ---------- Correio do Pombal (stage.correio): cartas com prazo e desafios montados na rua ----------
// Cada carta tem um prazo, calculado pelo caminho e pelo carro. Atrasar custa segundos, mas nunca acaba com a fase.
// ref: ritmo esperado, em unidades por segundo, para um carro com top = 1; folga: segundos a mais em toda carta.
const CORREIO = { ref: 120, folga: 12, atraso: 10, parado: 45, medalhas: [3, 5, 6] }; // medalhas: cartas no prazo para bronze, prata e ouro
function abrePrazo(run, x, y) {
  const c = caminhoPts(run.W.missao.grafo, x, y, run.alvo.x, run.alvo.y); let L = 0;
  for (let i = 2; i < c.length; i += 2) L += Math.hypot(c[i] - c[i - 2], c[i + 1] - c[i - 1]);
  // ms.atrasada só volta a falso numa carta nova: quem é preso já atrasado não paga duas vezes
  run.ms.prazo = CORREIO.folga + L / (CORREIO.ref * Math.min(1, run.car.spec.top));
  return Math.atan2(c[3] - y, c[2] - x); // para que lado começa o caminho
}
// quem recebe a carta k: se for o próprio piloto que está dirigindo, outro assina por ele
function quemRecebe(run, k) {
  const o = run.W.geo.def.objetivos[k], temSave = typeof Save !== 'undefined', c = CHAR_BY_ID[o.quem];
  if (temSave && Save.d.char === o.quem) return { retrato: 'decon', nome: CHAR_BY_ID.decon.name, fala: 'Quem devia receber está ao volante, então eu assino. Quem sou eu? Depende da hora.' };
  return c.secret && !(temSave && charOpen(c)) ? { retrato: o.quem + ':s', nome: '???', fala: o.fala } : { retrato: o.quem, nome: c.name, fala: o.fala };
}
const proximaCarta = (run, k) => { const o = run.W.geo.def.objetivos[k]; return quemRecebe(run, k).nome + ', ' + o.onde + '. ' + o.dica; };
function quadroInicio(run) {
  const k = run.ms.k; // só passa de zero no modo debug
  return { retrato: quemRecebe(run, k).retrato, selo: 'Correio do Pombal', titulo: 'Seis cartas', texto: 'Pare no círculo para entregar. Cada carta tem um prazo; se passar, são +' + CORREIO.atraso + ' s e a entrega continua valendo. Primeira carta: ' + proximaCarta(run, k), botoes: [['Pegar as cartas', () => { }]] };
}
// entrega a carta da vez. Devolve false na última: aí quem encerra é a chegada normal da missão
function entregaCarta(run, fx) {
  const ms = run.ms, M = run.W.missao, k = ms.k, q = quemRecebe(run, k), noPrazo = !ms.atrasada;
  if (noPrazo) ms.noPrazo++;
  if (k === M.alvos.length - 1) return false;
  ms.k++; ms.falta0 = 0; ms.gpsT = 0; ms.atrasada = false; ms.naoT = 0; run.alvo = M.alvos[ms.k];
  abrePrazo(run, run.car.x, run.car.y);
  if (fx && fx.chime) fx.chime();
  abreQuadro(fx, { retrato: q.retrato, selo: 'Carta ' + ms.k + ' de ' + M.alvos.length + (noPrazo ? ' no prazo' : ' atrasada'), titulo: q.nome, texto: '“' + q.fala + '” Próxima carta: ' + proximaCarta(run, ms.k), botoes: [['Seguir', () => { }]] });
  return true;
}
function stepCorreio(run, fx) {
  const ms = run.ms, car = run.car;
  if (!ms.atrasada) { ms.prazo -= DT; if (ms.prazo <= 0) { ms.prazo = 0; ms.atrasada = true; run.penalty += CORREIO.atraso; if (fx) fx.msg('Carta atrasada: +' + CORREIO.atraso + ' s'); } }
  // quebra-molas: quem passa correndo sai do chão, como nas fases de corrida
  if (!car.air && car.speed > 115) for (const l of run.W.geo.lombadas) {
    const dx = car.x - l.x, dy = car.y - l.y, u = dx * l.ca + dy * l.sa, v = -dx * l.sa + dy * l.ca, ant = u - (car.vx * l.ca + car.vy * l.sa) * DT;
    if (Math.abs(v) < l.hw && u * ant <= 0 && u !== ant) { car.air = true; car.vz = Math.min(120, car.speed * 0.44); car.z = 0.1; if (fx) fx.jump(car); break; }
  }
}
const medalhaCorreio = (n) => CORREIO.medalhas.filter(m => n >= m).length;

// os pontos de cada desafio, presos ao meio da rua e virados no sentido de quem vem
function marcaDesafios(W) {
  const g = W.geo;
  return (g.def.desafios || []).map(d => {
    const a = g.xf(d.de), b = g.xf(d.ate), rumo = Math.atan2(b[1] - a[1], b[0] - a[0]), pts = [];
    for (let i = 0; i < d.n; i++) {
      const t = d.n > 1 ? i / (d.n - 1) : 0, r = geoRuaPerto(g, lerp(a[0], b[0], t), lerp(a[1], b[1], t)), an = Math.abs(angDiff(r.a, rumo)) > Math.PI / 2 ? r.a + Math.PI : r.a;
      pts.push({ x: r.x, y: r.y, a: an, ca: Math.cos(an), sa: Math.sin(an), hw: r.hw });
    }
    if (d.t === 'quebramola') for (const p of pts) g.lombadas.push(p);
    return { t: d.t, pts };
  });
}
// tudo é feito com peças que já existem no jogo. O meio da rua, ou um dos lados, fica sempre livre
function montaDesafios(W, h) {
  for (const d of W.missao.desafios) d.pts.forEach((p, i) => {
    const pos = (u, v) => [p.x + p.ca * u - p.sa * v, p.y + p.sa * u + p.ca * v], sd = i & 1 ? 1 : -1;
    const poe = (m, u, v, rot) => { const q = pos(u, v); return h.add(m, q[0], q[1], p.a + (rot || 0), { force: 1 }); };
    const gente = (u, v, rot) => { const q = pos(u, v); h.person(q[0], q[1], p.a + rot); };
    if (d.t === 'cones') for (let v = p.hw - 3; v > 0; v -= 7.5) poe('cone', 0, sd * v);
    else if (d.t === 'feira') for (const s of [-1, 1]) {
      poe('stall', 0, s * (p.hw - 5), s > 0 ? Math.PI : 0); poe('umbrella', 26, s * (p.hw + 2));
      gente(-4, s * (p.hw + 4), -s * Math.PI / 2); gente(8, s * (p.hw + 5), -s * Math.PI / 2);
    } else if (d.t === 'obra') {
      W.geo.buracos.push({ x: pos(0, sd * p.hw * 0.5)[0], y: pos(0, sd * p.hw * 0.5)[1], r: 9 });
      poe('br_barreira', -26, sd * (p.hw - 8), Math.PI / 2); poe('cone', -16, sd * (p.hw - 3)); poe('cone', 16, sd * (p.hw - 3));
    } else if (d.t === 'chegada') for (const s of [-1, 1]) {
      poe('flag_br', 6, s * (p.hw + 3)); for (let k = 0; k < 3; k++) gente(-10 + k * 6, s * (p.hw + 5), -s * Math.PI / 2);
    }
  });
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
