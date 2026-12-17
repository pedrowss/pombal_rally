// ==== 21_geo.js ====
// ---------- fases feitas a partir de um mapa real ----------
// Uma fase "geo" vem de tools/osm2fase.py: a rota, as ruas do entorno, a água e as áreas
// (praça, campo, quadra), tudo em metros, x para leste e y para norte, origem na largada.
// Aqui a rota vira um roteiro comum (retas e arcos), e o entorno é levado para as
// coordenadas do jogo para ser pintado no chão, sentido pela física e povoado de casas.
const GEO = {};
const GEO_UPM = 6; // unidades do jogo por metro
const GEO_CALC = 7; // largura da calçada, em unidades

// rota em metros -> roteiro de buildTrack
function geoScript(def) {
  const upm = def.upm || GEO_UPM, P = def.rota.map(p => [p[0] * upm, -p[1] * upm]), n = P.length;
  const seg = [], hd = [];
  for (let i = 0; i < n - 1; i++) { seg.push(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1])); hd.push(Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0])); }
  // em cada ponto interno: quanto vira, o raio da curva e quanto ela come de cada reta vizinha
  const turn = new Array(n).fill(0), R = new Array(n).fill(0), T = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const d = angDiff(hd[i], hd[i - 1]), ad = Math.abs(d);
    if (ad < 0.003) continue;
    const want = (ad > 0.6 ? (def.raio || 7) : 45) * upm, tn = Math.tan(ad / 2);
    const t = Math.min(want * tn, seg[i - 1] * 0.45, seg[i] * 0.45);
    turn[i] = d; T[i] = t; R[i] = t / tn;
  }
  const total = seg.reduce((a, b) => a + b, 0), parc = (def.parciais || [1 / 3, 2 / 3]).map(f => f * total);
  const tok = [], nomes = [];
  let carry = 0, acc = 0, pi = 0;
  for (let i = 0; i < n - 1; i++) {
    const tc = def.trechos.find(t => t.i === i);
    if (tc) { tok.push('w' + Math.round(tc.larg * upm)); tok.push('n' + nomes.length); nomes.push(tc.nome); }
    if (pi < parc.length && acc + seg[i] / 2 >= parc[pi]) { tok.push('c'); pi++; }
    acc += seg[i];
    // o comprimento é arredondado para o passo da pista; a sobra passa para a reta seguinte
    const len = seg[i] - T[i] - T[i + 1] + carry, q = Math.round(len / 4) * 4;
    if (q >= 4) { tok.push('s' + q); carry = len - q; } else carry = len;
    if (R[i + 1] > 0) tok.push((turn[i + 1] > 0 ? 'r' : 'l') + (Math.abs(turn[i + 1]) * 180 / Math.PI).toFixed(2) + ',' + R[i + 1].toFixed(1));
  }
  def.nomes = nomes;
  return tok.join(' ');
}

// leva o entorno para as coordenadas do jogo e monta os índices de busca
function geoAttach(W) {
  const def = GEO[W.stage.id];
  if (!def) return;
  const upm = def.upm || GEO_UPM, tr = W.track, P0 = def.rota[0], P1 = def.rota[1];
  const rot = tr.a[tr.startI] - Math.atan2(-(P1[1] - P0[1]), P1[0] - P0[0]);
  const c = Math.cos(rot), s = Math.sin(rot), ox = tr.x[tr.startI], oy = tr.y[tr.startI];
  const xf = (p) => { const x = (p[0] - P0[0]) * upm, y = -(p[1] - P0[1]) * upm; return [ox + x * c - y * s, oy + x * s + y * c]; };
  const g = W.geo = { def, upm, rot, xf, segs: [], ruas: [], areas: [], grid: new Map(), GC: 192 };
  const linha = (o, kind) => {
    const pts = o.pts.map(xf), hw = o.larg * upm / 2;
    if (kind === 0) g.ruas.push({ nome: o.nome, hw, pts });
    for (let i = 0; i < pts.length - 1; i++) {
      const sg = { ax: pts[i][0], ay: pts[i][1], bx: pts[i + 1][0], by: pts[i + 1][1], hw, kind };
      sg.dx = sg.bx - sg.ax; sg.dy = sg.by - sg.ay; sg.l2 = sg.dx * sg.dx + sg.dy * sg.dy || 1;
      g.segs.push(sg);
    }
  };
  for (const r of def.ruas) linha(r, 0);
  for (const a of def.agua || []) linha(a, 1);
  for (const a of def.areas) {
    if (a.pts) {
      const pts = a.pts.map(xf); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      g.areas.push({ t: a.tipo, pts, x0, y0, x1, y1 });
    } else {
      const ctr = xf(a.c), ang = -a.ang * Math.PI / 180 + rot, hw = a.m[0] * upm, hh = a.m[1] * upm, rr = Math.hypot(hw, hh);
      g.areas.push({ t: a.tipo, cx: ctr[0], cy: ctr[1], hw, hh, ang, ca: Math.cos(ang), sa: Math.sin(ang), x0: ctr[0] - rr, y0: ctr[1] - rr, x1: ctr[0] + rr, y1: ctr[1] + rr });
    }
  }
  // grade: cada célula guarda os trechos de rua e de água que passam por ela, com folga
  const GC = g.GC, pad = GEO_CALC + 24;
  for (const sg of g.segs) {
    const x0 = Math.floor((Math.min(sg.ax, sg.bx) - sg.hw - pad) / GC), x1 = Math.floor((Math.max(sg.ax, sg.bx) + sg.hw + pad) / GC);
    const y0 = Math.floor((Math.min(sg.ay, sg.by) - sg.hw - pad) / GC), y1 = Math.floor((Math.max(sg.ay, sg.by) + sg.hw + pad) / GC);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = x * 100003 + y; let l = g.grid.get(k); if (!l) { l = []; g.grid.set(k, l); } l.push(sg); }
  }
  // nome das ruas ao longo da pista
  tr.names = tr.marks.filter(m => m.t === 'name').map(m => ({ i: m.i, nome: def.nomes[m.k] }));
}

const _gq = { e: 1e9, kind: 0 };
// borda mais próxima entre os trechos de uma lista: e < 0 dentro da rua (ou da água)
function geoEdge(list, x, y) {
  let e = 1e9, kind = 0;
  for (let i = 0; i < list.length; i++) {
    const sg = list[i];
    let t = ((x - sg.ax) * sg.dx + (y - sg.ay) * sg.dy) / sg.l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - sg.ax - sg.dx * t, ey = y - sg.ay - sg.dy * t, d = Math.sqrt(ex * ex + ey * ey) - sg.hw;
    if (d < e) { e = d; kind = sg.kind; }
  }
  _gq.e = e; _gq.kind = kind;
  return _gq;
}
function geoCell(g, x, y) { return g.grid.get(Math.floor(x / g.GC) * 100003 + Math.floor(y / g.GC)); }
// o ponto está no asfalto de uma rua do entorno?
function geoOnStreet(g, x, y) {
  const l = geoCell(g, x, y);
  if (!l) return false;
  const q = geoEdge(l, x, y);
  return q.e <= 0 && q.kind === 0;
}
function geoInArea(a, x, y) {
  if (x < a.x0 || x > a.x1 || y < a.y0 || y > a.y1) return false;
  if (a.pts) {
    let ins = false; const p = a.pts;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) ins = !ins;
    return ins;
  }
  const dx = x - a.cx, dy = y - a.cy, lx = dx * a.ca + dy * a.sa, ly = -dx * a.sa + dy * a.ca;
  return Math.abs(lx) <= a.hw && Math.abs(ly) <= a.hh;
}
// cenário sorteado não entra em rua, calçada, água nem área
function geoBlocked(g, x, y, r) {
  const l = geoCell(g, x, y);
  if (l && geoEdge(l, x, y).e < GEO_CALC + 1 + r * 0.5) return true;
  for (const a of g.areas) if (geoInArea(a, x, y)) return true;
  return false;
}

// o que cai dentro de um bloco de chão (chunk), para a pintura não varrer o mapa inteiro
function geoChunk(g, x0, y0, S) {
  const pad = GEO_CALC + 4, segs = [], areas = [];
  for (const sg of g.segs) {
    const m = sg.hw + pad;
    if (Math.max(sg.ax, sg.bx) + m < x0 || Math.min(sg.ax, sg.bx) - m > x0 + S || Math.max(sg.ay, sg.by) + m < y0 || Math.min(sg.ay, sg.by) - m > y0 + S) continue;
    segs.push(sg);
  }
  for (const a of g.areas) if (!(a.x1 < x0 || a.x0 > x0 + S || a.y1 < y0 || a.y0 > y0 + S)) areas.push(a);
  return segs.length || areas.length ? { segs, areas } : null;
}
const GEO_COR = {
  terra: [0xb89c6c, 0xc2a878, 0xcdb486, 0xd6bf93], grama: [0x4c8439, 0x578f40, 0x639c48, 0x70a851],
  quadra: [0xa84f40, 0xb65a48, 0xc16552], borda: 0x6d87a6, linha: 0xf0ede4, calcada: [0x9a968c, 0xa8a499, 0xb3afa4], meiofio: 0xcfcbc0,
  agua: [0x3f6a5a, 0x4c7a66, 0x5d8a72], margem: [0x8a8a80, 0x9c9c92],
};
// cor de um pixel do chão: áreas primeiro, depois água e ruas por cima
function geoPix(gc, wx, wy, col, hp, seed) {
  const C = GEO_COR, hv = hp & 255;
  for (let k = 0; k < gc.areas.length; k++) {
    const a = gc.areas[k];
    if (!geoInArea(a, wx, wy)) continue;
    if (a.t === 'praca') {
      const v = vnoise(wx / 46, wy / 46, seed + 31), w2 = vnoise(wx / 11, wy / 11, seed + 32);
      if (v > 0.62 - w2 * 0.1) col = C.terra[(hv < 60 ? 0 : hv < 200 ? 1 : 2)];
      else col = C.grama[(w2 * 3.2 + (hv < 30 ? 1 : 0)) | 0];
      continue;
    }
    const dx = wx - a.cx, dy = wy - a.cy, lx = dx * a.ca + dy * a.sa, ly = -dx * a.sa + dy * a.ca, ax = Math.abs(lx), ay = Math.abs(ly);
    const apagada = ((hp >> 8) & 7) === 0; // linha gasta
    if (a.t === 'campo') {
      const v = vnoise(wx / 17, wy / 17, seed + 33);
      col = C.terra[(v * 3.3 + (hv < 40 ? 0.7 : 0)) | 0];
      if (vnoise(wx / 38, wy / 38, seed + 34) > 0.7 && (ax > a.hw * 0.75 || ay > a.hh * 0.7)) col = (hv & 1) ? 0x8a9a52 : 0x7c8c48; // mato nos cantos
      const in1 = a.hw - 4, in2 = a.hh - 4, rc = Math.min(a.hh * 0.42, 52), ga = a.hw * 0.18, gl = a.hh * 0.6;
      let ln = (Math.abs(ax - in1) < 1 && ay <= in2 + 1) || (Math.abs(ay - in2) < 1 && ax <= in1 + 1) || (ax < 0.9 && ay <= in2);
      ln = ln || Math.abs(Math.hypot(lx, ly) - rc) < 1;
      ln = ln || (ay <= gl && Math.abs(ax - (in1 - ga)) < 1) || (ax >= in1 - ga && ax <= in1 && Math.abs(ay - gl) < 1);
      if (ln && !apagada && (hv & 3)) col = C.linha;
    } else { // quadra
      col = C.quadra[hv < 40 ? 0 : hv < 215 ? 1 : 2];
      if (ax > a.hw - 3.5 || ay > a.hh - 3.5) col = C.borda;
      else {
        const in1 = a.hw - 6, in2 = a.hh - 6, rc = a.hh * 0.32, r3 = a.hh * 0.78;
        let ln = (Math.abs(ax - in1) < 0.8 && ay <= in2) || (Math.abs(ay - in2) < 0.8 && ax <= in1) || (ax < 0.8 && ay <= in2);
        ln = ln || Math.abs(Math.hypot(lx, ly) - rc) < 0.8;
        ln = ln || (ax <= in1 && ay <= in2 && Math.abs(Math.hypot(ax - in1, ly) - r3) < 0.8);
        if (ax > in1 - a.hw * 0.3 && ax <= in1 && ay < a.hh * 0.3) col = shadeCol(C.borda, 0.95); // garrafão
        if (ln && !apagada) col = C.linha;
      }
    }
  }
  if (gc.segs.length) {
    const q = geoEdge(gc.segs, wx, wy), e = q.e;
    if (q.kind === 1) {
      if (e < 0) { col = C.agua[e < -12 ? 0 : e < -5 ? 1 : 2]; if (((wx * 2 + wy + (hash2(wx >> 4, wy >> 4, seed + 2) & 7)) % 15) === 0) col = shadeCol(col, 1.2); }
      else if (e < 4) col = C.margem[hv & 1];
    } else if (e < 0) {
      const c = ROADS.tarmac.c;
      col = hv < 22 ? c[0] : hv < 44 ? c[2] : hv < 49 ? c[3] : c[1];
      if (vnoise(wx / 40, wy / 40, seed + 12) > 0.66) col = shadeCol(col, 0.9);
    } else if (e < 1.4) col = C.meiofio;
    else if (e < GEO_CALC) { col = C.calcada[hv < 50 ? 0 : hv < 210 ? 1 : 2]; if (((wx + wy) & 7) === 0 && (hv & 1)) col = C.calcada[0]; }
  }
  return col;
}

// casas ao longo das ruas, e o que há nas praças, campos e quadras
function geoScenery(W, h) {
  const g = W.geo, th = W.theme.geo || {}, tr = W.track, rnd = h.rnd, Q = { i: -1, fi: 0, d: 0, ad: 1e9 };
  const dim = (name) => { const m = getModel(name, W.night), c = m.def.col; return Array.isArray(c) ? [c[0] * 2, c[1] * 2] : [m.sw, m.sh]; };
  const longe = (x, y, min) => { trackQuery(tr, x, y, Q); return Q.i < 0 || Q.ad - tr.w[Q.i] >= min; };
  // --- áreas
  const campos = g.areas.filter(a => !a.pts);
  const naQuadra = (x, y, m) => campos.some(a => { const dx = x - a.cx, dy = y - a.cy; return Math.abs(dx * a.ca + dy * a.sa) < a.hw + m && Math.abs(-dx * a.sa + dy * a.ca) < a.hh + m; });
  const loc = (a, lx, ly) => [a.cx + lx * a.ca - ly * a.sa, a.cy + lx * a.sa + ly * a.ca];
  for (const a of campos) {
    if (a.t === 'campo') {
      for (const sd of [-1, 1]) {
        const p = loc(a, sd * (a.hw - 3), 0); h.add('br_trave', p[0], p[1], a.ang + (sd > 0 ? Math.PI / 2 : -Math.PI / 2), { force: 1 });
        for (let k = -1; k <= 1; k++) { const q = loc(a, sd * (a.hw + 6), k * 17); h.add('br_alambrado', q[0], q[1], a.ang + Math.PI / 2, { force: 1 }); }
      }
    } else {
      for (const sd of [-1, 1]) { const p = loc(a, sd * (a.hw - 5), 0); h.add('br_tabela', p[0], p[1], a.ang + (sd > 0 ? Math.PI / 2 : -Math.PI / 2), { force: 1 }); }
      // alambrado em volta, com um vão de entrada num dos lados
      for (let lx = -a.hw + 6; lx <= a.hw - 6; lx += 16.5) for (const sd of [-1, 1]) { if (sd > 0 && Math.abs(lx) < 12) continue; const p = loc(a, lx, sd * (a.hh + 4)); h.add('br_alambrado', p[0], p[1], a.ang, { force: 1 }); }
      for (let ly = -a.hh + 6; ly <= a.hh - 6; ly += 16.5) for (const sd of [-1, 1]) { const p = loc(a, sd * (a.hw + 4), ly); h.add('br_alambrado', p[0], p[1], a.ang + Math.PI / 2, { force: 1 }); }
    }
  }
  const arv = th.arvores || [['palm1', 1]], prop = th.praca || [['bench', 1]];
  for (const a of g.areas) if (a.pts) {
    // árvores e bancos por dentro da borda da praça
    for (let i = 0; i < a.pts.length; i++) {
      const p = a.pts[i], q = a.pts[(i + 1) % a.pts.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
      for (let t = 10 + rnd() * 14; t < L - 8; t += 22 + rnd() * 20) for (const sgn of [-1, 1]) {
        const x = p[0] + ux * t - uy * sgn * 11, y = p[1] + uy * t + ux * sgn * 11;
        if (!geoInArea(a, x, y) || naQuadra(x, y, 14) || !h.free(x, y, 6)) continue;
        if (rnd() < 0.2) h.add(h.pick(prop), x, y, Math.atan2(uy, ux), { force: 1 }); else h.add(h.pick(arv), x, y, rnd() * TAU, { force: 1 });
      }
    }
  }
  // --- postes na calçada e carros parados junto ao meio-fio das ruas vizinhas
  const parados = th.parados || [];
  for (const r of g.ruas) for (let i = 0; i < r.pts.length - 1; i++) {
    const ax = r.pts[i][0], ay = r.pts[i][1], dx = r.pts[i + 1][0] - ax, dy = r.pts[i + 1][1] - ay, L = Math.hypot(dx, dy), A = Math.atan2(dy, dx), ca = dx / L, sa = dy / L;
    let lado = rnd() < 0.5 ? -1 : 1;
    if (th.poste) for (let t = 30 + rnd() * 60; t < L - 20; t += 150 + rnd() * 60, lado = -lado) {
      const off = lado * (r.hw + 3.6), x = ax + ca * t - sa * off, y = ay + sa * t + ca * off;
      if (longe(x, y, 2.5)) h.add(th.poste, x, y, A - lado * Math.PI / 2, { force: 1 });
    }
    if (parados.length) for (let t = 40 + rnd() * 120; t < L - 40; t += 110 + rnd() * 260) {
      const sd = rnd() < 0.5 ? -1 : 1, off = sd * (r.hw - 8.5), x = ax + ca * t - sa * off, y = ay + sa * t + ca * off;
      if (longe(x, y, 16) && h.free(x, y, 14)) h.add(h.pick(parados), x, y, A + (sd > 0 ? 0 : Math.PI) + (rnd() - 0.5) * 0.08, { force: 1 });
    }
  }
  // --- casas: uma fileira de frente para cada rua, e os fundos atrás
  const casas = th.casas, fundos = th.fundos || casas;
  if (!casas) return;
  for (const r of g.ruas) for (let i = 0; i < r.pts.length - 1; i++) {
    const ax = r.pts[i][0], ay = r.pts[i][1], dx = r.pts[i + 1][0] - ax, dy = r.pts[i + 1][1] - ay, L = Math.hypot(dx, dy), A = Math.atan2(dy, dx), ca = dx / L, sa = dy / L;
    for (const side of [-1, 1]) {
      let t = 3 + rnd() * 8;
      while (t < L - 3) {
        const name = h.pick(casas), d = dim(name);
        if (t + d[0] > L - 1) break;
        const al = t + d[0] / 2, off = side * (r.hw + GEO_CALC + 3 + d[1] / 2 + rnd() * 3), rot = side > 0 ? A - Math.PI : A;
        const x = ax + ca * al - sa * off, y = ay + sa * al + ca * off;
        if (longe(x, y, 5 + d[1] / 2) && h.add(name, x, y, rot, {}) >= 0) {
          // fundos do lote: mais construções atrás, cada fileira um pouco mais rara
          let prof = r.hw + GEO_CALC + 3 + d[1] + 4;
          for (let f = 0; f < 3 && rnd() < 0.85 - f * 0.2; f++) {
            const n2 = h.pick(f === 0 || rnd() < 0.5 ? fundos : casas), d2 = dim(n2), o2 = side * (prof + d2[1] / 2 + rnd() * 3);
            const x2 = ax + ca * (al + (rnd() - 0.5) * 5) - sa * o2, y2 = ay + sa * al + ca * o2;
            if (longe(x2, y2, 5 + d2[1] / 2)) h.add(n2, x2, y2, rot + (rnd() < 0.3 ? Math.PI : 0), {});
            prof += d2[1] + 4 + rnd() * 3;
          }
        }
        t += d[0] + 1.5 + rnd() * 5;
      }
    }
  }
}
