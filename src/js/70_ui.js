// ==== 70_ui.js ====
// ---------- menus, HUD, input ----------
const UI = (() => {
  const $ = (id) => document.getElementById(id);
  const U = {};
  let screen = '', touchMode = false, results = null, curCountry = 0, garageIdx = 0, selChar = '', garageFrom = 'title', settingsFrom = 'title', ang = 0;
  let noteIdx = 0, saidTo = -1, voiced = -1, noteKey = '', countT = 0, toastT = 0, deltaT = 0, surfT = 0, lastSurf = -1, mapBase = null, mapT = 0, setaT = 0, setaK = '', setaV = '', setaN = 0, lastStage = null, confirmReset = false, quadroAtual = null, ajudaFase = '';
  const keys = {}, tb = { left: 0, right: 0, brake: 0, gas: 0, hb: 0 };
  const JOY = { raio: 56, morta: 0.1, borda: 6, minimo: 14 }; // joystick: curso em px até o máximo e zona morta (fração do curso)
  const joy = { id: null, x: 0, esq: 0, v: 0 }; // o dedo que dirige, onde ele encostou, o curso para a esquerda e o valor de -1 a 1
  const set = () => Save.d.set;
  const fmtCr = (n) => Math.round(n).toLocaleString('pt-BR');
  const ICON_BACK = '<svg viewBox="0 0 24 24"><path d="M15 4 6 12l9 8" fill="none" stroke="currentColor" stroke-width="3"/></svg>';
  const ICON_FWD = '<svg viewBox="0 0 24 24"><path d="M9 4l9 8-9 8" fill="none" stroke="currentColor" stroke-width="3"/></svg>';
  const flagBand = (id) => { const f = FLAGS[id]; let cols = f[0].slice(); if (f[2] != null && cols.length < 3) cols = cols.length === 1 ? [cols[0], f[2], cols[0]] : [cols[0], f[2], cols[1]]; return cols.map(c => '<i style="background:' + cssCol(c) + '"></i>').join(''); };
  const medalDot = (m) => '<span class="medal m' + (m || 0) + '"></span>';
  const SEV_COL = ['', '#ff5a5a', '#ff8a3c', '#ffd23f', '#b7e04a', '#5fd98a', '#8fe0e0'];
  const TOD_NAME = { day: 'Dia', manha: 'Manhã', sunset: 'Pôr do sol', dusk: 'Crepúsculo', night: 'Noite' }, WX_NAME = { clear: 'Tempo limpo', petalas: 'Ipês em flor', rain: 'Chuva', snow: 'Neve', fog: 'Neblina', sand: 'Tempestade de areia' };
  const kmOf = (len) => (len / 7.5 / 1000);

  // ----- stage mini maps -----
  const _mini = {};
  const numFase = (st) => st.passeio ? 'Passeio' : st.aberto ? 'Missão ' + (st.si + 1) : 'SS' + (st.si + 1);
  const compFase = (st) => (st.aberto ? GEO[st.id].comprimento / 1000 : kmOf(miniOf(st).len)).toFixed(1) + ' km';
  function miniOf(stage) {
    if (_mini[stage.id]) return _mini[stage.id];
    const tr = buildTrack(stage.script, stage.country.surf, stage.country.width), pts = [];
    for (let i = tr.startI; i <= tr.finishI; i += 4) pts.push(tr.x[i], tr.y[i]);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); }
    return _mini[stage.id] = { pts, x0, y0, x1, y1, len: tr.length, notes: tr.notes.length };
  }
  function drawMissao(cv, stage, pad) { // o bairro inteiro, com a partida e o destino
    const c = cv.getContext('2d'), def = GEO[stage.id], b = plantaCaixa(def), W = cv.width, H = cv.height, sc = Math.min((W - pad * 2) / (b.x1 - b.x0), (H - pad * 2) / (b.y1 - b.y0));
    const ox = (W - (b.x1 - b.x0) * sc) / 2, oy = (H - (b.y1 - b.y0) * sc) / 2;
    c.clearRect(0, 0, W, H); desenhaPlanta(c, def, b, sc, ox, oy);
    for (const [p, col] of [[def.rota[0], '#46d98a']].concat(def.objetivos.map(o => [o.p, '#ff5a5a']))) { c.fillStyle = col; c.strokeStyle = '#15171c'; c.lineWidth = 2; c.beginPath(); c.arc(ox + (p[0] - b.x0) * sc, oy + (-p[1] - b.y0) * sc, 5.5, 0, TAU); c.fill(); c.stroke(); }
    if (stage.passeio) for (const l of def.lugares) if (l.tipo === 'posto') { c.fillStyle = '#f2c230'; c.strokeStyle = '#15171c'; c.lineWidth = 1.5; c.beginPath(); c.rect(ox + (l.p[0] - b.x0) * sc - 4, oy + (-l.p[1] - b.y0) * sc - 4, 8, 8); c.fill(); c.stroke(); }
  }
  // minimapa da missão: a planta em volta do carro, com o destino (preso na beira quando está longe)
  const MM = 0.16; // pixels por metro
  // crédito que as licenças dos mapas pedem (ver "Dados de mapa e licenças" no README)
  const elo = (url, txt) => '<a href="' + url + '" target="_blank" rel="noopener">' + txt + '</a>';
  const CREDITO_MAPAS = '<p class="note" style="margin:0;padding:0 14px 6px">Mapas: © colaboradores do ' + elo('https://www.openstreetmap.org/copyright', 'OpenStreetMap') + ' (ODbL). Lugares: ' + elo('https://docs.overturemaps.org/attribution', 'Overture Maps Foundation') +
    '. Prédios: ' + elo('https://sites.research.google/open-buildings/', 'Google Open Buildings') + ' (' + elo('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0') + '), adaptados.</p>';
  const MAPA_PX = [0, 84, 132, 200]; // tamanhos do minimapa (Ajustes)
  const MAPA_AB = [0, 112, 164, 236]; // os mesmos três tamanhos na fase aberta, onde o mapa é o guia
  // prepara o minimapa da fase no tamanho escolhido
  function montaMapa(st) {
    // na fase aberta o mapa é maior, mas nunca toma mais que 44% da largura ou 34% da altura da tela (celular)
    const S = st.aberto ? Math.max(96, Math.min(MAPA_AB[set().mapa] || 164, Math.round(innerWidth * 0.44), Math.round(innerHeight * 0.34))) : MAPA_PX[set().mapa] || 132, cv = $('h-map');
    cv.width = cv.height = S; cv.style.width = cv.style.height = S + 'px';
    $('hud').classList.toggle('aberto', !!st.aberto); $('hud').classList.toggle('passeio', !!st.passeio); (st.aberto ? $('hud') : $('h-avisos')).appendChild($('h-rota')); $('hud').style.setProperty('--ms', S + 'px');
    if (st.aberto) { if (!mapBase || !mapBase.caixa || mapBase.fase !== st.id) { mapBase = baseMissao(st); mapBase.fase = st.id; } }
    else { mapBase = makeCanvas(S, S); mapBase.info = drawMini(mapBase, st, 8, 2); }
    mapT = 0;
  }
  function baseMissao(stage) { const def = GEO[stage.id], b = plantaCaixa(def), cv = makeCanvas(Math.ceil((b.x1 - b.x0) * MM), Math.ceil((b.y1 - b.y0) * MM)); desenhaPlanta(cv.getContext('2d'), def, b, MM, 0, 0); cv.caixa = b; return cv; }
  function minimapaMissao(c, run, S) {
    const g = run.W.geo, b = mapBase.caixa, P0 = g.def.rota[0], M = run.alvo, car = run.car, h = S / 2, P = run.W.missao.posto, ms = run.ms;
    const px = (x) => (x / g.upm + P0[0] - b.x0) * MM, py = (y) => (y / g.upm - P0[1] - b.y0) * MM, cx = px(car.x), cy = py(car.y);
    const sx = (x) => h + px(x) - cx, sy = (y) => h + py(y) - cy;
    c.drawImage(mapBase, Math.round(h - cx), Math.round(h - cy));
    // o caminho sugerido, como num GPS
    const r = run.gps;
    if (r && r.length > 3) for (const [cor, w] of [['rgba(13,15,21,.85)', 6], ['#3fd0ff', 3.2]]) { c.strokeStyle = cor; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.moveTo(h, h); for (let i = 2; i < r.length; i += 2) c.lineTo(sx(r[i]), sy(r[i + 1])); c.stroke(); }
    // um ponto fora do quadro fica preso na beira, para mostrar o lado
    const ponto = (x, y, cor, raio, quad) => { const dx = sx(x) - h, dy = sy(y) - h, k = Math.min(1, (h - 6) / Math.max(Math.abs(dx), Math.abs(dy), 0.01)), qx = h + dx * k, qy = h + dy * k; c.lineWidth = 1.5; c.strokeStyle = '#fff'; c.fillStyle = cor; c.beginPath(); if (quad) c.rect(qx - raio, qy - raio, raio * 2, raio * 2); else c.arc(qx, qy, raio, 0, TAU); c.fill(); c.stroke(); };
    if (P && ms.k === P.antes && ms.posto === 'pendente') ponto(P.x, P.y, '#f2c230', 3.5, true);
    if (run.gas && gasLigada()) { const q = postoPerto(run, car.x, car.y); for (const p of run.W.missao.postos) if ((q && p === q.p) || (Math.abs(sx(p.x) - h) < h && Math.abs(sy(p.y) - h) < h)) ponto(p.x, p.y, '#f2c230', 4, true); } // o mais perto fica preso na beira
    if (M) ponto(M.x, M.y, '#ff5a5a', 5);
    for (const v of run.viaturas) if (v.estado === 'atras') ponto(v.car.x, v.car.y, (G.time * 4 | 0) & 1 ? '#2c6cf0' : '#e0262c', 4.5);
    c.save(); c.translate(h, h); c.rotate(car.a); c.fillStyle = '#46d98a'; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(8, 0); c.lineTo(-5, -5); c.lineTo(-5, 5); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  function drawMini(cv, stage, pad, lw) {
    if (stage.aberto) return drawMissao(cv, stage, 6);
    const m = miniOf(stage), c = cv.getContext('2d'), W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);
    const sc = Math.min((W - pad * 2) / (m.x1 - m.x0 || 1), (H - pad * 2) / (m.y1 - m.y0 || 1));
    const ox = (W - (m.x1 - m.x0) * sc) / 2, oy = (H - (m.y1 - m.y0) * sc) / 2;
    c.lineJoin = c.lineCap = 'round';
    for (const [col, w] of [['rgba(0,0,0,.6)', lw + 3], ['#f3f0e6', lw]]) {
      c.strokeStyle = col; c.lineWidth = w; c.beginPath();
      for (let i = 0; i < m.pts.length; i += 2) { const x = ox + (m.pts[i] - m.x0) * sc, y = oy + (m.pts[i + 1] - m.y0) * sc; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
      c.stroke();
    }
    const dot = (i, col) => { c.fillStyle = col; c.beginPath(); c.arc(ox + (m.pts[i] - m.x0) * sc, oy + (m.pts[i + 1] - m.y0) * sc, lw * 1.5, 0, TAU); c.fill(); };
    dot(0, '#46d98a'); dot(m.pts.length - 2, '#ff5a5a');
    return { sc, ox, oy, m };
  }
  function drawCar(cv, id, paint, a) {
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, cv.width, cv.height);
    const m = carModel(id, paint), x = cv.width / 2, y = cv.height * 0.66;
    c.globalAlpha = 0.3; drawStackShadowLive(c, m, x, y, a, 0); c.globalAlpha = 1;
    drawStackLive(c, m, x, y, a);
  }

  // ----- screens -----
  function show(name, arg) {
    screen = name; soltaJoy(); // pausa, aviso ou troca de tela: o dedo que estava na tela deixa de dirigir
    const ui = $('ui');
    $('hud').hidden = !(name === '' || name === 'pause' || name === 'quadro');
    if (name === '') { ui.innerHTML = ''; return; }
    if (G.W && !G.attract && G.state !== 'loading' && name !== 'pause' && name !== 'results' && name !== 'missao' && name !== 'quadro' && name !== 'mapa' && !(name === 'settings' && (arg === 'pause' || (!arg && settingsFrom === 'pause')))) toAttract();
    if (toastT > 0.05 && name !== 'pause') toastT = 0.05;
    ui.innerHTML = SCREENS[name](arg);
    if (AFTER[name]) AFTER[name](arg);
    const first = ui.querySelector('.btn.go') || ui.querySelector('button');
    if (first && !touchMode) first.focus({ preventScroll: true });
    Audio2.music(name !== 'pause' && name !== 'quadro' && name !== 'mapa');
  }
  const bar = (title, back, extra) => '<div class="bar"><button class="back" data-a="' + back + '" aria-label="Voltar">' + ICON_BACK + '</button><h2>' + title + '</h2>' + (extra || '<div class="credits num">' + fmtCr(Save.d.credits) + '<small>CR</small></div>') + '</div>';
  const boardRows = (rows, timeFmt) => '<table class="board"><tbody>' + rows.map(r => '<tr class="' + (r.you ? 'you' : '') + '"><td>' + r.pos + '</td><td>' + (r.flag ? '<span class="fl">' + flagBand(r.flag) + '</span>' : '<span class="fl"><i style="background:#15171c"></i></span>') + r.name + '</td>' + timeFmt(r) + '</tr>').join('') + '</tbody></table>';
  const timeCells = (r) => '<td class="t">' + fmtTime(r.t) + '</td><td class="g">' + (r.gap > 0 ? '+' + r.gap.toFixed(2) : '') + '</td>';

  const RK = '<div class="panel side" id="rk"><h3>Ranking online</h3></div>'; // preenchido por 67_ranking.js
  const rankingDaChegada = () => { const run = G.run; if (DEPURA.etapa) $('rk').remove(); else Ranking.chegada($('rk'), { fase: run.W.stage.id, t: run.finishT, lento: run.ritmo < 1, piloto: Save.d.char }); };
  const SCREENS = {
    ranking() { return '<section class="screen">' + bar('Ranking', 'title', '<span></span>') + '<div class="scroll"><div class="wrap" id="rk-tela"></div></div></section>'; },
    title() {
      const ns = firstStage(), mc = medalCount(), vis = STAGES.filter(s => !s.country.hidden), drove = vis.filter(s => Save.d.best[s.id]).length, ch = charOpen(CHAR_BY_ID[Save.d.char]) ? CHAR_BY_ID[Save.d.char] : null;
      return '<section class="screen clear" id="s-title"><div class="logo"><h1>Pombal</h1><div class="dust"><i></i><i></i><i></i><i></i><span class="plate">RALLY</span></div>' +
        '<p>' + (SHOWN.length === 1 ? SHOWN[0].blurb : SHOWN.length + ' países, ' + vis.length + ' especiais.') + ' Cada árvore, casa e carro é uma pilha de fatias de pixels.</p></div>' +
        '<div class="tmenu">' + (ch ? '<button class="btn go" data-a="drive" data-v="' + ns.id + '">Correr<small>' + ch.name + ' · SS' + (ns.si + 1) + ' ' + ns.name + ' · ' + ns.country.name + '</small></button>'
          : '<button class="btn go" data-a="chars">Começar<small>Escolha o seu piloto</small></button>') +
        '<div class="row"><button class="btn sm" data-a="rallies">Ralis</button><button class="btn sm" data-a="chars">Piloto</button>' + (Ranking.liga() ? '<button class="btn sm" data-a="ranking">Ranking</button>' : '') + '<button class="btn sm" data-a="settings">Ajustes</button></div>' +
        '<div class="tstat"><span><b>' + drove + '</b>/' + vis.length + (vis.length === 1 ? ' especial' : ' especiais') + '</span><span><b>' + mc.n + '</b> medalhas</span><span><b>' + fmtCr(Save.d.credits) + '</b> créditos</span>' + (Save.ok ? '' : '<span style="color:var(--bad)">Este navegador está bloqueando o salvamento</span>') + '</div></div></section>';
    },
    chars() {
      if (!selChar) selChar = Save.d.char || '';
      const ch = CHAR_BY_ID[selChar], aberto = charOpen(ch);
      let h = '<section class="screen" id="s-chars">' + bar('Escolha o seu piloto', 'title', '<span></span>') + '<div class="scroll"><div class="wrap"><div class="chs"><div class="cgrid">';
      for (const c of CHARS) {
        const sec = c.secret && !charOpen(c);
        h += '<button class="ccard' + (c.locked ? ' locked' : '') + (sec ? ' secreto' : '') + (c.id === selChar ? ' on' : '') + '" data-a="' + (c.locked ? 'charlock' : 'char') + '" data-v="' + c.id + '" aria-label="' + (c.locked ? 'Piloto bloqueado' : sec ? 'Piloto secreto' : c.name) + '"><canvas width="32" height="32" data-port="' + c.id + (sec ? ':s' : '') + '"></canvas><span>' + (sec ? '???' : c.name) + '</span></button>';
      }
      h += '</div><div class="panel cdet">';
      if (!ch) h += '<div class="cvazio"><span class="pix" style="color:var(--hot)">' + CHARS.filter(c => charOpen(c) && !c.npc).length + ' de ' + CHARS.length + ' disponíveis</span><h3>Quem vai correr?</h3><p>Toque num piloto para ver quem ele é e o carro que ele traz. Os outros ainda estão bloqueados.</p></div>';
      else if (!aberto) {
        h += '<div class="chead"><canvas class="cbig" width="32" height="32" data-port="' + ch.id + ':s"></canvas><div><span class="pix" style="color:var(--hot)">Piloto secreto</span><h3>???</h3></div></div>' +
          '<p>Só dá para ver um vulto. Quem souber o código libera este piloto.</p>' +
          '<div class="ccod"><input id="ccode" type="text" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Código" aria-label="Código do piloto secreto"><button class="btn go" data-a="charcode" data-v="' + ch.id + '">Liberar</button></div>';
      } else {
        const car = CAR_BY_ID[ch.car];
        h += '<div class="chead"><canvas class="cbig" width="32" height="32" data-port="' + ch.id + '"></canvas><div><span class="pix" style="color:var(--hot)">' + ch.tag + '</span><h3>' + ch.name + '</h3></div></div><p>' + ch.desc + '</p>' +
          CHAR_STATS.map((s, i) => '<div class="stat"><span>' + s + '</span><div class="tr"><i style="width:' + ch.stats[i] * 20 + '%"></i></div></div>').join('') +
          '<div class="ccar"><canvas id="ccar" width="72" height="54"></canvas><div><span class="pix">' + (ch.veic || 'O carro dele') + '</span><b>' + car.name + '</b><p>' + ch.carDesc + '</p></div></div>' +
          (ch.npc ? '<p class="note">Este não dá para escolher. Você encontra ele no posto, na fase Bangu livre.</p>' : '<div class="acts"><button class="btn go" data-a="charok" data-v="' + ch.id + '">Correr com ' + ch.name + '</button></div>');
      }
      return h + '</div></div></div></div></section>';
    },
    rallies() {
      const sb = seasonBoard();
      let h = '<section class="screen">' + bar('Campeonato', 'title') + '<div class="scroll"><div class="wrap"><div class="rgrid">';
      COUNTRIES.forEach((c, ci) => {
        if (c.hidden) return;
        const open = unlocked(ci), pos = rallyPos(c), b = Save.d.best;
        h += '<button class="plate rally' + (open ? '' : ' locked') + '" data-a="' + (open ? 'rally' : 'locked') + '" data-v="' + ci + '"><div class="band">' + flagBand(c.id) + '</div><div class="in"><div class="no">' + (ci + 1) + '</div><div class="nm"><b>' + c.name + '</b><span>' + c.rally + ' · ' + SURFS[SURF[c.surf]].name + '</span></div>' +
          '<div class="rt">' + (open ? '<div class="dots">' + c.stages.map(s => '<i class="m' + (b[s.id] ? (b[s.id].medal || 0) : '') + '"></i>').join('') + '</div><div class="pos">' + (pos ? 'P' + pos : c.stages.filter(s => b[s.id]).length + '/' + c.stages.length) + '</div>' : '<div class="pos">Top ' + UNLOCK_POS + ' · ' + COUNTRIES[ci - 1].name + '</div>') + '</div></div></button>';
      });
      h += '</div><div class="panel side"><h3>Classificação da temporada' + (sb.rallies ? ' após ' + sb.rallies + ' de ' + SHOWN.length + ' ralis' : '') + '</h3>' +
        (sb.rallies ? boardRows(sb.rows, r => '<td class="t">' + r.pts + ' pts</td>') : '<p class="note">Complete todas as especiais de um rali para pontuar.' + (SHOWN.length > 1 ? ' Terminar entre os ' + UNLOCK_POS + ' primeiros abre o país seguinte.' : '') + '</p>') + '</div></div></div></section>';
      return h;
    },
    rally(ci) {
      curCountry = ci;
      const c = COUNTRIES[ci], b = Save.d.best, rb = rallyBoard(c), car = CAR_BY_ID[Save.d.car], prox = COUNTRIES[ci + 1] && !COUNTRIES[ci + 1].hidden ? COUNTRIES[ci + 1] : null;
      let h = '<section class="screen">' + bar(c.rally, 'rallies') + '<div class="scroll"><div class="wrap"><div class="plate rhead"><div class="band">' + flagBand(c.id) + '</div><div class="in"><div><b>' + c.name + '</b><p>' + c.blurb + '</p></div><span class="tag">' + SURFS[SURF[c.surf]].name + '</span></div></div><div class="cols"><div class="stages">';
      c.stages.forEach((s, si) => {
        const m = miniOf(s), mt = medalTimes(s), bs = b[s.id];
        h += '<div class="panel stg"><canvas width="152" height="152" data-mini="' + s.id + '"></canvas><div class="mid"><span class="pix ss">SS' + (si + 1) + ' · ' + kmOf(m.len).toFixed(1) + ' km</span><b>' + s.name + '</b><div class="meta">' + TOD_NAME[s.tod] + ' · ' + WX_NAME[s.weather] + ' · ' + s.blurb + '</div>' +
          '<div class="best num">' + (bs ? medalDot(bs.medal) + fmtTime(bs.t) : '<span style="color:var(--mute)">Ainda não correu</span>') + '</div>' +
          '<div class="tg num"><span>' + medalDot(3) + ' ' + fmtTime(mt[2]) + '</span><span>' + medalDot(2) + ' ' + fmtTime(mt[1]) + '</span><span>' + medalDot(1) + ' ' + fmtTime(mt[0]) + '</span></div></div>' +
          '<button class="btn go sm" data-a="drive" data-v="' + s.id + '">Correr</button></div>';
      });
      (c.missoes || []).forEach((s) => {
        const r = (Save.d.missoes || {})[s.id];
        h += '<div class="panel stg"><canvas width="152" height="152" data-mini="' + s.id + '"></canvas><div class="mid"><span class="pix ss">' + (s.passeio ? 'Novo · passeio' : s.nova ? 'Fase nova · ' + compFase(s) : 'Fora da corrida · experimento') + '</span><b>' + s.name + '</b><div class="meta">' + s.blurb + '</div>' +
          '<div class="best num">' + (s.passeio ? '<span style="color:var(--mute)">Sem relógio e sem ranking</span>' : r ? (s.correio ? medalDot(r.medal) : '') + fmtTime(r.t) : '<span style="color:var(--mute)">Ainda não concluída</span>') + '</div></div><button class="btn go sm" data-a="drive" data-v="' + s.id + '">Jogar</button></div>';
      });
      h += '</div><div style="display:flex;flex-direction:column;gap:10px"><button class="panel carpick" data-a="chars"><canvas width="64" height="48" id="pickcar"></canvas><div style="text-align:left;flex:1"><b>' + car.name + '</b><span>Trocar de piloto</span></div>' + ICON_FWD.replace('<svg', '<svg width="18" height="18"') + '</button>' +
        '<div class="panel side"><h3>Classificação' + (rb ? (rb.complete ? '' : ' após ' + rb.done + ' de ' + c.stages.length + ' especiais') : '') + '</h3>' + (rb ? boardRows(rb.rows, timeCells) : '<p class="note">Sete rivais estão esperando. Corra uma especial para entrar na tabela.</p>') +
        (rb && rb.complete ? '<p class="note">' + (rb.pos <= UNLOCK_POS || !prox ? (prox && rb.pos <= UNLOCK_POS ? prox.name + ': aberto. ' : '') + 'Corra qualquer especial de novo para melhorar o total.' : 'É preciso terminar entre os ' + UNLOCK_POS + ' primeiros para abrir ' + prox.name + '. Melhore o tempo de qualquer especial.') + '</p>' : '') + '</div></div></div></div></div></section>';
      return h;
    },
    garage(from) {
      if (from) { garageFrom = from; garageIdx = Math.max(0, CARS.findIndex(c => c.id === Save.d.car)); }
      const c = CARS[garageIdx], owned = !!Save.d.owned[c.id], cur = Save.d.car === c.id, p = Save.d.paint[c.id] || 0;
      const st = (label, v) => '<div class="stat"><span>' + label + '</span><div class="tr"><i style="width:' + Math.round(clamp(v, 0.05, 1) * 100) + '%"></i></div></div>';
      return '<section class="screen">' + bar('Garagem', garageFrom === 'rally' ? 'rally' : 'title') + '<div class="scroll"><div class="wrap"><div class="gar"><div class="turn"><button class="arr" data-a="gprev" aria-label="Carro anterior">' + ICON_BACK + '</button><canvas id="turn" width="96" height="72"></canvas><button class="arr" data-a="gnext" aria-label="Próximo carro">' + ICON_FWD + '</button></div>' +
        '<div class="ginfo"><span class="pix" style="color:var(--hot)">' + (garageIdx + 1) + ' / ' + CARS.length + ' · ' + ({ fwd: 'Tração dianteira', rwd: 'Tração traseira', awd: 'Tração integral' })[c.drive] + '</span><h3>' + c.name + '</h3><p>' + c.tag + '</p>' +
        st('Potência', (c.power - 0.7) / 0.55) + st('Velocidade', (c.top - 0.75) / 0.38) + st('Aderência', (c.grip - 0.85) / 0.25) + st('Direção', (c.steer - 0.85) / 0.3) + st('Piso solto', (c.loose - 0.85) / 0.47) +
        '<div class="sw">' + c.paints.map((pt, i) => '<button class="swatch' + (i === p ? ' on' : '') + '" data-a="paint" data-v="' + i + '" aria-label="Pintura ' + (i + 1) + '" style="background:' + cssCol(pt.body) + '"><i style="background:' + cssCol(pt.acc) + '"></i></button>').join('') + '</div>' +
        '<div class="acts">' + (owned ? '<button class="btn go" data-a="gselect"' + (cur ? ' disabled' : '') + '>' + (cur ? 'Seu carro' : 'Usar este carro') + '</button>' : '<button class="btn go" data-a="gbuy"' + (Save.d.credits >= c.price ? '' : ' disabled') + '>Comprar<small>' + fmtCr(c.price) + ' créditos' + (Save.d.credits >= c.price ? '' : ' · faltam ' + fmtCr(c.price - Save.d.credits)) + '</small></button>') + '</div></div></div></div></div></section>';
    },
    settings(from) {
      if (from) settingsFrom = from;
      const s = set(), seg = (key, opts) => '<div class="seg">' + opts.map(o => '<button data-a="set" data-k="' + key + '" data-v="' + o[0] + '" class="' + (String(s[key]) === String(o[0]) ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div>';
      const auto = s.auto == null ? (touchMode ? 1 : 0) : s.auto;
      return '<section class="screen">' + bar('Ajustes', settingsFrom === 'pause' ? 'pause' : 'title', '<span></span>') + '<div class="scroll"><div class="set">' +
        '<div class="panel opt"><div><b>Volume</b></div><input id="vol" type="range" min="0" max="1" step="0.05" value="' + s.vol + '" aria-label="Volume"></div>' +
        '<div class="panel opt"><div><b>Música do menu</b></div>' + seg('music', [[1, 'Ligado'], [0, 'Desligado']]) + '</div>' +
        '<div class="panel opt"><div><b>Voz do copiloto</b><span>' + 'Em português, pela voz do seu navegador. Canta as curvas, lombadas, água e pontes' + '</span></div>' + seg('voice', [[1, 'Ligado'], [0, 'Desligado']]) + '</div>' +
        '<div class="panel opt"><div><b>Notas do copiloto</b><span>Setas das próximas curvas: 1 é a mais fechada, 6 é quase reta</span></div>' + seg('notes', [[1, 'Ligado'], [0, 'Desligado']]) + '</div>' +
        '<div class="panel opt"><div><b>Câmera</b><span>Fixa mantém o norte para cima e inclina um pouco com o carro. Suave acompanha a pista. Colada fica presa atrás do carro</span></div>' + seg('cam', [['fixed', 'Fixa'], ['chase', 'Suave'], ['tight', 'Colada']]) + '</div>' +
        '<div class="panel opt"><div><b>Modo livre</b><span>Ligado, você roda por onde quiser e uma seta mostra o trajeto. Desligado, sair do trajeto recoloca o carro na pista</span></div>' + seg('livre', [[1, 'Ligado'], [0, 'Desligado']]) + '</div>' +
        '<div class="panel opt"><div><b>Ritmo do jogo</b><span>Deixa a corrida mais devagar, para quem achar rápido demais. O relógio desacelera junto</span></div>' + seg('pace', [[1, 'Normal'], [0.85, 'Calmo'], [0.7, 'Lento']]) + '</div>' +
        '<div class="panel opt"><div><b>Acelerar sozinho</b><span>O carro anda para a frente por conta própria. Você vira e freia</span></div><div class="seg">' + [[1, 'Ligado'], [0, 'Desligado']].map(o => '<button data-a="set" data-k="auto" data-v="' + o[0] + '" class="' + (auto === o[0] ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div></div>' +
        '<div class="panel opt"><div><b>Modo de controle</b><span>No celular. Normal: duas setas para virar. Leão: joystick, encoste o polegar embaixo à esquerda e arraste para o lado</span></div>' + seg('modo', [['normal', 'Normal'], ['leao', 'Leão']]) + '</div>' +
        '<div class="panel opt"><div><b>Seta de direção</b><span>Na fase aberta, mostra no alto da tela para que lado virar na próxima esquina</span></div>' + seg('seta', [[1, 'Ligado'], [0, 'Desligado']]) + '</div>' +
        '<div class="panel opt"><div><b>Tamanho do mapa</b><span>O mapa do canto da tela. Na fase aberta ele mostra as ruas em volta e o caminho sugerido</span></div>' + seg('mapa', [[1, 'Pequeno'], [2, 'Médio'], [3, 'Grande']]) + '</div>' +
        '<div class="panel opt"><div><b>Carro fantasma</b><span>Corra contra a sua melhor passagem</span></div>' + seg('ghost', [[1, 'Ligado'], [0, 'Desligado']]) + '</div>' +
        '<div class="panel opt"><div><b>Velocímetro</b><span>O relógio de ponteiro, com a velocidade e a marcha, em todas as fases</span></div>' + seg('vel', [[1, 'Ligado'], [0, 'Desligado']]) + '</div>' +
        '<div class="panel opt"><div><b>Gasolina</b><span>Só na Cidade aberta. O tanque esvazia e você abastece nos postos do mapa: entre no círculo amarelo e freie</span></div>' + seg('gas', [[1, 'Ligado'], [0, 'Desligado']]) + '</div>' +
        '<div class="panel opt"><div><b>Trânsito</b><span>Só na Cidade aberta. Carros, ônibus e semáforos. Quem fura três sinais recebe a visita da polícia</span></div>' + seg('transito', [[1, 'Ligado'], [0, 'Desligado']]) + '</div>' +
        '<div class="panel opt"><div><b>Pedestres</b><span>Só na Cidade aberta. Se você derrubar alguém, a polícia vem</span></div>' + seg('gente', [[1, 'Ligado'], [0, 'Desligado']]) + '</div>' +
        '<div class="panel opt"><div><b>Velocidade em</b></div>' + seg('mph', [[0, 'km/h'], [1, 'mph']]) + '</div>' +
        '<div class="panel opt"><div><b>Vibração</b><span>Nos celulares que têm</span></div>' + seg('vib', [[1, 'Ligado'], [0, 'Desligado']]) + '</div>' +
        '<div class="panel opt"><div><b>Sombras</b><span>Desligue se o jogo estiver lento</span></div>' + seg('gfx', [[1, 'Ligado'], [0, 'Desligado']]) + '</div>' +
        '<div class="panel opt"><div><b>Tela cheia</b></div><button class="btn sm" data-a="full">Alternar</button></div>' +
        (settingsFrom === 'pause' ? '' : '<div class="panel opt"><div><b>Apagar progresso</b><span>' + (confirmReset ? 'Isto apaga todos os tempos, medalhas, carros e créditos.' : 'Recomeça o campeonato do zero') + '</span></div>' + (confirmReset ? '<button class="btn sm" data-a="noerase">Manter</button><button class="btn sm" style="background:var(--bad);border-color:var(--bad);color:#2a0606" data-a="erase">Apagar</button>' : '<button class="btn sm" data-a="askerase">Apagar</button>') + '</div>') +
        '<p class="note" style="padding:6px 14px">O progresso é salvo neste navegador depois de cada especial' + (Save.cloud && Save.cloud.on ? ', e na sua conta do Claude, para continuar em outros aparelhos.' : '.') + '</p>' + CREDITO_MAPAS + '</div></div></section>';
    },
    help(stageId) {
      ajudaFase = stageId;
      const modo = (v, nome, txt) => { const on = (set().modo === 'leao') === (v === 'leao'); return '<button data-a="modo" data-v="' + v + '" aria-pressed="' + on + '" class="' + (on ? 'on' : '') + '"><b>' + nome + '</b><span>' + txt + '</span></button>'; };
      const auto = set().auto == null ? touchMode : !!set().auto;
      return '<section class="screen"><div class="panel dlg"><h2>Como dirigir</h2>' +
        (touchMode ? '<p>Escolha como virar. Dá para trocar depois em Ajustes.</p><div class="modos">' + modo('normal', 'Modo Normal', 'Duas setas na tela') + modo('leao', 'Modo Leão', 'Joystick que segue o polegar') + '</div><div class="keys"><kbd>Lado esquerdo</kbd><span>' + (set().modo === 'leao' ? 'Direção. Encoste o polegar na metade de baixo e arraste para o lado: quanto mais longe, mais vira' : 'Direção. Deslize o polegar entre as duas setas') + '</span><kbd>Freio</kbd><span>Reduz. Parado, segure para dar ré</span><kbd>Freio de mão</kbd><span>Solta a traseira nas curvas fechadas</span><kbd>Nitro</kbd><span>Só na Cidade aberta. Segure para correr mais; a carga volta sozinha</span>' + (auto ? '<kbd>Acelerador</kbd><span>O carro acelera sozinho. Mude isso em Ajustes</span>' : '<kbd>Acelerador</kbd><span>Acelera</span>') + '</div>'
          : '<div class="keys"><kbd>Setas / WASD</kbd><span>Direção, acelerar, frear e dar ré</span><kbd>Espaço</kbd><span>Freio de mão, para as curvas fechadas</span><kbd>N</kbd><span>Nitro, só na Cidade aberta: segure para correr mais. No controle, LB</span><kbd>R</kbd><span>Recoloca o carro na pista</span><kbd>C</kbd><span>Troca a câmera</span><kbd>Esc</kbd><span>Pausa</span></div><p>Controle de videogame também funciona.</p>') +
        '<p>Os cartões no alto são as notas do copiloto. O número diz o quanto a curva é fechada: 1 é um grampo, 6 é quase reta.</p><button class="btn go" data-a="go" data-v="' + stageId + '">Vai</button></div></section>';
    },
    pause() {
      const st = G.W.stage;
      return '<section class="screen"><div class="panel dlg"><span class="pix" style="color:var(--hot)">' + numFase(st) + ' ' + st.name + '</span><h2>Pausa</h2><button class="btn go" data-a="resume">Continuar</button><button class="btn" data-a="restart">Recomeçar ' + (st.passeio ? 'o passeio' : st.aberto ? 'a missão' : 'a especial') + '</button><button class="btn" data-a="settings" data-v="pause">Ajustes</button><button class="btn" data-a="quit">Sair ' + (st.passeio ? 'do passeio' : st.aberto ? 'da missão' : 'da especial') + '</button></div></section>';
    },
    // o mapa grande da Cidade aberta: pontos importantes, postos e o caminho até o que foi escolhido
    mapa() {
      const run = G.run, m = (d) => { const L = d.L; return L < 995 ? Math.round(L / 10) * 10 + ' m' : (L / 1000).toFixed(1).replace('.', ',') + ' km'; };
      return '<section class="screen"><div class="bar"><button class="back" data-a="resume" aria-label="Fechar o mapa">' + ICON_BACK + '</button><h2>Para onde?</h2></div><div class="mapao"><canvas id="mapao"></canvas><div class="mlado"><p class="note" id="mdica"></p><div class="mlista">' +
        mapao.lista.map((d, i) => '<button data-a="mdest" data-v="' + i + '"><i class="' + (d.posto ? 'p' : '') + '">' + (d.posto ? 'P' : i + 1) + '</i><b>' + d.nome + '</b><span>' + m(d) + '</span></button>').join('') +
        '</div><div class="mbot"><button class="btn go" id="mvai" data-a="mvai">Ir para lá</button><button class="btn" data-a="mlivre">' + (run.destino ? 'Tirar o destino' : 'Passear sem destino') + '</button></div></div></div></section>';
    },
    quadro(o) {
      return '<section class="screen"><div class="panel dlg quadro"><div class="qtop">' + (o.retrato ? '<canvas width="32" height="32" data-port="' + o.retrato + '"></canvas>' : '') + '<div>' + (o.selo ? '<span class="pix" style="color:var(--hot)">' + o.selo + '</span>' : '') + '<h2>' + o.titulo + '</h2></div></div><p>' + o.texto + '</p>' +
        o.botoes.map((b, i) => '<button class="btn' + (i ? '' : ' go') + '" data-a="q" data-v="' + i + '">' + b[0] + '</button>').join('') + '</div></section>';
    },
    missao(o) {
      const st = G.W.stage, s = (n, um, mais) => n + ' ' + (n === 1 ? um : mais);
      return '<section class="screen">' + bar('Missão cumprida', 'rally') + '<div class="scroll"><div class="wrap"><div class="plate rtime"><span class="pix">' + numFase(st) + ' · ' + st.name + '</span><div class="big">' + fmtTime(o.t) + '</div><div class="sub"><span class="chip good">' + (st.correio ? 'Seis cartas entregues' : G.W.missao.alvos.length + ' objetivos cumpridos') + '</span>' + (st.correio ? '<span class="chip ' + ['', 'bronze', 'silver', 'gold'][o.medal] + '">' + o.noPrazo + ' de 6 no prazo' + (o.medal ? ' · ' + MEDAL_NAMES[o.medal] : '') + '</span>' : '') + (o.novo ? '<span class="chip good">' + (o.antes ? 'Novo recorde' : 'Primeira vez') + '</span>' : '<span class="chip">Seu melhor: ' + fmtTime(o.antes.t) + '</span>') + '<span class="chip">' + (o.hits ? s(o.hits, 'batida', 'batidas') : 'Sem batidas') + '</span>' + (G.run.penalty ? '<span class="chip bad">+' + G.run.penalty + (st.correio ? ' s de atraso ou bronca' : ' s de bronca') + '</span>' : '') + (G.run.prisoes ? '<span class="chip bad">' + s(G.run.prisoes, 'prisão', 'prisões') + '</span>' : '') + '</div></div>' + (st.correio ? '<p class="note">' + o.recado + '</p>' : '') + RK +
        '<div class="acts" style="margin-top:12px"><button class="btn go" data-a="drive" data-v="' + st.id + '">Jogar de novo</button><button class="btn" data-a="rally" data-v="' + st.ci + '">Voltar às fases</button></div></div></div></section>';
    },
    results(o) {
      const st = G.W.stage, c = st.country, mt = medalTimes(st);
      const medalChip = o.medal ? '<span class="chip ' + ['', 'bronze', 'silver', 'gold'][o.medal] + '">' + 'Medalha de ' + MEDAL_NAMES[o.medal].toLowerCase() + '</span>' : '<span class="chip">Sem medalha · bronze em ' + fmtTime(mt[0]) + '</span>';
      const delta = o.prev == null ? '<span class="chip good">Primeiro tempo</span>' : o.newBest ? '<span class="chip good">Novo recorde ' + fmtDelta(o.t - o.prev) + '</span>' : '<span class="chip bad">' + fmtDelta(o.t - o.prev) + ' do seu recorde</span>';
      let news = '';
      if (o.rallyJust) news += '<div class="news">' + c.rally + ' concluído: P' + o.rallyPos + ' de 8.' + (o.unlockedNext ? ' ' + COUNTRIES[st.ci + 1].name + ': agora aberto.' : (o.rallyPos > UNLOCK_POS && st.ci + 1 < COUNTRIES.length && !COUNTRIES[st.ci + 1].hidden ? ' É preciso ficar entre os ' + UNLOCK_POS + ' primeiros para abrir ' + COUNTRIES[st.ci + 1].name + '.' : '')) + '</div>';
      else if (o.unlockedNext) news += '<div class="news">Você subiu para P' + o.rallyPos + '. ' + COUNTRIES[st.ci + 1].name + ': agora aberto.</div>';
      if (o.champion) news += '<div class="news">Você é o campeão do Pombal Rally.</div>';
      const nextM = o.medal < 3 ? 'Próxima: ' + MEDAL_NAMES[o.medal + 1].toLowerCase() + ' em ' + fmtTime(mt[o.medal]) : 'Todas as medalhas desta especial são suas';
      const nxt = nextAfter(st);
      return '<section class="screen">' + bar('Especial concluída', 'rally') + '<div class="scroll"><div class="wrap"><div class="plate rtime"><span class="pix">SS' + (st.si + 1) + ' · ' + st.name + ' · ' + c.name + '</span><div class="big">' + fmtTime(o.t) + '</div><div class="sub">' + medalChip + delta + '<span class="chip">P' + o.stagePos + ' de 8</span></div></div>' + news + RK +
        '<div class="res"><div class="panel side"><h3>Tempos da especial</h3>' + boardRows(o.board, timeCells) + '</div><div style="display:flex;flex-direction:column;gap:10px"><div class="panel pay"><h3 class="pix" style="color:var(--mute);margin:0 0 4px;font-weight:400">Prêmios</h3>' + o.pay.map(p => '<div><span>' + p[0] + '</span><span class="num">+' + fmtCr(p[1]) + '</span></div>').join('') + '<div><span>Total</span><span class="num">+' + fmtCr(o.credits) + ' CR</span></div></div><p class="note" style="margin:0">' + nextM + (G.run.penalty ? ' · inclui ' + G.run.penalty + 's de punição' : '') + '</p>' +
        '<div class="acts">' + (o.champion || o.seasonDone ? '<button class="btn go" data-a="champ">Fim da temporada</button>' : nxt ? '<button class="btn go" data-a="drive" data-v="' + nxt.id + '">Próxima especial<small>' + nxt.name + '</small></button>' : '<button class="btn go" data-a="rally" data-v="' + st.ci + '">Tabela do rali</button>') + '<button class="btn" data-a="drive" data-v="' + st.id + '">Tentar de novo</button></div></div></div></div></div></section>';
    },
    champ() {
      const sb = seasonBoard(), win = sb.pos === 1;
      return '<section class="screen">' + bar(win ? 'Campeão' : 'Temporada concluída', 'rallies', '<span></span>') + '<div class="scroll"><div class="wrap"><div class="gar"><div class="turn"><canvas id="turn" width="96" height="72"></canvas></div><div class="ginfo"><span class="pix" style="color:var(--hot)">' + SHOWN.length + (SHOWN.length === 1 ? ' rali · ' : ' ralis · ') + STAGES.filter(s => !s.country.hidden).length + (STAGES.filter(s => !s.country.hidden).length === 1 ? ' especial' : ' especiais') + '</span><h3>' + (win ? 'O título é seu' : 'P' + sb.pos + ' no campeonato') + '</h3><p>' + (win ? 'Mais rápido que os sete rivais. As medalhas de ouro continuam lá, se você quiser.' : 'A temporada acabou. Melhore o seu resultado para subir na tabela e buscar o título.') + '</p><div class="acts"><button class="btn go" data-a="rallies">Campeonato</button></div></div></div><div class="panel side"><h3>Classificação final</h3>' + boardRows(sb.rows, r => '<td class="t">' + r.pts + ' pts</td>') + '</div></div></div></section>';
    },
  };
  const AFTER = {
    chars() { const ci = $('ccode'); if (ci) { ci.addEventListener('keydown', (e) => { if (e.key === 'Enter') act('charcode', selChar); }); if (!touchMode) ci.focus({ preventScroll: true }); }
      document.querySelectorAll('[data-port]').forEach(cv => { const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, 32, 32); c.drawImage(charPortrait(cv.dataset.port), 0, 0); }); },
    quadro() { AFTER.chars(); },
    mapa() { desenhaMapao(); $('mapao').addEventListener('click', tocaMapao); },
    ranking() { Ranking.tela($('rk-tela')); },
    results: rankingDaChegada,
    missao: rankingDaChegada,
    rally(ci) { document.querySelectorAll('[data-mini]').forEach(cv => drawMini(cv, STAGE_BY_ID[cv.dataset.mini], 14, 4)); drawCar($('pickcar'), Save.d.car, Save.d.paint[Save.d.car] || 0, 0.5); },
    settings() { const v = $('vol'); v.addEventListener('input', () => { set().vol = +v.value; Audio2.setVol(+v.value); Save.store(); }); },
  };
  function nextAfter(st) {
    const c = st.country;
    if (st.si + 1 < c.stages.length) return c.stages[st.si + 1];
    if (st.ci + 1 < COUNTRIES.length && unlocked(st.ci + 1)) return COUNTRIES[st.ci + 1].stages[0];
    return null;
  }

  // ----- actions -----
  const faltaAjuda = () => !Save.d.seen.help || (touchMode && !Save.d.seen.modo); // no celular, quem já jogava também passa uma vez pela escolha do modo
  function act(a, v, el) {
    Audio2.init();
    switch (a) {
      case 'title': Audio2.back(); show('title'); break;
      case 'ranking': Audio2.click(); show('ranking'); break;
      case 'rallies': Audio2.click(); show('rallies'); break;
      case 'chars': Audio2.click(); selChar = Save.d.char || ''; show('chars'); break;
      case 'char': Audio2.click(); selChar = v; show('chars'); break;
      case 'charlock': Audio2.deny(); toast('Piloto ainda bloqueado'); break;
      case 'charcode': { // código do piloto secreto
        const ch = CHAR_BY_ID[v], inp = $('ccode'), dig = inp ? inp.value.trim().toUpperCase() : '';
        if (ch && ch.secret && dig === ch.code) { Save.d.codes = Save.d.codes || {}; Save.d.codes[ch.id] = 1; Save.store(); Audio2.medal(3); toast(ch.name + ' liberada'); show('chars'); }
        else { Audio2.deny(); toast(dig ? 'Código errado' : 'Digite o código'); if (inp) { inp.value = ''; inp.focus(); } }
      } break;
      case 'charok': { // o piloto traz o carro: não há troca
        const ch = CHAR_BY_ID[v]; if (!charOpen(ch) || ch.npc) break; Save.d.char = ch.id; Save.d.car = ch.car; Save.d.owned[ch.car] = 1; Save.d.paint[ch.car] = ch.paint; Save.store(); Audio2.click();
        const ns = firstStage(); if (faltaAjuda()) show('help', ns.id); else startStage(ns.id);
      } break;
      case 'rally': Audio2.click(); show('rally', v != null && v !== '' && !isNaN(+v) ? +v : curCountry); break;
      case 'locked': Audio2.deny(); toast('Termine entre os ' + UNLOCK_POS + ' primeiros: ' + COUNTRIES[+v - 1].name); break;
      case 'garage': Audio2.click(); show('garage', v || 'title'); break;
      case 'gprev': Audio2.click(); garageIdx = (garageIdx + CARS.length - 1) % CARS.length; show('garage'); break;
      case 'gnext': Audio2.click(); garageIdx = (garageIdx + 1) % CARS.length; show('garage'); break;
      case 'paint': Audio2.click(); Save.d.paint[CARS[garageIdx].id] = +v; Save.store(); show('garage'); break;
      case 'gselect': Audio2.click(); Save.d.car = CARS[garageIdx].id; Save.store(); show('garage'); break;
      case 'gbuy': { const c = CARS[garageIdx]; if (Save.d.credits >= c.price) { Save.d.credits -= c.price; Save.d.owned[c.id] = 1; Save.d.car = c.id; Save.store(); Audio2.buy(); show('garage'); } else Audio2.deny(); } break;
      case 'settings': Audio2.click(); confirmReset = false; show('settings', v || 'title'); break;
      case 'set': {
        const k = el.dataset.k; set()[k] = isNaN(+v) ? v : +v; Save.store(); applySettings(); Audio2.click(); show('settings'); if (k === 'voice' && +v === 1) Audio2.call(['ready', 'crest', 'lhp']);
      } break;
      case 'askerase': confirmReset = true; show('settings'); break;
      case 'noerase': confirmReset = false; show('settings'); break;
      case 'erase': Save.reset(); confirmReset = false; applySettings(); show('title'); toast('Progresso apagado'); break;
      case 'full': try { if (document.fullscreenElement) document.exitFullscreen(); else $('stage').requestFullscreen().catch(() => toast('Tela cheia não está disponível aqui')); } catch (e) { toast('Tela cheia não está disponível aqui'); } break;
      case 'drive': Audio2.click(); if (faltaAjuda()) show('help', v); else startStage(v); break;
      case 'modo': Audio2.click(); set().modo = v; Save.store(); applySettings(); show('help', ajudaFase); break;
      case 'go': Save.d.seen.help = 1; if (touchMode) Save.d.seen.modo = 1; Save.store(); startStage(v); break;
      case 'resume': resume(); break;
      case 'q': { const o = quadroAtual; quadroAtual = null; if (!o) break; Audio2.click(); show(''); G.state = 'race'; G.last = performance.now(); o.botoes[+v][1](); } break;
      case 'mdest': Audio2.click(); mapao.sel = mapao.lista[+v]; desenhaMapao(); break;
      case 'mvai': if (!mapao.sel) { Audio2.deny(); break; } Audio2.click(); G.run.destino = { x: mapao.sel.x, y: mapao.sel.y, nome: mapao.sel.nome }; G.run.gpsT = 0; resume(); break;
      case 'mlivre': Audio2.click(); G.run.destino = null; G.run.gpsT = 0; resume(); break;
      case 'pause': if (settingsFrom === 'pause') { show('pause'); } break;
      case 'restart': startStage(G.W.stage.id); break;
      case 'quit': show('rally', G.W.stage.ci); break;
      case 'champ': Audio2.medal(3); show('champ'); break;
    }
  }
  function applySettings() {
    const s = set();
    Audio2.setVol(s.vol); Audio2.setMusic(s.music); Audio2.setVoice(s.voice);
    cam.fixed = s.cam === 'fixed'; cam.tight = s.cam === 'tight'; V.quality = s.gfx ? 1 : 0; G.pace = clamp(+s.pace || 1, 0.5, 1);
    $('h-tr').hidden = s.vel === 0; $('hud').classList.toggle('semvel', s.vel === 0); $('hud').classList.toggle('toque', touchMode);
    $('h-unit').textContent = s.mph ? 'mph' : 'km/h';
    const auto = s.auto == null ? touchMode : !!s.auto;
    $('touch').classList.toggle('auto', auto);
    $('touch').classList.toggle('joy', s.modo === 'leao');
    $('touch').hidden = !touchMode;
    $('h-reset').hidden = !touchMode;
    if (lastStage && G.W && !G.attract && G.W.stage === lastStage) montaMapa(lastStage);
  }
  function toAttract() {
    G.attract = true; G.run = makeRun(G.W, 'kestrel', 0); G.ghost = null; G.ghostRec = null; G.state = 'attract'; debris.length = 0; results = null;
    $('hud').hidden = true;
  }
  function startStage(id) {
    const st = STAGE_BY_ID[id];
    lastStage = st; results = null;
    { const pc = CHAR_BY_ID[Save.d.char]; const poder = charOpen(pc) && !st.aberto; G.guia = !!(poder && pc.guia); G.fura = !!(poder && pc.fura); } // na missão, a Bibi e o Puliça dirigem como os outros
    show(''); $('hud').hidden = true;
    $('l-ss').textContent = st.country.rally + ' · ' + numFase(st) + (st.passeio ? '' : ' · ' + compFase(st)) + ' · ' + TOD_NAME[st.tod] + ' · ' + WX_NAME[st.weather];
    $('l-name').textContent = st.name; $('l-blurb').textContent = st.blurb; $('l-bar').style.width = '0'; $('loading').hidden = false;
    Audio2.music(false); Audio2.silence();
    const g = set().ghost && !st.aberto ? Save.ghost(id) : null;
    const same = G.W && G.W.stage.id === id && G.W.bakedAll;
    const done = () => {
      $('loading').hidden = true; $('hud').hidden = false;
      noteIdx = 0; saidTo = -1; voiced = -1; noteKey = ''; lastSurf = -1; surfT = 0; deltaT = 0;
      $('h-notes').innerHTML = ''; $('h-rua').hidden = true; $('h-blitz').hidden = true; $('h-delta').hidden = true; $('h-count').hidden = true; $('h-wrong').hidden = true;
      $('h-time').hidden = $('h-prog').hidden = !!st.passeio;
      $('h-ss').textContent = (st.passeio ? '' : numFase(st) + ' ') + st.name + (st.aberto && DEPURA.etapa ? ' · debug: ' + (DEPURA.posto ? 'antes do posto' : 'etapa ' + DEPURA.etapa) : '');
      // split ticks on the progress bar
      const tr = G.W.track, pr = $('h-prog'); pr.querySelectorAll('b').forEach(b => b.remove());
      for (const s of tr.splits) { const b = document.createElement('b'); b.style.left = ((s - tr.startI) / (tr.finishI - tr.startI) * 100) + '%'; pr.appendChild(b); }
      montaMapa(st);
      $('t-nos').hidden = !G.run.nitro;
      applySettings();
      G.W.bakedAll = true;
      if (st.correio) U.quadro(quadroInicio(G.run));
      if (st.passeio) abreMapa(); // começa perguntando para onde ir
    };
    loadStage(id, Save.d.car, Save.d.paint[Save.d.car] || 0, { ghost: g }).then(done);
  }
  function pause() { if (G.state !== 'race' || G.run.state === 'done') return; G.state = 'paused'; Audio2.silence(); show('pause'); }
  function resume() {
    if (G.state !== 'paused') return; show(''); G.state = 'race'; G.last = performance.now();
    const n = G.run.nitro; if (n && !n.dica) { n.dica = true; if (!touchMode) toast(pad.on ? 'Nitro: segure LB' : 'Nitro: segure N'); } // no celular o botão já está na tela
  }

  // ----- mapa grande (Cidade aberta): abre tocando no mapa do canto, com o jogo pausado -----
  let mapao = { lista: [], sel: null };
  function abreMapa() {
    const run = G.run; if (G.state !== 'race' || !run.W.stage.passeio || run.state !== 'run') return;
    const W = run.W, dist = (p) => comprimentoPts(caminhoPts(W.missao.grafo, run.car.x, run.car.y, p.x, p.y)) / W.geo.upm;
    const l = W.missao.destinos.map(d => Object.assign({}, d, { L: dist(d) })), q = gasLigada() && postoPerto(run, run.car.x, run.car.y);
    if (q) l.push(Object.assign({}, q.p, { posto: true, L: dist(q.p) }));
    mapao = { lista: l, sel: run.destino ? l.find(d => d.nome === run.destino.nome) || run.destino : null };
    G.state = 'paused'; Audio2.silence(); show('mapa');
  }
  function desenhaMapao() {
    const cv = $('mapao'), run = G.run, W = run.W, def = W.geo.def, b = plantaCaixa(def), k = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight, sel = mapao.sel;
    cv.width = Math.round(w * k); cv.height = Math.round(h * k); const c = cv.getContext('2d'); c.scale(k, k);
    const sc = Math.min((w - 24) / (b.x1 - b.x0), (h - 24) / (b.y1 - b.y0)), ox = (w - (b.x1 - b.x0) * sc) / 2, oy = (h - (b.y1 - b.y0) * sc) / 2, P0 = def.rota[0], u = W.geo.upm;
    const px = (x) => ox + (x / u + P0[0] - b.x0) * sc, py = (y) => oy + (y / u - P0[1] - b.y0) * sc; mapao.volta = (X, Y) => [((X - ox) / sc + b.x0 - P0[0]) * u, ((Y - oy) / sc + b.y0 + P0[1]) * u]; mapao.px = px; mapao.py = py;
    desenhaPlanta(c, def, b, sc, ox, oy);
    if (sel) { const r = caminhoPts(W.missao.grafo, run.car.x, run.car.y, sel.x, sel.y); for (const [cor, lw] of [['rgba(13,15,21,.9)', 8], ['#3fd0ff', 4.5]]) { c.strokeStyle = cor; c.lineWidth = lw; c.lineJoin = c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < r.length; i += 2) c.lineTo(px(r[i]), py(r[i + 1])); c.stroke(); } }
    if (gasLigada()) for (const p of W.missao.postos) { c.fillStyle = '#f2c230'; c.strokeStyle = '#15171c'; c.lineWidth = 1.5; c.beginPath(); c.rect(px(p.x) - 5, py(p.y) - 5, 10, 10); c.fill(); c.stroke(); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 12px sans-serif';
    const pino = (d, t, on) => { const x = px(d.x), y = py(d.y); c.fillStyle = on ? '#ff5a1f' : '#f3f0e6'; c.strokeStyle = '#15171c'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, on ? 12 : 9.5, 0, TAU); c.fill(); c.stroke(); c.fillStyle = on ? '#fff' : '#15171c'; c.fillText(t, x, y + 0.5); };
    mapao.lista.forEach((d, i) => { if (!d.posto && d !== sel) pino(d, i + 1, false); }); if (sel) pino(sel, sel.posto ? 'P' : mapao.lista.includes(sel) ? mapao.lista.indexOf(sel) + 1 : '', true);
    c.save(); c.translate(px(run.car.x), py(run.car.y)); c.rotate(run.car.a); c.fillStyle = '#46d98a'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(12, 0); c.lineTo(-8, -8); c.lineTo(-8, 8); c.closePath(); c.fill(); c.stroke(); c.restore();
    document.querySelectorAll('.mlista button').forEach((e, i) => e.classList.toggle('on', mapao.lista[i] === sel));
    $('mvai').disabled = !sel; $('mdica').textContent = sel ? 'Destino: ' + sel.nome : 'Toque num lugar da lista ou em qualquer rua do mapa.';
  }
  function tocaMapao(e) {
    const r = $('mapao').getBoundingClientRect(), X = e.clientX - r.left, Y = e.clientY - r.top, W = G.run.W; let m = null, md = 20;
    const postos = gasLigada() ? W.missao.postos.map(p => mapao.lista.find(q => q.posto && q.nome === p.nome && q.x === p.x) || p) : [];
    for (const d of mapao.lista.filter(q => !q.posto).concat(postos)) { const q = Math.hypot(mapao.px(d.x) - X, mapao.py(d.y) - Y); if (q < md) { md = q; m = d; } }
    if (!m) { const p = mapao.volta(X, Y), q = naRede(W, p[0], p[1]); m = { x: q.x, y: q.y, nome: geoNomeRua(W.geo, q.x, q.y) || 'Ponto no mapa' }; }
    Audio2.click(); mapao.sel = m; desenhaMapao(); const on = document.querySelector('.mlista .on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }

  // ----- HUD -----
  function arrowSVG(n) {
    if (n.kind !== 'turn') {
      const p = n.kind === 'jump' ? 'M6 30 Q22 2 38 30' : n.kind === 'water' ? 'M4 20q5-7 9 0t9 0 9 0 9 0M4 30q5-7 9 0t9 0 9 0 9 0' : n.kind === 'bridge' ? 'M4 16h36M4 30h36M12 16v14M22 16v14M32 16v14' : 'M8 8h28v28H8z';
      return '<svg viewBox="0 0 44 44"><path d="' + p + '" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    const deg = n.hp ? 172 : n.sq ? 90 : [150, 115, 85, 60, 38, 20][n.sev - 1], a = deg * Math.PI / 180, d = n.dir;
    // stem up, then an arc toward the turn
    const r = n.hp ? 8 : 12, cx = 22 + d * r - d * (n.hp ? 4 : 0), y0 = 24;
    const ex = cx - d * r * Math.cos(a), ey = y0 - r * Math.sin(a);
    const tx = d * Math.sin(a), ty = -Math.cos(a); // direction at the end
    const hx = ex + tx * 9, hy = ey + ty * 9;
    const sx = cx - d * r;
    return '<svg viewBox="0 0 44 44"><path d="M' + sx + ' 40V' + y0 + 'A' + r + ' ' + r + ' 0 0 ' + (d > 0 ? 1 : 0) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1) + 'L' + hx.toFixed(1) + ' ' + hy.toFixed(1) + '" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>' +
      '<path d="M' + (hx + tx * 7).toFixed(1) + ' ' + (hy + ty * 7).toFixed(1) + 'L' + (hx - ty * 7).toFixed(1) + ' ' + (hy + tx * 7).toFixed(1) + 'L' + (hx + ty * 7).toFixed(1) + ' ' + (hy - tx * 7).toFixed(1) + 'z" fill="currentColor"/></svg>';
  }
  function noteCard(n, cls) {
    const col = n.kind === 'turn' ? SEV_COL[n.hp ? 1 : n.sev] : n.kind === 'finish' ? '#ffffff' : '#ffd23f';
    let big, small = '';
    if (n.kind === 'turn') { big = n.hp ? 'GR' : n.sq ? '90' : String(n.sev); small = (n.dir < 0 ? 'esquerda' : 'direita') + (n.long ? ' longa' : '') + (n.hp ? ' grampo' : n.sq ? ' fechada' : ''); }
    else { big = ({ jump: 'Lombada', water: 'Água', bridge: 'Ponte', finish: 'Chegada' })[n.kind]; }
    return '<div class="pn ' + (cls || '') + '" style="--c:' + col + '">' + (n.kind === 'finish' ? '' : arrowSVG(n)) + '<div>' + big + (small ? '<small>' + small + '</small>' : '') + '</div></div>';
  }
  // seta de direção: sempre no mesmo lugar, no alto. Só troca depois de duas leituras iguais, para não piscar numa derrapada
  const SETA_TXT = { reto: () => 'Em frente', leve: (d) => d < 0 ? 'Leve à esquerda' : 'Leve à direita', curva: (d) => d < 0 ? 'Esquerda' : 'Direita', volta: () => 'Retorne', chegada: () => 'Destino' };
  function setaSVG(o) {
    if (o.tipo === 'reto') return '<svg viewBox="0 0 44 44"><path d="M22 40V16" fill="none" stroke="currentColor" stroke-width="6"/><path d="M22 3 34 19H10z" fill="currentColor"/></svg>';
    if (o.tipo === 'chegada') return '<svg viewBox="0 0 44 44"><path d="M12 41V5" stroke="currentColor" stroke-width="5"/><path d="M14 5h23l-7 8 7 8H14z" fill="currentColor"/></svg>';
    const svg = arrowSVG({ kind: 'turn', dir: o.dir, hp: o.tipo === 'volta', sq: o.tipo === 'curva', sev: 5 });
    return o.tipo === 'curva' ? svg.replace('0 0 44 44', o.dir * 13 + ' 0 44 44') : svg; // a ponta da seta de 90 graus passa da borda do desenho: centraliza
  }
  function hudSeta(run, dt) {
    const e = $('h-seta'), liga = !!(run.W.aberto && set().seta);
    $('hud').classList.toggle('comseta', liga);
    if (!liga || run.state !== 'run') { e.hidden = true; setaK = setaV = ''; setaT = 0; return; }
    setaT -= dt; if (setaT > 0) return;
    setaT = 0.1;
    const o = setaDirecao(run); if (!o) { e.hidden = true; return; }
    const k = o.tipo + o.dir;
    setaN = k === setaV ? setaN + 1 : 1; setaV = k;
    if (k !== setaK && setaK && setaN < 2) return;
    if (k !== setaK) { setaK = k; e.children[0].innerHTML = setaSVG(o); e.querySelector('b').textContent = SETA_TXT[o.tipo](o.dir); }
    const vira = o.tipo === 'leve' || o.tipo === 'curva' || o.tipo === 'volta', ja = vira && o.m < SETA.agora;
    e.className = ja ? 'ja' : vira ? 'vira' : '';
    e.querySelector('i').textContent = ja ? 'Agora' : (o.tipo === 'reto' ? 'por ' : 'em ') + (o.m < 10 ? Math.round(o.m) : Math.round(o.m / 10) * 10) + ' m';
    const r = e.querySelector('small'); r.textContent = o.rua; r.hidden = !o.rua;
    e.hidden = false;
  }
  U.hud = (G, dt) => {
    ang += dt * 0.9;
    const tc = $('turn'), cc = $('ccar');
    if (cc && charOpen(CHAR_BY_ID[selChar])) drawCar(cc, CHAR_BY_ID[selChar].car, CHAR_BY_ID[selChar].paint, ang);
    if (tc) { if (screen === 'champ') { const m = getModel('trophy'); bakeModel(m, 96); const c = tc.getContext('2d'); c.clearRect(0, 0, 96, 72); drawBaked(c, m, 48, 52, ang); } else drawCar(tc, CARS[garageIdx].id, Save.d.paint[CARS[garageIdx].id] || 0, ang); }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
    pollPad();
    if (!G.run || $('hud').hidden) return;
    const run = G.run, car = run.car, tr = G.W.track;
    $('h-time').textContent = fmtTime(run.state === 'done' ? run.finishT : run.t + run.penalty);
    const kmh = car.speed / 7.5 * 3.6;
    $('h-speed').textContent = Math.round(set().mph ? kmh * 0.621 : kmh);
    if (set().vel !== 0) Velocimetro.desenha($('h-dial'), set().mph ? kmh * 0.621 : kmh, !!set().mph, run.nitro, dt);
    if (run.nitro) { const e = $('t-nos'), n = run.nitro; e.style.setProperty('--c', (n.v * 360).toFixed(0) + 'deg'); e.classList.toggle('vazio', !n.on && (n.v < NITRO.minimo || !n.solto)); $('h-nos').firstElementChild.style.width = (n.v * 100).toFixed(1) + '%'; }
    $('h-nos').hidden = !run.nitro || touchMode || set().vel !== 0; // sem o relógio e sem o botão, a carga aparece embaixo da gasolina
    $('h-gear').textContent = car.vf < -2 ? 'R' : car.gear;
    $('h-prog').firstElementChild.style.width = clamp((run.W.aberto ? run.prog || 0 : (car.fi - tr.startI) / (tr.finishI - tr.startI)) * 100, 0, 100) + '%';
    if (countT > 0) { countT -= dt; if (countT <= 0) $('h-count').hidden = true; }
    if (deltaT > 0) { deltaT -= dt; if (deltaT <= 0) $('h-delta').hidden = true; }
    const wrong = run.wrongT > 1.2; if (wrong && $('h-wrong').hidden) Audio2.call(['wrong']);
    $('h-wrong').hidden = !wrong;
    // fora do trajeto, no modo livre: uma seta aponta de volta, sem obrigar
    const ms = run.alvo, fora = run.state === 'run' && (ms ? true : !run.W.aberto && !!run.livre && car.edge > 45), hr = $('h-rota');
    if (fora && ms) { // na missão a seta aponta sempre para o destino
      hr.firstElementChild.style.transform = 'rotate(' + Math.atan2(scrY(ms.x, ms.y) - scrY(car.x, car.y), scrX(ms.x, ms.y) - scrX(car.x, car.y)).toFixed(2) + 'rad)';
      hr.lastElementChild.textContent = ms.nome + ' · ' + Math.round(Math.hypot(ms.x - car.x, ms.y - car.y) / run.W.geo.upm) + ' m';
    } else if (fora) {
      const tk = run.W.track, i = clamp(Math.round(car.fi) + 2, 0, tk.n - 1), ax = scrX(tk.x[i], tk.y[i]) - scrX(car.x, car.y), ay = scrY(tk.x[i], tk.y[i]) - scrY(car.x, car.y);
      hr.firstElementChild.style.transform = 'rotate(' + Math.atan2(ay, ax).toFixed(2) + 'rad)';
      hr.lastElementChild.textContent = 'Trajeto a ' + Math.round(Math.hypot(tk.x[i] - car.x, tk.y[i] - car.y) / 6) + ' m';
    }
    const dica = !fora && !!run.W.stage.passeio && run.state === 'run'; if (dica) { hr.firstElementChild.style.transform = 'rotate(-90deg)'; hr.lastElementChild.textContent = 'Toque no mapa'; }
    hr.hidden = !fora && !dica;
    hudSeta(run, dt);
    // o prazo da carta da vez
    { const e = $('h-prazo'), p = run.W.stage.correio && run.state !== 'done' ? run.ms : null; e.hidden = !p; if (p) { e.textContent = p.atrasada ? 'Carta atrasada' : 'Prazo ' + Math.ceil(p.prazo) + ' s'; e.className = p.atrasada || p.prazo < 10 ? 'bad' : 'neu'; } }
    { const e = $('h-gas'), g = run.gas && gasLigada() ? run.gas : null; e.hidden = !g; if (g) { e.firstElementChild.style.width = (g.v * 100).toFixed(1) + '%'; e.className = g.v < GAS.reserva && !g.enchendo ? 'pouca' : ''; } if (run.gas) { const t = g && g.enchendo ? 'Abastecendo' : run.W.stage.name, s = $('h-ss'); if (s.textContent !== t) s.textContent = t; } }
    // o nome da rua em que o carro está, embaixo
    { const e = $('h-rua'), t = run.state === 'run' && run.rua ? run.rua : ''; if (e.textContent !== t) e.textContent = t; e.hidden = !t; }
    // polícia atrás: quem é, e se a sirene já está ligada
    { const e = $('h-blitz'), v = run.viaturas && run.state === 'run' ? perseguido(run) : null; e.hidden = !v; $('hud').classList.toggle('blitz', !!v); if (v) { e.textContent = v.sirene ? v.nome + ' atrás de você: não deixe encostar' : v.nome + ' vem aí'; e.className = v.sirene && ((G.time * 3 | 0) & 1) ? 'b' : ''; } }
    // surface call-outs
    if (car.on && car.surf !== lastSurf && run.state === 'run') { if (lastSurf >= 0 && car.surf < 9) { $('h-surf').textContent = SURFS[car.surf].name; $('h-surf').hidden = false; surfT = 2.2; } lastSurf = car.surf; }
    if (surfT > 0) { surfT -= dt; if (surfT <= 0) $('h-surf').hidden = true; }
    // pace notes
    if (set().notes && run.state !== 'done') {
      const notes = tr.notes;
      while (noteIdx < notes.length && (notes[noteIdx].i1 != null ? Math.min(notes[noteIdx].i + 6, notes[noteIdx].i1) : notes[noteIdx].i) < car.fi) noteIdx++;
      const look = (car.speed * 2.3 + 90) / STEP;
      const a = notes[noteIdx], b = notes[noteIdx + 1];
      const showA = a && a.i - car.fi < look, showB = showA && b && b.i - car.fi < look * 1.6;
      const key = (showA ? noteIdx : -1) + ':' + (showB ? 1 : 0);
      if (key !== noteKey) {
        noteKey = key;
        $('h-notes').innerHTML = (showA ? noteCard(a) : '') + (showB ? noteCard(b, 'nx') : '');
        // each corner is called once: on its own, or as the "into" on the end of the call before it. Ordinary corners stay on the cards only
        if (showA) {
          const quiet = (n) => n.kind === 'turn' && !n.hp && !n.sq && n.sev > 2; // the voice keeps to what can catch you out: ones, twos, hairpins, square corners, crests, water, bridges, the finish
          const keyOf = (n) => n.kind === 'jump' ? 'crest' : n.kind === 'bridge' ? 'bridge' : n.kind === 'water' ? 'water' : n.kind === 'finish' ? 'finish' : (n.dir < 0 ? 'l' : 'r') + (n.hp ? 'hp' : n.sq ? 'sq' : n.sev + (n.long ? 'l' : ''));
          const t = [];
          if (noteIdx > saidTo) { saidTo = noteIdx; if (!quiet(a)) { t.push(keyOf(a)); voiced = noteIdx; } }
          if (showB && b.into && b.kind === 'turn' && noteIdx + 1 > saidTo && !quiet(b)) { if (voiced === noteIdx) t.push('into'); t.push(keyOf(b)); saidTo = voiced = noteIdx + 1; }
          if (t.length) Audio2.call(t);
        }
      }
    } else if (noteKey !== '') { noteKey = ''; $('h-notes').innerHTML = ''; }
    // map
    mapT -= dt;
    if (mapT <= 0 && mapBase) {
      mapT = 0.1; const c = $('h-map').getContext('2d'), inf = mapBase.info;
      const S = $('h-map').width; c.clearRect(0, 0, S, S);
      if (run.W.aberto) minimapaMissao(c, run, S); else {
      c.drawImage(mapBase, 0, 0);
      c.fillStyle = '#ff5a1f'; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(inf.ox + (car.x - inf.m.x0) * inf.sc, inf.oy + (car.y - inf.m.y0) * inf.sc, 3.5, 0, TAU); c.fill(); c.stroke();
      }
    }
    // results after a breath
    if (run.state === 'done' && results && run.doneT > 1.7 && screen === '') { show(run.W.aberto ? 'missao' : 'results', results); if (results.medal) Audio2.medal(results.medal); }
  };
  U.count = (n) => { const e = $('h-count'); e.hidden = false; e.textContent = n === 0 ? 'VAI' : n; e.className = n === 0 ? 'go pop' : 'pop'; void e.offsetWidth; countT = n === 0 ? 0.9 : 1.2; };
  U.split = (run, i) => {
    const best = Save.d.best[run.W.stage.id], e = $('h-delta'), t = run.splitT[i];
    if (best && best.splits && best.splits[i] != null) { const d = t - best.splits[i]; e.textContent = fmtDelta(d); e.className = d <= 0 ? 'good' : 'bad'; }
    else { e.textContent = 'Parcial ' + (i + 1); e.className = 'neu'; }
    e.hidden = false; deltaT = 3.2;
  };
  function fimMissao(run) { // a missão guarda só o melhor tempo, separado do campeonato
    const m = Save.d.missoes = Save.d.missoes || {}, id = run.W.stage.id, antes = m[id] || null, novo = !antes || run.finishT < antes.t;
    if (DEPURA.etapa) return { t: run.finishT, hits: run.hits, antes, novo: false }; // em debug o tempo não é guardado
    if (run.W.stage.correio) { // a medalha é a melhor de todas as vezes, mesmo que o tempo não seja
      const noPrazo = run.ms.noPrazo, medal = medalhaCorreio(noPrazo), q = quemRecebe(run, run.ms.k), melhor = Math.max(medal, antes ? antes.medal || 0 : 0);
      m[id] = novo ? { t: run.finishT, hits: run.hits, medal: melhor } : Object.assign({}, antes, { medal: melhor });
      Save.store();
      return { t: run.finishT, hits: run.hits, antes, novo, medal, noPrazo, recado: q.nome + ': “' + q.fala + '”' + (medal < 3 ? ' Para a medalha de ' + MEDAL_NAMES[medal + 1].toLowerCase() + ', entregue ' + CORREIO.medalhas[medal] + ' cartas no prazo.' : '') };
    }
    if (novo) m[id] = { t: run.finishT, hits: run.hits };
    Save.store(); return { t: run.finishT, hits: run.hits, antes, novo };
  }
  U.finish = (run) => { if (G.attract) return; if (run.W.aberto) { results = fimMissao(run); toast('Chegou'); return; } results = bankRun(run); $('h-notes').innerHTML = ''; noteKey = ''; toast('Chegada'); Audio2.call([results.medal === 3 ? 'done_gold' : results.newBest && results.prev != null ? 'done_best' : results.medal === 2 ? 'done_silver' : results.medal === 1 ? 'done_bronze' : 'done_ok']); };
  function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); toastT = 1.8; }
  U.toast = toast;
  U.quadro = (o) => { quadroAtual = o; G.state = 'paused'; Audio2.silence(); show('quadro', o); };
  U.haptic = (ms) => { if (set().vib && touchMode && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* no haptics */ } } };
  U.loading = (p, t) => { $('l-bar').style.width = Math.round(p * 100) + '%'; $('l-text').textContent = t; };
  U.resize = () => { };
  // girar o celular ou mudar a janela: o mapa da fase aberta se ajusta ao novo tamanho da tela
  window.addEventListener('resize', () => { if (lastStage && lastStage.aberto && G.W && !G.attract && G.W.stage === lastStage) montaMapa(lastStage); });

  // ----- input -----
  let pad = { steer: 0, thr: 0, brk: 0, hb: false, nos: false, on: false }, padPrev = {};
  function pollPad() {
    pad.on = false;
    if (!navigator.getGamepads) return;
    let gp = null; try { for (const g of navigator.getGamepads()) if (g && g.connected) { gp = g; break; } } catch (e) { return; }
    if (!gp) return;
    const dz = (v) => Math.abs(v) < 0.14 ? 0 : (v - sign(v) * 0.14) / 0.86, b = (i) => gp.buttons[i] ? gp.buttons[i].value : 0, pr = (i) => gp.buttons[i] && gp.buttons[i].pressed;
    pad.on = true;
    pad.steer = dz(gp.axes[0] || 0) + (pr(15) ? 1 : 0) - (pr(14) ? 1 : 0);
    pad.thr = Math.max(b(7), pr(0) ? 1 : 0); pad.brk = Math.max(b(6), pr(2) ? 1 : 0); pad.hb = pr(1) || pr(5); pad.nos = !!pr(4);
    const edge = (i) => { const now = pr(i), was = padPrev[i]; padPrev[i] = now; return now && !was; };
    if (edge(9)) { if (G.state === 'race') pause(); else if (G.state === 'paused' && screen !== 'quadro') resume(); } // um aviso só fecha com uma resposta
    if (edge(3) && G.state === 'race') resetCar(G.run, 0);
    if (edge(0) && screen && screen !== 'pause') { const f = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.a ? document.activeElement : $('ui').querySelector('.btn.go'); if (f) f.click(); }
  }
  // joystick flutuante: o ponto onde o dedo encosta é o centro; só o eixo X conta
  function soltaJoy() { joy.id = null; joy.v = 0; $('joy').hidden = true; }
  function moveJoy(x) {
    const d = clamp(x - joy.x, -joy.esq, JOY.raio), f = d / (d < 0 ? joy.esq : JOY.raio), m = Math.abs(f);
    joy.v = m <= JOY.morta ? 0 : sign(f) * (m - JOY.morta) / (1 - JOY.morta); // sai da zona morta a partir de zero, sem degrau
    $('joy').firstElementChild.style.left = (joy.esq + 24 + d) + 'px';
  }
  function pegaJoy(e) {
    const r = $('touch').getBoundingClientRect(), b = $('joy');
    joy.id = e.pointerId; joy.x = e.clientX;
    joy.esq = clamp(e.clientX - r.left - JOY.borda, JOY.minimo, JOY.raio); // perto da borda o curso encolhe, para ainda dar para virar tudo à esquerda
    b.style.left = (e.clientX - r.left - joy.esq - 26) + 'px'; b.style.top = (e.clientY - r.top) + 'px'; b.style.width = (joy.esq + JOY.raio + 52) + 'px';
    b.hidden = false; moveJoy(e.clientX);
  }
  U.readInput = (inp) => {
    const s = set(), auto = s.auto == null ? touchMode : !!s.auto;
    let steer = (keys.right || tb.right ? 1 : 0) - (keys.left || tb.left ? 1 : 0);
    let brk = keys.down || tb.brake ? 1 : 0, thr = keys.up || tb.gas ? 1 : 0, hb = !!(keys.hb || tb.hb);
    if (pad.on) { if (Math.abs(pad.steer) > Math.abs(steer)) steer = clamp(pad.steer, -1, 1); thr = Math.max(thr, pad.thr); brk = Math.max(brk, pad.brk); hb = hb || pad.hb; }
    if (auto && !brk && !hb) thr = 1;
    if (auto && hb) thr = Math.max(thr, 0.6);
    inp.joy = Math.abs(joy.v) > Math.abs(steer); if (inp.joy) steer = joy.v;
    inp.steer = steer; inp.thr = thr; inp.brk = brk; inp.hb = hb; inp.nos = !!(keys.nos || tb.nos || (pad.on && pad.nos));
  };
  const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'hb', ShiftLeft: 'hb', ShiftRight: 'hb', KeyN: 'nos' };
  function bindInput() {
    window.addEventListener('keydown', (e) => {
      if (e.target && e.target.tagName === 'INPUT' && e.code !== 'Escape') return; // digitando o código de um piloto
      const k = KEYMAP[e.code];
      const racing = G.state === 'race';
      if (k && (racing || G.state === 'paused')) { keys[k] = true; e.preventDefault(); if (touchMode && racing) { /* keyboard on a touch laptop: keep pads */ } }
      if (e.repeat) return;
      if (e.code === 'KeyM' && racing) { abreMapa(); return; }
      if (e.code === 'Escape' || e.code === 'KeyP') { if (racing) pause(); else if (G.state === 'paused' && screen === 'pause') resume(); else if (screen && screen !== 'title') { const b = $('ui').querySelector('.back'); if (b) b.click(); } }
      else if (e.code === 'KeyR' && racing) { resetCar(G.run, 0); toast('Carro recolocado'); }
      else if (e.code === 'KeyC' && racing) { set().cam = ({ fixed: 'chase', chase: 'tight', tight: 'fixed' })[set().cam] || 'chase'; Save.store(); applySettings(); toast(({ chase: 'Câmera suave', tight: 'Câmera colada', fixed: 'Câmera fixa' })[set().cam]); }
      Audio2.init();
    });
    window.addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in tb) tb[k] = 0; soltaJoy(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'race') pause(); Audio2.suspend(true); } else Audio2.suspend(false); });
    $('ui').addEventListener('click', (e) => { const el = e.target.closest('[data-a]'); if (el && !el.disabled) act(el.dataset.a, el.dataset.v, el); });
    $('h-map').addEventListener('click', () => { Audio2.init(); abreMapa(); });
    $('h-pause').addEventListener('click', () => { Audio2.init(); pause(); });
    $('h-reset').addEventListener('click', () => { if (G.state === 'race') { resetCar(G.run, 0); toast('Carro recolocado'); } });
    const setTouch = () => { if (!touchMode) { touchMode = true; applySettings(); } };
    window.addEventListener('touchstart', setTouch, { passive: true });
    if (window.matchMedia && matchMedia('(pointer:coarse)').matches) touchMode = true;
    { const el = $('t-joy');
      el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // sem rolagem, zoom, seleção nem o gesto de voltar da borda
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); Audio2.init(); if (joy.id !== null || G.state !== 'race') return; try { el.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } pegaJoy(e); });
      el.addEventListener('pointermove', (e) => { if (e.pointerId === joy.id) { e.preventDefault(); moveJoy(e.clientX); } });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, (e) => { if (e.pointerId === joy.id) soltaJoy(); });
    }
    // steering pad: one thumb can slide between the two arrows
    const steerIds = {};
    const steerAt = (x) => { const l = $('t-left').getBoundingClientRect(), r = $('t-right').getBoundingClientRect(); const mid = (l.right + r.left) / 2; return x < mid ? 'left' : 'right'; };
    const refreshSteer = () => { tb.left = tb.right = 0; for (const id in steerIds) tb[steerIds[id]] = 1; $('t-left').classList.toggle('on', !!tb.left); $('t-right').classList.toggle('on', !!tb.right); };
    for (const id of ['t-left', 't-right']) {
      const el = $(id);
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); Audio2.init(); try { el.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } steerIds[e.pointerId] = steerAt(e.clientX); refreshSteer(); });
      el.addEventListener('pointermove', (e) => { if (steerIds[e.pointerId]) { steerIds[e.pointerId] = steerAt(e.clientX); refreshSteer(); } });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, (e) => { delete steerIds[e.pointerId]; refreshSteer(); });
    }
    for (const [id, k] of [['t-brake', 'brake'], ['t-gas', 'gas'], ['t-hb', 'hb'], ['t-nos', 'nos']]) {
      const el = $(id);
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); Audio2.init(); try { el.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } tb[k] = 1; el.classList.add('on'); });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => { tb[k] = 0; el.classList.remove('on'); });
    }
    $('stage').addEventListener('contextmenu', (e) => e.preventDefault());
  }
  U.boot = () => {
    Save.load();
    bindInput();
    applySettings();
    show('title');
    Save.initCloud(() => { applySettings(); if (screen === 'title') show('title'); else toast('Progresso carregado da sua conta'); });
    // modo debug, aberto pelo admin: index.html?depura=2 (etapa) ou ?depura=posto. Só vale rodando local
    const dep = new URLSearchParams(location.search).get('depura'), local = /^(localhost|127\.0\.0\.1|)$/.test(location.hostname);
    if (dep && local) {
      const mi = STAGE_BY_ID[new URLSearchParams(location.search).get('fase')] || STAGE_BY_ID.br3, alvoPosto = GEO.br3.postoAntes + 1;
      DEPURA.posto = dep === 'posto'; DEPURA.etapa = DEPURA.posto ? alvoPosto : clamp(+dep || 1, 1, GEO[mi.id].objetivos.length);
      Save.d.seen.help = 1; startStage(mi.id); return;
    }
    const ns = firstStage(); // o fundo do título é sempre a primeira fase
    loadStage(ns.id, 'kestrel', 0, { attract: true, quiet: true }).then(() => { G.W.bakedAll = true; if (VIDA[ns.id]) { placeCar(G.W, G.run.car, fiDe(G.W.track, VIDA[ns.id].titulo)); updateCam(G.run, 0.016, true); } }); // o fundo começa no trecho mais florido
  };
  U.show = show; U.startStage = startStage; U.isTouch = () => touchMode; U.setTouch = (v) => { touchMode = v; applySettings(); };
  return U;
})();

