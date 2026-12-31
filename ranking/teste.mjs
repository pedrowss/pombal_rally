// Testa a API sem Cloudflare e sem instalar nada: o D1 vira um SQLite na memória.
// Uso:  node ranking/teste.mjs      (Node 22 ou mais novo)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import api, { FASES } from './src/index.js';
import { lerApelido } from './src/apelido.js';

const ORIGEM = 'https://jogo.exemplo';
function ambiente() {
  const bd = new DatabaseSync(':memory:'); bd.exec(readFileSync(new URL('./migrations/0001_recordes.sql', import.meta.url), 'utf8'));
  const prepare = (sql) => ({ v: [], bind(...v) { this.v = v; return this; }, async all() { return { results: bd.prepare(sql).all(...this.v) }; }, async run() { bd.prepare(sql).run(...this.v); } });
  return { ORIGENS: ORIGEM, DB: { prepare, batch: (l) => Promise.all(l.map((s) => s.all())) } };
}
const chama = async (env, corpo, cab = { Origin: ORIGEM }) => {
  const r = await api.fetch(new Request('https://api/ranking', corpo === undefined ? { headers: cab } : { method: 'POST', headers: cab, body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) }), env);
  return { status: r.status, cors: r.headers.get('Access-Control-Allow-Origin'), ...(await r.json()) };
};
const t = (apelido, tempo, mais) => ({ fase: 'br5', apelido, tempo, piloto: 'bibi', ...mais });

{ // banco zerado, primeiro recorde, melhora e piora
  const env = ambiente();
  assert.deepEqual((await chama(env)).fases, Object.fromEntries(Object.keys(FASES).map((f) => [f, []])));
  let r = await chama(env, t('  joão ', 150000)); assert.equal(r.situacao, 'entrou'); assert.equal(r.pos, 1); assert.equal(r.linhas[0].apelido, 'JOÃO'); assert.equal(r.cors, ORIGEM);
  r = await chama(env, t('JOAO', 155000)); assert.equal(r.situacao, 'melhor'); assert.equal(r.linhas[0].tempo, 150000);
  r = await chama(env, t('Joao', 145000)); assert.equal(r.situacao, 'entrou'); assert.equal(r.linhas.length, 1); assert.equal(r.linhas[0].tempo, 145000);
  r = await chama(env, t('Ana', 145000)); assert.equal(r.pos, 2, 'no empate, quem fez primeiro fica na frente');
  assert.equal((await chama(env)).fases.br1.length, 0);
}
{ // só dez aparecem; quem não cabe não entra; quem é empurrado para fora continua guardado
  const env = ambiente();
  for (let i = 0; i < 10; i++) await chama(env, t('P' + i, 140000 + i * 1000));
  assert.equal((await chama(env, t('LENTO', 150000))).situacao, 'fora');
  const r = await chama(env, t('RAPIDO', 130000)); assert.equal(r.pos, 1); assert.equal(r.linhas.length, 10); assert.ok(!r.linhas.some((l) => l.apelido === 'P9'));
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM recordes').all()).results[0].n, 11);
}
{ // recusas
  const env = ambiente(), st = async (c, cab) => (await chama(env, c, cab)).status;
  for (const [fase, min] of Object.entries(FASES)) { assert.equal(await st(t('ANA', min - 1, { fase })), 422); assert.equal(await st(t('ANA', min, { fase })), 200); }
  for (const x of [NaN, '150000', 150000.5, -1, 4e6, null]) assert.equal(await st(t('ANA', x)), 422);
  assert.equal(await st(t('ANA', 150000, { fase: 'constructor' })), 400); assert.equal(await st('{'), 400); assert.equal(await st('null'), 400);
  assert.equal(await st(t('ANA', 150000), {}), 403); assert.equal(await st(t('ANA', 150000), { Origin: 'https://outro' }), 403);
  assert.equal((await chama(env, t('BIA', 150000, { piloto: '<b>' }))).linhas.find((l) => l.apelido === 'BIA').piloto, '');
  env.LIMITE_ENVIO = { limit: async () => ({ success: false }) }; assert.equal(await st(t('ANA', 150000)), 429); assert.equal(await st(undefined), 200);
}
{ // apelidos
  for (const s of ['PEDRO', 'Zé', 'ÇA VA', 'AAA', 'J.P.', 'DEPUTADO', 'PICAPE', 'ENVIADO', 'TEMPORADA', 'CAROLA', 'CUCA', 'VIADUTO', 'KKK', 'NAZIRA', 'PINTO', '790', 'BANGU 40']) assert.ok(!lerApelido(s).erro, s);
  for (const s of ['', 'A', '..', '<img>', 'A&B', 'ABCDEFGHIJKLM', 'Привет', 'A\u202eBC', 'a\u0336b\u0336', '😀😀', 5, null, 'x'.repeat(99)]) assert.equal(lerApelido(s).erro, 'apelido_invalido', String(s));
  for (const s of ['PUTA', 'p.u.t.a', 'P U T A', 'PUUUTA', 'PORRRRA', 'M3RDA', 'cú', 'PUTA 123', 'puta123', 'O CARALHO', 'FDP', 'C4R4LHO']) assert.equal(lerApelido(s).erro, 'apelido_proibido', s);
}
console.log('ranking: ok');
