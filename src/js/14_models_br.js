// ==== 14_models_br.js ====
// ---------- componentes do bairro brasileiro (todos com o prefixo br_) ----------
// Casas de conjunto com telhado de barro, casas de laje com caixa d'água, galpão,
// e o que vai nos campos e na quadra da praça.
const BR_TELHA = 0xc8642e, BR_LAJE = 0x9c9a94;
// casa térrea de telhado de barro, em três cores de parede
[[0xe8dcc0, 0x3f6a4a], [0xbcd0d8, 0x8a5a3c], [0xe6c9a8, 0x2f5f8a]].forEach((c, i) =>
  def('br_casa_telha' + i, { N: 64, col: [12, 10], night: true }, (n) => vHouse({ w: 22, d: 18, wallH: 8, roof: 'hip', pitch: 0.5, wall: c[0], roofC: i === 1 ? 0xb9582a : BR_TELHA, tiles: 1, door: c[1], seed: 31 + i }, n)));
// sobrado: dois andares, telhado de barro
def('br_sobrado', { N: 64, col: [11, 10], night: true }, (n) => vHouse({ w: 20, d: 18, wallH: 13, floors: 2, roof: 'hip', pitch: 0.5, wall: 0xe0d2a8, roofC: BR_TELHA, tiles: 1, door: 0x5a3a26, band: 1, trim: 0xf2ead6, seed: 41 }, n));
// casa de laje: teto plano de concreto e caixa d'água azul em cima
const brCaixa = (v, x, y, z) => { v.cyl(x, y, z, z + 4, 2.7, 0x2f6fc0); v.cyl(x, y, z + 4, z + 5, 2.9, 0x2a5fa8); return v; };
def('br_casa_laje', { N: 64, col: [11, 9], night: true }, (n) => brCaixa(vHouse({ w: 20, d: 16, wallH: 8, roof: 'flat', wall: 0xcfc8ba, roofC: BR_LAJE, door: 0x6a5a48, seed: 51 }, n), 15, 6, 9));
def('br_casa_tijolo', { N: 64, col: [10, 9], night: true }, (n) => brCaixa(vHouse({ w: 18, d: 16, wallH: 12, floors: 2, roof: 'flat', wall: 0xb5694a, brick: 1, roofC: BR_LAJE, door: 0x4a4a52, seed: 53 }, n), 6, 12, 13));
// fundos de lote: puxadinho baixo e cobertura de telha de amianto
def('br_puxadinho', { N: 48, col: [8, 7] }, (n) => vHouse({ w: 14, d: 12, wallH: 6, roof: 'flat', wall: 0xbdb6a8, roofC: 0x8f8d88, door: 0x5a4a3a, seed: 57 }, n));
def('br_cobertura', { N: 48, col: [9, 6] }, () => { const v = new Vox(18, 12, 8); for (const [x, y] of [[0, 0], [17, 0], [0, 11], [17, 11]]) v.box(x, y, 0, x + 1, y + 1, 6, 0x6a6a6a); v.box(0, 0, 6, 18, 12, 7, (x) => (x % 3 === 0) ? 0x9aa0a4 : 0xb4babd); return v; });
// galpão de telhado metálico claro
def('br_galpao', { N: 64, col: [21, 14], night: true }, (n) => vHouse({ w: 40, d: 26, wallH: 10, floors: 1, roof: 'gable', wall: 0xc9c4b8, roofC: 0xbfc4c8, door: 0x3f5f8a, seed: 61 }, n));
// muro de bloco pintado
def('br_muro', { N: 48, col: [8, 1.5] }, () => { const v = new Vox(16, 2, 8); v.box(0, 0, 0, 16, 2, 8, (x, y, z) => z === 7 ? 0xb8b2a4 : hashf(x, z, 71) < 0.1 ? 0xd6cfbd : 0xe2dccb); return v; });
// trave de campo de terra, com rede
def('br_trave', { N: 48, col: [11, 2] }, () => {
  const v = new Vox(22, 7, 10), W = 0xf2f0ea;
  for (const x of [0, 21]) { v.box(x, 0, 0, x + 1, 1, 9, W); v.line(x, 0, 8, x, 6, 0, 0xc8c8c8); }
  v.box(0, 0, 8, 22, 1, 9, W);
  for (let x = 2; x < 21; x += 3) v.line(x, 0, 8, x, 6, 0, 0xd4d8dc);
  return v;
});
// tabela de basquete
def('br_tabela', { N: 32, col: 1.5 }, () => {
  const v = new Vox(9, 7, 17);
  v.box(4, 0, 0, 5, 1, 14, 0x4a4a52); v.box(4, 0, 13, 5, 3, 14, 0x4a4a52);
  v.box(0, 3, 10, 9, 4, 16, (x, y, z) => (x === 0 || x === 8 || z === 10 || z === 15) ? 0xd0362e : 0xf2f0ea);
  v.box(3, 4, 11, 6, 7, 12, (x, y, z) => (x === 4 && y === 5) ? -1 : 0xf08a2c);
  return v;
});
// alambrado: tela de arame em volta da quadra
def('br_alambrado', { N: 48, col: [8, 1] }, () => {
  const v = new Vox(16, 1, 12);
  for (const x of [0, 8, 15]) v.box(x, 0, 0, x + 1, 1, 12, 0x5f665e);
  v.box(0, 0, 11, 16, 1, 12, 0x5f665e);
  for (let z = 0; z < 11; z++) for (let x = 0; x < 16; x++) if ((x + z) % 2 === 0 && !v.get(x, 0, z)) v.set(x, 0, z, 0x98a096);
  return v;
});
// bicicleta encostada na rua: cai se o carro encostar
def('br_bicicleta', { N: 32, col: 2.6, knock: true }, () => {
  const v = new Vox(15, 3, 9), P = 0x1d1d24, Q = 0xd0362e;
  for (const cx of [3, 11]) for (let a = 0; a < 16; a++) { const x = Math.round(cx + Math.cos(a / 16 * TAU) * 2.6), z = Math.round(3 + Math.sin(a / 16 * TAU) * 2.6); v.set(x, 1, z, P); }
  v.line(3, 1, 3, 7, 1, 6, Q); v.line(7, 1, 6, 11, 1, 3, Q); v.line(5, 1, 6, 9, 1, 6, Q); v.line(7, 1, 3, 7, 1, 6, Q); v.line(3, 1, 3, 7, 1, 3, Q);
  v.box(4, 1, 7, 7, 2, 8, 0x3a2a20); v.box(10, 0, 7, 11, 3, 8, 0x8a8a92); v.set(10, 1, 6, 0x8a8a92);
  return v;
});
// posto da Federal: cabine com janelas e teto largo, e a cancela levantada
def('br_cabine', { N: 48, col: [7, 6] }, () => {
  const v = new Vox(16, 14, 14);
  v.box(1, 1, 0, 15, 13, 11, (x, y, z) => z < 2 ? 0x2a2d36 : (z >= 5 && z < 9 && (((x > 2 && x < 13) && (y === 1 || y === 12)) || ((y > 2 && y < 11) && (x === 1 || x === 14)))) ? 0x27364f : z === 3 ? 0xf2c230 : 0xe8e6de);
  v.box(0, 0, 11, 16, 14, 13, (x, y, z) => z === 12 ? 0x23262e : 0x1d1d24); v.box(6, 5, 13, 10, 9, 14, 0xf2c230, 2);
  return v;
});
// barreira listrada de plástico: cai quando o carro passa por ela
def('br_barreira', { N: 32, col: [7, 1.6], knock: true }, () => {
  const v = new Vox(14, 3, 7);
  for (const x of [1, 12]) v.box(x, 0, 0, x + 1, 3, 2, 0x34363e);
  v.box(0, 1, 2, 14, 2, 7, (x, y, z) => ((x + z) >> 1) & 1 ? 0xf2f0ea : 0xd0362e);
  return v;
});
def('br_cancela', { N: 32, col: 1.4 }, () => {
  const v = new Vox(5, 5, 20);
  v.box(1, 1, 0, 4, 4, 7, 0x4a4d57); v.box(2, 2, 7, 3, 3, 20, (x, y, z) => (((z - 7) / 3) | 0) & 1 ? 0xf2f0ea : 0xd0362e); v.set(2, 2, 19, 0xff5040, 2);
  return v;
});
// poste de concreto com transformador e braço de luz
def('br_poste', { N: 24, col: 1.2, night: true }, (night) => {
  const v = new Vox(9, 5, 26);
  v.box(4, 2, 0, 5, 3, 25, 0x9a968c); v.box(1, 2, 21, 8, 3, 22, 0x7a766c); v.box(5, 1, 15, 7, 4, 19, 0x6a6f74);
  v.box(5, 2, 24, 9, 3, 25, 0x7a766c); v.box(7, 1, 23, 9, 4, 24, night ? 0xffe6a0 : 0xd8d8de, night ? 2 : 1);
  return v;
});
