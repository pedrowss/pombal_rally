# Dustline Rally: código-fonte

Cópia do artifact "Dustline Rally (Copy)", separada em módulos para estudo e edição.

## Como rodar

- **Mais simples:** abra `dist/index.html` (ou `dustline-rally.html`) no navegador.
- **Recomendado:** sirva a pasta por HTTP, porque alguns navegadores restringem `file://`:
  ```
  python3 -m http.server 8000 --directory dist
  ```
  Depois abra http://localhost:8000

Não precisa de npm nem de build tools. O jogo é HTML + CSS + JavaScript puro, desenhado num `<canvas>` 2D.
A única dependência externa são as fontes do Google Fonts. Sem internet, o navegador usa as fontes de reserva.

## Estrutura

```
src/
  head.html          <head>, todo o CSS e o HTML das telas (menus, HUD), até a tag <script>
  tail.html          fecha o </script></body></html>
  js/ORDER.txt       ordem em que os módulos são concatenados
  js/00_util.js      matemática, ruído (value noise / fbm), RNG com semente, cores
  js/10_vox.js       classe Vox: modelos em voxels (grade 3D de cubos coloridos)
  js/11_cars.js      CARS: lista de carros (dimensões, pinturas) e montagem do voxel de cada um
  js/12_stack.js     "sprite stacking": fatia o voxel em camadas e pré-renderiza as rotações
  js/13_models.js    cenário em voxel: árvores, pedras, casas, pessoas, animais, bandeiras, por país
  js/20_tracks.js    superfícies (asfalto, cascalho, neve...), linha central da pista, notas do navegador
  js/21_geo*.js      fases feitas de mapa real: o motor (21_geo.js) e os dados gerados (br1, br2, br3); a br4 usa o mapa da br3; br3_leste é a ampliação da br3
  js/24_missao.js    fase aberta: o mapa inteiro sem trajeto, com um destino (missão)
  js/27_vida.js      lugares com placa, árvores em flor, pombos, pipas, bandeirinhas e trem (usado pela br5)
  js/28_ruas.js      o mesmo enfeite do 27 nas fases br1 a br4, sem mudar nenhum obstáculo
  js/26_passeio.js   Cidade aberta: andar sem missão, com gasolina e postos
  js/25_seta.js      seta de direção da fase aberta: lê o caminho do GPS e diz para que lado virar
  js/21_scripts.js   STAGE_SCRIPTS: o "roteiro" de cada especial (retas, curvas, larguras)
  js/22_countries.js COUNTRIES, STAGES, RIVALS, pontuação, horário do dia/clima
  js/23_pars.js      PARS: tempo de referência de cada especial (base das medalhas)
  js/30_world.js     mundo: chão em chunks 128 px, rios/lagos, posicionamento do cenário
  js/40_sim.js       física do carro a 120 Hz, colisões, regras da especial, piloto robô, fantasma
  js/50_render.js    câmera, partículas, luzes, clima, desenho de cada quadro
  js/60_audio.js     som 100% sintetizado com Web Audio (motor, pedras, etc.)
  js/61_voice.js     voz do navegador: um MP3 em base64 (~330 KB) + mapa de trechos
  js/65_career.js    progresso salvo, medalhas, prêmios, desbloqueio, campeonato
  js/67_ranking.js   ranking online: o top 10 de cada fase e o apelido de quem entrou
  js/70_ui.js        telas e menus (título, lista de ralis, garagem, resultados)
  js/90_main.js      inicialização, laço principal (requestAnimationFrame), controles
  js/95_cover.js     imagem de capa (JPEG em base64, ~270 KB) para a prévia do link
  js/99_gallery.js   ferramenta de depuração: abra com #gallery na URL para ver todos os modelos
build.py             junta src/ de volta em dist/index.html
```

Cerca de 70% do tamanho do arquivo são os dois blobs em base64 (voz e capa). O código em si tem uns 290 KB.

## Dados do jogo (onde mexer)

- **Carros:** `CARS` em `11_cars.js`
- **Países e especiais:** `COUNTRIES` / `STAGES` em `22_countries.js`, desenho da pista em `21_scripts.js`
- **Dificuldade e medalhas:** `PARS` (23), `medalTimes()` e `MEDAL_PAY` / `RALLY_PAY` (65)
- **Física:** `stepCar()` em `40_sim.js`

## Volta de Bangu (`br5`), a fase principal

Corrida comum, a primeira da lista `stages` do Brasil: por isso é a SS1, a do botão Correr e a do fundo do título. A `br1` e a `br2` viraram SS2 e SS3 na tela, com o mesmo `id` de antes.

- Os tempos, medalhas e fantasmas são salvos pelo `id`, não pela posição. O sorteio dos rivais usa `stage.no`, que é fixo (`no: 100` na br5), para a ordem não mudar os tempos deles.
- Quem já tinha corrido a `br1` e a `br2` fica com `semNova: 1` no save: o rali continua fechado, e a br5 só entra na soma depois de corrida (`rallyBoard`, em `65_career.js`).
- `python3 -I tools/osm2fase.py br5` gera a pista. `"norte": True` deixa o norte para cima, e `"calcadao": True` permite terminar numa rua de pedestres.
- Os lugares com nome ficam em `mapas/overture-bangu/lugares.json`, tirados do Overture Maps (2026-12-16.0), com o id e a confiança de cada um. `lado` corrige o lado da rua pela numeração, porque o ponto do dado costuma cair no meio dela. `tipo` escolhe o modelo `br_<tipo>` e a cor da placa.
- Os enfeites por trecho (metros desde a largada) estão em `VIDA.br5`, em `27_vida.js`. Só prédios, árvores e mastros têm colisão.

## Enfeites nas outras fases (`br1` a `br4`)

`montaRuas` (`28_ruas.js`) roda depois do cenário pronto e não mexe em colisão: os lugares com nome trocam só o desenho das casas que já estavam ali, e árvores, mastros e trem entram sem batida. É o que mantém justos os tempos salvos e a contagem de batidas.

- Depois de mexer nela ou nos lugares, rode `node tools/colisao.js`: compara os obstáculos com e sem os enfeites e falha se algum mudar.
- Os lugares vêm de `mapas/overture-bangu/lugares.json` (os da br5) mais `bairro.json`. `osm2fase.py` prende cada um à rua; a `br4` usa os da `br3`. O critério de escolha está no próprio `bairro.json`.
- Cores das flores por rua e bandeirinhas ficam em `RUAS_VIDA`; a quantidade por fase, em `RUAS_FASE`.
- Uma placa que cobriria o asfalto ou outra placa não aparece (`cabePlaca`).

## Fase aberta (missão)

`Bangu livre` (`br3`) é um experimento fora da corrida: o recorte inteiro do mapa (cerca de 3,8 x 3,8 km), sem trajeto, com três objetivos em sequência e o posto da Federal no caminho.

- Fica em `missoes` do país, em `22_countries.js`, e não em `stages`: por isso não entra no campeonato, nas medalhas, nos prêmios nem em `tools/pars.js`.
- `aberto: true` liga as regras de `24_missao.js`: superfície pelas ruas do mapa, recolocação na rua mais próxima, chegada por distância ao destino, seta e minimapa com as ruas.
- O melhor tempo fica em `missoes` dentro do save, separado de `best`. Não há fantasma.
- Os dados saem de `python3 -I tools/osm2fase.py br3` (a entrada `"tudo": True` leva o recorte inteiro). A largada, os `objetivos` (nome, latitude, longitude) e o `posto` ficam nessa entrada; `posto_antes` diz antes de qual objetivo o posto é obrigatório.
- O lado leste (Estádio Moça Bonita, UPA Bangu, quadra da Mocidade e 43 km de ruas) fica em `21_geo_br3_leste.js`, gerado por `python3 -I tools/overture2leste.py`, e só a `br3` usa: `geoAmplia` acrescenta e `geoCresce` povoa depois do mapa antigo, com sorteio próprio. Assim as ruas e os obstáculos de antes não mudam, menos o que estava onde agora passa uma rua nova. A `br4` continua com o mapa antigo.
- Os lugares do leste ficam em `mapas/overture-bangu/leste.json`; ruas, áreas e plantas, em `leste-mapa.json` (`--baixa` refaz esse arquivo). `ZONA`, no script, diz até onde o mapa cresce. Na R. Nice e na R. Bilbao nenhum comércio ou igreja passou no critério, por isso não há placa nova ali.
- A cada objetivo cumprido abre um quadro com a próxima missão. O minimapa (três tamanhos, em Ajustes) mostra o caminho sugerido, calculado no grafo das ruas (`fazGrafo`, `caminhoPts`).
- A seta de direção (`25_seta.js`, desenhada por `hudSeta` em `70_ui.js`) fica fixa no alto da tela e diz o que fazer na próxima esquina, do ponto de vista de quem dirige. Vem ligada e pode ser desligada em Ajustes (`set.seta`). As distâncias de aviso estão em `SETA`.
- O posto (`stepPosto`): parar na zona por 5 s libera e tira as barreiras. Quem rompe a barreira é seguido pela viatura (`stepViatura`), que chega perto e pergunta se a pessoa vai parar. Sim: bronca de 10 s. Não: sirene e perseguição; um toque prende e o objetivo recomeça; ficar a mais de 80 m por 4 s despista. Os números estão em `BLITZ`.
- Batidas (`stepBatidas`): na 11ª batida forte aparece a ronda (são 10 toleradas, em `BLITZ.batidas`, com a contagem na tela), com a mesma pergunta. Depois da primeira ronda são 30 toleradas (`BLITZ.batidasDepois`) e a contagem não aparece mais. Cada partida recomeça do zero. A ronda é o Puliça; para quem joga de Puliça, é a Federal.
- O Puliça Federal está em `CHARS` com `npc: true`: aparece na lista de pilotos, mas não pode ser escolhido.
- No mapa aberto o norte fica para cima e uma unidade do jogo vale 1/6 de metro: `x = leste * 6`, `y = -norte * 6`, a partir da largada.

## Cidade aberta (`br6`)

O mapa do Bangu livre só para andar: sem missão, contagem, relógio, polícia nem ranking. É o lugar para testar ideias antes de levar para as outras fases.

- `passeio: true`, em `22_countries.js`, liga as regras de `26_passeio.js`. `21_geo_br6.js` usa as listas da `br3`, sem copiar.
- A fase nunca chega a `done`, então nada dela vai para o save nem para o ranking.
- **Gasolina** (`set.gas`): os números estão em `GAS`. Os postos são os lugares do mapa com `tipo: "posto"`. Na reserva, `run.alvo` e `run.gps` apontam para o mais perto. Frear dentro do círculo enche o tanque; vazio e parado, o guincho leva ao posto.
- A gasolina só vale aqui, porque mudaria os tempos das corridas. O velocímetro (`set.vel`) pode ser desligado em todas as fases.

## Correio do Pombal (`br4`)

Segunda fase no mapa aberto: seis cartas para entregar aos pilotos do jogo, no pôr do sol, com outra largada e outro trajeto.

- `src/js/21_geo_br4.js` é escrito à mão e reaproveita as ruas da `br3` por referência (não copia os dados). Ali ficam a largada, as cartas (`objetivos`: quem recebe, onde, fala e dica) e os `desafios` montados na rua (`cones`, `feira`, `quebramola`, `obra`, `chegada`).
- `correio: true` liga as regras do fim de `24_missao.js`: é preciso parar no círculo, cada carta tem um prazo e atrasar custa 10 s, mas não acaba com a fase. Não há posto; a ronda das batidas continua.
- O prazo sai do comprimento do caminho e do carro escolhido (`CORREIO.ref` e `CORREIO.folga`). A medalha é pelo número de cartas no prazo: 6 ouro, 5 prata, 3 bronze.
- O melhor tempo e a medalha ficam em `missoes.br4` no save. Não mexe no campeonato nem no que já estava salvo.
- Para testar uma carta, só local: `index.html?fase=br4&depura=3`.

## Testes

`node tools/testes.js` roda tudo em menos de um minuto. É o mesmo que o GitHub roda em cada PR (`.github/workflows/testes.yml`).

- `montagem`: o `build.py` roda, todo módulo está no `ORDER.txt` e o JavaScript não tem erro de sintaxe.
- `corrida:<fase>`: o piloto robô termina sem bater nem ser recolocado, no máximo 10% acima do tempo em `PARS`.
- `aberto:<fase>`: cada objetivo tem rua até a largada, e um robô dirige a missão inteira.
- `enfeites`: o `tools/colisao.js`.
- `navegador:<fase>` e `navegador:menu`: abrem `dist/index.html` no Chrome e jogam pelos botões. Precisam do Playwright.

Para rodar um só: `node tools/testes.js corrida:br5`. Fase nova em `22_countries.js` entra sozinha.

## Controles no celular

- São dois modos (`set.modo`), escolhidos na tela "Como dirigir", que abre uma vez no celular, ou em Ajustes. **Normal** (`normal`, o padrão): duas setas. **Leão** (`leao`): joystick flutuante.
- No Modo Leão, encostar o dedo na zona `#t-joy` (quarto de baixo à esquerda) define o centro, e arrastar para o lado vira na proporção do deslocamento. Soltar, pausar ou abrir um aviso zera a direção.
- O curso (px) e a zona morta estão em `JOY`, em `70_ui.js`. Perto da borda esquerda o curso encolhe, para ainda caber a curva toda.
- `inp.steer` é contínuo de -1 a 1. `softenSteer` (`40_sim.js`) suaviza a direção em velocidade: no teclado e nas setas, só o toque cheio; no joystick (`inp.joy`), o curso inteiro.

## Logo e prévia do link

O pombo no carro é desenhado pixel a pixel em `tools/logo.py`, que grava os ícones em `site/`. O `build.py` copia essa pasta para `dist/`.

- Para mudar o desenho: `python3 tools/logo.py`, `python3 build.py`, `node tools/previa.js` (precisa do Playwright) e `python3 build.py` de novo.
- O título, a descrição e o endereço da imagem estão no começo de `src/head.html`. O endereço precisa ser completo, e a imagem, menor que 600 KB (limite do WhatsApp).
- Os aplicativos guardam a prévia por um tempo. Para forçar a troca, mude o nome de `previa.jpg` (em `head.html` e `previa.js`).

## Mensagens durante a corrida

Nenhuma mensagem aparece no meio da tela com o carro andando. As rápidas (`UI.toast` e a contagem da largada) cobrem o relógio por um instante. As que ficam (contramão, seta do trajeto, polícia) vão em `#h-avisos`: coluna da esquerda e, na fase aberta com o celular em pé, no lugar da legenda do mapa. Mensagem nova deve usar um desses dois lugares.

## Salvamento

O progresso fica no `localStorage` do navegador (`dustline.save.v1` e `dustline.ghost.<especial>`).
Dentro do Claude, o jogo também tenta salvar na conta (`window.claude.use('db')`).
Fora do Claude essa API não existe, e o jogo usa só o `localStorage`, sem erro.

## Ranking online

O top 10 de cada fase, como nos fliperamas: quem entra escreve um apelido, sem login. O jogo (`67_ranking.js`) fala com uma API pequena no Cloudflare, na pasta [`ranking/`](ranking/README.md).

- `RANK.url` é o endereço da API. Vazio, o ranking não aparece em lugar nenhum. Sem internet ou com a API fora do ar, só o quadro do resultado avisa.
- Entram as fases de `RANK.fases`; na API, a mesma lista está em `FASES`, com o menor tempo aceito. Fase nova precisa dos dois. Se o trajeto de uma fase mudar muito, os tempos antigos deixam de valer: apague os dela no banco.
- Só vale a corrida toda no ritmo Normal (`run.ritmo`). Tempos que já estavam no navegador não são enviados.
- O apelido vem de outra pessoa: use sempre `textContent`, nunca `innerHTML`.
- Para testar no computador: `index.html?ranking=http://localhost:8787`, com a API rodando local.

## Fluxo de edição

1. Edite os arquivos em `src/`
2. `python3 build.py`
3. Abra `dist/index.html` para testar
4. Publique `dist/index.html` onde quiser (GitHub Pages, Netlify, Cloudflare Pages...): é um único arquivo estático.

## Admin (catálogo de componentes)

O `build.py` gera também `dist/admin.html`, uma página à parte que não entra no jogo. Com o servidor no ar, abra http://localhost:8000/admin.html

- Mostra um cartão para cada modelo, carro, superfície e tema, lidos direto do código do jogo (`MODEL_DEFS`, `CARS`, `SURFS`, `COUNTRIES`). O que for acrescentado em `src/js/` aparece sozinho.
- O identificador de cada componente é `família:nome`, com o nome do código: `modelo:cabin_red`, `carro:pikku`, `superficie:tarmac`, `tema:fi`. Clique nele para copiar.
- "Comentar" guarda um rascunho no navegador (`localStorage`, chave `rally.admin.comentarios.v1`). "Copiar comentários" monta um texto com uma linha por comentário, para colar no chat.
- O código fica em `src/admin/` (`admin.html`, `admin.css` e os `.js`, juntados em ordem alfabética). O admin carrega os módulos do `ORDER.txt`, menos os dois blobs em base64 e os que ligam o jogo (`70_ui`, `90_main`, `99_gallery`).
- A aba **Mapa** (`src/admin/30_mapa.js`) mostra o bairro inteiro: arrastar anda, a rodinha aproxima, um clique cria uma marcação com texto. De perto aparecem as casas, os carros parados e as árvores que o jogo põe ali. "Copiar marcações" monta uma linha por marcação, com o identificador `mapa:M<n>`, a posição em metros a partir da largada da `br3`, a latitude e a longitude, a rua e o componente do jogo que está naquele ponto. As marcações ficam no navegador (`localStorage`, chave `rally.admin.marcas.v1`).
- Na aba Mapa, o bloco **Testar a fase (debug)** abre o jogo já numa etapa da missão: `index.html?depura=1`, `2` ou `3`, ou `?depura=posto` para começar a 70 m da cancela. Só vale rodando local (`localhost`), e o tempo não é guardado. A lógica está em `DEPURA` e `pulaEtapa` (`24_missao.js`).
- Uma aba nova é um arquivo `.js` em `src/admin/` que chama `Admin.registrarAba({ id, titulo, montar(el) })`.
