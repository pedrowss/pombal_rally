// ==== 21_geo.js ====
// ---------- fases feitas a partir de um mapa real ----------
// Uma fase "geo" vem de tools/osm2fase.py: a rota, as ruas do entorno, a água, os trilhos,
// as áreas (praça, campo, quadra, estacionamento) e os prédios, tudo em metros, x para leste
// e y para norte, origem na largada. Aqui a rota vira um roteiro comum (retas e arcos), e o
// entorno é levado para as coordenadas do jogo para ser pintado no chão, sentido pela física
// e povoado de casas.
const GEO = {};
const GEO_UPM = 6; // unidades do jogo por metro
const GEO_CALC = 7; // largura da calçada, em unidades
const GEO_LARG = 1.12; // todas as ruas um pouco mais largas que no mapa, para dar folga ao volante
const GEO_ALT = { upa: 12, samba: 22, arquibancada: 13, mall: 20, mercado: 15, escola: 12, hospital: 14, predio: 12, telheiro: 7 }; // altura desenhada de cada tipo de prédio

// rota em metros -> roteiro de buildTrack
function geoScript(def) {
  const upm = def.upm || GEO_UPM, P = def.rota.map(p => [p[0] * upm, -p[1] * upm]), n = P.length;
  const seg = [], hd = [];
  for (let i = 0; i < n - 1; i++) { seg.push(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1])); hd.push(Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0])); }
  // em cada ponto interno: quanto vira, o raio da curva e quanto ela come de cada reta vizinha
  const turn = new Array(n).fill(0), R = new Array(n).fill(0), T = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const d = angDiff(hd[i], hd[i - 1]), ad = Math.abs(d);
    if (ad < 0.00002) continue;
    const want = (ad > 0.6 ? (def.raio || 7) : 45) * upm, tn = Math.tan(ad / 2);
    const t = Math.min(want * tn, seg[i - 1] * 0.45, seg[i] * 0.45);
    turn[i] = d; T[i] = t; R[i] = t / tn;
  }
  const total = seg.reduce((a, b) => a + b, 0), parc = (def.parciais || [1 / 3, 2 / 3]).map(f => f * total);
  const tok = def.norte ? ['h' + (hd[0] * 180 / Math.PI).toFixed(3)] : [], nomes = [];
  let carry = 0, acc = 0, pi = 0;
  for (let i = 0; i < n - 1; i++) {
    const tc = def.trechos.find(t => t.i === i);
    if (tc) { tok.push('w' + Math.round(Math.max(tc.larg, 7) * upm * GEO_LARG)); tok.push('n' + nomes.length); nomes.push(tc.nome); if (tc.piso) tok.push('t' + tc.piso); }
    if (pi < parc.length && acc + seg[i] / 2 >= parc[pi]) { tok.push('c'); pi++; }
    acc += seg[i];
    // reta de comprimento exato, para a pista não se afastar do mapa
    const len = seg[i] - T[i] - T[i + 1] + carry;
    if (len >= 1.5) {
      // reta comprida ganha quebra-molas: um a cada 110 m, mais ou menos, longe das esquinas
      const nq = len > 620 ? Math.min(4, Math.round(len / 660)) : 0;
      if (nq) { for (let k = 0; k <= nq; k++) { tok.push('e' + (len / (nq + 1)).toFixed(2)); if (k < nq) tok.push('j'); } }
      else tok.push('e' + len.toFixed(2));
      carry = 0;
    } else carry = len;
    if (R[i + 1] > 0) tok.push((turn[i + 1] > 0 ? 'r' : 'l') + (Math.abs(turn[i + 1]) * 180 / Math.PI).toFixed(2) + ',' + R[i + 1].toFixed(1));
  }
  def.nomes = nomes;
  return tok.join(' ');
}

// Acrescenta um pedaço a um mapa que já existia. O que veio antes fica igual: `antes` guarda quantos itens
// havia, o mundo antigo é montado primeiro, e só depois entra o resto (geoCresce).
function geoAmplia(id, mais) {
  const def = GEO[id]; def.antes = {};
  for (const k of ['ruas', 'trilhos', 'areas', 'predios', 'lugares']) { def.antes[k] = def[k].length; def[k] = def[k].concat(mais[k]); }
}

// máscara de um texto curto, para escrever o nome no telhado de um prédio grande
function geoTexto(txt) {
  try {
    const cv = makeCanvas(8 * txt.length + 8, 14), c = cv.getContext('2d');
    c.font = 'bold 11px sans-serif'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
    const w = Math.min(cv.width, Math.ceil(c.measureText(txt).width) + 2);
    c.fillText(txt, 1, 7);
    const d = c.getImageData(0, 0, w, 14).data, m = new Uint8Array(w * 14);
    let any = false;
    for (let i = 0; i < w * 14; i++) if (d[i * 4 + 3] > 110) { m[i] = 1; any = true; }
    return any ? { m, w, h: 14 } : null;
  } catch (e) { return null; }
}
function geoPoly(p, x, y) {
  let ins = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) ins = !ins;
  return ins;
}

// leva o entorno para as coordenadas do jogo e monta os índices de busca
function geoAttach(W) {
  const def = GEO[W.stage.id];
  if (!def) return;
  const upm = def.upm || GEO_UPM, tr = W.track, P0 = def.rota[0], P1 = def.rota[1];
  const rot = tr.a[tr.startI] - Math.atan2(-(P1[1] - P0[1]), P1[0] - P0[0]);
  const c = Math.cos(rot), s = Math.sin(rot), ox = tr.x[tr.startI], oy = tr.y[tr.startI];
  const xf = (p) => { const x = (p[0] - P0[0]) * upm, y = -(p[1] - P0[1]) * upm; return [ox + x * c - y * s, oy + x * s + y * c]; };
  const g = W.geo = { def, upm, rot, xf, segs: [], ruas: [], areas: [], predios: [], setas: [], buracos: [], lombadas: [], grid: new Map(), GC: 192 };
  geoPoe(g, 0);
  // nome das ruas ao longo da pista
  tr.names = tr.marks.filter(m => m.t === 'name').map(m => ({ i: m.i, nome: def.nomes[m.k] })).filter(m => m.nome);
  // quebra-molas: onde o roteiro marcou um salto
  for (const m of tr.marks) if (m.t === 'jump') g.lombadas.push({ x: tr.x[m.i], y: tr.y[m.i], ca: Math.cos(tr.a[m.i]), sa: Math.sin(tr.a[m.i]), hw: tr.w[m.i], i: m.i });
  // setas pintadas no asfalto antes de cada esquina: indicam o trajeto sem fechar a rua
  for (const n of tr.notes) if (n.kind === 'turn' && n.sev <= 3) {
    const i = Math.max(tr.startI + 2, n.i - 11);
    g.setas.push({ x: tr.x[i], y: tr.y[i], ca: Math.cos(tr.a[i]), sa: Math.sin(tr.a[i]), dir: n.dir });
  }
}
// põe em W.geo as ruas, a água, os trilhos, as áreas e os prédios do mapa. parte 0: o mapa de origem; parte 1: o que geoAmplia trouxe
function geoPoe(g, parte) {
  const { def, upm, rot, xf } = g, novo = g.segs.length;
  const lista = (k) => { const n = def.antes && def.antes[k]; return n === undefined ? (parte ? [] : def[k] || []) : parte ? def[k].slice(n) : def[k].slice(0, n); };
  const caixa = (o, pts, pad) => { o.x0 = o.y0 = 1e9; o.x1 = o.y1 = -1e9; for (const p of pts) { o.x0 = Math.min(o.x0, p[0] - pad); o.x1 = Math.max(o.x1, p[0] + pad); o.y0 = Math.min(o.y0, p[1] - pad); o.y1 = Math.max(o.y1, p[1] + pad); } return o; };
  // kind: 0 rua, 1 água, 2 trilho, 3 calçadão
  const linha = (o, kind) => {
    const pts = o.pts.map(xf), hw = o.larg * upm / 2 * (kind === 0 ? GEO_LARG : 1);
    if (kind === 0 || kind === 3) g.ruas.push({ nome: o.nome, hw, pts, ponte: o.ponte || 0, ped: kind === 3 });
    for (let i = 0; i < pts.length - 1; i++) {
      const sg = { ax: pts[i][0], ay: pts[i][1], bx: pts[i + 1][0], by: pts[i + 1][1], hw, kind, ponte: o.ponte || 0, nome: o.nome || '' };
      sg.dx = sg.bx - sg.ax; sg.dy = sg.by - sg.ay; sg.l2 = sg.dx * sg.dx + sg.dy * sg.dy || 1; sg.len = Math.sqrt(sg.l2);
      g.segs.push(sg);
    }
  };
  for (const r of lista('ruas')) linha(r, r.ped ? 3 : 0);
  for (const a of lista('agua')) linha(a, 1);
  for (const a of lista('trilhos')) linha(a, 2);
  for (const a of lista('areas')) {
    if (a.pts) { const pts = a.pts.map(xf); g.areas.push(caixa({ t: a.tipo, pts }, pts, 0)); }
    else {
      const ctr = xf(a.c), ang = -a.ang * Math.PI / 180 + rot, hw = a.m[0] * upm, hh = a.m[1] * upm, rr = Math.hypot(hw, hh);
      g.areas.push({ t: a.tipo, cx: ctr[0], cy: ctr[1], hw, hh, ang, ca: Math.cos(ang), sa: Math.sin(ang), x0: ctr[0] - rr, y0: ctr[1] - rr, x1: ctr[0] + rr, y1: ctr[1] + rr });
    }
  }
  for (const b of lista('predios')) {
    const pts = b.pts.map(xf), h = GEO_ALT[b.tipo] || 12, o = caixa({ t: b.tipo, pts, h, nome: b.nome || '' }, pts, 0);
    o.y0 -= h; // o telhado é desenhado h unidades acima da planta
    let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } o.cx = cx / pts.length; o.cy = cy / pts.length - h;
    if (b.nome && (b.tipo === 'mall' || b.tipo === 'mercado' || b.tipo === 'upa' || b.tipo === 'samba')) { o.txt = geoTexto(b.nome.toUpperCase()); o.esc = b.tipo === 'mall' || b.tipo === 'upa' ? 3 : b.tipo === 'samba' ? 5 : 2; }
    if (b.tipo === 'arquibancada') o.campo = g.areas.find(a => a.t === 'gramado');
    g.predios.push(o);
  }
  // grade: cada célula guarda os trechos de rua, água e trilho que passam por ela, com folga
  const GC = g.GC, pad = GEO_CALC + 24;
  for (let i = novo; i < g.segs.length; i++) {
    const sg = g.segs[i], x0 = Math.floor((Math.min(sg.ax, sg.bx) - sg.hw - pad) / GC), x1 = Math.floor((Math.max(sg.ax, sg.bx) + sg.hw + pad) / GC);
    const y0 = Math.floor((Math.min(sg.ay, sg.by) - sg.hw - pad) / GC), y1 = Math.floor((Math.max(sg.ay, sg.by) + sg.hw + pad) / GC);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = x * 100003 + y; let l = g.grid.get(k); if (!l) { l = []; g.grid.set(k, l); } l.push(sg); }
  }
}

const _gq = { e: 1e9, ew: 1e9, er: 1e9, ponte: 0, ped: false, al: 0, ad: 0 };
// borda mais próxima entre os trechos de uma lista. e: rua (< 0 dentro), ew: água, er: trilho.
// Uma ponte por cima ganha de qualquer rua que passe por baixo.
function geoEdge(list, x, y) {
  let e = 1e9, ew = 1e9, er = 1e9, eb = 1e9, ponte = 0, pb = 0, ped = false, al = 0, ad = 0;
  for (let i = 0; i < list.length; i++) {
    const sg = list[i];
    let t = ((x - sg.ax) * sg.dx + (y - sg.ay) * sg.dy) / sg.l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - sg.ax - sg.dx * t, ey = y - sg.ay - sg.dy * t, dd = Math.sqrt(ex * ex + ey * ey), d = dd - sg.hw;
    if (sg.kind === 1) { if (d < ew) ew = d; }
    else if (sg.kind === 2) { if (d < er) { er = d; al = t * sg.len; ad = dd; } }
    else {
      if (sg.ponte && d < eb && t > 0 && t < 1) { eb = d; pb = sg.ponte; }
      if (d < e) { e = d; ponte = sg.ponte; ped = sg.kind === 3; }
    }
  }
  if (eb < 3.5) { e = eb; ponte = pb; ped = false; }
  _gq.e = e; _gq.ew = ew; _gq.er = er; _gq.ponte = ponte; _gq.ped = ped; _gq.al = al; _gq.ad = ad;
  return _gq;
}
function geoCell(g, x, y) { return g.grid.get(Math.floor(x / g.GC) * 100003 + Math.floor(y / g.GC)); }
// o ponto está no asfalto de uma rua do entorno?
function geoOnStreet(g, x, y) {
  const l = geoCell(g, x, y);
  return !!l && geoEdge(l, x, y).e <= 0;
}
function geoInArea(a, x, y) {
  if (x < a.x0 || x > a.x1 || y < a.y0 || y > a.y1) return false;
  if (a.pts) return geoPoly(a.pts, x, y);
  const dx = x - a.cx, dy = y - a.cy, lx = dx * a.ca + dy * a.sa, ly = -dx * a.sa + dy * a.ca;
  return Math.abs(lx) <= a.hw && Math.abs(ly) <= a.hh;
}
// planta do prédio ou o telhado desenhado acima dela
function geoNoPredio(b, x, y, m) {
  if (x < b.x0 - m || x > b.x1 + m || y < b.y0 - m || y > b.y1 + m) return false;
  return geoPoly(b.pts, x, y) || geoPoly(b.pts, x, y + b.h) || (m > 0 && (geoPoly(b.pts, x + m, y) || geoPoly(b.pts, x - m, y) || geoPoly(b.pts, x, y - m) || geoPoly(b.pts, x, y + b.h + m)));
}
// áreas e prédios que podem alcançar um ponto, por célula da grade e com GEO_FOLGA de margem: evita varrer o mapa inteiro a cada peça
const GEO_FOLGA = 48, GEO_NADA = { areas: [], predios: [] };
function geoVizinhos(g, x, y) {
  if (!g.viz || g.vizN !== g.areas.length + g.predios.length) {
    g.viz = new Map(); g.vizN = g.areas.length + g.predios.length;
    for (const k of ['areas', 'predios']) for (const o of g[k]) for (let v = Math.floor((o.y0 - GEO_FOLGA) / g.GC); v <= Math.floor((o.y1 + GEO_FOLGA) / g.GC); v++) for (let u = Math.floor((o.x0 - GEO_FOLGA) / g.GC); u <= Math.floor((o.x1 + GEO_FOLGA) / g.GC); u++) {
      const c = u * 100003 + v; let l = g.viz.get(c); if (!l) g.viz.set(c, l = { areas: [], predios: [] }); l[k].push(o);
    }
  }
  return g.viz.get(Math.floor(x / g.GC) * 100003 + Math.floor(y / g.GC)) || GEO_NADA;
}
// cenário sorteado não entra em rua, calçada, água, trilho, área nem prédio
function geoBlocked(g, x, y, r) {
  const l = geoCell(g, x, y);
  if (l) { const q = geoEdge(l, x, y); if (q.e < GEO_CALC + 1 + r * 0.5 || q.ew < 5 + r * 0.5 || q.er < 6 + r * 0.5) return true; }
  const m = 4 + r * 0.5, V = m < GEO_FOLGA ? geoVizinhos(g, x, y) : g;
  for (const a of V.areas) if (geoInArea(a, x, y)) return true;
  for (const b of V.predios) if (geoNoPredio(b, x, y, m)) return true;
  return false;
}

// o que cai dentro de um bloco de chão (chunk), para a pintura não varrer o mapa inteiro
function geoChunk(g, x0, y0, S) {
  const pad = GEO_CALC + 10, segs = [], areas = [], predios = [], setas = [];
  for (const sg of g.segs) {
    const m = sg.hw + pad;
    if (Math.max(sg.ax, sg.bx) + m < x0 || Math.min(sg.ax, sg.bx) - m > x0 + S || Math.max(sg.ay, sg.by) + m < y0 || Math.min(sg.ay, sg.by) - m > y0 + S) continue;
    segs.push(sg);
  }
  for (const a of g.areas) if (!(a.x1 < x0 || a.x0 > x0 + S || a.y1 < y0 || a.y0 > y0 + S)) areas.push(a);
  for (const b of g.predios) if (!(b.x1 + 8 < x0 || b.x0 - 2 > x0 + S || b.y1 + 6 < y0 || b.y0 > y0 + S)) predios.push(b);
  for (const s of g.setas) if (!(s.x + 22 < x0 || s.x - 22 > x0 + S || s.y + 22 < y0 || s.y - 22 > y0 + S)) setas.push(s);
  const sobre = [];
  for (const b of g.buracos) if (!(b.x + b.r + 2 < x0 || b.x - b.r - 2 > x0 + S || b.y + b.r + 2 < y0 || b.y - b.r - 2 > y0 + S)) sobre.push(b);
  for (const l of g.faixas || []) if (!(l.x + l.hw + 16 < x0 || l.x - l.hw - 16 > x0 + S || l.y + l.hw + 16 < y0 || l.y - l.hw - 16 > y0 + S)) sobre.push(l);
  for (const l of g.lombadas) if (!(l.x + l.hw + 6 < x0 || l.x - l.hw - 6 > x0 + S || l.y + l.hw + 6 < y0 || l.y - l.hw - 6 > y0 + S)) sobre.push(l);
  return segs.length || areas.length || predios.length || sobre.length ? { segs, areas, predios, setas, sobre } : null;
}
const GEO_COR = {
  terra: [0xb89c6c, 0xc2a878, 0xcdb486, 0xd6bf93], grama: [0x4c8439, 0x578f40, 0x639c48, 0x70a851],
  quadra: [0xa84f40, 0xb65a48, 0xc16552], borda: 0x6d87a6, linha: 0xf0ede4, calcada: [0x9a968c, 0xa8a499, 0xb3afa4], meiofio: 0xcfcbc0,
  agua: [0x3f6a5a, 0x4c7a66, 0x5d8a72], margem: [0x8a8a80, 0x9c9c92], brita: [0x6b6258, 0x756c61, 0x80766a], dormente: 0x4a3e34, trilho: 0xa8aeb6,
  mureta: 0xd8d4c8, estac: [0x4a4c54, 0x52545c, 0x5a5c64],
  telhado: { upa: [0xe8ecee, 0xf4f6f7, 0xd4dade], samba: [0x2f8a4c, 0x3a9a58, 0x27763f], arquibancada: [0xc9c5ba, 0xd6d2c7, 0xb8b4a9], mall: [0xcfd3d6, 0xdadee1, 0xbfc4c8], mercado: [0xc4c8cc, 0xd0d4d8, 0xb4b9be], escola: [0xb9582a, 0xc8642e, 0xa84e24], hospital: [0xd8d8d2, 0xe4e4de, 0xc8c8c2], predio: [0x9c9a94, 0xa8a6a0, 0x8f8d88], telheiro: [0xa0a6aa, 0xb4babd, 0x90969a] },
  parede: { upa: 0xf2f2ee, samba: 0xf2f2ee, arquibancada: 0xe8e4da, mall: 0xe8dcc0, mercado: 0xd9a03a, escola: 0xe6d8b0, hospital: 0xcfd8dc, predio: 0xcfc8ba, telheiro: 0x6a6a6a },
  faixa: { upa: 0x2f6fb8, samba: 0xf4f4ee, arquibancada: 0xc22a2a, mall: 0x2f5fa8, mercado: 0xc7352e, escola: 0x3f6a4a, hospital: 0x3a8a8a, predio: 0x8a8478, telheiro: 0x5a5a5a },
};
// cor de um pixel do chão: áreas, depois água, trilhos e ruas, e por fim os prédios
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
    if (a.t === 'estac') { // vagas pintadas em fileiras
      col = C.estac[hv < 40 ? 0 : hv < 220 ? 1 : 2];
      const u = ((wx % 96) + 96) % 96, v = ((wy % 16) + 16) % 16;
      if ((u < 30 || (u >= 48 && u < 78)) && v < 1 && (hv & 3)) col = 0xdcd8cc;
      if ((Math.abs(u - 30) < 1 || Math.abs(u - 78) < 1 || u < 1 || Math.abs(u - 48) < 1) && (hv & 7) > 1) col = 0xdcd8cc;
      continue;
    }
    const dx = wx - a.cx, dy = wy - a.cy, lx = dx * a.ca + dy * a.sa, ly = -dx * a.sa + dy * a.ca, ax = Math.abs(lx), ay = Math.abs(ly);
    const apagada = ((hp >> 8) & 7) === 0; // linha gasta
    if (a.t === 'campo' || a.t === 'gramado') {
      const v = vnoise(wx / 17, wy / 17, seed + 33);
      col = C.terra[(v * 3.3 + (hv < 40 ? 0.7 : 0)) | 0];
      if (a.t === 'gramado') col = C.grama[(Math.floor((lx + 6000) / 38) & 1 ? 2 : 1) + (hv < 24 ? 1 : 0)]; // estádio: grama cortada em faixas
      else if (vnoise(wx / 38, wy / 38, seed + 34) > 0.7 && (ax > a.hw * 0.75 || ay > a.hh * 0.7)) col = (hv & 1) ? 0x8a9a52 : 0x7c8c48; // mato nos cantos
      const in1 = a.hw - 4, in2 = a.hh - 4, rc = Math.min(a.hh * 0.42, 52), ga = a.hw * 0.18, gl = a.hh * 0.6;
      let ln = (Math.abs(ax - in1) < 1 && ay <= in2 + 1) || (Math.abs(ay - in2) < 1 && ax <= in1 + 1) || (ax < 0.9 && ay <= in2);
      ln = ln || Math.abs(Math.hypot(lx, ly) - rc) < 1;
      ln = ln || (ay <= gl && Math.abs(ax - (in1 - ga)) < 1) || (ax >= in1 - ga && ax <= in1 && Math.abs(ay - gl) < 1);
      if (ln && (a.t === 'gramado' || !apagada && (hv & 3))) col = C.linha;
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
    if (q.ew < 4 && !(e < 0)) {
      if (q.ew < 0) { col = C.agua[q.ew < -12 ? 0 : q.ew < -5 ? 1 : 2]; if (((wx * 2 + wy + (hash2(wx >> 4, wy >> 4, seed + 2) & 7)) % 15) === 0) col = shadeCol(col, 1.2); }
      else col = C.margem[hv & 1];
    }
    if (q.er < 5 && !(e < 0)) { // linha de trem: brita, dormentes e os dois trilhos
      col = C.brita[hv < 60 ? 0 : hv < 200 ? 1 : 2];
      if (q.er < 0) { if ((q.al % 6) < 2.2) col = C.dormente; if (Math.abs(q.ad - 4.5) < 0.9) col = C.trilho; }
    }
    if (q.ponte) {
      // ponte ou viaduto: pista, mureta clara e a sombra que cai no que passa por baixo
      if (e < 0) {
        const c = ROADS.tarmac.c;
        col = hv < 22 ? c[0] : hv < 44 ? c[2] : hv < 49 ? c[3] : c[1];
        if (q.ponte === 2 && e > -3 && (hv & 3)) col = ROADS.tarmac.line;
      } else if (e < 3) col = (hv & 7) ? C.mureta : shadeCol(C.mureta, 0.88);
      else if (e < (q.ponte === 2 ? 13 : 8)) col = shadeCol(col, 0.62);
    } else if (q.ped) {
      if (e < 0) { col = C.calcada[hv < 50 ? 2 : hv < 210 ? 1 : 0]; if ((((wx >> 3) + (wy >> 3)) & 1) === 0) col = shadeCol(col, 0.94); }
    } else if (e < 0) {
      const c = ROADS.tarmac.c;
      col = hv < 22 ? c[0] : hv < 44 ? c[2] : hv < 49 ? c[3] : c[1];
      if (vnoise(wx / 40, wy / 40, seed + 12) > 0.66) col = shadeCol(col, 0.9);
    } else if (e < 1.4) col = C.meiofio;
    else if (e < GEO_CALC) { col = C.calcada[hv < 50 ? 0 : hv < 210 ? 1 : 2]; if (((wx + wy) & 7) === 0 && (hv & 1)) col = C.calcada[0]; }
  }
  for (let k = 0; k < gc.predios.length; k++) {
    const b = gc.predios[k];
    if (wx < b.x0 - 2 || wx > b.x1 + 8 || wy < b.y0 || wy > b.y1 + 6) continue;
    const topo = geoPoly(b.pts, wx, wy + b.h);
    if (topo) {
      const t = C.telhado[b.t] || C.telhado.predio;
      col = t[hv < 30 ? 2 : hv < 225 ? 0 : 1];
      // platibanda: a beira do telhado é mais escura
      if (!geoPoly(b.pts, wx + 2, wy + b.h) || !geoPoly(b.pts, wx - 2, wy + b.h) || !geoPoly(b.pts, wx, wy + b.h + 2) || !geoPoly(b.pts, wx, wy + b.h - 2)) col = shadeCol(t[2], 0.82);
      else if (b.t === 'mall' || b.t === 'mercado') {
        // claraboias e máquinas de ar no telhado
        const u = ((wx % 60) + 60) % 60, v = ((wy % 44) + 44) % 44;
        if (u > 8 && u < 30 && v > 8 && v < 16) col = (u + v) & 1 ? 0x8fb8d4 : 0xa6cbe2;
        else if (u > 40 && u < 50 && v > 26 && v < 36) col = (u === 41 || u === 49 || v === 27 || v === 35) ? 0x6a6f74 : 0x9aa0a8;
        else if (v < 1) col = t[2];
      } else if (b.t === 'arquibancada' && b.campo) { // degraus em volta do gramado, vermelhos e brancos, com gente sentada
        const f = b.campo, dx = wx - f.cx, dy = wy + b.h - f.cy, u = Math.max(0, Math.abs(dx * f.ca + dy * f.sa) - f.hw * 0.62), v = Math.max(0, Math.abs(-dx * f.sa + dy * f.ca) - f.hh * 0.5), k = Math.floor(Math.hypot(u, v) / 4);
        col = k % 3 === 0 ? 0xc22a2a : k % 3 === 1 ? t[1] : t[0];
        if (((hp >> 8) & 31) < 2) col = [0xf2c230, 0x2a2430, 0xf4f4ee, 0x8a5a3a][hv & 3];
      } else if (b.t === 'escola' && ((wx + wy) % 3 === 0)) col = t[2];
      else if (((wy % 9) + 9) % 9 < 1) col = t[2];
      if (b.txt) { // o nome escrito no telhado
        const tx = Math.floor((wx - b.cx) / b.esc + b.txt.w / 2), ty = Math.floor((wy - b.cy) / b.esc + b.txt.h / 2);
        if (tx >= 0 && ty >= 0 && tx < b.txt.w && ty < b.txt.h && b.txt.m[ty * b.txt.w + tx]) col = C.faixa[b.t];
      }
    } else if (geoPoly(b.pts, wx, wy)) {
      // parede de frente para a câmera, com uma faixa de cor e janelas
      let d = 0; while (d < b.h && !geoPoly(b.pts, wx, wy + d + 1)) d++;
      col = C.parede[b.t] || C.parede.predio;
      if (d >= b.h - 3) col = C.faixa[b.t] || C.faixa.predio;
      else if (b.t !== 'telheiro' && b.t !== 'arquibancada' && d > 2 && d < b.h - 5 && (((wx % 7) + 7) % 7) < 3) col = 0x2c3d57;
      if (d < 1) col = shadeCol(col, 0.7);
    } else if (geoPoly(b.pts, wx - 6, wy - 4)) col = shadeCol(col, 0.7); // sombra no chão
  }
  // setas do trajeto no asfalto
  for (let k = 0; k < gc.setas.length; k++) {
    const s = gc.setas[k], dx = wx - s.x, dy = wy - s.y;
    if (dx > 22 || dx < -22 || dy > 22 || dy < -22) continue;
    const u = dx * s.ca + dy * s.sa, v = (-dx * s.sa + dy * s.ca) * s.dir; // u: para a frente; v: para o lado da curva
    const haste = u > -14 && u < 4 && Math.abs(v) < 1.6, braco = Math.abs(u - 4) < 1.6 && v > -1.6 && v < 9, ponta = v >= 9 && v < 15 && Math.abs(u - 4) < (15 - v) * 0.85;
    if ((haste || braco || ponta) && (hv & 7)) col = 0xf2f0ea;
  }
  return col;
}

// o que é pintado por cima do asfalto da rota: buracos e quebra-molas
function geoSobre(gc, wx, wy, col, hp) {
  for (let k = 0; k < gc.sobre.length; k++) {
    const o = gc.sobre[k], dx = wx - o.x, dy = wy - o.y;
    if (o.r) { // buraco: borda irregular, fundo escuro
      const d = Math.hypot(dx, dy) + ((hp & 7) - 3.5) * 0.5;
      if (d < o.r - 2) col = (hp & 3) ? 0x23201c : 0x39332c; else if (d < o.r) col = (hp & 1) ? 0x1a1816 : 0x6a655c;
    } else if (o.faixa) { // faixa de pedestre e, antes dela, a linha de parar
      const u = dx * o.ca + dy * o.sa, v = -dx * o.sa + dy * o.ca;
      if (Math.abs(v) < o.hw - 2) { if (u > -8 && u < 8 ? (Math.floor((v + 400) / 4) & 1) === 0 : u > -15 && u < -12 && v > (o.mao ? -o.hw : 0)) col = (hp & 15) ? 0xe6e2d6 : 0xc4c0b4; }
    } else { // quebra-mola: faixa amarela e preta de um lado ao outro
      const u = dx * o.ca + dy * o.sa, v = -dx * o.sa + dy * o.ca;
      if (u > -3.2 && u < 3.2 && v > -o.hw + 1 && v < o.hw - 1) col = ((Math.floor((v + 400) / 6) & 1) ? 0xf2c230 : 0x1d1d24);
      else if (u >= 3.2 && u < 6 && Math.abs(v) < o.hw - 1) col = shadeCol(col, 0.78);
    }
  }
  return col;
}
function geoBuraco(g, x, y) { for (let k = 0; k < g.buracos.length; k++) { const b = g.buracos[k], dx = x - b.x, dy = y - b.y; if (dx * dx + dy * dy < b.r * b.r) return true; } return false; }

// casas ao longo das ruas, pontes, prédios, e o que há nas praças, campos e quadras
// de: o que já foi povoado (quantas ruas, áreas e prédios). Sem ele, povoa tudo
function geoScenery(W, h, de) {
  const g = W.geo, th = W.theme.geo || {}, tr = W.track, rnd = h.rnd, Q = { i: -1, fi: 0, d: 0, ad: 1e9 };
  const dim = (name) => { const m = getModel(name, W.night), c = m.def.col; return Array.isArray(c) ? [c[0] * 2, c[1] * 2] : [m.sw, m.sh]; };
  const longe = (x, y, min) => { trackQuery(tr, x, y, Q); return Q.i < 0 || Q.ad - tr.w[Q.i] >= min; };
  const parados0 = th.parados || [], ruas = de ? g.ruas.slice(de.ruas) : g.ruas, areas = de ? g.areas.slice(de.areas) : g.areas, predios = de ? g.predios.slice(de.predios) : g.predios;
  // --- obstáculos nas retas da rota: buraco, cones, pedestre, bicicleta, carro parado.
  // Ficam sempre de um lado, deixando o meio livre: quem vem colado na guia tem de desviar.
  {
    const P = { x: 0, y: 0, a: 0 }, at = (fi, off) => trackPoint(tr, clamp(fi, 0, tr.n - 1.001), off, P), reto = (i) => { for (let k = -12; k <= 16; k += 4) if (Math.abs(tr.k[clamp(i + k, 0, tr.n - 1)]) > 1 / 500) return false; return true; };
    const saltos = tr.marks.filter(m => m.t === 'jump').map(m => m.i), obst = th.obstaculos || [];
    let lado = rnd() < 0.5 ? -1 : 1;
    if (obst.length) for (let i = tr.startI + 70 + ((rnd() * 30) | 0); i < tr.finishI - 60; i += 48 + ((rnd() * 40) | 0)) {
      if (!reto(i) || saltos.some(s => Math.abs(s - i) < 18)) continue;
      const hw = tr.w[i], tipo = h.pick(obst); lado = -lado;
      if (tipo === 'buraco') { at(i, lado * hw * 0.46); g.buracos.push({ x: P.x, y: P.y, r: 7 + rnd() * 3.5 }); }
      else if (tipo === 'cones') { for (let k = 0; k < 3; k++) { at(i + k * 3.5, lado * (hw - 4 - k * hw * 0.2)); h.add('cone', P.x, P.y, 0, { force: 1 }); } }
      else if (tipo === 'pedestre') { at(i, lado * hw * 0.55); h.person(P.x, P.y, P.a + lado * Math.PI / 2); }
      else if (tipo === 'bicicleta') { at(i, lado * hw * 0.6); h.add('br_bicicleta', P.x, P.y, P.a + (rnd() < 0.5 ? 0 : Math.PI), { force: 1 }); }
      else if (tipo === 'parado' && parados0.length) { at(i, lado * (hw - 9)); h.add(h.pick(parados0), P.x, P.y, P.a + (lado > 0 ? 0 : Math.PI), { force: 1 }); at(i - 6, lado * (hw - 9)); h.add('cone', P.x, P.y, 0, { force: 1 }); at(i - 9, lado * (hw - 5)); h.add('cone', P.x, P.y, 0, { force: 1 }); }
    }
  }
  // --- prédios: batentes invisíveis em volta da planta, para o carro não atravessar
  for (const b of predios) for (let i = 0; i < b.pts.length; i++) {
    const p = b.pts[i], q = b.pts[(i + 1) % b.pts.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(L / 9));
    for (let k = 0; k < n; k++) h.add(null, p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n, 0, { force: 1, col: 5 });
  }
  // --- pontes e viadutos: guarda-corpo dos dois lados
  if (th.guarda) for (const r of ruas) if (r.ponte) for (let i = 0; i < r.pts.length - 1; i++) {
    const ax = r.pts[i][0], ay = r.pts[i][1], dx = r.pts[i + 1][0] - ax, dy = r.pts[i + 1][1] - ay, L = Math.hypot(dx, dy), A = Math.atan2(dy, dx), ca = dx / L, sa = dy / L;
    for (let t = 8; t < L; t += 16) for (const sd of [-1, 1]) {
      const off = sd * (r.hw + 1.6), x = ax + ca * t - sa * off, y = ay + sa * t + ca * off, l = geoCell(g, x, y);
      let ok = longe(x, y, 1.2) && l && geoEdge(l, x, y).e > 1;
      for (const u of [-8, 8]) { const l2 = geoCell(g, x + ca * u, y + sa * u); if (!longe(x + ca * u, y + sa * u, 1.2) || (l2 && geoEdge(l2, x + ca * u, y + sa * u).e < 1)) ok = false; }
      // no mapa aberto dá para andar na rua que passa por baixo: ali o guarda-corpo não entra
      if (ok && W.aberto && (l || []).some(q => { if (q.kind !== 0 || q.ponte) return false; let t = ((x - q.ax) * q.dx + (y - q.ay) * q.dy) / q.l2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(x - q.ax - q.dx * t, y - q.ay - q.dy * t) < q.hw + 9; })) ok = false;
      if (ok) h.add(th.guarda, x, y, A + (sd > 0 ? Math.PI : 0), { force: 1 });
    }
  }
  // --- áreas
  const campos = areas.filter(a => !a.pts);
  const naQuadra = (x, y, m) => campos.some(a => { const dx = x - a.cx, dy = y - a.cy; return Math.abs(dx * a.ca + dy * a.sa) < a.hw + m && Math.abs(-dx * a.sa + dy * a.ca) < a.hh + m; });
  const loc = (a, lx, ly) => [a.cx + lx * a.ca - ly * a.sa, a.cy + lx * a.sa + ly * a.ca];
  for (const a of campos) {
    if (a.t === 'gramado') for (const sd of [-1, 1]) { const p = loc(a, sd * (a.hw - 3), 0); h.add('br_trave', p[0], p[1], a.ang + (sd > 0 ? Math.PI / 2 : -Math.PI / 2), { force: 1 }); }
    else if (a.t === 'campo') {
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
  const arv = th.arvores || [['palm1', 1]], prop = th.praca || [['bench', 1]], parados = th.parados || [];
  const livre = (x, y, r) => { const l = geoCell(g, x, y); return (!l || geoEdge(l, x, y).e > 3) && h.free(x, y, r) && !geoVizinhos(g, x, y).predios.some(b => geoNoPredio(b, x, y, 6)); };
  for (const a of areas) if (a.pts) {
    if (a.t === 'estac') { // carros nas vagas
      if (parados.length) for (let y = Math.ceil(a.y0 / 16) * 16 + 8; y < a.y1; y += 16) for (let x = Math.floor(a.x0 / 96) * 96; x < a.x1; x += 96) for (const u of [15, 63]) {
        const px = x + u; if (rnd() < 0.42 && geoInArea(a, px, y) && geoInArea(a, px + 12, y) && geoInArea(a, px - 12, y) && livre(px, y, 9) && longe(px, y, 16)) h.add(h.pick(parados), px, y, (u === 15 ? 0 : Math.PI) + (rnd() - 0.5) * 0.06, { force: 1 });
      }
      continue;
    }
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
  for (const r of ruas) if (!r.ponte && !r.ped) for (let i = 0; i < r.pts.length - 1; i++) {
    const ax = r.pts[i][0], ay = r.pts[i][1], dx = r.pts[i + 1][0] - ax, dy = r.pts[i + 1][1] - ay, L = Math.hypot(dx, dy), A = Math.atan2(dy, dx), ca = dx / L, sa = dy / L;
    let lado = rnd() < 0.5 ? -1 : 1;
    if (th.poste && r.hw > 16) for (let t = 30 + rnd() * 60; t < L - 20; t += 150 + rnd() * 60, lado = -lado) {
      const off = lado * (r.hw + 3.6), x = ax + ca * t - sa * off, y = ay + sa * t + ca * off, l = geoCell(g, x, y);
      if (longe(x, y, 2.5) && l && geoEdge(l, x, y).e > 2 && !geoVizinhos(g, x, y).predios.some(b => geoNoPredio(b, x, y, 3))) h.add(th.poste, x, y, A - lado * Math.PI / 2, { force: 1 });
    }
    if (parados.length && r.hw > 20) for (let t = 40 + rnd() * 120; t < L - 40; t += 110 + rnd() * 260) {
      const sd = rnd() < 0.5 ? -1 : 1, off = sd * (r.hw - 8.5), x = ax + ca * t - sa * off, y = ay + sa * t + ca * off;
      if (W.geo.semCarro && W.geo.semCarro(x, y, ca, sa)) continue;
      if (longe(x, y, 16) && h.free(x, y, 14)) h.add(h.pick(parados), x, y, A + (sd > 0 ? 0 : Math.PI) + (rnd() - 0.5) * 0.08, { force: 1 });
    }
  }
  // --- casas: uma fileira de frente para cada rua, e os fundos atrás
  const casas = th.casas, fundos = th.fundos || casas;
  if (!casas) return;
  for (const r of ruas) if (!r.ponte && r.hw > 16) for (let i = 0; i < r.pts.length - 1; i++) {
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

// o pedaço que geoAmplia trouxe entra depois de o mapa antigo estar montado, com sorteio próprio: o cenário
// antigo não muda, menos o que estava exatamente onde agora passa uma rua ou fica um prédio
function geoCresce(W, h) {
  const g = W.geo, novo = g.segs.length, de = { ruas: g.ruas.length, areas: g.areas.length, predios: g.predios.length };
  geoPoe(g, 1);
  const cel = new Map(), novos = new Set(g.segs.slice(novo)); // só os trechos novos, por célula
  for (const [k, l] of g.grid) { const n = l.filter(s => novos.has(s)); if (n.length) cel.set(k, n); }
  const areas = g.areas.slice(de.areas), predios = g.predios.slice(de.predios);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; // a caixa do que é novo: o resto do cenário nem precisa ser olhado
  for (const s of novos) { x0 = Math.min(x0, s.ax, s.bx); x1 = Math.max(x1, s.ax, s.bx); y0 = Math.min(y0, s.ay, s.by); y1 = Math.max(y1, s.ay, s.by); }
  for (const o of areas.concat(predios)) { x0 = Math.min(x0, o.x0); x1 = Math.max(x1, o.x1); y0 = Math.min(y0, o.y0); y1 = Math.max(y1, o.y1); }
  for (let i = 0; i < W.ox.length; i++) {
    const x = W.ox[i], y = W.oy[i], r = W.or[i];
    if (x < x0 - 150 || x > x1 + 150 || y < y0 - 150 || y > y1 + 150) continue;
    const l = cel.get(Math.floor(x / g.GC) * 100003 + Math.floor(y / g.GC));
    let sai = false;
    if (l) { const q = geoEdge(l, x, y); sai = q.e < 2 + r * 0.9 || q.er < 3 + r * 0.9; }
    if (sai || areas.some(a => geoInArea(a, x, y)) || predios.some(b => geoNoPredio(b, x, y, 2 + r * 0.7))) { W.om[i] = -1; W.ofl[i] = 0; W.or[i] = W.ohx[i] = W.ohy[i] = 0; }
  }
  geoScenery(W, h, de);
}
