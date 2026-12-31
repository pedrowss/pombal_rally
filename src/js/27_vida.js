// ==== 27_vida.js ====
// ---------- a vida do bairro: lugares com placa, árvores em flor, pombos, pipas, bandeirinhas e o trem ----------
// Uma fase usa isto quando os dados dela trazem "lugares" (GEO.<id>.lugares) ou há VIDA[<id>].
// Só os prédios e as árvores entram na física. O resto é enfeite: não muda tempo, batida nem o piloto robô.
// Trechos em metros a partir da largada, medidos ao longo da rota.
const VIDA = {
  br5: {
    flores: [[60, 640, 'flamboyant'], [760, 1000, 'rosa'], [1520, 2960, 'amarelo'], [2990, 3560, 'roxo'], [3570, 4960, 'rosa']],
    bandeirinhas: [[3225, 3290], [3322, 3372], [3400, 3500], [5030, 5110]],
    pombos: [150, 520, 930, 1400, 1700, 2050, 2360, 2700, 3100, 3345, 3480, 3760, 4000, 4330, 4620, 4880, 5010],
    titulo: 1700,           // onde o carro do fundo do título começa
    pipas: 190,             // uma pipa a cada tantos metros
    trem: 1246,             // onde a rota passa por cima da linha
  },
};

// ---------- letras das placas: 5 pixels de altura, com acento. Cada número é uma linha; o primeiro valor é a largura ----------
const LETRAS = (() => {
  const L = {}, h = (t) => t.split(' ').forEach(p => { L[p[0]] = [4, ...[...p.slice(1)].map(c => parseInt(c, 16))]; });
  h('A69F99 BE9E9E C78887 DE999E EF8E8F FF8E88 G78B97 H99F99 J11196 K9ACA9 L8888F O69996 PE9E88 Q699A5 RE9EA9 S7861E U99996 ZF124F 069996 2E168F 3E161E 499F11 5F8E1E 668E96 7F1244 869696 969716 &4A4A5');
  Object.assign(L, { I: [1, 1, 1, 1, 1, 1], T: [3, 7, 2, 2, 2, 2], Y: [3, 5, 5, 2, 2, 2], V: [5, 17, 17, 10, 10, 4], X: [5, 17, 10, 4, 10, 17], M: [5, 17, 27, 21, 17, 17], N: [5, 17, 25, 21, 19, 17], W: [5, 17, 17, 21, 27, 17], 1: [3, 2, 6, 2, 2, 7], '.': [1, 0, 0, 0, 0, 1], '-': [3, 0, 0, 7, 0, 0], 'ª': [2, 3, 3, 0, 3, 0], 'º': [2, 3, 3, 0, 3, 0], "'": [1, 1, 1, 0, 0, 0], '!': [1, 1, 1, 1, 0, 1], ' ': [2, 0, 0, 0, 0, 0] });
  return L;
})();
const ACENTO = { '\u0301': [[2, 0], [1, 1]], '\u0302': [[1, 0], [2, 0], [0, 1], [3, 1]], '\u0303': [[1, 0], [3, 0], [0, 1], [2, 1]], '\u0300': [[1, 0], [2, 1]], '\u0327': [[2, 7]] };
function letrasDe(txt) { // -> [largura, [[letra, x, acento]]]
  const out = []; let x = 0;
  for (const c of txt.toUpperCase()) { const d = c === 'ª' || c === 'º' ? [c] : [...c.normalize('NFD')], g = LETRAS[d[0]] || LETRAS[' ']; out.push([g, x, ACENTO[d[1]]]); x += g[0] + 1; }
  return [x - 1, out];
}
const PLACA_COR = { estadio: ['#c22a2a', '#ffffff'], samba: ['#2f8a4c', '#ffffff'], upa: ['#2f6fb8', '#ffffff'], igreja: ['#fffaf0', '#23406a'], saude: ['#ffffff', '#1f6f8a'], praca: ['#3f7a3f', '#ffffff'], estacao: ['#23406a', '#f2c230'], templo: ['#fffaf0', '#35557f'], escola: ['#2f5f9a', '#ffffff'], predio: ['#2f5f9a', '#ffffff'], publico: ['#e8e6de', '#23303f'], arena: ['#f2c230', '#23262e'], mercado: ['#c7352e', '#ffffff'], posto: ['#f2c230', '#8a1f18'], portaria: ['#3f6a4a', '#ffffff'], loja0: ['#c7352e', '#ffffff'], loja1: ['#e8902c', '#2a1a10'], loja2: ['#2f7a3f', '#ffffff'], loja3: ['#23262e', '#f2c230'], loja4: ['#2f5fa8', '#ffffff'], loja5: ['#8a3f8a', '#ffffff'] };
function medePlaca(nome) {
  const linhas = []; let l = '';
  for (const p of nome.split(' ')) { if (l && (l + ' ' + p).length > 13) { linhas.push(l); l = p; } else l = l ? l + ' ' + p : p; }
  linhas.push(l);
  const L = linhas.map(letrasDe);
  return { L, w: Math.max(...L.map(a => a[0])) + 6, h: L.length * 9 + 4 };
}
function fazPlaca(nome, tipo) {
  const { L, w, h } = medePlaca(nome), [fundo, tinta] = PLACA_COR[tipo] || PLACA_COR.predio, cv = makeCanvas(w, h), c = cv.getContext('2d');
  c.fillStyle = '#16141f'; c.fillRect(0, 0, w, h); c.fillStyle = fundo; c.fillRect(1, 1, w - 2, h - 2); c.fillStyle = tinta;
  L.forEach(([lw, gs], i) => { const x0 = (w - lw) >> 1, y0 = 2 + i * 9; for (const [g, x, ac] of gs) {
    for (let r = 0; r < 5; r++) for (let b = 0; b < g[0]; b++) if (g[r + 1] >> (g[0] - 1 - b) & 1) c.fillRect(x0 + x + b, y0 + 2 + r, 1, 1);
    if (ac) for (const [ax, ay] of ac) c.fillRect(x0 + x + ax, y0 + ay, 1, 1);
  } });
  return { cv, w, h };
}

// ---------- montagem ----------
const fiDe = (tr, m) => tr.startI + m * GEO_UPM / STEP;
// os lugares vêm antes das casas, que depois ocupam só o que sobrou
function montaLugares(W, h) {
  const g = W.geo, tr = W.track, P = { x: 0, y: 0, a: 0 }, Q = { i: -1, fi: 0, d: 0, ad: 1e9 };
  W.placas = [];
  for (const l of g.def.lugares || []) {
    const p = g.xf(l.p); trackQuery(tr, p[0], p[1], Q);
    if (Q.i < 0) { // longe do meio da rua: procura a amostra mais próxima
      let bd = 1e18; for (let i = 0; i < tr.n; i++) { const d = (tr.x[i] - p[0]) ** 2 + (tr.y[i] - p[1]) ** 2; if (d < bd) { bd = d; Q.fi = i; } }
      trackQueryNear(tr, p[0], p[1], Math.round(Q.fi), Q);
    }
    const lado = Q.d >= 0 ? 1 : -1, solto = l.planta || l.tipo === 'predio';
    let fi = Q.fi, alt = 16, prof = tr.w[Math.floor(fi)] + GEO_CALC + 3;
    if (!solto) {
      const nome = l.tipo === 'mercado' ? 'br_galpao' : 'br_' + l.tipo, m = getModel(nome, W.night), col = m.col, hx = Array.isArray(col) ? col[0] : col, hy = Array.isArray(col) ? col[1] : col;
      // anda um pouco para a frente ou para trás até caber sem invadir rua, prédio real nem outro lugar
      let ok = false;
      // e se afasta da pista quando o asfalto de verdade é mais largo que ela
      busca: for (let ex = 0; ex <= (l.tipo === 'arena' ? 150 : 40); ex += 5) for (const dm of [0, 2, -2, 4, -4, 6, -6, 9, -9, 12, -12, 16, -16]) {
        const f = clamp(Q.fi + dm * GEO_UPM / STEP, tr.startI, tr.finishI + 60), off = tr.w[Math.round(f)] + GEO_CALC + 3 + hy + ex; trackPoint(tr, f, lado * off, P);
        const ca = Math.cos(P.a), sa = Math.sin(P.a); let livre = h.free(P.x, P.y, hx * 0.9);
        for (const u of [-hx, 0, hx]) for (const v of [-hy, 0, hy]) { const x = P.x + ca * u - sa * v, y = P.y + sa * u + ca * v, c = geoCell(g, x, y); if (c) { const q = geoEdge(c, x, y); if (q.e < 3 || q.ew < 2 || q.er < 4) livre = false; } if (g.predios.some(b => geoNoPredio(b, x, y, 1))) livre = false; trackQuery(tr, x, y, Q2); if (Q2.i >= 0 && Q2.ad < tr.w[Q2.i] + 4) livre = false; }
        if (livre) { fi = f; ok = true; prof += ex; break busca; }
      }
      if (ok) { h.add(nome, P.x, P.y, lado > 0 ? P.a - Math.PI : P.a, { force: 1 }); alt = m.n - (l.tipo === 'igreja' ? 26 : 4); }
      l.montado = ok;
    }
    trackPoint(tr, fi, lado * prof, P); const x = P.x, y = P.y;
    W.placas.push({ fi, lado, a: P.a, prof, x, y, ux: -Math.sin(P.a) * lado, uy: Math.cos(P.a) * lado, alt, nome: l.nome, tipo: l.tipo, im: null });
  }
  afastaPlacas(W);
}
// placas do mesmo lado não se cobrem: a de trás escorrega um pouco pela rua
function afastaPlacas(W) {
  const P = { x: 0, y: 0, a: 0 };
  for (const lado of [-1, 1]) { const l = W.placas.filter(p => p.lado === lado).sort((a, b) => a.fi - b.fi);
    for (let i = 1; i < l.length; i++) { const p = l[i], falta = (Math.abs(Math.cos(p.a)) * 76 + Math.abs(Math.sin(p.a)) * 36) / STEP - (p.fi - l[i - 1].fi); if (falta <= 0) continue; p.fi = Math.min(p.fi + falta, W.track.n - 2); trackPoint(W.track, p.fi, lado * p.prof, P); p.x = P.x; p.y = P.y; } }
}
const Q2 = { i: -1, fi: 0, d: 0, ad: 1e9 };
function montaVida(W, h) {
  const V0 = VIDA[W.stage.id]; if (!V0) return;
  const g = W.geo, tr = W.track, rnd = mulberry32(W.seed + 77), P = { x: 0, y: 0, a: 0 }, hw = (f) => tr.w[clamp(Math.round(f), 0, tr.n - 1)];
  const reto = (f, k) => { for (let i = -k; i <= k; i += 3) if (Math.abs(tr.k[clamp(Math.round(f + i), 0, tr.n - 1)]) > 1 / 300) return false; return true; };
  // árvores em flor na calçada, dos dois lados, longe das esquinas
  for (const [a, b, cor] of V0.flores) for (const sd of [-1, 1]) for (let m = a + rnd() * 9; m < b; m += 15 + rnd() * 13) {
    const f = fiDe(tr, m); if (!reto(f, 9)) continue;
    trackPoint(tr, f, sd * (hw(f) + 5.5), P); const c = geoCell(g, P.x, P.y), q = c && geoEdge(c, P.x, P.y);
    if (q && (q.e < 1.5 || q.ew < 3 || q.er < 6 || q.ponte) || !h.free(P.x, P.y, 5)) continue;
    if (g.predios.some(p => geoNoPredio(p, P.x, P.y, 3))) continue;
    const x = P.x, y = P.y;
    if (h.add('br_flor_' + cor, x, y, rnd() * TAU, { force: 1 }) >= 0) h.add('br_petalas_' + cor, x, y + 1, rnd() * TAU, { force: 1, col: 0 });
  }
  // quintais e árvores atrás da primeira fileira de casas, para o quarteirão não ficar vazio
  const th = W.theme.geo;
  for (let f = tr.startI; f < tr.finishI; f += 11) for (const sd of [-1, 1]) for (let o = 52; o < 300; o += 32) {
    trackPoint(tr, f + rnd() * 6, sd * (hw(f) + o + rnd() * 14), P); const x = P.x, y = P.y, a = P.a; trackQuery(tr, x, y, Q2); if (Q2.i >= 0 && Q2.ad < tr.w[Q2.i] + 26) continue;
    const r = rnd(); if (r < 0.5) h.add(h.pick(r < 0.3 ? th.casas : th.fundos), x, y, sd > 0 ? a - Math.PI : a, {}); else if (r < 0.74) h.add(r < 0.55 ? 'br_flor_' + ['amarelo', 'roxo', 'rosa', 'flamboyant'][rnd() * 4 | 0] : h.pick(th.arvores), x, y, rnd() * TAU, { space: 5 });
  }
  // cordões de bandeirinhas de um lado ao outro da rua
  W.varais = [];
  for (const [a, b] of V0.bandeirinhas) for (let m = a; m < b; m += 13) {
    const f = fiDe(tr, m); if (f > tr.n - 2 || !reto(f, 3)) continue; const o = hw(f) + 4;
    trackPoint(tr, f, -o, P); const ax = P.x, ay = P.y; trackPoint(tr, f, o, P);
    W.varais.push({ ax, ay, bx: P.x, by: P.y, k: W.varais.length });
    for (const [x, y] of [[ax, ay], [P.x, P.y]]) h.add('br_mastro', x, y, 0, { force: 1 });
  }
  W.bandos = V0.pombos.map(m => { const f = fiDe(tr, m); trackPoint(tr, f, (rnd() - 0.5) * hw(f) * 0.7, P); const n = 7 + (rnd() * 7 | 0), av = []; for (let i = 0; i < n; i++) av.push({ dx: (rnd() - 0.5) * 34, dy: (rnd() - 0.5) * 34, f: rnd() * 6, v: 0.8 + rnd() * 0.5, an: (rnd() - 0.5) * 1.5, c: rnd() < 0.2 ? 1 : 0 }); return { x: P.x, y: P.y, t: -1, dir: 0, av }; });
  W.pipas = [];
  let sd = 1; for (let m = 40; m < tr.length / GEO_UPM; m += V0.pipas * (0.7 + rnd() * 0.6), sd = -sd) { const f = fiDe(tr, m); trackPoint(tr, f, sd * (hw(f) + 40 + rnd() * 50), P); W.pipas.push({ x: P.x, y: P.y, f: rnd() * 9, alt: 60 + rnd() * 30, cor: ['#d9372e', '#f2c230', '#2f7fd0', '#3fa66b', '#e06aa8'][W.pipas.length % 5] }); }
  // o trem anda pelo trilho mais comprido que passa sob a rota
  if (V0.trem) {
    trackPoint(tr, fiDe(tr, V0.trem), 0, P); let m = null;
    for (const t of g.def.trilhos) { const pts = t.pts.map(g.xf); let L = 0, d = 1e9, sx = 0; for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); } for (let s = 0; s < L; s += 20) { const p = pontoLinha(pts, s), dd = Math.hypot(p[0] - P.x, p[1] - P.y); if (dd < d) { d = dd; sx = s; } } if (d < 400 && (!m || L > m.L)) m = { pts, L, sx }; }
    if (m) { W.trem = { pts: m.pts, L: m.L, s0: Math.max(0, m.sx - 650), s: -1, fi: fiDe(tr, V0.trem), frente: getModel('br_trem_frente', W.night), vagao: getModel('br_trem', W.night) }; W.models.push(W.trem.frente, W.trem.vagao); }
  }
}

// ---------- quadro a quadro (chamado por renderFrame) ----------
const TREM = { fatias: 27, passo: 15, vel: 170 };
function pontoLinha(pts, s) { for (let i = 1; i < pts.length; i++) { const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1], L = Math.hypot(dx, dy); if (s <= L || i === pts.length - 1) return s > L ? null : [pts[i - 1][0] + dx * s / L, pts[i - 1][1] + dy * s / L, Math.atan2(dy, dx)]; s -= L; } }
function vidaAnda(W, run, dt) {
  const car = run.car;
  if (W.vidaRun !== run) { W.vidaRun = run; for (const b of W.bandos) b.t = -1; if (W.trem) { W.trem.s = -1; W.trem.espera = 0; } }
  for (const b of W.bandos) {
    const dx = b.x - car.x, dy = b.y - car.y;
    if (b.t >= 0) { b.t += dt; if (W.aberto && b.t > 20 && dx * dx + dy * dy > 1e6) b.t = -1; continue; } // no mapa aberto eles voltam
    const r = 62 + car.speed * 0.32;
    if (car.speed > 12 && dx * dx + dy * dy < r * r) { b.t = 0; b.dir = Math.atan2(car.vy, car.vx); if (!run.W.semSom && typeof G !== 'undefined' && !G.attract && typeof Audio2 !== 'undefined') Audio2.revoada(); }
  }
  const T = W.trem;
  if (T && T.solto) trensDaLinha(W, car, dt);
  else if (T) { // sai quando o carro vem chegando, para os dois se cruzarem no viaduto
    if (T.s < 0 && car.fi > T.fi - 250 && car.fi < T.fi + 40) { T.s = T.s0; if (typeof G !== 'undefined' && !G.attract && typeof Audio2 !== 'undefined') Audio2.apito(); }
    if (T.s >= 0 && T.s < T.L + 600) T.s += TREM.vel * dt;
  }
}
// as fatias do trem que estão à vista e fora do viaduto
function vidaTrem(W, poe) {
  const T = W.trem; if (!T || T.s < 0) return;
  for (let k = 0; k < TREM.fatias; k++) {
    const s = T.s - k * TREM.passo - Math.floor(k / 9) * 5; if (s < 0) continue; const p = pontoLinha(T.pts, s); if (!p) continue;
    const c = geoCell(W.geo, p[0], p[1]); if (c) { const q = geoEdge(c, p[0], p[1]); if (q.ponte && q.e < 6) continue; }
    trackQuery(W.track, p[0], p[1], Q2); if (Q2.i >= 0 && Q2.ad < W.track.w[Q2.i] + 8) continue;
    poe(k === 0 ? T.frente : T.vagao, p[0], p[1], p[2]);
  }
}
function pombo(c, x, y, voa, f, claro) {
  c.fillStyle = claro ? '#f0eee8' : '#7c8494'; c.fillRect(x - 2, y - 2, 4, 2); c.fillStyle = claro ? '#c8c4bc' : '#4a5264'; c.fillRect(x + 1, y - 3, 2, 2);
  if (voa) { const u = (f | 0) & 1; c.fillStyle = claro ? '#ffffff' : '#a8b0be'; if (u) { c.fillRect(x - 4, y - 4, 3, 2); c.fillRect(x + 1, y - 5, 3, 2); } else { c.fillRect(x - 5, y - 1, 4, 1); c.fillRect(x + 1, y - 1, 4, 1); } }
}
// no chão, antes dos carros e das casas
function vidaChao(ctx, W, t) {
  for (const b of W.bandos) if (b.t < 0) { const sx = scrX(b.x, b.y), sy = scrY(b.x, b.y); if (sx < -40 || sx > V.W + 40 || sy < -40 || sy > V.H + 40) continue; for (const a of b.av) { const x = Math.round(sx + a.dx), y = Math.round(sy + a.dy * SQ); ctx.fillStyle = 'rgba(20,18,30,.3)'; ctx.fillRect(x - 2, y, 5, 1); pombo(ctx, x, y - (((t * 3 + a.f) % 4) < 0.4 ? 1 : 0), false, 0, a.c); } }
}
// por cima de tudo: placas, bandeirinhas, pombos no ar e pipas
const BAND_COR = ['#d9372e', '#f2c230', '#2f7fd0', '#3fa66b', '#f0ede4', '#e06aa8'];
function vidaAlto(ctx, W, t) {
  for (const p of W.placas) {
    const sx = scrX(p.x, p.y), sy = scrY(p.x, p.y); if (sx < -130 || sx > V.W + 130 || sy < -30 || sy > V.H + 90) continue;
    if (!p.im) p.im = fazPlaca(p.nome, p.tipo);
    // a placa sai da beira da rua para dentro do lote, e nunca cobre a pista
    const vx = scrX(p.x + p.ux * 20, p.y + p.uy * 20) - sx, vy = scrY(p.x + p.ux * 20, p.y + p.uy * 20) - sy, L = Math.hypot(vx, vy) || 1, ux = vx / L, uy = vy / L;
    const cx = sx + ux * (p.im.w / 2 + 2), cy = (p.baixo === undefined ? uy > 0.5 : p.baixo) ? sy + p.im.h / 2 : sy - p.alt - p.im.h / 2 + 2;
    ctx.drawImage(p.im.cv, Math.round(cx - p.im.w / 2), Math.round(cy - p.im.h / 2));
  }
  for (const v of W.varais) {
    const ax = scrX(v.ax, v.ay), ay = scrY(v.ax, v.ay) - 27, bx = scrX(v.bx, v.by), by = scrY(v.bx, v.by) - 27; if (Math.max(ax, bx) < 0 || Math.min(ax, bx) > V.W || Math.max(ay, by) < -10 || Math.min(ay, by) > V.H + 20) continue;
    const n = 13, px = (k) => lerp(ax, bx, k / n), py = (k) => lerp(ay, by, k / n) + Math.sin(k / n * Math.PI) * 5;
    ctx.strokeStyle = 'rgba(240,237,228,.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ax, ay); for (let k = 1; k <= n; k++) ctx.lineTo(px(k), py(k)); ctx.stroke();
    for (let k = 1; k < n; k++) { const x = Math.round(px(k)), y = Math.round(py(k)), s = Math.sin(t * 5 + k + v.k) > 0 ? 1 : 0; ctx.fillStyle = BAND_COR[(k + v.k) % 6]; ctx.fillRect(x - 2, y, 5, 3); ctx.fillRect(x - 2 + s, y + 3, 2, 2); ctx.fillRect(x + 1 + s, y + 3, 2, 2); }
  }
  for (const b of W.bandos) if (b.t >= 0 && b.t < 2.6) for (const a of b.av) {
    const d = b.t * (60 + 90 * b.t) * a.v, an = b.dir + a.an, wx = b.x + Math.cos(an) * d, wy = b.y + Math.sin(an) * d, x = Math.round(scrX(wx, wy) + a.dx), y = Math.round(scrY(wx, wy) + a.dy * SQ - b.t * 55 * a.v);
    pombo(ctx, x, y, true, b.t * 16 + a.f, a.c);
  }
  for (const p of W.pipas) {
    const gx = scrX(p.x, p.y), gy = scrY(p.x, p.y); if (gx < -60 || gx > V.W + 60 || gy < -10 || gy > V.H + 130) continue;
    const x = Math.round(gx + 22 + Math.sin(t * 0.9 + p.f) * 13), y = Math.round(gy - p.alt + Math.sin(t * 1.3 + p.f * 2) * 7);
    ctx.fillStyle = 'rgba(20,18,30,.22)'; ctx.fillRect(gx + 40, gy + 14, 6, 3);
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(gx, gy - 8); ctx.quadraticCurveTo(gx + 14, gy - p.alt * 0.35, x, y); ctx.stroke();
    ctx.fillStyle = '#16141f'; ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 8); ctx.lineTo(x - 7, y); ctx.fill();
    ctx.fillStyle = p.cor; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 5, y); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(x, y - 5, 1, 10); ctx.fillRect(x - 4, y, 9, 1);
    ctx.fillStyle = p.cor; for (let k = 0; k < 6; k++) ctx.fillRect(Math.round(x + Math.sin(t * 6 + k * 0.9 + p.f) * 2), y + 9 + k * 3, 2, 2);
  }
}
