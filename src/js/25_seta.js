// ==== 25_seta.js ====
// ---------- seta de direção (fase aberta): o que fazer na próxima esquina ----------
// Lê o caminho sugerido (`run.gps`, o mesmo do minimapa) e diz para que lado virar, do ponto de
// vista de quem dirige, como as notas do copiloto. Aqui só há conta; quem desenha é o 70_ui.js.
// Distâncias em metros: janela para medir a dobra do caminho, "vire agora", aviso mínimo e segundos de aviso.
const SETA = { janela: 10, agora: 22, aviso: 90, avisoT: 3.5, chegada: 25, curva: 32 * Math.PI / 180, leve: 58 * Math.PI / 180, bifurca: 16 * Math.PI / 180, torto: 50 * Math.PI / 180, volta: 115 * Math.PI / 180 };

// o caminho com a ponta presa no meio da rua: o carro anda de um lado da pista, e esse desvio pareceria uma curva
function caminhoSeta(run) {
  const r = run.gps;
  if (run._seta && run._seta.r === r) return run._seta;
  const G = run.W.missao.grafo, p = r.slice(), e = trechoPerto(G, r[0], r[1]);
  if (e >= 0) {
    const ax = G.x[G.ea[e]], ay = G.y[G.ea[e]], dx = G.x[G.eb[e]] - ax, dy = G.y[G.eb[e]] - ay, t = clamp(((r[0] - ax) * dx + (r[1] - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    p[0] = ax + dx * t; p[1] = ay + dy * t;
  }
  const q = [p[0], p[1]], s = [0]; // sem pontos repetidos; s: distância desde o começo
  for (let i = 2; i < p.length; i += 2) { const n = q.length, d = Math.hypot(p[i] - q[n - 2], p[i + 1] - q[n - 1]); if (d > 0.5) { q.push(p[i], p[i + 1]); s.push(s[s.length - 1] + d); } }
  return run._seta = { r, p: q, s };
}
// ponto do caminho a uma distância do começo
function pontoSeta(C, d) {
  const s = C.s, p = C.p, n = s.length;
  let i = 1; while (i < n - 1 && s[i] < d) i++;
  const t = clamp((d - s[i - 1]) / (s[i] - s[i - 1]), 0, 1), k = i * 2;
  return [p[k - 2] + (p[k] - p[k - 2]) * t, p[k - 1] + (p[k + 1] - p[k - 1]) * t];
}
// numa dobra pequena só vale avisar se houver outra rua mais reta que a do caminho, que confundiria
function bifurcaSeta(G, x, y, ain, dobra) {
  if (!G.no) { G.no = new Map(); for (let i = 0; i < G.x.length; i++) G.no.set(G.x[i] + ',' + G.y[i], i); }
  const u = G.no.get(x + ',' + y), l = u === undefined ? [] : G.adj[u];
  for (let k = 0; k < l.length; k += 2) if (Math.abs(angDiff(Math.atan2(G.y[l[k]] - y, G.x[l[k]] - x), ain)) < Math.abs(dobra) - 0.12) return true;
  return false;
}
// tipo: 'reto', 'leve', 'curva', 'volta' ou 'chegada'; dir: -1 esquerda, 1 direita; m: metros até lá; rua: em que rua entrar
function setaDirecao(run) {
  if (!run.gps || run.gps.length < 4) return null;
  const C = caminhoSeta(run), p = C.p, s = C.s, n = s.length, U = run.W.geo.upm, car = run.car, w = SETA.janela * U;
  if (n < 2) return { tipo: 'chegada', dir: 0, m: 0, rua: '' };
  // onde o carro está no caminho, que só é refeito uma vez por segundo
  let i0 = 1, s0 = 0, md = 1e18;
  for (let i = 1; i < n && s[i - 1] < 130 * U; i++) {
    const k = i * 2, dx = p[k] - p[k - 2], dy = p[k + 1] - p[k - 1], L = s[i] - s[i - 1], t = clamp(((car.x - p[k - 2]) * dx + (car.y - p[k - 1]) * dy) / (L * L), 0, 1);
    const d = Math.hypot(car.x - p[k - 2] - dx * t, car.y - p[k - 1] - dy * t);
    if (d < md - 0.01) { md = d; i0 = i; s0 = s[i - 1] + L * t; }
  }
  const resto = (s[n - 1] - s0) / U, nome = (d) => { const q = pontoSeta(C, d); return geoNomeRua(run.W.geo, q[0], q[1]); };
  if (resto < SETA.chegada) return { tipo: 'chegada', dir: 0, m: resto, rua: '' };
  // o carro virado para outro lado: primeiro ele entra no rumo do caminho
  const k0 = i0 * 2, torto = angDiff(Math.atan2(p[k0 + 1] - p[k0 - 1], p[k0] - p[k0 - 2]), car.a);
  if (Math.abs(torto) > SETA.volta) return { tipo: 'volta', dir: sign(torto) || 1, m: 0, rua: '' };
  if (Math.abs(torto) > SETA.torto) return { tipo: 'curva', dir: sign(torto), m: 0, rua: nome(s0 + w) };
  const dobra = (i) => { // quanto o caminho vira no ponto i, e o rumo de chegada nele
    const x = p[i * 2], y = p[i * 2 + 1], a = pontoSeta(C, Math.max(0, s[i] - w)), b = pontoSeta(C, Math.min(s[n - 1], s[i] + w)), ain = Math.atan2(y - a[1], x - a[0]);
    return [angDiff(Math.atan2(b[1] - y, b[0] - x), ain), ain];
  };
  for (let i = i0; i < n - 1; i++) {
    let [a, ain] = dobra(i), j = i;
    if (Math.abs(a) < SETA.curva && !(Math.abs(a) > SETA.bifurca && bifurcaSeta(run.W.missao.grafo, p[i * 2], p[i * 2 + 1], ain, a))) continue;
    for (let q = i + 1; q < n - 1 && s[q] - s[i] < w; q++) { const b = dobra(q)[0]; if (sign(b) === sign(a) && Math.abs(b) > Math.abs(a)) { a = b; j = q; } } // esquina arredondada: vale o ponto que mais vira
    const m = Math.max(0, s[j] - s0) / U;
    if (m > Math.max(SETA.aviso, car.speed / U * SETA.avisoT)) return { tipo: 'reto', dir: 0, m, rua: '' };
    return { tipo: Math.abs(a) > SETA.volta * 1.2 ? 'volta' : Math.abs(a) < SETA.leve ? 'leve' : 'curva', dir: sign(a), m, rua: nome(s[j] + w * 1.4) };
  }
  return { tipo: 'reto', dir: 0, m: resto, rua: '' };
}

