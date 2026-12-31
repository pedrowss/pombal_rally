// ==== 28_ruas.js ====
// ---------- a vida do bairro nas fases que já existiam (br1 a br4) ----------
// Roda depois de todo o cenário pronto e não mexe em nenhum obstáculo: os lugares com nome trocam só o desenho
// das casas que já estavam ali, e o que é novo entra sem colisão. Assim os tempos, medalhas e fantasmas salvos
// continuam valendo, e no mapa aberto não há batida nova para contar. Conferir com: node tools/colisao.js
// Pontos em metros na origem da br3; cada fase converte para a dela.
const RUAS_VIDA = {
  // cor das flores por rua (as mesmas da Volta de Bangu). As outras ruas recebem uma cor sorteada pelo nome
  flores: { 'Estr. do Engenho': 'amarelo', 'Av. Min. Ary Franco': 'rosa', 'R. Nice': 'roxo', 'R. Bilbao': 'roxo', 'R. Cannes': 'roxo', 'Av. Dra. Maria Estrela': 'amarelo', 'Estr. da Água Branca': 'roxo', 'R. São Petersburgo': 'rosa', 'R. Liverpool': 'amarelo', 'R. Ávila': 'flamboyant', 'R. da Fábrica': 'flamboyant', 'R. da Fiação': 'flamboyant', 'Av. de Santa Cruz': 'rosa', 'Estr. do Taquaral': 'flamboyant', 'R. Francisco Real': 'amarelo', 'R. Silva Cardoso': 'roxo', 'R. Fonseca': 'rosa', 'R. da Feira': 'amarelo', 'R. Coronel Tamarindo': 'roxo', 'R. Sul América': 'flamboyant' },
  // bandeirinhas de um lado ao outro da rua, entre dois pontos
  varais: [[[-622, 40], [-640, -30]], [[-345, 274], [-300, 298]], [[165, -1420], [160, -1560]], [[137, -620], [134, -690]], [[-250, 270], [-215, 318]], [[-1098, -870], [-1096, -935]]],
};
const RUAS_FASE = { br1: { passo: 21, pombos: 130 }, br2: { passo: 21, pombos: 190 }, br3: { passo: 30, pombos: 260 }, br4: { passo: 30, pombos: 260 }, br6: { passo: 30, pombos: 260 } };
// lugares grandes ou só com placa (o prédio ou a praça já está no mapa)
const SO_PLACA = { predio: 1, praca: 1, estacao: 1, estadio: 1, samba: 1, upa: 1 }, PLACA_ORDEM = ['estadio', 'samba', 'upa', 'estacao', 'saude', 'publico', 'praca', 'predio', 'igreja', 'escola', 'mercado', 'arena', 'posto', 'portaria', 'templo'];

function montaRuas(W, h) {
  const cfg = RUAS_FASE[W.stage.id]; if (!cfg) return;
  const g = W.geo, def = g.def, rnd = mulberry32(W.seed + 4099), th = W.theme.geo, n0 = W.ox.length, TC = 64;
  const nomes = W.models.map(m => m.name), casa = new Set(th.casas.concat(th.fundos).map(e => e[0]));
  // índice do que já está no cenário
  const grade = new Map(), chave = (x, y) => Math.floor(x / TC) * 100003 + Math.floor(y / TC);
  for (let i = 0; i < n0; i++) { const k = chave(W.ox[i], W.oy[i]); let l = grade.get(k); if (!l) grade.set(k, l = []); l.push(i); }
  const perto = (x, y, r, fn) => { for (let yy = Math.floor((y - r) / TC); yy <= Math.floor((y + r) / TC); yy++) for (let xx = Math.floor((x - r) / TC); xx <= Math.floor((x + r) / TC); xx++) for (const i of grade.get(xx * 100003 + yy) || []) fn(i); };
  const borda = (x, y) => { const c = geoCell(g, x, y); return c ? geoEdge(c, x, y) : null; };
  const quais = new Map(); // prédios por célula, com 40 unidades de folga
  for (const b of g.predios) for (let yy = Math.floor((b.y0 - 40) / TC); yy <= Math.floor((b.y1 + 40) / TC); yy++) for (let xx = Math.floor((b.x0 - 40) / TC); xx <= Math.floor((b.x1 + 40) / TC); xx++) { const k = xx * 100003 + yy; if (quais.has(k)) quais.get(k).push(b); else quais.set(k, [b]); }
  const noPredio = (x, y, m) => (quais.get(chave(x, y)) || []).some(b => geoNoPredio(b, x, y, m));
  const usada = new Set(), postos = []; // casas já trocadas e o terreno de cada lugar montado

  // --- lugares: acha, junto do ponto real, uma ou mais casas vizinhas que o modelo cubra, e troca o desenho
  W.placas = [];
  const ordem = (t) => { const i = PLACA_ORDEM.indexOf(t); return i < 0 ? 99 : i; };
  const lugares = (def.lugares || []).map((l, i) => [l, i]).sort((a, b) => ordem(a[0].tipo) - ordem(b[0].tipo) || a[1] - b[1]).map(e => e[0]);
  const caixas = [];
  for (const l of lugares) {
    const p = g.xf(l.p), r = geoRuaLado(g, p[0], p[1]); if (!r) continue;
    const ca = Math.cos(r.a), sa = Math.sin(r.a), sd = r.lado, frente = r.hw + GEO_CALC + 3, em = (u, v) => [r.x + ca * u - sa * v * sd, r.y + sa * u + ca * v * sd];
    let u0 = 0, alt = 16, ok = false;
    if (!SO_PLACA[l.tipo]) {
      const nome = 'br_' + (l.tipo === 'mercado' ? 'galpao' : l.tipo), m = getModel(nome, W.night), hx = Array.isArray(m.col) ? m.col[0] : m.col, hy = Array.isArray(m.col) ? m.col[1] : m.col;
      let melhor = null;
      for (let k = 0; k <= 34; k++) {
        const u = (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 5; if (melhor && melhor.custo < Math.abs(u) - 20) break;
        const c = em(u, frente + 1.5 + hy), some = []; let bom = true, coberto = 0;
        for (const du of [-hx, 0, hx]) for (const dv of [-hy, 0, hy]) { const q = em(u + du, frente + 1.5 + hy + dv), e = borda(q[0], q[1]); if ((e && (e.e < GEO_CALC || e.ew < 3 || e.er < 5)) || noPredio(q[0], q[1], 2)) bom = false; }
        if (!bom) continue;
        perto(c[0], c[1], hx + hy + 26, (i) => {
          if (!bom || W.om[i] < 0 && !usada.has(i)) return;
          const dx = W.ox[i] - c[0], dy = W.oy[i] - c[1], du = dx * ca + dy * sa, dv = (-dx * sa + dy * ca) * sd, giro = Math.abs(Math.sin(W.orot[i] - r.a)) > 0.3;
          const ehCasa = casa.has(nomes[W.om[i]]) || usada.has(i), ex = giro ? Math.max(W.ohx[i], W.ohy[i]) : W.ohx[i] || W.or[i], ey = giro ? ex : W.ohy[i] || W.or[i];
          const ou = hx + ex - Math.abs(du), ov = hy + ey - Math.abs(dv); if (ou < 3.5 || ov < 3.5) return;
          // o que não é casa fica como está, e uma casa que sobraria para o lado também: seria uma parede invisível
          if (!ehCasa || giro || usada.has(i) || Math.abs(du) + ex > hx + 9) { bom = false; return; }
          some.push(i); if (dv - ey < 2 - hy + 8) coberto += Math.min(du + ex, hx) - Math.max(du - ex, -hx);
        });
        if (!bom || coberto < hx * 1.15) continue; // a frente tem de ter a batida das casas de antes por trás
        const custo = Math.abs(u) + (1 - coberto / (2 * hx)) * 40; if (!melhor || custo < melhor.custo) melhor = { u, c, some, custo };
      }
      if (melhor) {
        for (const i of melhor.some) { usada.add(i); W.om[i] = -1; }
        h.poe(nome, melhor.c[0], melhor.c[1], sd > 0 ? r.a - Math.PI : r.a); postos.push([melhor.c[0], melhor.c[1], Math.max(hx, hy) + 4]);
        u0 = melhor.u; alt = m.n - (l.tipo === 'igreja' ? 26 : 4); ok = true;
      }
    }
    l.montado = ok;
    // a placa: na frente do prédio, ou no ponto real. Sem nenhuma construção por perto ela não aparece
    const q = em(u0, frente);
    if (!ok && !SO_PLACA[l.tipo]) { let tem = noPredio(q[0], q[1], 40); perto(q[0], q[1], 34, i => { if (casa.has(nomes[W.om[i]]) || usada.has(i)) tem = true; }); if (!tem) continue; }
    const pl = { fi: 0, lado: sd, a: r.a, prof: frente, x: q[0], y: q[1], ux: -sa * sd, uy: ca * sd, alt, nome: l.nome, tipo: l.tipo, im: null };
    if (cabePlaca(g, pl, caixas)) W.placas.push(pl);
  }

  // --- flores: na linha das casas, fora do caminho de quem sobe na calçada (ao sul da rua, no quintal, para a copa não tapar o asfalto), e no lugar de parte das árvores das praças
  const cores = ['amarelo', 'roxo', 'rosa', 'flamboyant'], corDa = (nome) => RUAS_VIDA.flores[nome] || cores[strSeed(nome || 'x') & 3];
  const arv = new Set(th.arvores.map(e => e[0]));
  for (let i = 0; i < n0; i++) if (arv.has(nomes[W.om[i]]) && rnd() < 0.55) h.troca(i, 'br_flor_' + cores[(W.ox[i] / 300 + W.oy[i] / 300 | 0) & 3]);
  // árvores já postas e lugares montados, na mesma grade de 64 unidades
  const feitas = new Map(), pondo = (x, y, v) => { const k = chave(x, y); let l = feitas.get(k); if (!l) feitas.set(k, l = []); l.push(v); };
  for (const p of postos) pondo(p[0], p[1], p);
  const ocupado = (x, y) => { const cx = Math.floor(x / TC), cy = Math.floor(y / TC); for (let yy = cy - 1; yy <= cy + 1; yy++) for (let xx = cx - 1; xx <= cx + 1; xx++) for (const p of feitas.get(xx * 100003 + yy) || []) if (p[2] ? Math.abs(p[0] - x) < p[2] && Math.abs(p[1] - y) < p[2] : (p[0] - x) ** 2 + (p[1] - y) ** 2 < 3000) return true; return false; };
  for (const r of g.ruas) if (!r.ponte && !r.ped && r.hw > 16) {
    const cor = corDa(r.nome), passo = RUAS_VIDA.flores[r.nome] ? cfg.passo : cfg.passo * 1.5;
    for (const sd of [-1, 1]) { let resta = rnd() * passo * g.upm; for (let i = 0; i < r.pts.length - 1; i++) {
      const ax = r.pts[i][0], ay = r.pts[i][1], dx = r.pts[i + 1][0] - ax, dy = r.pts[i + 1][1] - ay, L = Math.hypot(dx, dy), ca = dx / L, sa = dy / L;
      let t = resta; for (; t < L; t += passo * (0.7 + rnd() * 0.6) * g.upm) {
        const o = sd * (r.hw + GEO_CALC + 1.4 + 24 * Math.max(0, sd * ca)), x = ax + ca * t - sa * o, y = ay + sa * t + ca * o, e = borda(x, y);
        if (!e || e.e < GEO_CALC + 0.6 || e.ew < 5 || e.er < 9 || noPredio(x, y, 4) || geoVizinhos(g, x, y).areas.some(a => geoInArea(a, x, y))) continue;
        if (W.track.index.nearest(x, y) >= 0) { trackQuery(W.track, x, y, Q2); if (Q2.i >= 0 && Q2.ad < W.track.w[Q2.i] + GEO_CALC) continue; }
        let livre = true; perto(x, y, 16, i => { if (!casa.has(nomes[W.om[i]]) && !usada.has(i) && Math.hypot(W.ox[i] - x, W.oy[i] - y) < 9) livre = false; });
        if (!livre || ocupado(x, y)) continue;
        pondo(x, y, [x, y, 0]); h.poe('br_flor_' + cor, x, y, rnd() * TAU); h.poe('br_petalas_' + cor, x, y + 1, rnd() * TAU);
      }
      resta = t - L;
    } }
  }

  // --- bandeirinhas
  const O3 = GEO.br3.origem, O = def.origem, ky = 111320, kx = ky * Math.cos(O[0] * Math.PI / 180), daBr3 = (p) => g.xf([p[0] + (O3[1] - O[1]) * kx, p[1] + (O3[0] - O[0]) * ky]);
  W.varais = [];
  for (const [de, ate] of RUAS_VIDA.varais) {
    const a = daBr3(de), b = daBr3(ate), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 0; t <= L; t += 13 * g.upm) {
      const x = lerp(a[0], b[0], t / L), y = lerp(a[1], b[1], t / L), r = geoRuaLado(g, x, y); if (!r || Math.hypot(r.x - x, r.y - y) > 60 || Math.abs(Math.sin(r.a)) < 0.6) continue; // numa rua deitada o cordão taparia o carro
      const o = r.hw + (r.ped ? 2 : GEO_CALC + 1), nx = -Math.sin(r.a) * o, ny = Math.cos(r.a) * o, livre = [1, -1].every(s => { const e = borda(r.x + nx * s, r.y + ny * s); return e && e.e > 1; }); if (!livre) continue;
      W.varais.push({ ax: r.x - nx, ay: r.y - ny, bx: r.x + nx, by: r.y + ny, k: W.varais.length });
      for (const s of [1, -1]) h.poe('br_mastro', r.x + nx * s, r.y + ny * s, 0);
    }
  }

  // --- pombos na rua e pipas nos quintais
  W.bandos = []; W.pipas = [];
  const bando = (x, y) => { const n = 7 + (rnd() * 7 | 0), av = []; for (let i = 0; i < n; i++) av.push({ dx: (rnd() - 0.5) * 34, dy: (rnd() - 0.5) * 34, f: rnd() * 6, v: 0.8 + rnd() * 0.5, an: (rnd() - 0.5) * 1.5, c: rnd() < 0.2 ? 1 : 0 }); W.bandos.push({ x, y, t: -1, dir: 0, av }); };
  let falta = 60 * g.upm, lado = 1;
  for (const r of g.ruas) if (!r.ponte && r.hw > 16) for (let i = 0; i < r.pts.length - 1; i++) {
    const ax = r.pts[i][0], ay = r.pts[i][1], dx = r.pts[i + 1][0] - ax, dy = r.pts[i + 1][1] - ay, L = Math.hypot(dx, dy); let t = 0;
    while (L - t > falta) {
      t += falta; falta = cfg.pombos * (0.7 + rnd() * 0.6) * g.upm; lado = -lado;
      const o = (rnd() - 0.5) * r.hw * 0.7, x = ax + dx / L * t, y = ay + dy / L * t; bando(x - dy / L * o, y + dx / L * o);
      const k = lado * (r.hw + 40 + rnd() * 50), px = x - dy / L * k, py = y + dx / L * k, e = borda(px, py); if (!e || e.e > 12) W.pipas.push({ x: px, y: py, f: rnd() * 9, alt: 60 + rnd() * 30, cor: ['#d9372e', '#f2c230', '#2f7fd0', '#3fa66b', '#e06aa8'][W.pipas.length % 5] });
    }
    falta -= L - t;
  }
  for (const a of g.areas) if (a.t === 'praca' || a.t === 'campo') { const x = (a.x0 + a.x1) / 2, y = (a.y0 + a.y1) / 2; W.pipas.push({ x, y, f: rnd() * 9, alt: 75, cor: a.t === 'praca' ? '#f2c230' : '#d9372e' }); }

  // --- o trem, no trilho mais comprido. Aparece quando o carro chega perto da linha (trensDaLinha)
  // o mapa traz a linha em pedaços: junta os que continuam um no outro, sempre pelo mais comprido
  const soltos = (def.trilhos || []).map(t => t.pts.slice()), comp = (q) => { let L = 0; for (let i = 1; i < q.length; i++) L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); return L; };
  soltos.sort((a, b) => comp(b) - comp(a)); let linha = soltos.shift(), m = null;
  for (let achou = !!linha; achou;) {
    achou = false;
    for (let i = 0; i < soltos.length && !achou; i++) for (const q of [soltos[i], soltos[i].slice().reverse()]) {
      const segue = (u, v, w, z) => Math.hypot(v[0] - w[0], v[1] - w[1]) < 1.5 && (v[0] - u[0]) * (z[0] - w[0]) + (v[1] - u[1]) * (z[1] - w[1]) > 0; // encosta e não volta para trás
      if (segue(linha[linha.length - 2], linha[linha.length - 1], q[0], q[1])) linha = linha.concat(q.slice(1));
      else if (segue(q[q.length - 2], q[q.length - 1], linha[0], linha[1])) linha = q.concat(linha.slice(1));
      else continue;
      soltos.splice(i, 1); achou = true; break;
    }
  }
  if (linha) m = { pts: linha.map(g.xf), L: comp(linha) * g.upm };
  if (m && m.L > 1500) { W.trem = { pts: m.pts, L: m.L, s0: 0, s: -1, solto: true, espera: 0, conta: 0, frente: getModel('br_trem_frente', W.night), vagao: getModel('br_trem', W.night) }; W.models.push(W.trem.frente, W.trem.vagao); }
}

// a rua mais perto e de que lado dela o ponto está (vale também a de pedestres)
function geoRuaLado(g, x, y) {
  if (!g.larga || g.largaN !== g.segs.length) { // ruas por célula de 480, com 480 de folga
    g.larga = new Map(); g.largaN = g.segs.length;
    for (const s of g.segs) if ((s.kind === 0 || s.kind === 3) && !s.ponte) for (let v = Math.floor((Math.min(s.ay, s.by) - 480) / 480); v <= Math.floor((Math.max(s.ay, s.by) + 480) / 480); v++) for (let u = Math.floor((Math.min(s.ax, s.bx) - 480) / 480); u <= Math.floor((Math.max(s.ax, s.bx) + 480) / 480); u++) { const k = u * 100003 + v, l = g.larga.get(k); if (l) l.push(s); else g.larga.set(k, [s]); }
  }
  let m = null;
  for (const s of g.larga.get(Math.floor(x / 480) * 100003 + Math.floor(y / 480)) || []) {
    if (Math.min(s.ax, s.bx) - 480 > x || Math.max(s.ax, s.bx) + 480 < x || Math.min(s.ay, s.by) - 480 > y || Math.max(s.ay, s.by) + 480 < y) continue;
    let t = ((x - s.ax) * s.dx + (y - s.ay) * s.dy) / s.l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = s.ax + s.dx * t, py = s.ay + s.dy * t, d = Math.hypot(x - px, y - py) - s.hw;
    if (!m || d < m.d) m = { d, x: px, y: py, s };
  }
  if (!m) return null;
  const a = Math.atan2(m.s.dy, m.s.dx); return { x: m.x, y: m.y, a, hw: m.s.hw, ped: m.s.kind === 3, lado: -(x - m.x) * Math.sin(a) + (y - m.y) * Math.cos(a) >= 0 ? 1 : -1 };
}
// a placa só entra se não cobrir outra nem o asfalto (contas com o norte para cima, a câmera normal)
function cabePlaca(g, p, caixas) {
  const t = medePlaca(p.nome), L = Math.hypot(p.ux, p.uy * SQ), ux = p.ux / L, uy = p.uy * SQ / L;
  for (const baixo of uy > 0.5 ? [true] : uy > 0.1 ? [false, true] : [false]) { // numa rua inclinada, se não couber em cima do prédio, tenta embaixo
    const cx = p.x + ux * (t.w / 2 + 2), cy = p.y * SQ + (baixo ? t.h / 2 : -p.alt - t.h / 2 + 2), c = [cx - t.w / 2, cy - t.h / 2, cx + t.w / 2, cy + t.h / 2];
    if (caixas.some(o => c[0] < o[2] + 3 && c[2] > o[0] - 3 && c[1] < o[3] + 3 && c[3] > o[1] - 3)) continue;
    let rua = 0, n = 0; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 2; j++) { n++; if (geoOnStreet(g, lerp(c[0], c[2], i / 6), lerp(c[1], c[3], j / 2) / SQ)) rua++; }
    if (rua / n > 0.12) continue;
    caixas.push(c); p.baixo = baixo; return true;
  }
  return false;
}
// mapa aberto e fases antigas: o trem passa pelo ponto da linha mais perto do carro, e volta a passar depois de um tempo
function trensDaLinha(W, car, dt) {
  const T = W.trem;
  if (T.s >= 0) { T.s += TREM.vel * dt; if (T.s > T.fim) { T.s = -1; T.espera = 25; } return; }
  T.espera -= dt; T.conta -= dt; if (T.espera > 0 || T.conta > 0) return; T.conta = 0.5;
  let s = 0, md = 1e18, ms = 0;
  for (let i = 1; i < T.pts.length; i++) {
    const a = T.pts[i - 1], dx = T.pts[i][0] - a[0], dy = T.pts[i][1] - a[1], L = Math.hypot(dx, dy); let t = ((car.x - a[0]) * dx + (car.y - a[1]) * dy) / (L * L || 1); t = clamp(t, 0, 1);
    const d = Math.hypot(car.x - a[0] - dx * t, car.y - a[1] - dy * t); if (d < md) { md = d; ms = s + L * t; } s += L;
  }
  if (md > 620) return;
  const c = geoCell(W.geo, car.x, car.y); if (md < 45 && !(c && geoEdge(c, car.x, car.y).ponte)) return; // em cima da linha, fora do viaduto: o trem espera
  T.s = Math.max(0, ms - 520); T.fim = Math.min(T.L, ms + 900) + TREM.fatias * TREM.passo; if (typeof G !== 'undefined' && !G.attract && typeof Audio2 !== 'undefined') Audio2.apito();
}
