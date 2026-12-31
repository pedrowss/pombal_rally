// ==== 21_geo_br6.js ====
// Cidade aberta: o mesmo mapa da br3, com o lado leste, sem objetivos e sem o posto da Federal.
// Usa as mesmas listas da br3 (não copia os dados), então o que entrar no mapa dela aparece aqui também.
GEO.br6 = Object.assign({}, GEO.br3, { id: 'br6', posto: null, postoAntes: -1, objetivos: [], desafios: [] });
