// ==== 67_ranking.js ====
// ---------- ranking online: o top 10 de cada fase, como nos fliperamas ----------
// A API é o Worker da pasta ranking/. Sem internet ou com ela fora do ar, o jogo segue igual: só o quadro do ranking avisa.
const RANK = {
  url: 'https://pombal-ranking.pedrowss.workers.dev', // endereço da API, sem a barra no fim. Vazio: o ranking não aparece em lugar nenhum
  top: 10, letras: 12, espera: 8000, // ms até desistir da resposta
  fases: ['br5', 'br1', 'br2', 'br3', 'br4'],
};
const Ranking = (() => {
  let dados = null, faseAtual = RANK.fases[0];
  // só no site publicado (https). Rodando local: index.html?ranking=http://localhost:8787
  const url = () => {
    if (location.protocol === 'https:') return RANK.url;
    return /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? new URLSearchParams(location.search).get('ranking') || '' : '';
  };
  const liga = () => !!url();
  async function pede(corpo) {
    const c = new AbortController(), rel = setTimeout(() => c.abort(), RANK.espera);
    try {
      const r = await fetch(url() + '/ranking', { cache: 'no-store', signal: c.signal, ...(corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) } : {}) });
      const o = await r.json();
      return r.ok ? o : { erro: o.erro || 'interno' };
    } catch (e) { return { erro: 'rede' }; } finally { clearTimeout(rel); }
  }
  // o apelido foi escrito por outra pessoa: entra sempre como texto (textContent), nunca como HTML
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const botao = (txt, f) => { const b = el('button', 'btn sm', txt); b.type = 'button'; b.addEventListener('click', f); return b; };
  const linhasDe = (fase) => (dados && dados.fases && dados.fases[fase]) || [];
  const iguais = (a, b) => a.localeCompare(b, 'pt', { sensitivity: 'base' }) === 0;

  function tabela(linhas, meu, vagas) { // vagas: mostra também as posições ainda livres
    const t = el('table', 'board rk'), b = t.appendChild(el('tbody'));
    for (let i = 0; i < (vagas ? RANK.top : linhas.length); i++) {
      const l = linhas[i], tr = b.appendChild(el('tr', l ? (meu && iguais(l.apelido, meu) ? 'you' : '') : 'vaga')), nome = el('td');
      tr.appendChild(el('td', '', i + 1)); tr.appendChild(nome);
      const ch = l && CHAR_BY_ID[l.piloto];
      if (ch && !ch.locked) { // um piloto secreto ainda fechado aparece só como vulto
        const cv = nome.appendChild(el('canvas')); cv.width = cv.height = 32; cv.getContext('2d').drawImage(charPortrait(ch.id + (charOpen(ch) ? '' : ':s')), 0, 0);
      }
      nome.appendChild(el('span', '', l ? l.apelido : '---'));
      tr.appendChild(el('td', 't', l ? fmtTime(l.tempo / 1000) : ''));
    }
    return t;
  }
  function semRede(cx, denovo) {
    const p = el('p', 'note', 'O ranking não respondeu. O seu progresso está salvo neste aparelho.');
    cx.replaceChildren(p, botao('Tentar de novo', denovo));
  }

  // o quadro da tela de resultado. o: { fase, nome, t (s), lento, piloto }
  async function chegada(cx, o) {
    if (!cx) return;
    if (!liga() || !RANK.fases.includes(o.fase)) { cx.remove(); return; }
    const corpo = cx.appendChild(el('div')), tempo = Math.round(o.t * 1000);
    corpo.appendChild(el('p', 'note', 'Buscando o ranking...'));
    const r = await pede(); if (!cx.isConnected) return;
    if (r.erro) return semRede(corpo, () => { corpo.remove(); chegada(cx, o); });
    dados = r;
    const L = linhasDe(o.fase), pos = L.filter(l => l.tempo <= tempo).length + 1, meu = Save.d.apelido || '';
    if (o.lento) return corpo.replaceChildren(el('p', 'note', 'Só tempos no ritmo Normal entram no ranking. O seu está mais devagar, em Ajustes.'), tabela(L, meu));
    if (pos > RANK.top) return corpo.replaceChildren(el('p', 'note', 'Faltou ' + ((tempo - L[RANK.top - 1].tempo) / 1000).toFixed(2) + ' s para entrar no top ' + RANK.top + '.'), tabela(L, meu));
    const antes = meu && L.find(l => iguais(l.apelido, meu));
    if (antes && antes.tempo <= tempo) return corpo.replaceChildren(el('p', 'note', meu + ' já está no ranking com um tempo melhor.'), tabela(L, meu), botao('Usar outro apelido', () => formulario('')));
    formulario(meu);

    function formulario(valor) {
      const f = el('form', 'rkf'), aviso = el('p', 'note'), inp = el('input'), b = el('button', 'btn', 'Gravar');
      inp.type = 'text'; inp.maxLength = RANK.letras; inp.autocomplete = 'off'; inp.spellcheck = false; inp.placeholder = 'Apelido'; inp.value = valor; inp.setAttribute('autocapitalize', 'characters'); inp.setAttribute('aria-label', 'Seu apelido no ranking'); inp.setAttribute('enterkeyhint', 'done');
      b.type = 'submit'; aviso.setAttribute('role', 'status'); aviso.textContent = 'O apelido aparece para todo mundo.';
      f.append(inp, b);
      f.addEventListener('submit', async (e) => {
        e.preventDefault(); if (b.disabled) return;
        const nome = inp.value.replace(/\s+/g, ' ').trim();
        if (nome.length < 2) { aviso.textContent = 'Escreva pelo menos 2 letras.'; inp.focus(); return; }
        b.disabled = true; aviso.textContent = 'Gravando...'; inp.blur();
        const r = await pede({ fase: o.fase, tempo, apelido: nome, piloto: o.piloto || '' });
        if (!cx.isConnected) return;
        if (r.erro) {
          b.disabled = false; Audio2.deny();
          aviso.textContent = ({ apelido_proibido: 'Esse apelido não pode. Escolha outro.', apelido_invalido: 'Use só letras, números e espaço, com 2 a ' + RANK.letras + ' letras.', muitas: 'Muitos envios seguidos. Espere um minuto e tente de novo.', tempo: 'O ranking não aceitou esse tempo.', origem: 'Este é um link de teste: aqui o recorde não é gravado.', rede: 'Sem resposta. Confira a internet e toque em Gravar de novo.' })[r.erro] || 'Não deu para gravar agora. Tente de novo.';
          return;
        }
        Save.d.apelido = r.apelido; Save.store();
        if (r.situacao === 'entrou') Audio2.medal(r.pos === 1 ? 3 : 2);
        corpo.replaceChildren(el('div', 'rkg', r.situacao === 'entrou' ? (r.pos === 1 ? 'Recorde da fase, ' + r.apelido + '!' : r.apelido + ', você é o ' + r.pos + 'º!') : r.situacao === 'melhor' ? r.apelido + ' já tem um tempo melhor' : 'Alguém passou na frente: não coube no top ' + RANK.top), tabela(r.linhas, r.apelido));
      });
      corpo.replaceChildren(el('div', 'rkg', pos === 1 ? 'Recorde da fase! Escreva o seu apelido' : 'Você fez o ' + pos + 'º melhor tempo! Escreva o seu apelido'), f, aviso, tabela(L, ''));
    }
  }

  // a tela "Ranking", aberta pelo título
  async function tela(cx) {
    const abas = el('div', 'rkt'), corpo = el('div', 'panel side');
    cx.replaceChildren(abas, corpo);
    const mostra = () => {
      for (const b of abas.children) { const on = b.dataset.f === faseAtual; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
      if (dados) corpo.replaceChildren(el('h3', '', 'Os ' + RANK.top + ' melhores tempos'), tabela(linhasDe(faseAtual), Save.d.apelido, true));
    };
    for (const id of RANK.fases) { const b = abas.appendChild(botao(STAGE_BY_ID[id].name, () => { Audio2.click(); faseAtual = id; mostra(); })); b.dataset.f = id; }
    if (!dados) corpo.appendChild(el('p', 'note', 'Buscando o ranking...'));
    mostra();
    const r = await pede(); if (!cx.isConnected) return;
    if (r.erro) { if (!dados) semRede(corpo, () => tela(cx)); return; }
    dados = r; mostra();
  }
  return { liga, chegada, tela };
})();

