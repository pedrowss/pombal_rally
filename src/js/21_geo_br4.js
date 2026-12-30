// ==== 21_geo_br4.js ====
// Correio do Pombal: usa o mesmo mapa da br3 (as mesmas ruas, áreas e prédios, sem copiar os dados),
// com outra largada, seis cartas para entregar e desafios no caminho. Escrito à mão, não vem do osm2fase.py.
// Metros, x leste e y norte, na mesma origem da br3.
GEO.br4 = Object.assign({}, GEO.br3, {
  id: 'br4', comprimento: 5200, posto: null, postoAntes: -1,
  rota: [[120, -1296.5], [60, -1297.8], [-165, -1303.3], [-620, -1824], [-572.3, -1250.7], [-1098.4, -859.8], [-636.1, 20.4], [-324.2, 285.4]],
  // cada carta: quem recebe (id de CHARS), onde, o que diz ao receber e a dica dada antes de sair para lá
  objetivos: [
    { nome: 'Escola', p: [-165, -1303.3], quem: 'linguica', onde: 'na porta da escola, na Av. de Santa Cruz', dica: 'Tem cones na avenida: passe em zigue-zague.',
      fala: 'Chegou bem na hora do recreio! É o convite para tocar guitarra no baile.' },
    { nome: 'Feira', p: [-620, -1824], quem: 'bessa', onde: 'no fim da feira, na R. da Feira', dica: 'As barracas apertam a rua: vá pelo meio.',
      fala: 'Carta para mim? Eu é que costumo entregar! Valeu, na paz.' },
    { nome: 'Oficina', p: [-572.3, -1250.7], quem: 'milho12', onde: 'na oficina, do outro lado do viaduto', dica: 'Tem quebra-molas antes do viaduto: quem passa correndo voa.',
      fala: 'Hum. Obrigado. O motor está bom, dá para ouvir daqui.' },
    { nome: 'Ponto final', p: [-1098.4, -859.8], quem: 'c790', onde: 'no ponto final, na R. do Mensageiro', dica: 'A rua está em obra: desvie dos buracos e das barreiras.',
      fala: 'Rua do Mensageiro, última parada! Esse trajeto dava uma linha de ônibus.' },
    { nome: 'Festa', p: [-636.1, 20.4], quem: 'camarote', onde: 'na festa, na Estr. do Engenho', dica: 'Três quebra-molas em sequência na Estr. do Taquaral.',
      fala: 'É o convite da minha própria festa! Um brinde a quem entrega.' },
    { nome: 'Praça', p: [-324.2, 285.4], quem: 'bibi', onde: 'na praça da R. Nice', dica: 'Esta carta veio sem nome. Alguém espera na praça.',
      fala: 'Você achou o caminho. Um dia eu mostro o meu.' },
  ],
  // o que foi montado no caminho, de um ponto a outro da mesma rua (n: quantas fileiras)
  desafios: [
    { t: 'cones', de: [50, -1298], ate: [-95, -1301.8], n: 4 },
    { t: 'feira', de: [-551, -1820.3], ate: [-603, -1823], n: 5 },
    { t: 'quebramola', de: [-720.5, -1622], ate: [-719.6, -1565], n: 2 },
    { t: 'obra', de: [-725, -926], ate: [-845, -924], n: 5 },
    { t: 'quebramola', de: [-895, -74], ate: [-690, -50.5], n: 3 },
    { t: 'chegada', de: [-333, 280.5], ate: [-306, 295], n: 4 },
  ],
});
