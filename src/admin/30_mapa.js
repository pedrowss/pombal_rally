// ==== admin/30_mapa.js ====
// Aba "Mapa": o bairro inteiro (o mesmo recorte da fase aberta), para navegar e deixar marcações.
// Cada marcação guarda o ponto exato e um texto. "Copiar marcações" monta o texto que vai para o
// chat, com o identificador `mapa:M<n>`, as coordenadas, a rua e o que o jogo tem naquele ponto.
// As posições estão em metros a partir da largada da fase (x para leste, y para norte), que é
// como os arquivos 21_geo_*.js guardam tudo.
(() => {
  const el = Admin.el, FASE = 'br3', CHAVE = 'rally.admin.marcas.v1';
  const CASA = /^br_(casa|sobrado|galpao|puxadinho|cobertura)/, VERDE = /pine|palm|poplar|oak|bush|hedge|cypress|olive/;
  const KY = 111320;

  // ---- armazém das marcações ----
  const M = { n: 0, itens: [] };
  try { const o = JSON.parse(localStorage.getItem(CHAVE) || 'null'); if (o && Array.isArray(o.itens)) { M.n = o.n || 0; M.itens = o.itens; } } catch (e) { /* começa vazio */ }
  const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(M)); } catch (e) { /* vale só nesta visita */ } };

  function montar(painel) {
    const def = GEO[FASE];
    if (!def) { painel.append(el('div', { class: 'vazio' }, el('h2', { text: 'Mapa não encontrado' }), 'Rode python3 -I tools/osm2fase.py para gerar a fase ' + FASE + '.')); return; }
    const kx = KY * Math.cos(def.origem[0] * Math.PI / 180);
    const latlon = (x, y) => [def.origem[0] + y / KY, def.origem[1] + x / kx];
    // limites e índice das ruas
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const segs = [];
    for (const r of def.ruas) for (let i = 0; i < r.pts.length; i++) {
      const p = r.pts[i]; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
      if (i) segs.push({ ax: r.pts[i - 1][0], ay: r.pts[i - 1][1], bx: p[0], by: p[1], hw: r.larg / 2, nome: r.nome || '' });
    }
    const ruaPerto = (x, y) => {
      let m = null;
      for (const s of segs) {
        const dx = s.bx - s.ax, dy = s.by - s.ay, l2 = dx * dx + dy * dy || 1; let t = ((x - s.ax) * dx + (y - s.ay) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const d = Math.hypot(x - s.ax - dx * t, y - s.ay - dy * t) - s.hw;
        if (!m || d < m.d) m = { d, nome: s.nome };
      }
      return m;
    };
    // trajetos das fases de corrida e a missão, trazidos para a origem deste mapa
    const trajetos = [];
    for (const id in GEO) {
      const g = GEO[id], ox = (g.origem[1] - def.origem[1]) * kx, oy = (g.origem[0] - def.origem[0]) * KY;
      trajetos.push({ id, aberto: id === FASE, pts: g.rota.map(p => [p[0] + ox, p[1] + oy]) });
    }

    // ---- tela ----
    const cv = el('canvas', { class: 'mapa-tela' }), ctx = cv.getContext('2d');
    const pe = el('div', { class: 'mapa-pe' }), lista = el('div', { class: 'mapa-lista' }), conta = el('span', { class: 'contagem' });
    const cam = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, s: 0.2 };   // centro em metros e pixels por metro
    const opc = { trajetos: true, cenario: true };
    let sel = null, mundo = null, W = 0, H = 0, pedido = 0;
    const tx = (x) => (x - cam.cx) * cam.s + W / 2, ty = (y) => (cam.cy - y) * cam.s + H / 2;      // metros -> tela
    const mx = (px) => (px - W / 2) / cam.s + cam.cx, my = (py) => cam.cy - (py - H / 2) / cam.s;  // tela -> metros
    const verTudo = () => { cam.cx = (x0 + x1) / 2; cam.cy = (y0 + y1) / 2; cam.s = Math.min(W / (x1 - x0 + 200), H / (y1 - y0 + 200)); pintar(); };
    const zoom = (f, px, py) => {
      const ax = mx(px), ay = my(py);
      cam.s = Math.max(0.05, Math.min(12, cam.s * f));
      cam.cx = ax - (px - W / 2) / cam.s; cam.cy = ay + (py - H / 2) / cam.s; pintar();
    };
    const pintar = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; desenhar(); }); };
    const ajustar = () => {
      const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
      if (!r.width) return;
      const primeira = !W; W = r.width; H = r.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d);
      if (primeira) verTudo(); else pintar();
    };

    // ---- o cenário que o jogo põe em cima do mapa (casas, carros parados, árvores) ----
    // o mundo do jogo usa unidades (6 por metro) com y para baixo; aqui volta tudo para metros
    const doMundo = (wx, wy) => { const g = mundo.geo, c = Math.cos(-g.rot), s = Math.sin(-g.rot), ux = wx * c - wy * s, uy = wx * s + wy * c; return [ux / g.upm + def.rota[0][0], -uy / g.upm + def.rota[0][1]]; };
    const paraMundo = (x, y) => { const p = mundo.geo.xf([x, y]); return p; };
    const objetosEm = (ax, ay, bx, by, f) => {
      const a = paraMundo(ax, ay), b = paraMundo(bx, by), GC = mundo.GC;
      const gx0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - 60 - mundo.gx0) / GC)), gx1 = Math.min(mundo.ggw - 1, Math.floor((Math.max(a[0], b[0]) + 60 - mundo.gx0) / GC));
      const gy0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - 60 - mundo.gy0) / GC)), gy1 = Math.min(mundo.ggh - 1, Math.floor((Math.max(a[1], b[1]) + 60 - mundo.gy0) / GC));
      for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) { const c = gy * mundo.ggw + gx; for (let j = mundo.gstart[c]; j < mundo.gstart[c + 1]; j++) { const o = mundo.gitems[j]; if (mundo.om[o] >= 0) f(o); } }
    };
    // o objeto do jogo que está debaixo de um ponto (em metros), se houver
    const objetoEm = (x, y) => {
      if (!mundo) return null;
      const p = paraMundo(x, y); let achado = null;
      objetosEm(x, y, x, y, (o) => {
        const dx = p[0] - mundo.ox[o], dy = p[1] - mundo.oy[o], fl = mundo.ofl[o];
        let dentro;
        if (fl & OB_BOX) { const c = Math.cos(mundo.orot[o]), s = Math.sin(mundo.orot[o]); dentro = Math.abs(dx * c + dy * s) <= mundo.ohx[o] && Math.abs(-dx * s + dy * c) <= mundo.ohy[o]; }
        else dentro = dx * dx + dy * dy <= Math.max(mundo.or[o], 4) ** 2;
        if (dentro) achado = mundo.models[mundo.om[o]].name;
      });
      return achado;
    };

    function desenhar() {
      const d = window.devicePixelRatio || 1, s = cam.s;
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.fillStyle = '#56894a'; ctx.fillRect(0, 0, W, H);
      ctx.lineJoin = ctx.lineCap = 'round';
      const poli = (pts) => { ctx.beginPath(); pts.forEach((p, i) => { if (i) ctx.lineTo(tx(p[0]), ty(p[1])); else ctx.moveTo(tx(p[0]), ty(p[1])); }); };
      const linha = (o, cor, larg) => { ctx.strokeStyle = cor; ctx.lineWidth = larg; poli(o.pts); ctx.stroke(); };
      // áreas: praça, estacionamento, campo e quadra
      for (const a of def.areas) {
        ctx.fillStyle = a.tipo === 'praca' || a.tipo === 'gramado' ? '#6fa856' : a.tipo === 'estac' ? '#5a5c64' : a.tipo === 'campo' ? '#c2a878' : '#b65a48';
        if (a.pts) { poli(a.pts); ctx.closePath(); ctx.fill(); }
        else { ctx.save(); ctx.translate(tx(a.c[0]), ty(a.c[1])); ctx.rotate(-a.ang * Math.PI / 180); ctx.fillRect(-a.m[0] * s, -a.m[1] * s, a.m[0] * 2 * s, a.m[1] * 2 * s); ctx.restore(); }
      }
      for (const a of def.agua || []) linha(a, '#4c7a9a', Math.max(1.5, a.larg * s));
      for (const t of def.trilhos || []) { linha(t, '#6b6258', Math.max(2, 5 * s)); ctx.setLineDash([4, 4]); linha(t, '#d8d4c8', 1); ctx.setLineDash([]); }
      // ruas: calçada, depois o asfalto; as pontes por cima
      if (s > 0.6) for (const r of def.ruas) if (!r.ped) linha(r, '#a8a499', (r.larg + 2.4) * s);
      for (const pt of [0, 1]) for (const r of def.ruas) if (!!r.ponte === !!pt) {
        if (pt) linha(r, '#d8d4c8', (r.larg + 1.2) * s + 1);
        linha(r, r.ped ? '#b3afa4' : r.larg >= 11 ? '#5a5d68' : '#4a4c54', Math.max(r.larg >= 9 ? 1.6 : 0.8, r.larg * s));
      }
      // cenário do jogo: só de perto, para não desenhar dezenas de milhares de objetos
      if (opc.cenario && mundo && s >= 1.1) {
        objetosEm(mx(0), my(0), mx(W), my(H), (o) => {
          const nome = mundo.models[mundo.om[o]].name, fl = mundo.ofl[o], p = doMundo(mundo.ox[o], mundo.oy[o]), px = tx(p[0]), py = ty(p[1]), k = s / mundo.geo.upm;
          const casa = CASA.test(nome);
          ctx.fillStyle = casa ? '#d8a45c' : /^parked/.test(nome) ? '#5f8fd8' : VERDE.test(nome) ? '#2f6e34' : /^p\d/.test(nome) ? '#f2f0ea' : '#9aa0ab'; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1;
          if (fl & OB_BOX) { ctx.save(); ctx.translate(px, py); ctx.rotate(mundo.orot[o] - mundo.geo.rot); ctx.fillRect(-mundo.ohx[o] * k, -mundo.ohy[o] * k, mundo.ohx[o] * 2 * k, mundo.ohy[o] * 2 * k); ctx.strokeRect(-mundo.ohx[o] * k, -mundo.ohy[o] * k, mundo.ohx[o] * 2 * k, mundo.ohy[o] * 2 * k); ctx.restore(); }
          else { ctx.beginPath(); ctx.arc(px, py, Math.max(1.5, Math.max(mundo.or[o], 2) * k), 0, 7); ctx.fill(); }
        });
      }
      // prédios do mapa, com o nome
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const b of def.predios || []) {
        ctx.fillStyle = b.tipo === 'upa' ? '#2f6fb8' : b.tipo === 'samba' ? '#2f8a4c' : b.tipo === 'arquibancada' ? '#c22a2a' : b.tipo === 'mall' ? '#cfd3d6' : b.tipo === 'mercado' ? '#d9a03a' : b.tipo === 'escola' ? '#c8642e' : b.tipo === 'hospital' ? '#cfd8dc' : '#9c9a94'; ctx.strokeStyle = '#3a3d46'; ctx.lineWidth = 1;
        poli(b.pts); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (b.nome && s > 0.35) { let cx = 0, cy = 0; for (const p of b.pts) { cx += p[0]; cy += p[1]; } ctx.font = '600 11px system-ui,sans-serif'; ctx.fillStyle = '#14161a'; ctx.fillText(b.nome, tx(cx / b.pts.length), ty(cy / b.pts.length)); }
      }
      // trajetos
      if (opc.trajetos) for (const t of trajetos) {
        if (t.aberto) { // objetivos em ordem e o posto da Federal
          def.objetivos.forEach((o, i) => { const px = tx(o.p[0]), py = ty(o.p[1]); ctx.fillStyle = '#ff5a5a'; ctx.strokeStyle = '#14161a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 6, 0, 7); ctx.fill(); ctx.stroke(); if (s > 0.3) { ctx.font = '600 11px system-ui,sans-serif'; ctx.lineWidth = 3; ctx.strokeText((i + 1) + '. ' + o.nome, px, py - 13); ctx.fillStyle = '#fff'; ctx.fillText((i + 1) + '. ' + o.nome, px, py - 13); } });
          const px = tx(def.posto[0]), py = ty(def.posto[1]); ctx.fillStyle = '#f2c230'; ctx.strokeStyle = '#14161a'; ctx.lineWidth = 2; ctx.fillRect(px - 5, py - 5, 10, 10); ctx.strokeRect(px - 5, py - 5, 10, 10); if (s > 0.3) { ctx.lineWidth = 3; ctx.strokeText('Posto da Federal', px, py + 14); ctx.fillStyle = '#fff'; ctx.fillText('Posto da Federal', px, py + 14); }
          const a = t.pts[0]; ctx.fillStyle = '#46d98a'; ctx.strokeStyle = '#14161a'; ctx.beginPath(); ctx.arc(tx(a[0]), ty(a[1]), 6, 0, 7); ctx.fill(); ctx.stroke(); if (s > 0.3) { ctx.lineWidth = 3; ctx.strokeText('Largada da missão', tx(a[0]), ty(a[1]) - 13); ctx.fillStyle = '#fff'; ctx.fillText('Largada da missão', tx(a[0]), ty(a[1]) - 13); }
          continue;
        }
        if (!t.aberto) { ctx.setLineDash([8, 6]); linha(t, t.id === 'br1' ? '#46d98a' : '#5fc8ff', 2.5); ctx.setLineDash([]); }
        const a = t.pts[0], b = t.pts[t.pts.length - 1];
        for (const [p, cor, txt] of [[a, '#46d98a', t.aberto ? 'Largada da missão' : 'Largada ' + t.id], [b, '#ff5a5a', t.aberto ? 'Destino da missão' : 'Chegada ' + t.id]]) {
          ctx.fillStyle = cor; ctx.strokeStyle = '#14161a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tx(p[0]), ty(p[1]), 6, 0, 7); ctx.fill(); ctx.stroke();
          if (s > 0.3) { ctx.font = '600 11px system-ui,sans-serif'; ctx.lineWidth = 3; ctx.strokeText(txt, tx(p[0]), ty(p[1]) - 13); ctx.fillStyle = '#fff'; ctx.fillText(txt, tx(p[0]), ty(p[1]) - 13); }
        }
      }
      // nomes das ruas, ao longo do trecho mais comprido de cada pedaço, sem repetir o mesmo nome por perto
      if (s > 0.45) {
        const postos = []; ctx.font = (s > 1.5 ? 12 : 11) + 'px system-ui,sans-serif';
        for (const r of def.ruas) {
          if (!r.nome) continue;
          let m = null; for (let i = 1; i < r.pts.length; i++) { const L = Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]); if (!m || L > m.L) m = { L, i }; }
          const a = r.pts[m.i - 1], b = r.pts[m.i], px = tx((a[0] + b[0]) / 2), py = ty((a[1] + b[1]) / 2);
          if (px < -60 || px > W + 60 || py < -20 || py > H + 20 || m.L * s < ctx.measureText(r.nome).width + 8) continue;
          if (postos.some(q => q[2] === r.nome && Math.hypot(q[0] - px, q[1] - py) < 320) || postos.some(q => Math.hypot(q[0] - px, q[1] - py) < 26)) continue;
          postos.push([px, py, r.nome]);
          let ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI;
          ctx.save(); ctx.translate(px, py); ctx.rotate(ang); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,22,26,.85)'; ctx.strokeText(r.nome, 0, 0); ctx.fillStyle = '#f3f0e6'; ctx.fillText(r.nome, 0, 0); ctx.restore();
        }
      }
      // marcações
      for (const m of M.itens) {
        const px = tx(m.x), py = ty(m.y), on = m.id === sel;
        ctx.fillStyle = on ? '#fff' : '#f2b33d'; ctx.strokeStyle = '#14161a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 8, py - 17); ctx.arc(px, py - 20, 9, Math.PI * 0.85, Math.PI * 0.15); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#14161a'; ctx.font = '700 10px system-ui,sans-serif'; ctx.fillText(m.id.slice(1), px, py - 20);
      }
      // escala
      const alvo = 110 / s, passo = [5, 10, 20, 50, 100, 200, 500, 1000].find(v => v >= alvo) || 1000;
      ctx.fillStyle = 'rgba(16,18,22,.8)'; ctx.fillRect(12, H - 30, passo * s + 16, 20);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(20, H - 16); ctx.lineTo(20 + passo * s, H - 16); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '11px system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.fillText(passo + ' m', 24, H - 23);
    }

    // ---- marcações ----
    const descreve = (m) => {
      const ll = latlon(m.x, m.y);
      return 'x ' + m.x.toFixed(1) + ', y ' + m.y.toFixed(1) + ' · ' + ll[0].toFixed(6) + ', ' + ll[1].toFixed(6) + ' · ' + (m.rua ? m.rua : 'rua sem nome') + (m.dist <= 0 ? ' (no asfalto)' : ' (a ' + Math.round(m.dist) + ' m)') + (m.obj ? ' · em cima de `' + m.obj + '`' : '');
    };
    const textoChat = (itens) => 'Marcações do mapa do Pombal Rally (fase ' + FASE + '; metros a partir da largada, x leste, y norte):\n' +
      itens.map(m => '`mapa:' + m.id + '` — ' + descreve(m) + ' — ' + (m.texto.trim().replace(/\s*\n\s*/g, ' / ') || '(sem texto)')).join('\n');
    const criar = (x, y) => {
      const r = ruaPerto(x, y), m = { id: 'M' + (++M.n), x: +x.toFixed(1), y: +y.toFixed(1), rua: r.nome, dist: +r.d.toFixed(1), obj: objetoEm(x, y), texto: '', copiado: false };
      M.itens.push(m); sel = m.id; salvar(); listar(true); pintar();
    };
    const irPara = (m) => { cam.cx = m.x; cam.cy = m.y; if (cam.s < 1.2) cam.s = 1.6; sel = m.id; listar(); pintar(); };
    function listar(focar) {
      lista.textContent = '';
      const pend = M.itens.filter(m => !m.copiado).length;
      conta.textContent = M.itens.length ? M.itens.length + (M.itens.length === 1 ? ' marcação, ' : ' marcações, ') + pend + ' por copiar' : '';
      if (!M.itens.length) lista.append(el('p', { class: 'mapa-dica', text: 'Clique num ponto do mapa para marcar. Escreva o que quer ali (uma casa específica, um obstáculo, uma informação) e use "Copiar marcações" para colar no chat.' }));
      for (const m of M.itens.slice().reverse()) {
        const ta = el('textarea', { rows: 3, placeholder: 'O que há ou o que você quer neste ponto?', oninput: () => { m.texto = ta.value; m.copiado = false; salvar(); st.textContent = 'por copiar'; st.className = 'mapa-st'; } });
        ta.value = m.texto;
        const st = el('span', { class: 'mapa-st' + (m.copiado ? ' ok' : ''), text: m.copiado ? 'copiada' : 'por copiar' });
        const item = el('div', { class: 'mapa-item' + (m.id === sel ? ' on' : '') },
          el('div', { class: 'mapa-cab' }, el('button', { class: 'mapa-id', title: 'Ir para a marcação', onclick: () => irPara(m) }, 'mapa:' + m.id), st,
            el('button', { class: 'mapa-x', title: 'Apagar esta marcação', onclick: () => { M.itens = M.itens.filter(q => q !== m); if (sel === m.id) sel = null; salvar(); listar(); pintar(); } }, 'Apagar')),
          el('div', { class: 'mapa-onde', text: descreve(m).replace(/`/g, '') }), ta);
        lista.append(item);
        if (focar && m.id === sel) setTimeout(() => ta.focus(), 0);
        else if (m.id === sel && !focar) item.scrollIntoView({ block: 'nearest' });
      }
    }
    const copiar = async (todas) => {
      const itens = M.itens.filter(m => todas || !m.copiado);
      if (!itens.length) { Admin.aviso(M.itens.length ? 'Nada novo para copiar' : 'Nenhuma marcação ainda'); return; }
      if (await Admin.copiar(textoChat(itens))) { for (const m of itens) m.copiado = true; salvar(); listar(); Admin.aviso(itens.length + (itens.length === 1 ? ' marcação copiada' : ' marcações copiadas') + '. Cole no chat.'); }
      else Admin.aviso('Não consegui copiar. Tente de novo.');
    };

    // ---- mouse: arrastar anda, rodinha aproxima, clique marca ----
    let arr = null;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', (e) => { const p = pos(e); arr = { x: p[0], y: p[1], cx: cam.cx, cy: cam.cy, moveu: false }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => {
      const p = pos(e);
      if (arr) {
        if (Math.hypot(p[0] - arr.x, p[1] - arr.y) > 4) arr.moveu = true;
        if (arr.moveu) { cam.cx = arr.cx - (p[0] - arr.x) / cam.s; cam.cy = arr.cy + (p[1] - arr.y) / cam.s; pintar(); }
        return;
      }
      const x = mx(p[0]), y = my(p[1]), r = ruaPerto(x, y), o = objetoEm(x, y);
      pe.textContent = 'x ' + x.toFixed(0) + ' m, y ' + y.toFixed(0) + ' m · ' + (r.d <= 0 ? (r.nome || 'rua sem nome') : 'fora da rua; a mais próxima é ' + (r.nome || 'sem nome') + ', a ' + Math.round(r.d) + ' m') + (o ? ' · ' + o : '');
    });
    cv.addEventListener('pointerup', (e) => {
      if (!arr) return; const a = arr; arr = null;
      if (a.moveu) return;
      const p = pos(e), perto = M.itens.find(m => Math.hypot(tx(m.x) - p[0], ty(m.y) - 20 - p[1]) < 13 || Math.hypot(tx(m.x) - p[0], ty(m.y) - p[1]) < 7);
      if (perto) { sel = perto.id; listar(); pintar(); } else criar(mx(p[0]), my(p[1]));
    });
    cv.addEventListener('pointercancel', () => { arr = null; });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); const p = pos(e); zoom(Math.exp(-e.deltaY * 0.0015), p[0], p[1]); }, { passive: false });

    const caixa = (rot, chave) => { const i = el('input', { type: 'checkbox', onchange: () => { opc[chave] = i.checked; pintar(); } }); i.checked = opc[chave]; return el('label', null, i, rot); };
    painel.append(el('div', { class: 'mapa' },
      el('div', { class: 'mapa-esq' },
        el('div', { class: 'filtros' },
          el('button', { class: 'mapa-bt', onclick: () => zoom(1.5, W / 2, H / 2), title: 'Aproximar' }, '+'), el('button', { class: 'mapa-bt', onclick: () => zoom(1 / 1.5, W / 2, H / 2), title: 'Afastar' }, '−'),
          el('button', { class: 'mapa-bt', onclick: verTudo }, 'Ver tudo'), caixa('Trajetos das fases', 'trajetos'), caixa('Cenário do jogo (de perto)', 'cenario'), conta),
        el('div', { class: 'mapa-area' }, cv), pe),
      el('aside', { class: 'mapa-dir' },
        // modo debug: abre o jogo já numa etapa da missão, para não ter de jogar as anteriores
        el('div', { class: 'mapa-debug' }, el('b', { text: 'Testar a fase (debug)' }), el('span', { text: 'Abre o jogo em outra aba, já na etapa escolhida. O tempo não é guardado.' }),
          el('div', { class: 'mapa-debug-bts' },
            def.objetivos.map((o, i) => [
              i === def.postoAntes ? el('button', { class: 'mapa-bt', title: 'Começa a 70 m da cancela, na etapa ' + (i + 1), onclick: () => window.open('index.html?depura=posto', 'pombal-debug') }, 'Antes do posto') : null,
              el('button', { class: 'mapa-bt', title: i ? 'Começa em ' + def.objetivos[i - 1].nome : 'Começa na largada', onclick: () => window.open('index.html?depura=' + (i + 1), 'pombal-debug') }, 'Etapa ' + (i + 1) + ' · até ' + o.nome)]))),
        el('div', { class: 'mapa-acoes' }, el('button', { class: 'mapa-bt forte', onclick: () => copiar(false) }, 'Copiar marcações'), el('button', { class: 'mapa-bt', onclick: () => copiar(true), title: 'Copia todas, inclusive as já copiadas' }, 'Copiar todas')),
        lista)));
    pe.textContent = 'Arraste para andar, use a rodinha para aproximar e clique para marcar.';
    new ResizeObserver(ajustar).observe(cv); ajustar(); listar();
    // o mundo do jogo leva um segundo para montar: entra depois, sem travar a abertura da aba
    setTimeout(() => { try { mundo = buildWorld(STAGE_BY_ID[FASE]); pintar(); } catch (e) { console.error(e); Admin.aviso('O cenário do jogo não carregou; o mapa funciona sem ele.'); } }, 60);
  }
  Admin.registrarAba({ id: 'mapa', titulo: 'Mapa', montar });
})();
