// ==== 41_nitro.js ====
// ---------- nitro: segurar o botão deixa o carro mais rápido enquanto houver carga ----------
// Só existe onde `run.nitro` existe, e quem o cria é o passeio (Cidade aberta). As outras fases têm ranking,
// com tempos feitos sem nitro: sem `run.nitro`, a física delas é exatamente a de antes.
// dura: segundos de uma carga cheia; enche: segundos para encher do zero, com o nitro solto;
// minimo: carga para ligar de novo; top e forca: quanto a mais de velocidade final e de arrancada.
const NITRO = { dura: 3, enche: 9, minimo: 0.15, top: 0.3, forca: 1.4 };
const novoNitro = () => ({ v: 1, on: false, solto: true });
const _nosInp = { steer: 0, thr: 0, brk: 0, hb: false };
// car.nos vai de 0 a 1 e é o que stepCar lê. Devolve os comandos: com o nitro ligado, o acelerador vai junto
function comandosNitro(run, inp, fx) {
  const n = run.nitro, car = run.car, g = run.gas, seco = !!g && gasLigada() && (g.v <= 0 || g.enchendo);
  if (!inp.nos) n.solto = true; // acabou a carga: só liga de novo depois de soltar o botão
  const antes = n.on;
  n.on = !!inp.nos && n.solto && !seco && !(inp.brk > 0) && !inp.hb && run.state === 'run' && (antes ? n.v > 0 : n.v >= NITRO.minimo);
  if (n.on) { n.v = Math.max(0, n.v - DT / NITRO.dura); if (n.v <= 0) n.solto = false; if (!antes && fx && fx.nitro) fx.nitro(car); }
  else n.v = Math.min(1, n.v + DT / NITRO.enche);
  car.nos = clamp((car.nos || 0) + (n.on ? 6 : -2.5) * DT, 0, 1);
  if (!n.on) return inp;
  _nosInp.steer = inp.steer; _nosInp.thr = 1; _nosInp.brk = 0; _nosInp.hb = false;
  return _nosInp;
}
