// ==== 66_chars.js ====
// ---------- pilotos: quem o jogador escolhe no começo ----------
// Cada piloto traz o seu carro, que não pode ser trocado. As quatro características
// são só de apresentação: não mudam nada na física.
const CHAR_STATS = ['Força', 'Frieza', 'Carisma', 'Mistério'];
// o ônibus do 790: entra na lista de carros, mas só ele dirige
(() => {
  const bus = { id: 'onibus', name: 'Ônibus 790', tag: 'Comprido, alto e pesado. Demora para virar, mas ninguém fica na frente.', price: 0, soPiloto: true,
    L: 40, W: 14, hood: 5, roof: 12, cab0: 0, cab1: 39, rakeF: 0.12, rakeR: 0, nose: 0, tail: 0, wr: 6, wf: 30,
    power: 0.80, top: 0.82, grip: 1.0, steer: 0.86, loose: 0.95, drive: 'rwd', paints: [] };
  CARS.push(bus); CAR_BY_ID[bus.id] = bus;
})();
// os três veículos de 2026-12: bicicleta, moto de entrega com baú e limusine. Também só os donos dirigem.
// Bicicleta e moto têm modelo próprio (`vox`), com o piloto em cima; a limusine usa o molde dos carros.
function buildBikeVox(sp, pt) {
  const TY = 0x16161b, AL = 0x9a9aa6, B = pt.body, v = new Vox(sp.L, sp.W, 19), m = (sp.W - 1) >> 1, pele = 0xd9a47a;
  for (const cx of [3, sp.L - 4]) { for (let a = 0; a < 24; a++) v.set(Math.round(cx + Math.cos(a / 24 * TAU) * 3), m, Math.round(3 + Math.sin(a / 24 * TAU) * 3), TY); v.set(cx, m, 3, AL); }
  const f = sp.L - 7; // onde fica o guidão
  // quadro, garfo e guidão
  v.line(3, m, 3, 9, m, 7, B); v.line(9, m, 7, f, m, 7, B); v.line(9, m, 7, 11, m, 3, B); v.line(11, m, 3, f, m, 7, B); v.line(3, m, 3, 11, m, 3, B);
  v.line(f, m, 8, sp.L - 4, m, 3, AL); v.box(f, m, 8, f + 1, m + 1, 10, AL); v.box(f, m - 2, 10, f + 1, m + 3, 11, 0x25252d);
  v.box(7, m, 8, 10, m + 1, 9, 0x25252d); v.set(11, m - 1, 3, AL); v.set(11, m + 1, 3, AL);
  // o professor: pernas, paletó, braços no guidão, cabeça e chapéu
  for (const y of [m - 1, m + 1]) { v.line(9, y, 8, 11, y, 4, 0x34363e); v.line(10, y, 12, f, y, 10, pt.acc); v.set(f, y, 10, pele); }
  v.box(8, m - 1, 9, 11, m + 2, 14, pt.acc); v.box(10, m, 10, 11, m + 1, 13, 0xf2f0ea);
  v.box(9, m - 1, 14, 11, m + 2, 16, pele);
  v.box(7, m - 2, 16, 13, m + 3, 17, pt.acc2); v.box(8, m - 1, 17, 12, m + 2, 19, pt.acc2);
  // a guitarra nas costas
  v.box(6, m - 1, 8, 8, m + 2, 12, 0xc7352e); v.line(7, m, 12, 6, m, 17, 0x3a2416); v.set(6, m, 18, 0x1d1d24);
  v.set(0, m, 4, 0xe0262c, 2); v.set(sp.L - 1, m, 4, 0xfff2b0, 2);
  return v;
}
function buildMotoVox(sp, pt) {
  const TY = 0x16161b, AL = 0x9a9aa6, DK = 0x25252d, B = pt.body, L = sp.L, v = new Vox(L, sp.W, 18), m = (sp.W - 1) >> 1;
  for (const cx of [4, L - 4]) { for (let x = cx - 3; x <= cx + 3; x++) for (let z = 0; z <= 6; z++) if ((x - cx) * (x - cx) + (z - 3) * (z - 3) <= 10) v.box(x, m - 1, z, x + 1, m + 2, z + 1, TY); v.set(cx, m - 1, 3, AL); v.set(cx, m + 1, 3, AL); }
  // motor, tanque, banco, carenagem e guidão
  v.box(8, m - 1, 2, 15, m + 2, 5, 0x55555f); v.box(7, m - 1, 5, 18, m + 2, 8, B); v.box(13, m - 1, 8, 17, m + 2, 9, B);
  v.box(5, m - 1, 7, 13, m + 2, 8, DK); v.line(18, m, 8, L - 4, m, 3, AL);
  v.box(17, m - 1, 8, 19, m + 2, 11, B); v.set(19, m, 9, 0xfff2b0, 2); v.box(17, m - 3, 11, 18, m + 4, 12, DK);
  v.box(2, m + 2, 2, 8, m + 3, 3, AL); // escapamento
  // o baú de entrega, nas cores do reggae, com tampa escura
  v.box(0, m - 3, 8, 6, m + 4, 14, (x, y, z) => z < 10 ? 0xd0362e : z < 12 ? 0xf2c230 : 0x2e8f4a); v.box(0, m - 3, 14, 6, m + 4, 15, DK);
  v.set(0, m - 2, 6, 0xe0262c, 2); v.set(0, m + 2, 6, 0xe0262c, 2); v.box(1, m - 1, 6, 5, m + 2, 8, DK);
  // o motoboy: pernas, jaqueta com faixa refletiva, braços e capacete
  for (const y of [m - 2, m + 2]) { v.line(10, y, 8, 13, y, 5, 0x34363e); v.line(11, y, 12, 17, y, 11, pt.acc2); }
  v.box(8, m - 1, 8, 12, m + 2, 14, pt.acc2); v.box(8, m - 1, 11, 12, m + 2, 12, 0xd8f03a);
  v.box(8, m - 1, 14, 12, m + 2, 17, pt.acc); v.box(11, m - 1, 15, 12, m + 2, 16, 0x27364f); v.box(9, m - 1, 17, 11, m + 2, 18, pt.acc);
  return v;
}
(() => {
  const novos = [
    { id: 'bicicleta', name: 'Bicicleta do Professor', tag: 'Duas rodas e um par de pernas. Lenta na reta, cabe em qualquer vão.', vox: buildBikeVox,
      L: 22, W: 7, wr: 3, wf: 16, power: 0.62, top: 0.66, grip: 1.0, steer: 1.22, loose: 1.0, drive: 'rwd' },
    { id: 'motobau', name: 'Moto de entrega', tag: 'Moto com baú. Arranca na frente de todo mundo e passa em qualquer corredor.', vox: buildMotoVox,
      L: 24, W: 9, wr: 2, wf: 18, power: 1.04, top: 0.92, grip: 0.94, steer: 1.16, loose: 1.0, drive: 'rwd' },
    { id: 'limusine', name: 'Limusine', tag: 'Mais comprida que o ônibus. Reta é com ela; curva, com paciência.',
      L: 46, W: 14, hood: 4, roof: 8, cab0: 7, cab1: 34, rakeF: 1.0, rakeR: 0.6, nose: 2, tail: 0, wr: 5, wf: 37,
      power: 0.90, top: 0.92, grip: 0.98, steer: 0.82, loose: 0.95, drive: 'rwd' },
  ];
  for (const c of novos) { c.price = 0; c.soPiloto = true; c.paints = []; CARS.push(c); CAR_BY_ID[c.id] = c; }
})();
const CHARS = [
  { id: 'milho12', name: 'Milho 12', tag: 'O mecânico da rua de baixo',
    desc: 'Cabeça raspada, regata branca e poucas palavras. Aprendeu a dirigir consertando o carro dos vizinhos e corre por quem senta à mesa dele no domingo.',
    stats: [5, 3, 4, 1], car: 'volpe', carDesc: 'Cupê de tração traseira, preto com duas faixas vermelhas. Gosta de sair de lado.',
    paintDef: { body: 0x17181c, acc: 0xc7352e, style: 'twin' } },
  { id: 'decon', name: 'Deconstructor Man', tag: 'Ninguém sabe quantos ele é',
    desc: 'Uma silhueta em pedaços. A cada curva, quem decide é alguém diferente, e nenhum deles costuma frear cedo.',
    stats: [2, 4, 2, 5], car: 'kestrel', carDesc: 'Tração nas quatro rodas, pintura partida em roxo e branco. Aderência em qualquer piso.',
    paintDef: { body: 0x5a2d91, acc: 0xf0ede4, acc2: 0x1d1d24, style: 'split' } },
  { id: 'c790', name: '790', tag: 'Sabe de cor todas as linhas',
    desc: 'Cresceu na janela vendo ônibus passar e nunca mais pensou em outra coisa. Sabe o número, o trajeto e o ponto final de cada linha da cidade, e dirige o dele como quem está atrasado.',
    stats: [3, 5, 3, 2], car: 'onibus', veic: 'O ônibus dele', carDesc: 'Não é carro, é ônibus: comprido, alto e pesado. Demora para virar, mas ninguém fica na frente.',
    paintDef: { body: 0xf2f0ea, acc: 0x2c5fb8, acc2: 0xf2c230, style: 'side' } },
  // piloto secreto: aparece só como silhueta até alguém digitar o código. Com ela o carro segue o trajeto sozinho
  { id: 'bibi', name: 'Princesa Bibi', tag: 'A princesa do Pombal', secret: true, code: 'BI', guia: true,
    desc: 'Com a princesa no volante, o carro conhece o caminho: ele vira sozinho e freia antes das curvas. É só acelerar e aproveitar o passeio.',
    stats: [2, 3, 5, 4], car: 'pikku', veic: 'O carro dela', carDesc: 'Hatch cor-de-rosa com faixa dourada. Segue o trajeto por conta própria, para qualquer lado que você aperte.',
    paintDef: { body: 0xf28ab8, acc: 0xf6d04a, acc2: 0xfdf0f6, style: 'center' } },
  // a viatura força a passagem: parada contra um obstáculo, se insistir no acelerador, atravessa
  { id: 'policia', name: 'Puliça', tag: 'Olha o distintivo!', fura: true,
    desc: 'Topete, óculos escuros, corrente de ouro e a carteira com o distintivo sempre na mão. Não aceita ficar preso atrás de nada: se a rua trava, ele mostra o distintivo, insiste e passa.',
    stats: [4, 4, 2, 3], car: 'tundra', veic: 'A viatura dele', carDesc: 'Viatura azul com faixa branca e sirene no teto. Na primeira batida ela para; segurando o acelerador, atravessa o obstáculo.',
    paintDef: { body: 0x1f4fb0, acc: 0xf2f0ea, acc2: 0xf2f0ea, style: 'side', sirene: 1 } },
  // o policial do posto: aparece na lista, mas não é jogável. É ele quem persegue na fase aberta
  { id: 'federal', name: 'Puliça Federal', tag: 'O dono da cancela', npc: true,
    desc: 'Boné preto, bigode e nenhuma pressa. Fica na cabine da Av. de Santa Cruz conferindo quem passa. Quem para e espera, segue viagem. Quem rompe a barreira ganha uma viatura no retrovisor, e basta ela encostar uma vez.',
    stats: [5, 5, 1, 4], car: 'tundra', veic: 'A viatura dele', carDesc: 'Preta com faixa dourada e sirene. Não é rápida na saída, mas não desiste de ninguém.',
    paintDef: { body: 0x1d1d24, acc: 0xf2c230, acc2: 0xf2c230, style: 'side', sirene: 1 } },  { id: 'linguica', name: 'Professor Linguiça', tag: 'Dá aula de dia e solo de noite',
    desc: 'Chapéu na cabeça e charuto no canto da boca, até em sala de aula. De dia enche o quadro de giz; de noite é o guitarrista de uma banda de rock. Vai para os dois lugares pedalando, com a guitarra nas costas.',
    stats: [2, 4, 4, 3], car: 'bicicleta', veic: 'A bicicleta dele', carDesc: 'Não é carro, é bicicleta: lenta na reta, mas vira rápido e cabe em qualquer vão.',
    paintDef: { body: 0xc7352e, acc: 0x6e5a48, acc2: 0x5a3a26 } },
  { id: 'bessa', name: 'Motoboy do Bessa', tag: 'Entrega no ritmo do reggae',
    desc: 'Conhece cada atalho do bairro e nunca deixou um pedido esfriar. Anda com o reggae no fone, o baú cheio e a calma de quem sabe que vai chegar antes.',
    stats: [3, 5, 4, 2], car: 'motobau', veic: 'A moto dele', carDesc: 'Moto de entrega com baú nas cores do reggae. Arranca forte e passa em qualquer corredor.',
    paintDef: { body: 0x2e8f4a, acc: 0x2e8f4a, acc2: 0x23262e } },
  { id: 'camarote', name: 'Mr. Camarote', tag: 'A festa chega junto',
    desc: 'Roupa de festa, um champanhe em cada mão e fogos estourando atrás, a qualquer hora do dia. Para ele toda rua é pista de dança, e toda chegada merece brinde.',
    stats: [3, 1, 5, 2], car: 'limusine', veic: 'A limusine dele', carDesc: 'Limusine vermelha, mais comprida que o ônibus. Voa na reta e pede espaço na curva.',
    paintDef: { body: 0xc7252b, acc: 0xf6d04a, acc2: 0x1d1d24, style: 'side' } },
];
// um piloto secreto só vale depois de liberado com o código (fica guardado no save)
function charOpen(c) { return !!c && !c.locked && (!c.secret || !!(Save.d.codes && Save.d.codes[c.id])); }
while (CHARS.length < 9) CHARS.push({ id: 'vago' + CHARS.length, locked: true, name: '???' });
{ const i = CHARS.findIndex(c => c.id === 'bibi'); if (i >= 0 && i !== 3) { const [b] = CHARS.splice(i, 1); CHARS.splice(3, 0, b); } } // a princesa fica embaixo do Milho 12
// a pintura do piloto entra no fim da lista do carro, sem mexer nas que já existem
for (const ch of CHARS) if (!ch.locked) { const c = CAR_BY_ID[ch.car]; ch.paint = c.paints.length; c.paints.push(ch.paintDef); }
const CHAR_BY_ID = {}; CHARS.forEach(c => CHAR_BY_ID[c.id] = c);

// retratos em pixel art, 32 x 32, desenhados por código
const _ports = {};
function charPortrait(key) {
  if (_ports[key]) return _ports[key];
  const sil = key.endsWith(':s'), id = sil ? key.slice(0, -2) : key; // ':s' pede a silhueta apagada
  const N = 32, cv = makeCanvas(N, N), c = cv.getContext('2d');
  const px = (x, y, w, h, col) => { c.fillStyle = cssCol(col); c.fillRect(x, y, w, h); };
  const ell = (cx, cy, rx, ry, col, test) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1 && (!test || test(x, y))) px(x, y, 1, 1, typeof col === 'function' ? col(x, y) : col); } };
  const ch = CHAR_BY_ID[id];
  if (!ch || ch.locked) {
    px(0, 0, N, N, 0x2e3038);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x + y) % 4 === 0) px(x, y, 1, 1, 0x34373f);
    for (let k = 6; k < 26; k++) { px(k, k, 2, 2, 0x5b5f6b); px(N - 2 - k, k, 2, 2, 0x5b5f6b); }
  } else if (id === 'milho12') {
    // fundo: fim de tarde com uma faixa diagonal
    for (let y = 0; y < N; y++) px(0, y, N, 1, y < 10 ? 0x24466e : y < 20 ? 0x2f5f8a : 0x3a78a4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (((x - y + 64) % 16) < 3) px(x, y, 1, 1, y < 10 ? 0x2c5482 : y < 20 ? 0x3a6f9c : 0x4689b6);
    const pele = 0xc68e5e, sombra = 0xa9744a, luz = 0xdfa878, escuro = 0x2a1c14;
    // ombros largos e regata branca
    ell(16, 34, 16, 10, pele);
    ell(16, 34, 16, 10, sombra, (x, y) => x < 4 || x > 27);
    px(9, 26, 14, 6, 0xf2f0ea); px(8, 27, 1, 5, 0xf2f0ea); px(23, 27, 1, 5, 0xf2f0ea);
    px(9, 26, 14, 1, 0xd8d4c8); px(9, 27, 1, 5, 0xd8d4c8);
    ell(16, 25.5, 4.2, 3, pele);
    // número no peito
    const am = 0xf2c230;
    px(12, 28, 1, 4, am); px(11, 29, 1, 1, am);
    px(15, 28, 3, 1, am); px(17, 29, 1, 1, am); px(15, 30, 3, 1, am); px(15, 31, 1, 1, am); px(15, 31, 3, 1, am); px(19, 28, 1, 1, 0xf2f0ea);
    // pescoço grosso e cabeça raspada
    px(11, 19, 10, 7, sombra); px(12, 19, 8, 6, pele);
    ell(16, 12, 7.4, 8.6, pele);
    ell(16, 12, 7.4, 8.6, sombra, (x, y) => x > 21 || (y > 17 && (x + y) % 2 === 0));
    px(8, 12, 1, 4, sombra); px(23, 12, 1, 4, sombra);
    px(12, 4, 4, 1, luz); px(11, 5, 2, 1, luz);
    // sobrancelhas fechadas, olhos, nariz e boca
    px(10, 10, 5, 1, escuro); px(17, 10, 5, 1, escuro); px(14, 11, 1, 1, escuro); px(17, 11, 1, 1, escuro);
    px(11, 12, 3, 1, 0xf2f0ea); px(18, 12, 3, 1, 0xf2f0ea); px(12, 12, 1, 1, escuro); px(19, 12, 1, 1, escuro);
    px(15, 12, 2, 4, sombra); px(15, 15, 3, 1, 0x8f5f3c);
    px(13, 18, 6, 1, 0x6e3f2a); px(14, 17, 4, 1, 0x8f5f3c);
  } else if (id === 'bibi') {
    // fundo lilás com brilhos
    for (let y = 0; y < N; y++) px(0, y, N, 1, y < 11 ? 0xc9a7ec : y < 22 ? 0xddb8f0 : 0xf0c8ee);
    for (const [x, y] of [[4, 5], [27, 4], [24, 13], [6, 16], [29, 21], [3, 25]]) { px(x, y, 1, 1, 0xfffbe0); px(x - 1, y, 3, 1, 0xfff3b0); px(x, y - 1, 1, 3, 0xfff3b0); }
    const pele = 0xf0c8a0, sombra = 0xdcae84, cabelo = 0x6a4326, cabeloL = 0x8a5a36, rosa = 0xf28ab8, rosaE = 0xd96a9c, ouro = 0xf6d04a;
    // cabelo comprido por trás, vestido rosa com gola
    ell(16, 15, 9.5, 11, cabelo); px(7, 14, 4, 14, cabelo); px(21, 14, 4, 14, cabelo); px(8, 16, 1, 10, cabeloL); px(23, 16, 1, 10, cabeloL);
    ell(16, 35, 13, 10, rosa); ell(16, 35, 13, 10, rosaE, (x, y) => x < 6 || x > 25);
    px(12, 26, 8, 2, 0xfdf0f6); px(15, 28, 2, 1, ouro);
    // rosto, franja e bochechas
    px(13, 20, 6, 6, sombra); px(14, 20, 4, 5, pele);
    ell(16, 13.5, 6.4, 7.4, pele);
    px(10, 8, 12, 3, cabelo); px(10, 11, 2, 3, cabelo); px(20, 11, 2, 3, cabelo); px(12, 10, 3, 1, cabeloL);
    px(12, 13, 2, 2, 0x2a1c14); px(18, 13, 2, 2, 0x2a1c14); px(12, 13, 1, 1, 0xfdf0f6); px(18, 13, 1, 1, 0xfdf0f6);
    px(11, 16, 2, 1, 0xf2a0b0); px(19, 16, 2, 1, 0xf2a0b0); px(15, 15, 2, 2, sombra);
    px(14, 18, 4, 1, 0xc8506a); px(13, 17, 1, 1, 0xc8506a); px(18, 17, 1, 1, 0xc8506a);
    // coroa dourada com pedras
    px(11, 5, 10, 3, ouro); px(11, 3, 2, 2, ouro); px(15, 2, 2, 3, ouro); px(19, 3, 2, 2, ouro); px(11, 7, 10, 1, 0xd9ae2e);
    px(12, 6, 1, 1, 0xe2452b); px(16, 6, 1, 1, 0x2c8fd8); px(19, 6, 1, 1, 0xe2452b);
  } else if (id === 'policia') {
    // fundo verde de jardim, com as luzes da sirene nos cantos
    for (let y = 0; y < N; y++) px(0, y, N, 1, y < 12 ? 0x2f7a4a : y < 22 ? 0x3a8a54 : 0x4a9a5e);
    for (let y = 0; y < 7; y++) { px(0, y, 7 - y, 1, 0xc7352e); px(N - 7 + y, y, 7 - y, 1, 0x2c6cf0); }
    const pele = 0xe0b088, sombra = 0xc4946c, cabelo = 0x1c1a22, colete = 0x1d1d24, ouro = 0xf6d04a;
    // ombros: camisa branca e colete preto aberto, corrente de ouro
    ell(16, 34, 15, 10, 0xf2f0ea); px(2, 26, 9, 6, colete); px(21, 26, 9, 6, colete); px(11, 28, 1, 4, colete); px(20, 28, 1, 4, colete);
    px(13, 25, 6, 2, 0xdcd8cc); px(13, 27, 1, 2, ouro); px(18, 27, 1, 2, ouro); px(14, 29, 1, 1, ouro); px(17, 29, 1, 1, ouro); px(15, 30, 2, 1, ouro);
    // pescoço e rosto cheio
    px(12, 19, 8, 7, sombra); px(13, 19, 6, 6, pele);
    ell(16, 13.5, 7.2, 7.6, pele); ell(16, 13.5, 7.2, 7.6, sombra, (x, y) => x > 21);
    px(8, 13, 1, 3, sombra); px(23, 13, 1, 3, sombra);
    // topete escuro, alto
    ell(16, 6.5, 8, 4.6, cabelo); px(8, 8, 2, 5, cabelo); px(22, 8, 2, 5, cabelo); px(12, 3, 6, 1, 0x34303e); px(10, 5, 3, 1, 0x34303e);
    // óculos escuros grandes
    px(9, 11, 6, 4, 0x101014); px(17, 11, 6, 4, 0x101014); px(15, 12, 2, 1, 0x101014); px(8, 12, 1, 1, 0x101014); px(23, 12, 1, 1, 0x101014);
    px(10, 12, 2, 1, 0x5a6a8a); px(18, 12, 2, 1, 0x5a6a8a);
    // nariz e sorriso aberto
    px(15, 15, 2, 2, sombra); px(12, 18, 8, 2, 0x7a2a2a); px(13, 18, 6, 1, 0xf2f0ea); px(11, 17, 1, 1, 0x7a2a2a); px(20, 17, 1, 1, 0x7a2a2a);
    // a carteira com o distintivo, erguida na frente
    px(2, 15, 3, 3, pele); px(1, 17, 7, 9, 0x16161c); px(2, 18, 5, 7, 0x24242c); px(3, 19, 3, 3, ouro); px(4, 20, 1, 1, 0xd9ae2e); px(3, 23, 3, 1, 0x8a8a92);
  } else if (id === 'federal') {
    // fundo azul-escuro com uma faixa dourada
    for (let y = 0; y < N; y++) px(0, y, N, 1, y < 12 ? 0x18243c : y < 22 ? 0x1f2e4c : 0x26385c);
    px(0, 20, N, 2, 0xf2c230);
    const pele = 0xb9825a, sombra = 0x9a6a46, preto = 0x16161c, ouro = 0xf2c230;
    // ombros: colete preto com a tarja dourada no peito
    ell(16, 34, 15, 10, preto); px(11, 28, 10, 2, ouro); px(4, 27, 3, 1, 0x34343e); px(25, 27, 3, 1, 0x34343e);
    // pescoço e rosto quadrado
    px(12, 20, 8, 6, sombra); px(13, 20, 6, 5, pele);
    ell(16, 14.5, 7, 7.4, pele); ell(16, 14.5, 7, 7.4, sombra, (x, y) => x > 21 || y > 20);
    // boné preto com aba e distintivo
    ell(16, 8, 8, 4.4, preto); px(8, 8, 16, 3, preto); px(7, 11, 15, 1, 0x0c0c10); px(15, 6, 3, 3, ouro); px(16, 7, 1, 1, 0xd9ae2e);
    // sobrancelhas baixas, olhos miúdos, nariz e bigode
    px(10, 13, 5, 1, preto); px(17, 13, 5, 1, preto); px(12, 14, 2, 1, 0x101014); px(18, 14, 2, 1, 0x101014);
    px(15, 15, 2, 3, sombra); px(11, 18, 10, 2, 0x2a1c14); px(13, 20, 6, 1, 0x7a4a3a);
  } else if (id === 'c790') {
    // fundo: amarelo de ponto de ônibus, com a lateral de um ônibus passando atrás
    for (let y = 0; y < N; y++) px(0, y, N, 1, y < 12 ? 0xf2c230 : y < 22 ? 0xe9b62a : 0xd9a524);
    px(0, 9, N, 9, 0xf2f0ea); px(0, 15, N, 2, 0x2c5fb8); px(0, 18, N, 1, 0x8a8478);
    for (let x = 1; x < N; x += 7) px(x, 10, 5, 4, 0x27364f);
    const pele = 0xead9a0, sombra = 0xd2bd84, luz = 0xf6ecc4, escuro = 0x4a3a26;
    // ombros e camisa azul de motorista, com gravata
    ell(16, 34, 15, 10, 0x7fb0d8);
    ell(16, 34, 15, 10, 0x6a9cc6, (x, y) => x < 5 || x > 26);
    px(13, 25, 6, 2, 0xf2f0ea); px(15, 26, 2, 6, 0x23304a); px(14, 27, 1, 1, 0xf2f0ea); px(17, 27, 1, 1, 0xf2f0ea);
    px(21, 28, 3, 2, 0xf2c230);
    // pescoço e cabeça careca, de pele clara e amarelada
    px(12, 19, 8, 7, sombra); px(13, 19, 6, 6, pele);
    ell(16, 12, 7, 8.4, pele);
    ell(16, 12, 7, 8.4, sombra, (x, y) => x > 21);
    px(8, 12, 1, 4, sombra); px(23, 12, 1, 4, sombra);
    px(12, 4, 5, 1, luz); px(11, 5, 3, 1, luz);
    // óculos redondos, sobrancelhas leves e um sorriso
    px(10, 10, 4, 1, escuro); px(18, 10, 4, 1, escuro);
    px(10, 11, 5, 1, escuro); px(10, 14, 5, 1, escuro); px(10, 11, 1, 4, escuro); px(14, 11, 1, 4, escuro);
    px(17, 11, 5, 1, escuro); px(17, 14, 5, 1, escuro); px(17, 11, 1, 4, escuro); px(21, 11, 1, 4, escuro); px(15, 12, 2, 1, escuro);
    px(11, 12, 3, 2, 0xdfeaf2); px(18, 12, 3, 2, 0xdfeaf2); px(12, 13, 1, 1, escuro); px(19, 13, 1, 1, escuro);
    px(15, 14, 2, 3, sombra);
    px(13, 18, 6, 1, 0x9a5a48); px(12, 17, 1, 1, 0x9a5a48); px(19, 17, 1, 1, 0x9a5a48);
  } else if (id === 'linguica') {
    // fundo: quadro-negro com contas de giz e a calha embaixo
    for (let y = 0; y < N; y++) px(0, y, N, 1, y < 23 ? 0x23483a : 0x1c3a2e);
    px(0, 23, N, 1, 0x8a6a42);
    for (const [x, y, w] of [[22, 3, 7], [23, 6, 4], [25, 9, 5], [22, 12, 3]]) px(x, y, w, 1, 0xdfe8dc);
    px(28, 5, 1, 3, 0xdfe8dc); px(27, 6, 3, 1, 0xdfe8dc);
    const pele = 0xd9a47a, sombra = 0xbb8660, escuro = 0x2a1c14, feltro = 0x5a3a26, feltroE = 0x452b1b, paleto = 0x6e5a48;
    // o braço da guitarra subindo por trás do ombro, com a mão vermelha e as tarraxas
    for (let k = 0; k < 15; k++) px(8 - Math.round(k * 0.36), 26 - k, 2, 1, 0x3a2416);
    px(1, 6, 4, 6, 0xc7352e); px(1, 7, 1, 1, 0xf2f0ea); px(1, 9, 1, 1, 0xf2f0ea); px(4, 8, 1, 1, 0xf2f0ea); px(4, 10, 1, 1, 0xf2f0ea);
    // ombros: paletó, camisa branca e gravata
    ell(16, 34, 15, 10, paleto); ell(16, 34, 15, 10, 0x5c4a3a, (x, y) => x < 5 || x > 26);
    px(13, 25, 6, 7, 0xf2f0ea); px(12, 26, 1, 6, 0x5c4a3a); px(19, 26, 1, 6, 0x5c4a3a); px(15, 26, 2, 6, 0xc7352e);
    // pescoço e rosto
    px(12, 20, 8, 6, sombra); px(13, 20, 6, 5, pele);
    ell(16, 14.5, 7, 7.2, pele); ell(16, 14.5, 7, 7.2, sombra, (x, y) => x > 21);
    // chapéu de feltro: copa, fita e aba larga
    px(10, 3, 12, 5, feltro); px(11, 2, 10, 1, feltro); px(12, 3, 4, 1, 0x70492f); px(10, 7, 12, 1, 0x1d1d24); px(6, 8, 20, 2, feltroE);
    // óculos de professor, nariz, bigode
    px(10, 12, 5, 3, escuro); px(17, 12, 5, 3, escuro); px(15, 13, 2, 1, escuro); px(11, 13, 3, 1, 0xdfeaf2); px(18, 13, 3, 1, 0xdfeaf2); px(12, 13, 1, 1, escuro); px(19, 13, 1, 1, escuro);
    px(15, 15, 2, 2, sombra); px(12, 17, 8, 1, 0x4a3020); px(11, 18, 2, 1, 0x4a3020); px(19, 18, 2, 1, 0x4a3020); px(13, 19, 4, 1, 0x7a3a2a);
    // o charuto no canto da boca, com anel, brasa e fumaça
    px(17, 19, 7, 2, 0x6a4024); px(19, 19, 1, 2, 0xf2c230); px(24, 19, 1, 2, 0xff7a2a);
    for (const [x, y] of [[25, 17], [26, 16], [25, 14], [26, 13], [27, 11]]) px(x, y, 1, 1, 0xc8ccd0);
  } else if (id === 'bessa') {
    // fundo: as três faixas do reggae
    for (let y = 0; y < N; y++) px(0, y, N, 1, y < 11 ? 0x2e8f4a : y < 21 ? 0xf2c230 : 0xd0362e);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x + y) % 6 === 0) px(x, y, 1, 1, y < 11 ? 0x38a056 : y < 21 ? 0xf6d04a : 0xdc4a40);
    const pele = 0x8a5a3a, sombra = 0x6e4428, escuro = 0x1c1410, jaq = 0x23262e, refl = 0xd8f03a;
    // dreads caindo dos dois lados, com contas coloridas
    for (const x of [7, 9, 22, 24]) { px(x, 11, 1, 14 - (x % 2 ? 0 : 2), 0x2a1c14); px(x, 20 - (x % 3), 1, 1, [0xf2c230, 0xd0362e, 0x2e8f4a][x % 3]); }
    px(8, 11, 1, 12, 0x3a281c); px(23, 11, 1, 12, 0x3a281c);
    // ombros: jaqueta escura com colete refletivo e a alça da bolsa
    ell(16, 34, 15, 10, jaq); px(8, 26, 3, 6, refl); px(21, 26, 3, 6, refl); px(8, 29, 16, 1, 0xc8ccd0); px(13, 25, 6, 2, 0x34363e);
    // pescoço e rosto
    px(12, 20, 8, 6, sombra); px(13, 20, 6, 5, pele);
    ell(16, 15, 6.6, 7.2, pele); ell(16, 15, 6.6, 7.2, sombra, (x, y) => x > 21);
    // capacete aberto verde, com faixas e a viseira levantada
    ell(16, 9, 8.6, 7.4, 0x2e8f4a, (x, y) => y < 12); px(8, 10, 16, 1, 0xf2c230); px(8, 11, 16, 1, 0xd0362e); px(11, 3, 5, 1, 0x4ab06a);
    px(9, 5, 14, 2, 0x9fd0e8); px(10, 5, 4, 1, 0xdff2fa);
    // olhos tranquilos, nariz, sorriso largo e cavanhaque
    px(11, 14, 3, 1, 0xf2f0ea); px(18, 14, 3, 1, 0xf2f0ea); px(12, 14, 1, 1, escuro); px(19, 14, 1, 1, escuro); px(11, 13, 3, 1, escuro); px(18, 13, 3, 1, escuro);
    px(15, 15, 2, 3, sombra); px(12, 18, 8, 2, 0x4a1c1c); px(13, 18, 6, 1, 0xf2f0ea); px(15, 21, 2, 1, escuro);
    // o fone de ouvido, de onde vem o reggae
    px(7, 13, 2, 4, 0x1d1d24); px(23, 13, 2, 4, 0x1d1d24);
  } else if (id === 'camarote') {
    // fundo: noite com fogos estourando
    for (let y = 0; y < N; y++) px(0, y, N, 1, y < 13 ? 0x12122a : y < 24 ? 0x1a1a3a : 0x24244a);
    const fogo = (cx, cy, r, cor) => { for (let a = 0; a < 12; a++) { const ca = Math.cos(a / 12 * TAU), sa = Math.sin(a / 12 * TAU); px(Math.round(cx + ca * r), Math.round(cy + sa * r), 1, 1, cor); px(Math.round(cx + ca * r * 0.55), Math.round(cy + sa * r * 0.55), 1, 1, cor); } px(cx, cy, 1, 1, 0xfffbe0); };
    fogo(11, 5, 4, 0xf6d04a); fogo(21, 5, 4, 0xff6aa8); fogo(16, 2, 2, 0x6ad8ff); fogo(15, 9, 2, 0xff6aa8); fogo(7, 20, 3, 0x6ad8ff); fogo(25, 21, 3, 0xf6d04a);
    const pele = 0xe0b088, sombra = 0xc4946c, branco = 0xf2f0ea, ouro = 0xf6d04a, verde = 0x1f6a3a;
    // paletó branco de festa, camisa preta e gravata-borboleta dourada
    ell(16, 36, 11, 11, branco); ell(16, 36, 11, 11, 0xd8d4c8, (x, y) => x < 8 || x > 23);
    px(14, 26, 4, 6, 0x1d1d24); px(13, 25, 6, 2, ouro); px(15, 25, 2, 2, 0xd9ae2e);
    // os dois braços erguidos
    for (let t = 0; t <= 14; t++) { const d = Math.round(t * 3 / 14); px(5 - d, 27 - t, 4, 1, t % 5 === 4 ? 0xd8d4c8 : branco); px(23 + d, 27 - t, 4, 1, t % 5 === 4 ? 0xd8d4c8 : branco); }
    // uma garrafa de champanhe em cada mão, com rótulo dourado e espuma
    for (const x of [2, 27]) { px(x, 4, 3, 7, verde); px(x, 7, 3, 2, ouro); px(x + 1, 1, 1, 3, verde); px(x + 1, 1, 1, 1, ouro); px(x - 1, 10, 5, 3, pele); px(x - 1, 12, 5, 1, sombra); }
    for (const [x, y] of [[3, 0], [1, 1], [5, 1], [28, 0], [26, 1], [30, 1]]) px(x, y, 1, 1, 0xfffbe0);
    // pescoço, rosto, cabelo penteado para trás
    px(14, 22, 4, 4, sombra); ell(16, 17, 5.2, 6, pele); ell(16, 17, 5.2, 6, sombra, (x, y) => x > 20);
    px(11, 11, 10, 3, 0x2a1c14); px(11, 13, 1, 3, 0x2a1c14); px(20, 13, 1, 3, 0x2a1c14); px(13, 11, 4, 1, 0x4a3426);
    // óculos escuros de armação dourada e um sorriso enorme
    px(11, 15, 4, 2, 0x101014); px(17, 15, 4, 2, 0x101014); px(15, 15, 2, 1, ouro); px(12, 15, 1, 1, 0x5a6a8a); px(18, 15, 1, 1, 0x5a6a8a);
    px(15, 17, 2, 2, sombra); px(13, 19, 6, 2, 0x7a2a2a); px(14, 19, 4, 1, branco);
  } else {
    // silhueta em cacos: cada caco é deslocado e tem um tom, com frestas entre eles
    const fundo = (x, y) => { const d = Math.hypot(x - 16, y - 13); return d < 9 ? 0xf0ebfa : d < 14 ? 0xdcd3f2 : 0xc6b9e6; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) px(x, y, 1, 1, fundo(x, y));
    const dentro = (x, y) => {
      const e = (cx, cy, rx, ry) => { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; return dx * dx + dy * dy <= 1; };
      return e(16, 12, 6.6, 8.2) || (x >= 13 && x < 19 && y >= 18 && y < 25) || e(16, 34, 14.5, 10);
    };
    const caco = (x, y) => (y - 0.55 * x - 1 > 0 ? 1 : 0) + (y + 0.9 * x - 33 > 0 ? 2 : 0) + (x + 0.25 * y - 20.5 > 0 ? 4 : 0) + (y - 23.5 + 0.1 * x > 0 ? 8 : 0);
    const des = {}, tons = [0x1c1626, 0x2a2140, 0x3a2d5c, 0x241a36, 0x4a3878, 0x16111f];
    for (let s = 0; s < 16; s++) des[s] = [((s * 7 + 3) % 3) - 1, ((s * 5 + 1) % 3) - 1, tons[(s * 3 + 1) % tons.length]];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const s = caco(x, y), sx = x - des[s][0], sy = y - des[s][1];
      if (dentro(sx, sy) && caco(sx, sy) === s) px(x, y, 1, 1, des[s][2]);
    }
    // um caco roxo vivo e um único olho aceso
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = caco(x, y); if (s === 5 && dentro(x - des[s][0], y - des[s][1]) && caco(x - des[s][0], y - des[s][1]) === s) px(x, y, 1, 1, 0x8a4fc9); }
    px(12, 11, 2, 1, 0xf6f2ff); px(13, 12, 1, 1, 0xbfa8ee);
  }
  if (sil) { // apagado: sobra só um vulto escuro, sem dar para reconhecer
    const im = c.getImageData(0, 0, N, N), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255, q = l > 0.72 ? 1 : 0; d[i] = 30 + q * 14; d[i + 1] = 30 + q * 12; d[i + 2] = 40 + q * 18; }
    c.putImageData(im, 0, 0);
    px(14, 14, 4, 1, 0x6a6f7c); px(17, 15, 1, 2, 0x6a6f7c); px(15, 17, 2, 1, 0x6a6f7c); px(15, 18, 1, 2, 0x6a6f7c); px(15, 21, 1, 1, 0x6a6f7c);
  }
  // moldura
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, N, 1); c.fillRect(0, N - 1, N, 1); c.fillRect(0, 0, 1, N); c.fillRect(N - 1, 0, 1, N);
  return _ports[key] = cv;
}
