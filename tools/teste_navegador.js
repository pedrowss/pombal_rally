// Abre o jogo montado (dist/index.html) num Chrome sem janela e joga como uma pessoa, pelos botões.
// Pega o que a simulação do Node não vê: menus, desenho, som, HUD e tela de resultado.
// Qualquer erro de JavaScript na página é falha. Chamado por tools/testes.js.
const path = require('path'), { pathToFileURL } = require('url');

module.exports = async function navegador(id) {
  let pw; try { pw = require('playwright-core'); } catch (e) { pw = require('playwright'); }
  const nav = await pw.chromium.launch(process.env.CHROME_CANAL ? { channel: process.env.CHROME_CANAL } : {});
  try {
    const p = await nav.newPage({ viewport: { width: 640, height: 360 } }), erros = [];
    p.setDefaultTimeout(30e3);
    const anota = (t) => { if (!erros.includes(t) && erros.length < 5) erros.push(t); }; // um erro no laço do jogo se repete a cada quadro
    p.on('pageerror', e => anota(e.stack || String(e)));
    p.on('console', m => { if (m.type() === 'error') anota('console: ' + m.text()); });
    // um erro na página costuma deixar o passo seguinte esperando à toa: mostra o erro, não a espera
    const passo = async (nome, f) => {
      try { await f(); } catch (e) { throw new Error((erros.length ? 'erro na página em "' + nome + '":\n' + erros.join('\n') : 'não passou de "' + nome + '": ' + e.message.replace(/\x1b\[\d+m/g, ''))); }
      if (erros.length) throw new Error('erro na página em "' + nome + '":\n' + erros.join('\n'));
    };
    const estado = (e) => p.waitForFunction(s => G.state === s, e);
    // quadros que param o jogo (primeira carta, objetivo cumprido) saem pelo botão
    const fechaQuadros = async () => { while (await p.locator('#ui [data-a="q"]').count()) await p.locator('#ui [data-a="q"]').first().click(); };
    await passo('abrir o jogo', async () => { await p.goto(pathToFileURL(path.join(__dirname, '..', 'dist', 'index.html')).href); await estado('attract'); });

    if (id === 'menu') { // o caminho de quem abre o jogo pela primeira vez
      await passo('escolher o piloto', async () => { await p.locator('#ui [data-a="chars"]').first().click(); await p.locator('#ui [data-a="char"]').first().click(); await p.locator('#ui [data-a="charok"]').first().click(); });
      await passo('largar', async () => { await p.locator('#ui [data-a="go"]').click(); await estado('race'); });
      await passo('acelerar pelo teclado', async () => { await p.keyboard.down('ArrowUp'); await p.waitForFunction(() => G.run.state === 'run' && G.run.car.speed > 40); await p.keyboard.up('ArrowUp'); });
      await passo('pausar e voltar', async () => { await p.locator('#h-pause').click(); await estado('paused'); await p.locator('#ui [data-a="resume"]').click(); await estado('race'); });
      await passo('ajustes', async () => { await p.locator('#h-pause').click(); await p.locator('#ui [data-a="settings"]').click(); await p.locator('#ui [data-a="set"]').first().click(); });
      return 'piloto, largada, teclado, pausa e ajustes sem erro';
    }

    await passo('carregar a fase', async () => { await p.evaluate(i => { Save.d.seen.help = 1; UI.startStage(i); }, id); await p.waitForFunction(i => G.W.stage.id === i && document.getElementById('loading').hidden, id); });
    if (await p.evaluate(() => !!G.W.stage.passeio)) await passo('escolher um destino no mapa grande', async () => {
      await p.locator('#ui [data-a="mdest"]').nth(3).click(); await p.locator('#mvai').click(); await estado('race');
      await p.waitForFunction(() => G.run.destino && G.run.gps && G.run.alvo === G.run.destino);
      await p.locator('#h-map').click(); await p.locator('#mapao').click({ position: { x: 60, y: 60 } }); await p.locator('#ui [data-a="mlivre"]').click(); await estado('race');
    });
    await passo('andar com o jogo desenhando', async () => {
      await fechaQuadros(); await estado('race');
      await p.evaluate(() => { G.run.count = 0; }); await p.keyboard.down('ArrowUp');
      await p.waitForFunction(() => G.run.car.speed > 40); await p.keyboard.up('ArrowUp');
    });
    await passo('velocímetro', async () => { if (await p.evaluate(() => { const c = document.getElementById('h-dial'); return !c.width || !c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data[3] || !/^\d+$/.test(document.getElementById('h-speed').textContent); })) throw new Error('o relógio não foi desenhado'); });
    if (await p.evaluate(() => !!G.W.stage.passeio)) { // o passeio não tem chegada: acaba a gasolina, vem o guincho e a pessoa sai pela pausa
      await passo('nitro pelo teclado', async () => { await p.keyboard.down('n'); await p.waitForFunction(() => G.run.nitro.on && G.run.car.nos > 0.5); await p.keyboard.up('n'); await p.waitForFunction(() => !G.run.nitro.on); });
      await passo('ficar sem gasolina', async () => { await p.evaluate(() => { G.run.gas.v = 0; paraCarro(G.run.car, G.run.car.x, G.run.car.y, 0); }); await p.locator('#ui [data-a="q"]').first().click(); await p.waitForFunction(() => G.state === 'race' && G.run.gas.v >= 1); });
      await passo('sair pela pausa', async () => { await p.locator('#h-pause').click(); await p.locator('#ui [data-a="quit"]').click(); await p.locator('#ui [data-v="' + id + '"][data-a="drive"]').waitFor(); });
      return 'carregou, andou, abasteceu com o guincho e saiu sem erro';
    }
    await passo('chegar ao fim', async () => {
      // corrida: o robô do jogo leva até a chegada, em passos rápidos. Mapa aberto: põe o carro parado no último
      // objetivo, porque o trajeto inteiro já é dirigido em "aberto"
      await p.evaluate(() => {
        const r = G.run;
        if (r.W.aberto) { const a = r.W.missao.alvos; r.ms.k = a.length - 1; r.alvo = a[a.length - 1]; r.ms.posto = 'liberado'; paraCarro(r.car, r.alvo.x, r.alvo.y, 0); }
        else for (let s = 0; s < 400 && r.state !== 'done'; s++) __dbg.sim(1, 0.9);
      });
      await p.waitForFunction(() => G.run.state === 'done');
    });
    await passo('tela de resultado', async () => { await p.locator('#ui .acts [data-a="drive"], #ui .acts [data-a="rally"], #ui .acts [data-a="champ"]').first().waitFor(); });
    return 'carregou, andou, chegou e mostrou o resultado sem erro';
  } finally { await nav.close(); }
};
