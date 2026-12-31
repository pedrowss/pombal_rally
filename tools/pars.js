#!/usr/bin/env node
// Roda o piloto robô do jogo fora do navegador para medir o tempo de cada especial.
// Uso:  node tools/pars.js [idDaEspecial ...] [--carro=kestrel] [--skill=1]
// Sem ids, mede todas. Não altera nenhum arquivo: imprime os tempos.
const fs = require('fs'), path = require('path'), vm = require('vm');
const raiz = path.join(__dirname, '..', 'src', 'js');
const FORA = new Set(['60_audio.js', '61_voice.js', '65_career.js', '69_velocimetro.js', '70_ui.js', '90_main.js', '95_cover.js', '99_gallery.js', '50_render.js']);
const ordem = fs.readFileSync(path.join(raiz, 'ORDER.txt'), 'utf8').split('\n').map(s => s.trim()).filter(Boolean).filter(f => !FORA.has(f));
// um canvas de mentira: o robô não precisa ver nada
const ctx = () => new Proxy({}, { get: (t, k) => k === 'getImageData' || k === 'createImageData' ? (a, b, w, h) => { w = w || a; h = h || b; return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }; } : (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
const sandbox = { document: { createElement: () => ({ width: 0, height: 0, getContext: ctx }), getElementById: () => null }, console, performance: { now: () => Date.now() }, Math, location: { hash: '' } };
sandbox.window = sandbox;
vm.createContext(sandbox);
const codigo = ordem.map(f => fs.readFileSync(path.join(raiz, f), 'utf8')).join('\n') + '\n;globalThis.__api = { NITRO, STAGES, STAGE_BY_ID, botTime, makeRun, luzDe, TRANS, stepRun, resetCar, surfaceAt, caminhoPts, RUAS_FASE, PARS, buildTrack, buildWorld, GEO: typeof GEO !== "undefined" ? GEO : {}, STAGE_SCRIPTS };';
vm.runInContext(codigo, sandbox, { filename: 'jogo.js' });
const A = sandbox.__api;
if (require.main === module) {
  const args = process.argv.slice(2), opt = {};
  for (const a of args) if (a.startsWith('--')) { const [k, v] = a.slice(2).split('='); opt[k] = v; }
  const ids = args.filter(a => !a.startsWith('--'));
  const carro = opt.carro || 'kestrel', skill = +(opt.skill || 1);
  for (const st of A.STAGES) {
    if (ids.length && !ids.includes(st.id)) continue;
    const r = A.botTime(st, carro, skill);
    console.log(st.id, r.t.toFixed(2), 'atual=' + (A.PARS[st.id] || '-'), 'batidas=' + r.hits, 'resets=' + r.resets, r.done ? '' : 'NAO TERMINOU');
  }
}
module.exports = A;
