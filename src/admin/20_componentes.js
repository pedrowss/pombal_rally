// ==== admin/20_componentes.js ====
// Aba "Componentes": um cartão para cada modelo, carro, superfície e tema do jogo.
// Tudo é descoberto em tempo de execução (MODEL_DEFS, CARS, SURFS, COUNTRIES), então o que for
// acrescentado ao jogo aparece aqui sem mexer neste arquivo.
// O identificador de cada componente é <família>:<nome do código>, por exemplo modelo:cabin_red.
Admin.registrarAba({
  id: 'componentes', titulo: 'Componentes',
  montar(raiz) {
    const el = Admin.el, C = Admin.coment;
    const tem = (n) => { try { return eval('typeof ' + n) !== 'undefined'; } catch (e) { return false; } };
    const MOD = tem('MODEL_DEFS') ? MODEL_DEFS : {}, CARROS = tem('CARS') ? CARS : [], SUP = tem('SURFS') ? SURFS : [], PAISES = tem('COUNTRIES') ? COUNTRIES : [];
    const VIAS = tem('ROADS') ? ROADS : {};
    const FAM = { modelo: 'Modelos', carro: 'Carros', superficie: 'Superfícies', tema: 'Temas' };
    const E = { fam: 'todos', pais: '', busca: '', noite: false, girar: true, fundo: '#5a9a48' };
    const FUNDOS = [['#5a9a48', 'Grama'], ['#3d4047', 'Asfalto'], ['#d1b25a', 'Terra clara'], ['#e8eef4', 'Neve'], ['#23272f', 'Escuro']];
    const hex6 = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
    const num = (v) => (typeof v === 'number' ? String(Math.round(v * 100) / 100).replace('.', ',') : String(v));

    // ---- em que países cada modelo aparece: procura o nome em todas as listas do tema ----
    const usoModelo = {}, listasTema = {};
    const juntar = (v, saida) => {
      if (typeof v === 'string') { if (MOD[v]) saida.add(v); }
      else if (Array.isArray(v)) v.forEach(x => juntar(x, saida));
      else if (v && typeof v === 'object') for (const k in v) juntar(v[k], saida);
    };
    for (const p of PAISES) {
      const listas = [];
      for (const k in (p.theme || {})) { const s = new Set(); juntar(p.theme[k], s); if (s.size) listas.push({ nome: k, modelos: [...s] }); }
      listasTema[p.id] = listas;
      for (const l of listas) for (const n of l.modelos) (usoModelo[n] || (usoModelo[n] = new Set())).add(p.id);
    }
    const nomePais = (id) => { const p = PAISES.find(x => x.id === id); return p ? p.name : id; };
    const paletas = (th) => {
      const r = [], cor = (a) => Array.isArray(a) && a.length && a.every(x => typeof x === 'number' && x > 0xfff);
      for (const k in th) {
        if (cor(th[k])) r.push([k, th[k]]);
        else if (k === 'road') for (const s in th.road) if (th.road[s] && cor(th.road[s].c)) r.push(['road.' + s, th.road[s].c]);
      }
      return r;
    };
    const coresSuperficie = (key) => {
      if (VIAS[key] && VIAS[key].c) return VIAS[key].c;
      for (const p of PAISES) if (p.theme && p.theme.road && p.theme.road[key]) return p.theme.road[key].c;
      const t0 = PAISES[0] && PAISES[0].theme;
      if (key === 'water' && t0) return t0.water;
      if (key === 'rough' && t0) return t0.ground;
      return [0x6a6a6a, 0x7a7a7a];
    };
    const usoSuperficie = (key) => PAISES.filter(p => p.surf === key || (p.theme && p.theme.road && p.theme.road[key]) || (p.stages || []).some(s => typeof s.script === 'string' && (' ' + s.script + ' ').includes(' t' + key + ' '))).map(p => p.id);

    // ---- a lista de componentes ----
    const itens = [];
    for (const n of Object.keys(MOD)) itens.push({ fam: 'modelo', nome: n, id: 'modelo:' + n, def: MOD[n], paises: [...(usoModelo[n] || [])] });
    for (const c of CARROS) itens.push({ fam: 'carro', nome: c.id, id: 'carro:' + c.id, carro: c, pintura: 0, paises: [], titulo: c.name });
    for (const s of SUP) itens.push({ fam: 'superficie', nome: s.key, id: 'superficie:' + s.key, sup: s, paises: usoSuperficie(s.key), titulo: s.name });
    for (const p of PAISES) itens.push({ fam: 'tema', nome: p.id, id: 'tema:' + p.id, pais: p, paises: [p.id], titulo: p.name + ' · ' + p.rally });
    const porId = {}; for (const it of itens) porId[it.id] = it;

    // ---- desenho das prévias ----
    function caixaModelo(m) {
      const b = m.bake, s = b.shadow || { ax: 0, ay: 0, cw: 0, ch: 0 };
      const L = Math.max(b.ax, s.ax), T = Math.max(b.ay, s.ay), R = Math.max(b.cw - b.ax, s.cw - s.ax), B = Math.max(b.ch - b.ay, s.ch - s.ay);
      return { w: L + R, h: T + B, ax: L, ay: T };
    }
    const escala = (w, h, bw, bh, max) => { const z = Math.min(bw / w, bh / h); return z >= 1 ? Math.max(1, Math.min(max, Math.floor(z))) : z; };
    const ajustar = (cv, w, h, z) => { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } cv.style.width = Math.round(w * z) + 'px'; cv.style.height = Math.round(h * z) + 'px'; };
    // cada função devolve true quando desenhou; bw/bh é a caixa disponível em pixels de tela
    function desenhar(it, cv, ang, bw, bh, zmax) {
      const ctx = cv.getContext('2d');
      if (it.fam === 'modelo') {
        const m = it.m; if (!m || !m.bake) return false;
        const c = caixaModelo(m);
        ajustar(cv, c.w, c.h, escala(c.w, c.h, bw, bh, zmax));
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.w, c.h); ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.3; drawBakedShadow(ctx, m, c.ax, c.ay, ang); ctx.globalAlpha = 1;
        drawBaked(ctx, m, c.ax, c.ay, ang);
        return true;
      }
      if (it.fam === 'carro') {
        const m = carModel(it.carro.id, it.pintura), W = 60, H = 40;
        ajustar(cv, W, H, escala(W, H, bw, bh, zmax));
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.3; drawStackShadowLive(ctx, m, 30, 27, ang); ctx.globalAlpha = 1;
        drawStackLive(ctx, m, 30, 27, ang);
        return true;
      }
      if (it.fam === 'superficie' || it.fam === 'tema') {
        const W = 64, H = 40;
        ajustar(cv, W, H, escala(W, H, bw, bh, zmax));
        const img = ctx.createImageData(W, H), d = img.data;
        const rnd = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
        let chao, via, agua = null;
        if (it.fam === 'superficie') { chao = coresSuperficie(it.sup.key); via = null; }
        else { const th = it.pais.theme; chao = th.ground; via = coresSuperficie(it.pais.surf); agua = th.water; const rp = th.road && th.road[it.pais.surf]; if (rp) via = rp.c; }
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          let pal = chao;
          if (via && Math.abs(x - 32 - Math.sin(y / 9) * 5) < 7) pal = via;
          else if (agua && it.pais.theme.lake < 1 && (x - 54) * (x - 54) + (y - 30) * (y - 30) * 2 < 60) pal = agua;
          else if (it.fam === 'tema' && it.pais.theme.ground2 && rnd(x >> 3, y >> 3, 5) > 0.6) pal = it.pais.theme.ground2;
          const c = pal[Math.floor(rnd(x, y, 1) * pal.length)] || 0, p = (y * W + x) * 4;
          d[p] = c >> 16 & 255; d[p + 1] = c >> 8 & 255; d[p + 2] = c & 255; d[p + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        return true;
      }
      return false;
    }
    // os modelos são montados aos poucos, conforme os cartões aparecem na tela
    const fila = [];
    function preparar(it) {
      if (it.fam !== 'modelo' || it.pronto || it.erro) return;
      try { const m = getModel(it.nome, E.noite && !!it.def.night); bakeModel(m, m.Nang); it.m = m; it.pronto = true; }
      catch (e) { it.erro = String(e && e.message || e); console.error('modelo ' + it.nome, e); }
      if (it.aoPreparar) it.aoPreparar();
    }
    const pedir = (it) => { if (it.fam === 'modelo' && !it.pronto && !it.erro && !fila.includes(it)) fila.push(it); };

    // ---- textos de cada família ----
    function dados(it, curto) {
      const r = [];
      if (it.fam === 'modelo') {
        const d = it.def, m = it.m;
        if (m) r.push(['Tamanho', (m.sw - 2) + ' × ' + (m.sh - 2) + ' × ' + m.n + (curto ? '' : ' voxels (largura × profundidade × altura)')]);
        r.push(['Colisão', Array.isArray(d.col) ? 'caixa ' + d.col[0] * 2 + ' × ' + d.col[1] * 2 : d.col > 0 ? 'círculo, raio ' + num(d.col) : (curto ? 'nenhuma' : 'nenhuma (o carro atravessa)')]);
        r.push(['Derrubável', d.knock ? 'sim' : 'não']);
        r.push(['Versão noturna', d.night ? 'sim' : 'não']);
        r.push(['Ângulos', String(d.N || 48)]);
      } else if (it.fam === 'carro') {
        const c = it.carro, tr = { fwd: 'dianteira', rwd: 'traseira', awd: 'integral' };
        r.push(['Preço', c.price ? c.price.toLocaleString('pt-BR') + ' créditos' : 'inicial, de graça']);
        r.push(['Tração', tr[c.drive] || c.drive]);
        r.push(['Tamanho', c.L + ' × ' + c.W + (curto ? '' : ' voxels (comprimento × largura)')]);
        r.push(['Potência', num(c.power)], ['Vel. máxima', num(c.top)], ['Aderência', num(c.grip)], ['Direção', num(c.steer)], ['Piso solto', num(c.loose)]);
        r.push(['Pinturas', String(c.paints.length)]);
      } else if (it.fam === 'superficie') {
        const s = it.sup;
        r.push(['Aderência lateral', num(s.lat)], ['Tração', num(s.trac)], ['Arrasto', num(s.drag)], ['Trepidação', num(s.bump)], ['Levanta poeira', s.dust ? 'sim' : 'não']);
      } else if (it.fam === 'tema') {
        const p = it.pais, n = new Set(); (listasTema[p.id] || []).forEach(l => l.modelos.forEach(x => n.add(x)));
        r.push(['Superfície', p.surf], ['Largura da pista', String(p.width)], ['Especiais', (p.stages || []).map(s => s.id + ' ' + s.name).join(', ')], ['Modelos', n.size + ' em ' + (listasTema[p.id] || []).length + ' listas']);
      }
      return r;
    }
    const dl = (pares) => el('dl', { class: 'dados' }, pares.map(([a, b]) => [el('dt', { text: a }), el('dd', { text: b })]));
    function etiquetasPais(it) {
      if (it.fam === 'carro' || it.fam === 'tema') return null;
      if (!it.paises.length) return el('div', { class: 'etqs' }, el('span', { class: 'etq', title: 'Não está em nenhuma lista de tema. Pode ser usado direto pelo código (largada, curvas, pontes) ou não estar em uso.', text: 'em nenhum tema' }));
      return el('div', { class: 'etqs' }, it.paises.map(id => el('span', { class: 'etq pais', text: nomePais(id) })));
    }
    const botaoId = (it) => el('button', { title: 'Copiar o identificador', onclick: async (ev) => { ev.stopPropagation(); Admin.aviso(await Admin.copiar(it.id) ? 'Copiado: ' + it.id : 'Não consegui copiar. Selecione o texto: ' + it.id); } }, el('b', { text: it.fam + ':' }), it.nome);

    // ---- montagem da tela ----
    const chips = el('div', { class: 'chips' });
    const busca = el('input', { type: 'search', placeholder: 'Buscar por nome…', 'aria-label': 'Buscar por nome', oninput: () => { E.busca = busca.value.trim().toLowerCase(); filtrar(); } });
    const selPais = el('select', { 'aria-label': 'Filtrar por país', onchange: () => { E.pais = selPais.value; filtrar(); } }, el('option', { value: '', text: 'Todos os países' }), PAISES.map(p => el('option', { value: p.id, text: p.name })), el('option', { value: '-', text: 'Em nenhum tema' }));
    const chkNoite = el('input', { type: 'checkbox', onchange: () => { E.noite = chkNoite.checked; for (const it of itens) if (it.fam === 'modelo' && it.def.night) { it.pronto = false; it.m = null; if (it.visivel) pedir(it); } if (aberto) pedir(aberto); } });
    const chkGirar = el('input', { type: 'checkbox', checked: true, onchange: () => { E.girar = chkGirar.checked; } });
    const selFundo = el('select', { 'aria-label': 'Cor de fundo das prévias', onchange: () => { E.fundo = selFundo.value; raiz.style.setProperty('--fundo-previa', E.fundo); for (const p of raiz.querySelectorAll('.previa:not(.liso)')) p.style.background = E.fundo; } }, FUNDOS.map(([v, t]) => el('option', { value: v, text: 'Fundo: ' + t })));
    const contagem = el('span', { class: 'contagem' });
    const grade = el('div', { class: 'grade' });
    const lista = el('div', { class: 'coment-lista' });
    const previaTexto = el('pre', { hidden: true });
    const btCopiar = el('button', { class: 'principal', onclick: copiarTudo });
    const btLimpar = el('button', { onclick: () => { const n = C.copiados().length; for (const id of C.copiados()) delete C.d[id]; C.mudou(null); Admin.aviso(n + (n === 1 ? ' comentário removido' : ' comentários removidos')); } });
    raiz.append(el('div', { class: 'comp' },
      el('div', { class: 'comp-esq' },
        el('div', { class: 'filtros' }, chips, busca, selPais, selFundo, el('label', null, chkGirar, 'Girar'), el('label', { title: 'Mostra a versão noturna dos modelos que têm uma' }, chkNoite, 'Noite'), contagem),
        grade),
      el('aside', { class: 'coment' },
        el('header', null, el('h2', { text: 'Comentários' }), el('p', { text: 'Clique em "Comentar" nos cartões. O rascunho fica guardado neste navegador.' })),
        lista,
        el('footer', null, previaTexto, btCopiar, btLimpar))));

    const famCont = { todos: itens.length }; for (const it of itens) famCont[it.fam] = (famCont[it.fam] || 0) + 1;
    for (const f of ['todos', ...Object.keys(FAM)]) {
      if (f !== 'todos' && !famCont[f]) continue;
      chips.append(el('button', { 'data-fam': f, 'aria-pressed': f === E.fam ? 'true' : 'false', onclick: () => { E.fam = f; for (const b of chips.children) b.setAttribute('aria-pressed', b.dataset.fam === f ? 'true' : 'false'); filtrar(); } }, f === 'todos' ? 'Todos' : FAM[f], el('i', { text: famCont[f] })));
    }
    document.getElementById('resumo').textContent = Object.keys(FAM).filter(f => famCont[f]).map(f => famCont[f] + ' ' + FAM[f].toLowerCase()).join(' · ');

    const obs = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { for (const e of es) { const it = porId[e.target.dataset.id]; if (!it) continue; it.visivel = e.isIntersecting; if (it.visivel) { pedir(it); it.sujo = true; } } }, { root: grade, rootMargin: '200px' }) : null;

    function cartao(it) {
      const cv = el('canvas', { width: 8, height: 8 });
      const liso = it.fam === 'superficie' || it.fam === 'tema';
      const previa = el('div', { class: 'previa' + (liso ? ' liso' : ''), title: 'Ampliar', onclick: () => abrir(it) }, cv);
      const corpo = el('div', { class: 'corpo' });
      const btComent = el('button', { onclick: () => { if (C.tem(it.id) && !C.texto(it.id).trim()) C.tirar(it.id, null); else { C.por(it.id, null); focar(it.id); } } });
      const card = el('article', { class: 'cartao', 'data-id': it.id }, previa, corpo);
      it.cv = cv; it.card = card; it.sujo = true;
      const pintar = () => {
        corpo.textContent = '';
        corpo.append(el('div', { class: 'ident' }, botaoId(it)));
        if (it.titulo) corpo.append(el('div', { class: 'titulo', text: it.titulo }));
        if (it.erro) corpo.append(el('div', { class: 'etqs' }, el('span', { class: 'etq alerta', text: 'erro ao montar: ' + it.erro })));
        corpo.append(dl(dados(it, true).slice(0, it.fam === 'carro' ? 3 : it.fam === 'tema' ? 2 : it.fam === 'modelo' ? 4 : 5)));
        if (it.fam === 'carro') corpo.append(pinturas(it, () => { it.sujo = true; }));
        if (it.fam === 'tema') corpo.append(el('div', { class: 'cores' }, paletas(it.pais.theme).slice(0, 4).map(([n, cs]) => el('div', null, el('span', { text: n }), cs.map(c => el('i', { style: 'background:' + hex6(c), title: hex6(c) }))))));
        const ep = etiquetasPais(it); if (ep) corpo.append(ep);
        corpo.append(el('div', { class: 'acoes' }, el('button', { text: 'Ampliar', onclick: () => abrir(it) }), btComent));
        marcar();
      };
      const marcar = () => { const t = C.tem(it.id); card.classList.toggle('tem-coment', t); btComent.classList.toggle('ativo', t); btComent.textContent = t ? (C.texto(it.id).trim() ? 'Comentado' : 'Tirar') : 'Comentar'; };
      it.marcar = marcar; it.aoPreparar = () => { pintar(); it.sujo = true; if (aberto === it && it.redetalhe) it.redetalhe(); };
      pintar();
      if (obs) obs.observe(card); else { it.visivel = true; pedir(it); }
      return card;
    }
    function pinturas(it, depois) {
      return el('div', { class: 'pinturas' }, it.carro.paints.map((p, i) => el('button', { title: 'Pintura ' + i, 'aria-pressed': i === it.pintura ? 'true' : 'false', style: 'background:linear-gradient(135deg,' + hex6(p.body) + ' 55%,' + hex6(p.acc) + ' 55%)', onclick: (ev) => { it.pintura = i; for (const b of ev.currentTarget.parentElement.children) b.setAttribute('aria-pressed', b === ev.currentTarget ? 'true' : 'false'); for (const o of raiz.querySelectorAll('.pinturas')) if (o !== ev.currentTarget.parentElement && o.dataset.id === it.id) [...o.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i ? 'true' : 'false')); it.sujo = true; depois(); } })));
    }
    const cabecalhos = {};
    for (const f of Object.keys(FAM)) {
      const g = itens.filter(it => it.fam === f); if (!g.length) continue;
      cabecalhos[f] = el('h3', { text: FAM[f] }); grade.append(cabecalhos[f]);
      for (const it of g) grade.append(cartao(it));
    }
    function filtrar() {
      let n = 0; const vis = {};
      for (const it of itens) {
        let ok = E.fam === 'todos' || it.fam === E.fam;
        if (ok && E.busca) ok = it.id.toLowerCase().includes(E.busca) || (it.titulo || '').toLowerCase().includes(E.busca);
        if (ok && E.pais) ok = E.pais === '-' ? (it.fam === 'modelo' && !it.paises.length) : it.paises.includes(E.pais);
        it.card.hidden = !ok; if (ok) { n++; vis[it.fam] = 1; }
      }
      for (const f in cabecalhos) cabecalhos[f].hidden = !vis[f];
      contagem.textContent = n === itens.length ? n + ' componentes' : n + ' de ' + itens.length + ' componentes';
    }

    // ---- painel de comentários ----
    function focar(id) { const t = lista.querySelector('[data-id="' + CSS.escape(id) + '"] textarea'); if (t) { t.scrollIntoView({ block: 'nearest' }); t.focus(); } }
    function pintarComentarios(quem) {
      const ids = Object.keys(C.d);
      // quem está digitando não tem a caixa refeita embaixo do cursor
      if (quem && lista.contains(quem) && ids.length === lista.querySelectorAll('.item').length) {
        for (const d of lista.querySelectorAll('.item')) { const c = C.d[d.dataset.id]; if (c) { d.classList.toggle('copiado', !!c.copiado); d.querySelector('.estado').textContent = c.copiado ? 'copiado' : ''; } }
      } else {
        lista.textContent = '';
        if (!ids.length) lista.append(el('p', { class: 'coment-vazio', text: 'Nenhum comentário ainda. Escolha um componente e clique em "Comentar".' }));
        for (const id of ids) {
          const c = C.d[id];
          const ta = el('textarea', { placeholder: 'O que mudar neste componente?', 'aria-label': 'Comentário sobre ' + id, oninput: () => C.escrever(id, ta.value, ta) }); ta.value = c.texto;
          lista.append(el('div', { class: 'item' + (c.copiado ? ' copiado' : ''), 'data-id': id },
            el('div', { class: 'item-topo' }, el('button', { class: 'id', title: 'Mostrar o componente', text: id, onclick: () => { const it = porId[id]; if (it) abrir(it); } }), el('span', { class: 'estado', text: c.copiado ? 'copiado' : '' }), el('button', { class: 'tirar', title: 'Tirar este comentário', 'aria-label': 'Tirar o comentário sobre ' + id, text: '×', onclick: () => C.tirar(id, null) })),
            ta));
        }
      }
      const pend = C.pendentes(), cop = C.copiados();
      btCopiar.textContent = pend.length ? 'Copiar ' + pend.length + (pend.length === 1 ? ' comentário' : ' comentários') : 'Copiar comentários';
      btCopiar.disabled = !pend.length;
      btLimpar.textContent = cop.length ? 'Limpar os ' + cop.length + ' já copiados' : 'Limpar os já copiados';
      btLimpar.disabled = !cop.length;
      previaTexto.hidden = !pend.length; previaTexto.textContent = pend.length ? C.montarTexto(pend) : '';
      for (const it of itens) if (it.marcar) it.marcar();
      if (aberto && aberto.sincComent) aberto.sincComent(quem);
    }
    async function copiarTudo() {
      const pend = C.pendentes(); if (!pend.length) return;
      const txt = C.montarTexto(pend);
      if (await Admin.copiar(txt)) { for (const id of pend) C.d[id].copiado = true; C.mudou(null); Admin.aviso(pend.length + (pend.length === 1 ? ' comentário copiado. Cole no chat.' : ' comentários copiados. Cole no chat.')); }
      else { previaTexto.hidden = false; Admin.aviso('Não consegui copiar sozinho. Selecione o texto acima do botão e copie.'); }
    }
    C.ouvintes.push(pintarComentarios);

    // ---- painel ampliado ----
    let aberto = null; const D = { ang: 0.6, girar: true };
    const fundoD = document.getElementById('detalhe');
    function fechar() { if (aberto) { aberto.redetalhe = aberto.sincComent = null; } aberto = null; fundoD.hidden = true; fundoD.textContent = ''; }
    fundoD.addEventListener('click', (e) => { if (e.target === fundoD) fechar(); });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && aberto) fechar(); });
    function abrir(it) {
      fechar(); aberto = it; pedir(it); if (it.fam === 'modelo' && !it.pronto) { const i = fila.indexOf(it); if (i > 0) { fila.splice(i, 1); fila.unshift(it); } }
      const liso = it.fam === 'superficie' || it.fam === 'tema', gira = !liso;
      const cv = el('canvas', { width: 8, height: 8 }); it.cvD = cv;
      const previa = el('div', { class: 'dt-previa' + (liso ? ' liso' : ''), style: liso ? null : 'background:' + E.fundo }, cv);
      const rg = el('input', { type: 'range', min: 0, max: 359, step: 1, 'aria-label': 'Ângulo', oninput: () => { D.ang = rg.value * Math.PI / 180; D.girar = false; ck.checked = false; rot.textContent = rg.value + '°'; it.sujoD = true; } });
      const rot = el('span', { class: 'mono' });
      const ck = el('input', { type: 'checkbox', onchange: () => { D.girar = ck.checked; } }); ck.checked = D.girar;
      const ctrl = el('div', { class: 'dt-ctrl' });
      if (gira) ctrl.append(el('label', null, 'Ângulo', rg, rot), el('label', null, ck, 'Girar sozinho'));
      if (it.fam === 'modelo' && it.def.night) { const cn = el('input', { type: 'checkbox', onchange: () => { chkNoite.checked = cn.checked; chkNoite.dispatchEvent(new Event('change')); } }); cn.checked = E.noite; ctrl.append(el('label', null, cn, 'Versão noturna')); }
      if (!liso) { const sf = el('select', { 'aria-label': 'Cor de fundo', onchange: () => { previa.style.background = sf.value; } }, FUNDOS.map(([v, t]) => el('option', { value: v, text: 'Fundo: ' + t }))); sf.value = E.fundo; ctrl.append(sf); }
      it.angD = (a) => { rg.value = Math.round(((a % TAU) + TAU) % TAU * 180 / Math.PI) % 360; rot.textContent = rg.value + '°'; };
      const dir = el('div', { class: 'dt-dir' });
      const ta = el('textarea', { placeholder: 'O que mudar neste componente?', 'aria-label': 'Comentário sobre ' + it.id, oninput: () => C.escrever(it.id, ta.value, ta) });
      it.sincComent = (quem) => { if (quem !== ta && document.activeElement !== ta) ta.value = C.texto(it.id); };
      it.redetalhe = () => {
        dir.textContent = '';
        dir.append(el('div', { class: 'dt-topo' }, el('div', null, el('div', { class: 'ident' }, botaoId(it)), it.titulo ? el('h2', { text: it.titulo }) : null), el('button', { class: 'fechar', text: 'Fechar', onclick: fechar })));
        if (it.erro) dir.append(el('div', { class: 'etqs' }, el('span', { class: 'etq alerta', text: 'erro ao montar: ' + it.erro })));
        if (it.fam === 'carro' && it.carro.tag) dir.append(el('div', { class: 'titulo', style: 'white-space:normal', text: it.carro.tag }));
        if (it.fam === 'tema' && it.pais.blurb) dir.append(el('div', { class: 'titulo', style: 'white-space:normal', text: it.pais.blurb }));
        dir.append(el('div', null, el('h4', { text: 'Dados' }), dl(dados(it))));
        if (it.fam === 'carro') { const p = pinturas(it, () => { it.sujoD = true; }); dir.append(el('div', null, el('h4', { text: 'Pinturas' }), p)); }
        if (it.fam === 'modelo' || it.fam === 'superficie') dir.append(el('div', null, el('h4', { text: 'Onde aparece' }), etiquetasPais(it)));
        if (it.fam === 'modelo' && it.paises.length) dir.append(el('div', null, el('h4', { text: 'Em quais listas' }), el('div', { class: 'etqs' }, it.paises.flatMap(pid => (listasTema[pid] || []).filter(l => l.modelos.includes(it.nome)).map(l => el('span', { class: 'etq', text: pid + '.' + l.nome }))))));
        if (it.fam === 'tema') {
          dir.append(el('div', null, el('h4', { text: 'Cores' }), el('div', { class: 'cores' }, paletas(it.pais.theme).map(([n, cs]) => el('div', null, el('span', { title: n, text: n }), cs.map(c => el('i', { style: 'background:' + hex6(c), title: hex6(c) })))))));
          for (const l of (listasTema[it.pais.id] || [])) dir.append(el('div', null, el('h4', { text: 'Lista ' + l.nome + ' (' + l.modelos.length + ')' }), el('div', { class: 'etqs' }, l.modelos.map(n => el('button', { class: 'etq', title: 'Abrir modelo:' + n, text: n, onclick: () => abrir(porId['modelo:' + n]) })))));
        }
        ta.value = C.texto(it.id);
        dir.append(el('div', { class: 'dt-coment' }, el('h4', { text: 'Comentário' }), ta, el('small', { text: 'Entra na lista de comentários ao lado, para copiar e colar no chat.' })));
      };
      it.redetalhe(); it.sujoD = true; it.angD(D.ang);
      fundoD.append(el('div', { class: 'dt', role: 'dialog', 'aria-label': it.id }, el('div', { class: 'dt-esq' }, previa, ctrl), dir));
      fundoD.hidden = false;
    }

    // ---- laço: monta modelos na fila e redesenha o que está à vista ----
    let t0 = performance.now(), ultimo = 0, ang = 0.6;
    function quadro(agora) {
      requestAnimationFrame(quadro);
      const ini = performance.now();
      while (fila.length && performance.now() - ini < 10) preparar(fila.shift());
      if (agora - ultimo < 50) return; // 20 quadros por segundo bastam
      const dt = (agora - ultimo) / 1000; ultimo = agora;
      if (E.girar) ang += dt * 0.7;
      for (const it of itens) {
        if (!it.visivel || it.card.hidden) continue;
        const gira = it.fam === 'modelo' || it.fam === 'carro';
        if (!(gira && E.girar) && !it.sujo) continue;
        if (desenhar(it, it.cv, ang, 196, 124, 4)) it.sujo = false;
      }
      if (aberto) {
        const it = aberto, gira = it.fam === 'modelo' || it.fam === 'carro';
        if (gira && D.girar) { D.ang += dt * 0.7; it.angD(D.ang); it.sujoD = true; }
        if (it.sujoD) { const b = it.cvD.parentElement.getBoundingClientRect(); if (desenhar(it, it.cvD, D.ang, Math.max(120, b.width - 40), Math.max(120, b.height - 40), 10)) it.sujoD = false; }
      }
    }
    filtrar(); pintarComentarios(null); requestAnimationFrame(quadro);
    Admin.componentes = { itens, abrir, filtrar, estado: E };
  },
});
