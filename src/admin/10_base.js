// ==== admin/10_base.js ====
// Base do admin: abas, avisos, área de transferência e o armazém de comentários.
// Para acrescentar uma aba (por exemplo o editor de traçado), chame
//   Admin.registrarAba({ id: 'mapa', titulo: 'Mapa', montar(el) { ... } })
// num arquivo novo desta pasta. `montar` recebe o painel vazio e roda na primeira vez que a aba abre.
const Admin = (() => {
  const A = { abas: [], atual: null };
  A.el = (tag, attrs, ...filhos) => {
    const e = document.createElement(tag);
    for (const k in (attrs || {})) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'style') e.style.cssText = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const f of filhos.flat(Infinity)) if (f != null && f !== false) e.append(f.nodeType ? f : document.createTextNode(String(f)));
    return e;
  };
  let tAviso = 0;
  A.aviso = (txt) => { const a = document.getElementById('aviso'); a.textContent = txt; a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => { a.hidden = true; }, 2600); };
  A.copiar = async (txt) => {
    try { await navigator.clipboard.writeText(txt); return true; } catch (e) { /* tenta o jeito antigo */ }
    try {
      const t = A.el('textarea', { style: 'position:fixed;left:-999px;top:0' }); t.value = txt; document.body.append(t); t.select();
      const ok = document.execCommand('copy'); t.remove(); return ok;
    } catch (e) { return false; }
  };
  A.registrarAba = (aba) => { A.abas.push(aba); };
  A.abrir = (id) => {
    const aba = A.abas.find(a => a.id === id); if (!aba || aba.emBreve) return;
    A.atual = id;
    for (const a of A.abas) {
      a.botao.setAttribute('aria-selected', a.id === id ? 'true' : 'false');
      if (a.painel) a.painel.hidden = a.id !== id;
    }
    if (!aba.montada) { aba.montada = true; try { aba.montar(aba.painel); } catch (e) { aba.painel.append(A.el('div', { class: 'vazio' }, A.el('h2', { text: 'Esta aba não abriu' }), String(e && e.message || e))); console.error(e); } }
    try { history.replaceState(null, '', '#' + id); } catch (e) { /* sem histórico */ }
  };
  A.iniciar = () => {
    const nav = document.getElementById('abas'), paineis = document.getElementById('paineis');
    for (const a of A.abas) {
      a.botao = A.el('button', { role: 'tab', disabled: !!a.emBreve, title: a.emBreve ? (a.descricao || 'Ainda não disponível') : null, onclick: () => A.abrir(a.id) }, a.titulo, a.emBreve ? A.el('small', { text: 'em breve' }) : null);
      nav.append(a.botao);
      if (!a.emBreve) { a.painel = A.el('section', { class: 'painel', id: 'aba-' + a.id, hidden: true }); paineis.append(a.painel); }
    }
    const errs = window.__adminErros || [];
    if (errs.length) { const e = document.getElementById('erros'); e.hidden = false; e.textContent = 'Erro ao carregar o jogo: ' + errs[0]; e.title = errs.join('\n'); }
    const pedida = location.hash.slice(1), prim = A.abas.find(a => a.id === pedida && !a.emBreve) || A.abas.find(a => !a.emBreve);
    if (prim) A.abrir(prim.id);
  };

  // ---- comentários: { id: { texto, copiado } }, guardados no navegador ----
  const CHAVE = 'rally.admin.comentarios.v1';
  const C = { d: {}, ouvintes: [] };
  try { const s = localStorage.getItem(CHAVE); if (s) { const o = JSON.parse(s); if (o && typeof o === 'object') C.d = o; } } catch (e) { /* começa vazio */ }
  C.salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(C.d)); } catch (e) { /* sem armazenamento: vale só nesta visita */ } };
  C.mudou = (quem) => { C.salvar(); for (const f of C.ouvintes) f(quem); };
  C.tem = (id) => !!C.d[id];
  C.texto = (id) => (C.d[id] ? C.d[id].texto : '');
  C.por = (id, quem) => { if (!C.d[id]) { C.d[id] = { texto: '', copiado: false }; C.mudou(quem); } };
  C.escrever = (id, texto, quem) => { const c = C.d[id] || (C.d[id] = { texto: '', copiado: false }); c.texto = texto; c.copiado = false; C.mudou(quem); };
  C.tirar = (id, quem) => { if (C.d[id]) { delete C.d[id]; C.mudou(quem); } };
  C.pendentes = () => Object.keys(C.d).filter(id => !C.d[id].copiado && C.d[id].texto.trim());
  C.copiados = () => Object.keys(C.d).filter(id => C.d[id].copiado);
  // o texto que vai para o chat: uma linha por comentário, com o identificador entre crases
  C.montarTexto = (ids) => 'Comentários do admin do Dustline Rally:\n' + ids.map(id => '`' + id + '` — ' + C.d[id].texto.trim().replace(/\s*\n\s*/g, ' / ')).join('\n');
  A.coment = C;
  return A;
})();
