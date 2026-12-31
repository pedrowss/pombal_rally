# API do ranking

Um Worker do Cloudflare com um banco D1 (SQLite). Cabe no plano grátis e não tem dependências.

- `src/index.js`: as duas rotas, `GET /ranking` e `POST /ranking`. `FASES` tem o menor tempo aceito em cada fase.
- `src/apelido.js`: o que vale como apelido e a lista de palavras proibidas.
- `migrations/`: a tabela `recordes`, uma linha por apelido em cada fase, com o melhor tempo dele.

O tempo é medido no navegador, então dá para recusar o impossível, mas não toda trapaça. Há limite de envios por minuto, e só o site do jogo (`ORIGENS`) pode gravar. Ler é livre: os links de teste dos PRs mostram o ranking, mas não gravam. O endereço de internet de quem joga não é guardado.

## Testar

```
node ranking/teste.mjs          # regras da API, sem instalar nada (Node 22)
```

Com o jogo, em dois terminais:

```
cd ranking
npx wrangler d1 migrations apply pombal-ranking --local
npx wrangler dev --var ORIGENS:http://localhost:8000
```
```
python3 build.py && python3 -m http.server 8000 --directory dist
```

Abra http://localhost:8000/?ranking=http://localhost:8787

## Publicar

```
cd ranking
npx wrangler login
npx wrangler d1 create pombal-ranking        # só para começar outro banco: o atual já está no wrangler.toml
npx wrangler d1 migrations apply pombal-ranking --remote
npx wrangler deploy                          # mostra o endereço, que vai em RANK.url (src/js/67_ranking.js)
```

Se o endereço do jogo mudar, acrescente o novo em `ORIGENS`, no `wrangler.toml`, e publique de novo.

Mudar a API pede um `wrangler deploy` novo: o merge na `main` publica só o jogo.

## Apagar um recorde

No painel do Cloudflare, em D1, abra `pombal-ranking` e use o Console:

```sql
SELECT * FROM recordes WHERE fase = 'br5' ORDER BY tempo;
DELETE FROM recordes WHERE fase = 'br5' AND chave = 'APELIDO';
```
