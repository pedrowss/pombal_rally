#!/usr/bin/env node
// Confere que os enfeites não mudam a corrida: monta cada fase com e sem montaRuas e compara tudo o que tem colisão.
// Uso:  node tools/colisao.js        (sai com erro se algum obstáculo mudar)
const A = require('./pars.js');
let ruim = 0;
for (const id of ['br1', 'br2', 'br3', 'br4', 'br6']) {
  const com = A.buildWorld(A.STAGE_BY_ID[id]), cfg = A.RUAS_FASE[id];
  delete A.RUAS_FASE[id]; const sem = A.buildWorld(A.STAGE_BY_ID[id]); A.RUAS_FASE[id] = cfg;
  let dif = 0; const bate = (W, i) => W.ofl[i] & 3;
  for (let i = 0; i < com.on; i++) {
    if (i >= sem.on) { if (com.ofl[i]) dif++; continue; } // o que é novo não pode ter colisão
    for (const k of ['ox', 'oy', 'orot', 'ofl', 'or', 'ohx', 'ohy']) if (com[k][i] !== sem[k][i]) { dif++; break; }
  }
  const nBate = (W) => { let n = 0; for (let i = 0; i < W.on; i++) if (bate(W, i)) n++; return n; };
  if (nBate(com) !== nBate(sem)) dif++;
  const l = com.geo.def.lugares || [];
  console.log(id, 'obstáculos:', nBate(sem), '->', nBate(com), '| peças:', sem.on, '->', com.on, '| lugares:', l.length, 'com prédio:', l.filter(x => x.montado).length, 'placas:', com.placas.length, '| pombos:', com.bandos.length, 'pipas:', com.pipas.length, 'varais:', com.varais.length, 'trem:', !!com.trem, dif ? 'MUDOU ' + dif : 'ok');
  if (dif) ruim++;
}
process.exit(ruim ? 1 : 0);
