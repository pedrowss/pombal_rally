#!/usr/bin/env node
// Testes do jogo, os mesmos que rodam em cada PR (.github/workflows/testes.yml).
// Uso:  node tools/testes.js              roda tudo, um processo por teste, vários ao mesmo tempo
//       node tools/testes.js corrida:br5  roda só um (os nomes aparecem no resultado)
// Sai com erro se algum falhar. Não muda nada além de dist/. Só o "navegador" precisa do Playwright.
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
const { spawn, execFileSync } = require('child_process');
const raiz = path.join(__dirname, '..'), LIMITE = 150e3; // ms por teste: passou disso, travou

const falha = (msg) => { throw new Error(msg); };
const confere = (ok, msg) => { if (!ok) falha(msg); };

// ---------- montagem: build.py roda e todo o JavaScript tem sintaxe válida ----------
function montagem() {
  const js = path.join(raiz, 'src', 'js'), ordem = fs.readFileSync(path.join(js, 'ORDER.txt'), 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
  const fora = fs.readdirSync(js).filter(f => f.endsWith('.js') && !ordem.includes(f));
  confere(!fora.length, 'fora do ORDER.txt, então não entra no jogo: ' + fora.join(', '));
  for (const f of ordem) new vm.Script(fs.readFileSync(path.join(js, f), 'utf8'), { filename: 'src/js/' + f });
  execFileSync('python3', [path.join(raiz, 'build.py')], { stdio: ['ignore', 'ignore', 'inherit'] });
  let n = 0;
  for (const p of ['index.html', 'admin.html']) { // de novo, já juntos: pega nome declarado duas vezes em arquivos diferentes
    const html = fs.readFileSync(path.join(raiz, 'dist', p), 'utf8');
    const blocos = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)];
    confere(blocos.length, 'dist/' + p + ' saiu sem <script>');
    for (const b of blocos) { new vm.Script(b[1], { filename: 'dist/' + p, lineOffset: html.slice(0, b.index).split('\n').length - 1 }); n++; }
  }
  return ordem.length + ' módulos, ' + n + ' scripts montados';
}

// ---------- corrida: o piloto robô larga e chega, sem bater e sem ser recolocado ----------
function corrida(id) {
  const A = require('./pars.js'), par = A.PARS[id];
  confere(par > 0, 'sem tempo de referência em 23_pars.js: a fase ficaria sem medalhas');
  const r = A.botTime(A.STAGE_BY_ID[id], 'kestrel', 1);
  const det = r.t.toFixed(2) + ' s (referência ' + par + ' s), ' + r.hits + ' batidas, ' + r.resets + ' recolocações';
  confere(r.done, 'o robô não chegou ao fim: ' + r.hits + ' batidas, ' + r.resets + ' recolocações');
  confere(!r.hits && !r.resets, 'o robô bateu ou foi recolocado, e hoje faz todas as fases limpo. Tem obstáculo na pista? ' + det);
  confere(r.t <= par * 1.1, 'o robô ficou mais de 10% acima da referência, então as medalhas ficaram difíceis demais. ' + det);
  return det;
}

// ---------- aberto: tem rua até cada objetivo, e um robô cumpre a missão inteira dirigindo ----------
function aberto(id) {
  const A = require('./pars.js'), W = A.buildWorld(A.STAGE_BY_ID[id]), M = W.missao, G = M.grafo;
  if (!W.stage.passeio) confere(M.alvos.length, 'a missão não tem objetivo');
  // caminhoPts sempre devolve um caminho, mesmo até o trecho errado. Por isso a conferência é aqui:
  // o ponto precisa estar em cima de uma rua que se liga à largada
  const ligado = (nome, p) => {
    let m = 1e9;
    for (let e = 0; e < G.ea.length; e++) {
      const ax = G.x[G.ea[e]], ay = G.y[G.ea[e]], dx = G.x[G.eb[e]] - ax, dy = G.y[G.eb[e]] - ay;
      const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy || 1)));
      m = Math.min(m, Math.hypot(p.x - ax - dx * t, p.y - ay - dy * t));
    }
    confere(m < 2, nome + ' não tem rota: fica a ' + (m / W.geo.upm).toFixed(0) + ' m da rua mais próxima ligada à largada');
  };
  for (const a of M.alvos) ligado('"' + a.nome + '"', a);
  if (M.posto) ligado('o posto da Federal', M.posto);
  if (W.stage.passeio) return passeio(A, W, ligado);
  const run = A.makeRun(W, 'kestrel', 0, 'bot'), inp = { steer: 0, thr: 0, brk: 0, hb: false }, est = {};
  while (run.state !== 'done' && run.t < 900) { dirigeAberto(run, inp, est); A.stepRun(run, inp, null); }
  const onde = () => ' em x=' + (run.car.x / W.geo.upm).toFixed(0) + ' m, y=' + (-run.car.y / W.geo.upm).toFixed(0) + ' m da largada';
  confere(run.state === 'done', 'há rota, mas o robô não chegou a "' + run.alvo.nome + '" (objetivo ' + (run.ms.k + 1) + ' de ' + M.alvos.length + ') em 15 minutos. Parou' + onde() + ', com ' + run.hits + ' batidas');
  confere(!run.resets && !run.prisoes, 'o robô foi recolocado ou preso no caminho');
  let det = M.alvos.length + ' objetivos em ' + run.finishT.toFixed(0) + ' s, ' + run.hits + ' batidas';
  if (W.stage.correio) { det += ', ' + run.ms.noPrazo + ' cartas no prazo'; confere(run.ms.noPrazo >= 3, 'menos de 3 cartas no prazo, nem bronze: ' + det); }
  return det;
}
// Cidade aberta: todo posto tem rota, o robô chega ao mais perto na reserva e abastece, e o guincho resolve o tanque vazio
function passeio(A, W, ligado) {
  const M = W.missao; confere(M.postos.length, 'não há posto de gasolina no mapa');
  for (const p of M.postos) ligado('"' + p.nome + '"', p);
  const run = A.makeRun(W, 'kestrel', 0, 'bot'), inp = { steer: 0, thr: 0, brk: 0, hb: false }, est = {}, anda = (ate, s) => { for (const fim = run.t + s; run.t < fim && !ate();) { dirigeAberto(run, inp, est); A.stepRun(run, inp, null); } return ate(); };
  confere(run.state === 'run', 'o passeio deveria começar sem contagem');
  run.gas.v = 0.2;
  confere(anda(() => run.gas.v >= 1, 240), 'o robô não conseguiu abastecer em 4 minutos; tanque em ' + (run.gas.v * 100).toFixed(0) + '%');
  const t = run.t; confere(!run.alvo && !run.gps, 'o caminho até o posto continuou depois de abastecer');
  // longe de qualquer posto, sem gasolina e acelerando: para e o guincho leva ao posto
  run.car.x = 0; run.car.y = -6000; A.resetCar(run, 0); run.gas.v = 0.001;
  for (let i = 0; i < 120 * 60 && run.gas.v < 0.4; i++) { inp.steer = 0; inp.thr = 1; inp.brk = 0; A.stepRun(run, inp, null); }
  confere(run.gas.v >= 0.4 && M.postos.some(p => Math.hypot(p.x - run.car.x, p.y - run.car.y) < 60), 'sem gasolina, o guincho não levou o carro ao posto');
  // o mapa grande: todo destino tem rota, e o robô chega a um deles no meio do trânsito
  confere(M.destinos.length >= 10, 'só ' + M.destinos.length + ' destinos: algum nome de DESTINOS mudou em lugares');
  for (const d of M.destinos) ligado('"' + d.nome + '"', d);
  run.gas.v = 1; run.destino = M.destinos.slice().sort((a, b) => Math.hypot(a.x - run.car.x, a.y - run.car.y) - Math.hypot(b.x - run.car.x, b.y - run.car.y))[1]; run.gpsT = 0; const nome = run.destino.nome;
  confere(anda(() => !run.destino, 300), 'o robô não chegou ao destino "' + nome + '" em 5 minutos');
  // o trânsito flui: em um minuto parado, quase todos os carros estão andando e dentro da rua
  const r2 = A.makeRun(W, 'kestrel', 0, 'bot'), zero = { steer: 0, thr: 0, brk: 0, hb: false }, S = {}; let n = 0, parados = 0, fora = 0;
  for (let i = 0; i < 120 * 60; i++) { A.stepRun(r2, zero, null); if (i > 1200 && i % 60 === 0) for (const c of r2.transito.carros) if (c.vivo) { n++; if (c.v < 2) parados++; if (!A.surfaceAt(W, c.x, c.y, 0, S).on) fora++; } }
  confere(n > 800, 'quase não há trânsito perto da largada'); confere(parados < n * 0.25 && fora < n * 0.03, 'o trânsito travou ou saiu da rua: ' + (parados / n * 100).toFixed(0) + '% parados, ' + (fora / n * 100).toFixed(0) + '% fora');
  // semáforos: o trânsito para no vermelho, o socorro passa pelo jogador, e furar três sinais traz a ronda
  const r3 = A.makeRun(W, 'kestrel', 0, 'bot'), e = W.sinais.filter(q => q.fase === 0).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0], T3 = r3.transito, lado = new Map(); let furou = 0, passou = 0, socorro = false;
  confere(W.sinais.length > 40, 'só ' + W.sinais.length + ' paradas de semáforo: as ruas mudaram?');
  r3.car.x = e.x - e.ca * 60 - e.sa * (e.hw + 30); r3.car.y = e.y - e.sa * 60 + e.ca * (e.hw + 30); // na calçada, ao lado
  for (let i = 0; i < 120 * 150; i++) {
    A.stepRun(r3, zero, null); if (T3.socorro && T3.socorro.passou) socorro = true;
    if (i % 12 === 0) for (const c of T3.carros) if (c.vivo && c.t.para) { const q = c.t.para, u = c.s + c.hl - q.s + 13, k = lado.get(c); if (k && k.q === q && k.u < 0 && u >= 0) { passou++; const l = A.luzDe(q, T3.tempo); if (l.cor === 2 && l.desde > 0.8) furou++; } lado.set(c, { q, u }); }
  }
  confere(passou > 5 && furou <= passou * 0.1, 'o trânsito não respeita o semáforo: ' + furou + ' de ' + passou + ' passaram no vermelho');
  confere(socorro, 'em 150 s nenhum bombeiro ou polícia passou pelo jogador');
  const m3 = [], f3 = new Proxy({ msg: (m) => m3.push(m), quadro: (o) => { m3.push(o.titulo); o.botoes[0][1](); } }, { get: (o, k) => o[k] || (() => { }) });
  for (let k = 0; k < 3; k++) { for (let i = 0; i < 120 * 40; i++) { const l = A.luzDe(e, T3.tempo); if (l.cor === 2 && l.desde > 2 && l.desde < 3) break; A.stepRun(r3, zero, f3); }
    const c3 = r3.car; c3.x = e.x - e.ca * 40 - e.sa * 8; c3.y = e.y - e.sa * 40 + e.ca * 8; c3.a = Math.atan2(e.sa, e.ca); c3.vx = e.ca * 130; c3.vy = e.sa * 130; T3.carros.forEach(c => { c.vivo = false; }); for (let i = 0; i < 60; i++) A.stepRun(r3, zero, f3); }
  for (let i = 0; i < 120 * 90 && !m3.includes('Levou uma bronca'); i++) A.stepRun(r3, zero, f3);
  confere(m3.includes('Sinal vermelho: 2 de 3') && m3.includes('Você furou o sinal'), 'furar três sinais não trouxe a ronda: ' + m3.join(', '));
  // derrubar alguém chama a ronda, e quem para leva só a bronca
  const g = r2.transito.gente.find(q => q.vivo && q.est === 'anda'), c = r2.car, msgs = [], fx = new Proxy({ msg: (m) => msgs.push(m), quadro: (o) => o.botoes[0][1]() }, { get: (o, k) => o[k] || (() => { }) });
  c.x = g.x - 10; c.y = g.y; c.a = 0; c.vx = 120; c.vy = 0;
  for (let i = 0; i < 120 * 90 && !msgs.includes('Levou uma bronca'); i++) A.stepRun(r2, zero, fx);
  confere(r2.transito.atropelos && msgs.includes('Levou uma bronca'), 'derrubar um pedestre não trouxe a ronda: ' + msgs.join(', '));
  const nos = nitro(A, W);
  return M.postos.length + ' postos e ' + M.destinos.length + ' destinos com rota, abasteceu em ' + t.toFixed(0) + ' s, guincho ok, chegou a ' + nome + ', trânsito com ' + (parados / n * 100).toFixed(0) + '% parados, ' + furou + ' de ' + passou + ' carros furaram o sinal, socorro e ronda ok, ' + nos;
}
// nitro: só na Cidade aberta. Corre mais, acaba, espera soltar o botão, recarrega, e não anda sem gasolina
function nitro(A, W) {
  for (const s of Object.values(A.STAGE_BY_ID)) if (s.aberto && !s.passeio) confere(!A.makeRun(A.buildWorld(s), 'kestrel', 0, 'bot').nitro, s.id + ' tem ranking e não pode ter nitro');
  const reta = (nos) => { // acelera numa reta sem nada em volta e devolve a maior velocidade
    const r = A.makeRun(W, 'kestrel', 0, 'bot'), inp = { steer: 0, thr: 1, brk: 0, hb: false, nos }; let top = 0;
    r.atravessa = 1e9; r.transito.carros.length = 0;
    for (let i = 0; i < 120 * 8; i++) { const c = r.car; c.x = 0; c.y = 0; c.a = 0; c.vy = 0; A.stepRun(r, inp, null); top = Math.max(top, c.speed); }
    return { r, top, inp };
  };
  const sem = reta(false), com = reta(true), n = com.r.nitro;
  confere(com.top > sem.top * 1.1, 'com nitro o carro não correu mais: ' + com.top.toFixed(0) + ' contra ' + sem.top.toFixed(0));
  confere(!n.on && !n.solto && n.v > 0.3, 'a carga não acabou nem voltou com o botão ainda apertado');
  com.inp.nos = false; for (let i = 0; i < 120 * 9; i++) { com.r.car.x = com.r.car.y = 0; A.stepRun(com.r, com.inp, null); }
  confere(n.v === 1 && n.solto, 'solto por 9 s, o nitro não recarregou'); confere(com.r.car.speed < sem.top * 1.1, 'depois do nitro o carro não voltou à velocidade normal');
  com.inp.nos = true; A.stepRun(com.r, com.inp, null); confere(n.on, 'recarregado, o nitro não ligou de novo');
  com.inp.brk = 1; A.stepRun(com.r, com.inp, null); confere(!n.on, 'frear não desligou o nitro');
  com.inp.brk = 0; com.r.gas.v = 0; com.r.car.vx = 100; A.stepRun(com.r, com.inp, null); confere(!n.on, 'sem gasolina, o nitro não podia ligar');
  return 'nitro ' + (com.top / sem.top * 100 - 100).toFixed(0) + '% mais rápido';
}
// robô do mapa aberto: segue o caminho do GPS com a física do jogador, freia nas esquinas, para no posto
// e nos círculos das cartas, e dá ré quando encosta em alguma coisa
function dirigeAberto(run, inp, est) {
  const c = run.car, g = run.gps, ms = run.ms, P = run.W.missao.posto, v = c.speed, volta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let lim = 190; // velocidade permitida
  inp.steer = 0;
  if (run.state === 'run' && g) {
    // onde o carro está no caminho
    const n = g.length / 2; let bi = 0, bx = g[0], by = g[1], bd = 1e18;
    for (let i = 0; i < n - 1; i++) {
      const ax = g[2 * i], ay = g[2 * i + 1], dx = g[2 * i + 2] - ax, dy = g[2 * i + 3] - ay;
      const t = Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.y - ay) * dy) / (dx * dx + dy * dy || 1))), x = ax + dx * t, y = ay + dy * t, d = (x - c.x) ** 2 + (y - c.y) ** 2;
      if (d < bd - 1) { bd = d; bi = i; bx = x; by = y; }
    }
    const adiante = (s) => { let x = bx, y = by; for (let i = bi + 1; i < n; i++) { const dx = g[2 * i] - x, dy = g[2 * i + 1] - y, l = Math.hypot(dx, dy); if (l >= s && l > 0) return [x + dx / l * s, y + dy / l * s]; s -= l; x = g[2 * i]; y = g[2 * i + 1]; } return [x, y]; };
    const m = adiante(22 + v * 0.22), err = volta(Math.atan2(m[1] - c.y, m[0] - c.x) - c.a);
    inp.steer = Math.max(-1, Math.min(1, err * 3));
    let q = [bx, by], rumo = null;
    for (let s = 15; s <= 180; s += 15) {
      const r = adiante(s); if (Math.hypot(r[0] - q[0], r[1] - q[1]) <= 5) continue;
      const a = Math.atan2(r[1] - q[1], r[0] - q[0]), d = rumo === null ? 0 : Math.abs(volta(a - rumo));
      if (d > 0.25) lim = Math.min(lim, Math.sqrt((d > 0.8 ? 50 : 90) ** 2 + 180 * Math.max(0, s - 30)));
      rumo = a; q = r;
    }
    if (Math.abs(err) > 0.7) lim = Math.min(lim, 45);
    if (run.W.stage.correio || run.W.stage.passeio) lim = Math.min(lim, Math.sqrt(30 ** 2 + 160 * Math.max(0, run.falta - 25)));
    if (P && ms.posto === 'pendente' && ms.k === P.antes) { const d = Math.hypot(P.x - c.x, P.y - c.y); lim = Math.min(lim, d < 45 ? 0 : Math.sqrt(20 ** 2 + 160 * Math.max(0, d - 60))); }
  }
  inp.thr = v < lim ? 1 : 0; inp.brk = lim === 0 ? (v >= 4 ? 1 : 0) : v > lim + 6 ? 1 : 0;
  est.preso = run.state === 'run' && v < 6 && lim > 10 ? (est.preso || 0) + 1 : 0;
  if (est.preso > 120) { est.preso = 0; est.re = 110; }
  if (est.re > 0) { est.re--; inp.thr = 0; inp.brk = 1; inp.steer *= -1; }
}

// ---------- quem roda o quê ----------
const TESTES = { montagem, corrida, aberto, enfeites: () => { execFileSync(process.execPath, [path.join(__dirname, 'colisao.js')], { stdio: ['ignore', 'inherit', 'inherit'] }); return 'nenhum enfeite virou obstáculo'; }, navegador: (id) => require('./teste_navegador.js')(id) };

function processo(nome) {
  return new Promise((ok) => {
    const t0 = Date.now(), p = spawn(process.execPath, [__filename, nome], { env: { ...process.env, TESTE_FILHO: '1' } });
    let txt = '', tempo = false;
    p.stdout.on('data', d => txt += d); p.stderr.on('data', d => txt += d);
    const rel = setTimeout(() => { tempo = true; p.kill('SIGTERM'); }, LIMITE);
    p.on('close', (cod) => { clearTimeout(rel); ok({ nome, passou: cod === 0 && !tempo, txt: (txt + (tempo ? '\ntravou: passou de ' + LIMITE / 1000 + ' s' : '')).trim(), s: ((Date.now() - t0) / 1000).toFixed(1) }); });
  });
}
async function tudo() {
  const ruins = [], mostra = (r) => { console.log((r.passou ? 'ok     ' : 'FALHOU ') + r.nome + ' (' + r.s + ' s)  ' + r.txt.replace(/\n/g, '\n         ')); if (!r.passou) ruins.push(r); };
  mostra(await processo('montagem')); // primeiro e sozinho: os outros não fazem sentido com o jogo desmontado
  if (!ruins.length) {
    const A = require('./pars.js'), visivel = (s) => !s.country.hidden, todas = Object.values(A.STAGE_BY_ID), livres = todas.filter(s => s.aberto);
    // os mais demorados na frente
    const fila = ['navegador:menu', ...livres.concat(A.STAGES).filter(visivel).map(s => 'navegador:' + s.id), 'enfeites', ...livres.map(s => 'aberto:' + s.id), ...A.STAGES.map(s => 'corrida:' + s.id)];
    await Promise.all(Array.from({ length: Math.max(1, os.availableParallelism()) }, async () => { while (fila.length) mostra(await processo(fila.shift())); }));
  }
  if (process.env.GITHUB_ACTIONS) for (const r of ruins) console.log('::error title=' + r.nome.replace(/:/g, '%3A') + '::' + r.txt.replace(/%/g, '%25').replace(/\n/g, '%0A'));
  console.log(ruins.length ? '\n' + ruins.length + ' teste(s) falharam: ' + ruins.map(r => r.nome).join(', ') : '\nTudo certo.');
  process.exit(ruins.length ? 1 : 0);
}
async function um(nome) {
  const [t, id] = nome.split(':');
  try { confere(TESTES[t], 'teste desconhecido: ' + nome); console.log(await TESTES[t](id)); }
  catch (e) { console.log(process.env.TESTE_FILHO && e.message && !(e instanceof SyntaxError) ? e.message : e.stack); process.exitCode = 1; }
}
if (process.argv[2]) um(process.argv[2]); else tudo();
