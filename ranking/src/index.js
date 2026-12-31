// API do ranking do Pombal Rally.
//   GET  /ranking                                    -> { fases: { br5: [linha, ...], ... } }, o top 10 de cada fase
//   POST /ranking { fase, tempo, apelido, piloto }   -> { situacao, pos, linhas }
//     situacao: 'entrou', 'fora' (não coube no top 10) ou 'melhor' (o apelido já tem tempo igual ou melhor)
// linha: { apelido, tempo (ms), piloto, quando (ms) }
import { lerApelido } from './apelido.js';

const TOP = 10, TEMPO_MAX = 3600e3;
// O menor tempo aceito, em ms. O tempo vem do navegador, então isto só barra o impossível.
// Corridas: uns 15% abaixo do melhor piloto robô (tools/pars.js). Mapa aberto: o caminho do GPS a toda, sem frear.
export const FASES = { br5: 120e3, br1: 36e3, br2: 110e3, br3: 95e3, br4: 110e3 };

const SQL_TOP = 'SELECT apelido, tempo, piloto, quando FROM recordes WHERE fase = ? ORDER BY tempo, quando LIMIT ' + TOP;

export default {
  async fetch(req, env) {
    const origem = req.headers.get('Origin') || '', liberada = (env.ORIGENS || '').split(',').map((s) => s.trim()).includes(origem);
    const cab = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    cab['Access-Control-Allow-Origin'] = '*'; // ler é livre, para os links de teste dos PRs; gravar, só de ORIGENS
    const resp = (status, corpo) => new Response(corpo === null ? null : JSON.stringify(corpo), { status, headers: cab });
    try {
      if (new URL(req.url).pathname !== '/ranking') return resp(404, { erro: 'nao_existe' });
      if (req.method === 'OPTIONS') {
        Object.assign(cab, { 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' });
        return resp(204, null);
      }
      if (req.method !== 'GET' && req.method !== 'POST') return resp(405, { erro: 'metodo' });
      const envio = req.method === 'POST', limite = envio ? env.LIMITE_ENVIO : env.LIMITE_LEITURA;
      if (envio && !liberada) return resp(403, { erro: 'origem' });
      if (limite && !(await limite.limit({ key: req.headers.get('CF-Connecting-IP') || '-' })).success) return resp(429, { erro: 'muitas' });
      return envio ? await recebe(req, env, resp) : resp(200, await lista(env));
    } catch (e) {
      console.error(e);
      return resp(500, { erro: 'interno' });
    }
  },
};

async function lista(env) {
  const ids = Object.keys(FASES), r = await env.DB.batch(ids.map((id) => env.DB.prepare(SQL_TOP).bind(id)));
  return { fases: Object.fromEntries(ids.map((id, i) => [id, r[i].results])) };
}

async function recebe(req, env, resp) {
  if (+(req.headers.get('Content-Length') || 0) > 1000) return resp(413, { erro: 'grande' });
  let o; try { o = JSON.parse((await req.text()).slice(0, 1000)); } catch (e) { return resp(400, { erro: 'json' }); }
  if (!o || typeof o !== 'object' || !Object.hasOwn(FASES, o.fase)) return resp(400, { erro: 'fase' });
  const { fase, tempo } = o;
  if (!Number.isInteger(tempo) || tempo < FASES[fase] || tempo > TEMPO_MAX) return resp(422, { erro: 'tempo' });
  const n = lerApelido(o.apelido); if (n.erro) return resp(422, { erro: n.erro });
  const piloto = typeof o.piloto === 'string' && /^[a-z0-9_]{1,16}$/.test(o.piloto) ? o.piloto : '';

  const [frente, meu] = (await env.DB.batch([
    env.DB.prepare('SELECT COUNT(*) AS n FROM recordes WHERE fase = ? AND tempo <= ? AND chave <> ?').bind(fase, tempo, n.chave),
    env.DB.prepare('SELECT tempo FROM recordes WHERE fase = ? AND chave = ?').bind(fase, n.chave),
  ])).map((r) => r.results[0]);
  const pos = frente.n + 1, situacao = meu && meu.tempo <= tempo ? 'melhor' : pos > TOP ? 'fora' : 'entrou';
  if (situacao === 'entrou') { // o WHERE garante que dois envios ao mesmo tempo nunca trocam um tempo bom por um pior
    await env.DB.prepare('INSERT INTO recordes (fase, chave, apelido, tempo, piloto, quando) VALUES (?, ?, ?, ?, ?, ?) ' +
      'ON CONFLICT (fase, chave) DO UPDATE SET apelido = excluded.apelido, tempo = excluded.tempo, piloto = excluded.piloto, quando = excluded.quando WHERE excluded.tempo < recordes.tempo')
      .bind(fase, n.chave, n.apelido, tempo, piloto, Date.now()).run();
  }
  return resp(200, { situacao, pos, apelido: n.apelido, linhas: (await env.DB.prepare(SQL_TOP).bind(fase).all()).results });
}
