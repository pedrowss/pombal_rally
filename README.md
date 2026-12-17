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
  js/21_scripts.js   STAGE_SCRIPTS: o "roteiro" de cada especial (retas, curvas, larguras)
  js/22_countries.js COUNTRIES, STAGES, RIVALS, pontuação, horário do dia/clima
  js/23_pars.js      PARS: tempo de referência de cada especial (base das medalhas)
  js/30_world.js     mundo: chão em chunks 128 px, rios/lagos, posicionamento do cenário
  js/40_sim.js       física do carro a 120 Hz, colisões, regras da especial, piloto robô, fantasma
  js/50_render.js    câmera, partículas, luzes, clima, desenho de cada quadro
  js/60_audio.js     som 100% sintetizado com Web Audio (motor, pedras, etc.)
  js/61_voice.js     voz do navegador: um MP3 em base64 (~330 KB) + mapa de trechos
  js/65_career.js    progresso salvo, medalhas, prêmios, desbloqueio, campeonato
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

## Salvamento

O progresso fica no `localStorage` do navegador (`dustline.save.v1` e `dustline.ghost.<especial>`).
Dentro do Claude, o jogo também tenta salvar na conta (`window.claude.use('db')`).
Fora do Claude essa API não existe, e o jogo usa só o `localStorage`, sem erro.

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
- Uma aba nova (a do mapa está reservada) é um arquivo `.js` em `src/admin/` que chama `Admin.registrarAba({ id, titulo, montar(el) })`.
