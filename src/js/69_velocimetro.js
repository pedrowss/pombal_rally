// ==== 69_velocimetro.js ====
// ---------- velocímetro redondo, de ponteiro ----------
// O mostrador (números e traços) é desenhado uma vez por tamanho; a cada quadro só mudam o ponteiro e a carga do nitro.
// O número, a marcha e a unidade são texto por cima do canvas (#h-speed, #h-gear e #h-unit).
const Velocimetro = (() => {
  const A0 = Math.PI * 0.75, VOLTA = Math.PI * 1.5; // do canto de baixo à esquerda ao de baixo à direita
  const N0 = Math.PI * 0.69, NV = -Math.PI * 0.38; // o arco do nitro fica no vão de baixo
  let fundo = null, chave = '', pont = 0;
  function mostrador(S, k, max) {
    const cv = makeCanvas(S * k, S * k), c = cv.getContext('2d'), h = S / 2, R = h - 2; c.scale(k, k);
    c.fillStyle = 'rgba(13,15,21,.84)'; c.strokeStyle = 'rgba(243,240,230,.6)'; c.lineWidth = 2; c.beginPath(); c.arc(h, h, R, 0, TAU); c.fill(); c.stroke();
    const passo = max > 150 ? 20 : 10, n = max / passo;
    c.lineWidth = Math.max(3, S * 0.035); c.strokeStyle = '#ff5a1f'; c.beginPath(); c.arc(h, h, R - S * 0.045, A0 + VOLTA * 0.78, A0 + VOLTA); c.stroke(); // faixa alta
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 ' + Math.max(9, Math.round(S * 0.095)) + 'px sans-serif';
    for (let i = 0; i <= n * 2; i++) {
      const a = A0 + VOLTA * i / (n * 2), ca = Math.cos(a), sa = Math.sin(a), grande = i % 2 === 0, r0 = R - S * 0.03, r1 = r0 - S * (grande ? 0.075 : 0.04);
      c.strokeStyle = '#f3f0e6'; c.lineWidth = grande ? 2 : 1; c.beginPath(); c.moveTo(h + ca * r0, h + sa * r0); c.lineTo(h + ca * r1, h + sa * r1); c.stroke();
      if (i % 4 === 0) { c.fillStyle = '#f3f0e6'; c.fillText(i / 2 * passo, h + ca * (r1 - S * 0.075), h + sa * (r1 - S * 0.065)); }
    }
    return cv;
  }
  // vel: na unidade escolhida; nitro: null onde não existe
  function desenha(cv, vel, mph, nitro, dt) {
    const S = cv.clientWidth; if (!S) return;
    const k = Math.min(3, window.devicePixelRatio || 1), max = mph ? 120 : 180, q = S + ':' + k + ':' + max;
    if (q !== chave) { chave = q; fundo = mostrador(S, k, max); cv.width = cv.height = Math.round(S * k); }
    pont += (clamp(vel / max, 0, 1.02) - pont) * Math.min(1, dt * 12);
    const c = cv.getContext('2d'), h = S / 2, a = A0 + VOLTA * pont, ca = Math.cos(a), sa = Math.sin(a);
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, S, S); c.drawImage(fundo, 0, 0, S, S);
    if (nitro) {
      const r = h - S * 0.055; c.lineWidth = Math.max(4, S * 0.05);
      c.strokeStyle = 'rgba(243,240,230,.2)'; c.beginPath(); c.arc(h, h, r, N0, N0 + NV, true); c.stroke();
      if (nitro.v > 0.005) { c.strokeStyle = nitro.on ? '#c9f4ff' : nitro.v < NITRO.minimo ? '#ff5a5a' : '#3fd0ff'; c.beginPath(); c.arc(h, h, r, N0, N0 + NV * nitro.v, true); c.stroke(); }
    }
    const L = h * 0.74, w = Math.max(1.6, S * 0.02);
    c.fillStyle = '#ff5a1f'; c.beginPath(); c.moveTo(h + ca * L, h + sa * L); c.lineTo(h - sa * w - ca * S * 0.07, h + ca * w - sa * S * 0.07); c.lineTo(h + sa * w - ca * S * 0.07, h - ca * w - sa * S * 0.07); c.closePath(); c.fill();
    c.fillStyle = '#f3f0e6'; c.beginPath(); c.arc(h, h, S * 0.045, 0, TAU); c.fill();
  }
  return { desenha };
})();
