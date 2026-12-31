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
// ----- o que enfeita a Volta de Bangu (br5) -----
// ipês e flamboyant: a copa inteira é flor; embaixo, as pétalas caídas (peça rente ao chão)
const BR_FLOR = { amarelo: [0xd99a12, 0xf2c230, 0xffe066], roxo: [0x8a3fa0, 0xb060c4, 0xd890e0], rosa: [0xd06a94, 0xf09ac0, 0xffc8de], flamboyant: [0xb82a1c, 0xe0452a, 0xf5743c] };
Object.keys(BR_FLOR).forEach((k, i) => {
  const c = BR_FLOR[k], larga = k === 'flamboyant';
  def('br_flor_' + k, { N: 24, col: 1.8, grain: 0.05 }, () => vBroad({ r: larga ? 12 : 9, h: larga ? 21 : 23, cr: larga ? 5 : 6.5, tr: 1.5, trunk: 0x5e4a3a, c, seed: 140 + i, blobs: 6 }));
  def('br_petalas_' + k, { N: 16, outline: false, shadow: false }, () => { const v = new Vox(34, 34, 1); for (let y = 0; y < 34; y++) for (let x = 0; x < 34; x++) { const d = Math.hypot(x - 17, y - 17) / 17; if (hashf(x, y, 150 + i) < 0.34 * (1 - d)) v.set(x, y, 0, c[1 + ((x + y) & 1)], 3); } return v; });
});
// igreja de bairro: nave de telhado de barro, torre com sino e cruz, voltada para a rua
def('br_igreja', { N: 64, col: [12, 15], night: true }, (n) => {
  const v = new Vox(26, 32, 44), P = 0xf2ead6, F = 0x3f6aa0, T = 0xc8642e, V = n ? 0xffd77a : 0x3a5a86;
  v.box(2, 1, 0, 24, 26, 14, (x, y, z) => z < 2 ? F : (x === 2 || x === 23) && y % 6 > 2 && y % 6 < 5 && z > 4 && z < 10 ? V : P);
  for (let k = 0; k < 12; k++) v.box(1 + k, 0, 14 + k, 25 - k, 26, 15 + k, (x, y) => (y % 3) ? T : shadeCol(T, 0.86));
  v.box(8, 24, 0, 18, 31, 28, (x, y, z) => z < 2 || z === 15 || z === 27 ? F : y === 30 && x > 10 && x < 15 && z < 9 ? 0x5a3a26 : (y === 30 && x > 11 && x < 14 && z > 16 && z < 19) ? V : z > 20 && z < 26 && ((x > 10 && x < 15) || (y > 25 && y < 29)) ? 0x23262e : P);
  for (let k = 0; k < 5; k++) v.box(8 + k, 24 + k, 28 + k * 2, 18 - k, Math.max(31 - k, 25 + k), 30 + k * 2, T);
  v.box(12, 27, 36, 14, 28, 43, 0xf2c230, 2); v.box(10, 27, 39, 16, 28, 41, 0xf2c230, 2);
  return v;
});
// templo: salão de fachada alta e cruz na frente
def('br_templo', { N: 64, col: [13, 11], night: true }, (n) => {
  const v = new Vox(28, 24, 26), P = 0xe6e2d6, F = 0x35557f, V = n ? 0xffd77a : 0x2c3d57;
  v.box(1, 1, 0, 27, 22, 12, (x, y, z) => (x === 1 || x === 26) && y % 5 < 2 && z > 3 && z < 9 ? V : P); v.box(1, 1, 12, 27, 22, 13, 0x9c9a94);
  v.box(1, 21, 0, 27, 23, 17, (x, y, z) => x < 3 || x > 24 || z > 14 ? F : x > 10 && x < 17 && z < 8 ? V : P);
  v.box(8, 21, 17, 20, 23, 20, F); v.box(13, 22, 11, 15, 24, 25, 0xf6f2e6); v.box(10, 22, 19, 18, 24, 21, 0xf6f2e6);
  return v;
});
// lojas de rua: térrea com toldo listrado, porta de aço e sobreloja. A cor muda conforme o ramo
[0xc7352e, 0xe8902c, 0x3f8a4a, 0x2a2d36, 0x2f5fa8, 0x9a4a9a].forEach((c, i) => def('br_loja' + i, { N: 64, col: [14, 9], night: true }, (n) => {
  const v = new Vox(30, 24, 18), P = [0xf0e4c8, 0xe8e0d0, 0xdfe6da, 0xd8d4c8, 0xdde4ea, 0xf0dce4][i], V = n ? 0xffd77a : 0x2c3d57;
  v.box(1, 1, 0, 29, 19, 15, (x, y, z) => y === 18 && z < 7 ? (x % 9 < 1 || x < 2 || x > 27 ? P : x < 11 ? 0xa8aeb4 - (z & 1) * 0x101010 : V) : z > 9 && z < 13 && ((x % 6 < 3 && x > 3 && x < 27) || y % 6 < 3) && (y === 18 || x === 1 || x === 28) ? V : z === 8 ? c : P);
  v.box(1, 1, 15, 29, 19, 16, (x, y) => x < 2 || x > 27 || y < 2 || y > 17 ? c : 0x9c9a94); v.box(20, 4, 16, 25, 8, 18, 0x9aa0a8);
  for (let k = 0; k < 4; k++) v.box(1, 19 + k, 8 - (k >> 1), 29, 20 + k, 9 - (k >> 1), (x) => (x >> 1) & 1 ? 0xf6f2e6 : c, 3);
  return v;
}));
// posto de gasolina: cobertura alta sobre quatro pés e duas bombas
def('br_posto', { N: 64, col: [17, 12] }, () => {
  const v = new Vox(36, 26, 18);
  v.box(1, 1, 0, 35, 25, 1, 0xb4b0a6); for (const [x, y] of [[4, 4], [30, 4], [4, 20], [30, 20]]) v.box(x, y, 1, x + 2, y + 2, 14, 0xe8e6de);
  for (const x of [10, 22]) v.box(x, 11, 1, x + 4, 14, 7, (a, b, z) => z > 4 ? 0x2c3d57 : 0xd0362e);
  v.box(0, 0, 14, 36, 26, 17, (x, y, z) => z === 16 ? (x < 2 || y < 2 || x > 33 || y > 23 ? 0xf2c230 : 0xf0eee6) : z === 15 ? 0xd0362e : 0xf2c230);
  return v;
});
def('br_escola', { N: 64, col: [20, 10], night: true }, (n) => {
  const v = new Vox(42, 22, 20), V = n ? 0xffd77a : 0x2c3d57;
  v.box(1, 1, 0, 41, 21, 14, (x, y, z) => z < 2 || z === 7 ? 0x2f6a9a : (z > 2 && z < 6 || z > 8 && z < 12) && x % 5 < 3 && x > 2 && x < 39 && (y === 1 || y === 20) ? (y === 20 && x > 18 && x < 24 && z < 6 ? 0x8a5a3c : V) : 0xf0ece0);
  for (let k = 0; k < 5; k++) v.box(k, k * 2, 14 + k, 42 - k, 22 - k * 2, 15 + k, (x, y, z) => (x % 3) ? 0xb9582a : 0xa84e24);
  return v;
});
// lona cultural: tenda branca e azul sobre arquibancada
def('br_arena', { N: 48, col: 19 }, () => { const v = new Vox(42, 42, 22); v.cyl(21, 21, 0, 6, 19, (x, y, z) => z % 2 ? 0x8a8478 : 0xb4aea0); v.cyl(21, 21, 6, 20, t => 20 * (1 - t) * (1 - t * 0.35) + 1.5, (x, y) => (Math.floor((Math.atan2(y - 21, x - 21) + Math.PI) / TAU * 12) & 1) ? 0x2f7fd0 : 0xf6f4ec); v.box(20, 20, 20, 22, 22, 22, 0xf2c230); return v; });
// prédio público: escadaria, colunas e frontão
def('br_publico', { N: 64, col: [17, 10], night: true }, (n) => {
  const v = new Vox(36, 24, 22), P = 0xe8e2d2, F = 0x8a8478, V = n ? 0xffd77a : 0x2c3d57;
  v.box(1, 1, 0, 35, 19, 15, (x, y, z) => (y === 18 || y === 1) && x % 6 > 1 && x % 6 < 5 && (z > 2 && z < 7 || z > 8 && z < 13) ? (y === 18 && x > 14 && x < 21 && z < 7 ? 0x5a3a26 : V) : z < 2 || z === 14 ? F : P);
  v.box(1, 1, 15, 35, 19, 16, 0x9c9a94); for (let x = 9; x < 28; x += 5) v.box(x, 20, 1, x + 2, 22, 13, 0xf6f2e6);
  v.box(8, 19, 0, 28, 24, 1, F); for (let k = 0; k < 5; k++) v.box(8 + k * 2, 19, 13 + k, 28 - k * 2, 22, 14 + k, k ? P : F);
  return v;
});
// unidade de saúde: bloco branco com faixa azul e uma cruz azul na frente
def('br_saude', { N: 64, col: [19, 10], night: true }, (n) => {
  const v = new Vox(40, 23, 23), V = n ? 0xffd77a : 0x2c3d57, A = 0x2f8fa8;
  v.box(1, 1, 0, 39, 20, 16, (x, y, z) => z === 8 || z === 15 ? A : (z > 2 && z < 7 || z > 9 && z < 14) && x % 5 < 3 && x > 2 && x < 37 && (y === 1 || y === 19) ? (y === 19 && x > 16 && x < 23 && z < 7 ? 0x9cc8d8 : V) : 0xf4f4ee);
  v.box(1, 1, 16, 39, 20, 17, 0xa8aca8); v.box(15, 20, 7, 25, 23, 8, A); v.box(18, 19, 9, 22, 21, 21, (x, y, z) => A); v.box(14, 19, 13, 26, 21, 17, A);
  return v;
});
def('br_portaria', { N: 64, col: [16, 4], night: true }, (n) => { const v = new Vox(34, 10, 14); v.box(0, 3, 0, 34, 5, 7, (x, y, z) => z === 6 ? 0x7a5a3c : 0xe6dcc4); v.box(4, 3, 0, 14, 5, 7, (x) => x & 1 ? 0x34363e : -1); v.box(4, 3, 0, 14, 5, 7, (x) => x & 1 ? 0x34363e : 0x5a5f68); v.box(17, 1, 0, 26, 9, 10, (x, y, z) => z > 3 && z < 7 && (x > 18 && x < 25) ? (n ? 0xffd77a : 0x2c3d57) : 0xe6dcc4); v.box(15, 0, 10, 28, 10, 12, 0xb9582a); return v; });
def('br_mastro', { N: 1, col: 1.2 }, () => { const v = new Vox(4, 4, 29); v.box(1, 1, 0, 3, 3, 27, 0xe8e2d0); v.box(1, 1, 27, 3, 3, 29, 0xf2c230); return v; });
// uma fatia do trem de subúrbio. O trem é uma fila destas, para poder sumir debaixo do viaduto
const brTrem = (frente) => (n) => { const v = new Vox(16, 15, 16); v.box(0, 1, 0, 16, 14, 3, 0x2a2d36); v.box(0, 0, 3, 16, 15, 13, (x, y, z) => frente && x > 13 ? (z > 7 && z < 12 && y > 2 && y < 12 ? 0x23303f : z < 6 ? 0xf2c230 : 0x2f5fa8) : z > 7 && z < 11 && x % 8 > 1 ? (n ? 0xffe6a0 : 0x27364f) : z < 5 ? 0x2f5fa8 : 0xd4d8dc); v.box(0, 1, 13, 16, 14, 14, 0xb8bec4); if (!frente) v.box(4, 4, 14, 12, 11, 16, 0x8a9098); return v; };
def('br_trem', { N: 64, outline: false, night: true }, brTrem(false)); def('br_trem_frente', { N: 64, outline: false, night: true }, brTrem(true));
