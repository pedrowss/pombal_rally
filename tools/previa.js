// Faz site/previa.jpg (1200 x 630), a imagem que aparece ao compartilhar o link:
// a rua do jogo ao fundo, o logo e o nome no centro, para não sumirem quando o aplicativo corta em quadrado.
// Uso: python3 build.py && node tools/previa.js
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const raiz = path.join(__dirname, '..'), logo = fs.readFileSync(path.join(raiz, 'site/logo.png')).toString('base64');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto('file://' + path.join(raiz, 'dist/index.html'));
  await p.waitForSelector('#s-title'); await p.waitForTimeout(3000);
  await p.evaluate(async src => {
    document.getElementById('ui').style.display = 'none';
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:9999;background:radial-gradient(ellipse at center,rgba(17,19,26,.5),rgba(17,19,26,.86));display:flex;flex-direction:column;align-items:center;justify-content:center';
    d.innerHTML = '<img style="width:352px;height:352px;margin-top:-14px;image-rendering:pixelated" src="data:image/png;base64,' + src + '">' +
      '<div style="font:900 200px/.78 var(--disp);text-transform:uppercase;transform:skewX(-9deg);text-shadow:0 6px 0 rgba(0,0,0,.45);margin-top:8px">Pombal</div>' +
      '<div style="display:flex;align-items:center;gap:12px;transform:skewX(-9deg);margin-top:16px"><i style="width:250px;height:12px;background:var(--hot)"></i><i style="width:26px;height:12px;background:var(--hot);opacity:.7"></i><span class="plate" style="font:900 52px/1 var(--disp);letter-spacing:.12em;padding:6px 24px 8px">RALLY</span></div>';
    document.body.append(d); await document.fonts.ready; await d.querySelector('img').decode();
  }, logo);
  await p.screenshot({ path: path.join(raiz, 'site/previa.jpg'), type: 'jpeg', quality: 85 });
  await b.close();
})();
