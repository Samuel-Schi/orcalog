import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { build } from 'esbuild';
import { montarHeaders } from '../scripts/cloudflare-headers.mjs';

// Portal AT na Cloudflare (plano B da Vercel): rotas, run_worker_first e _headers saem do vercel.json.

const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
const wrangler = JSON.parse(readFileSync('wrangler.json', 'utf8'));

const { outputFiles } = await build({ entryPoints: ['cloudflare/worker.ts'], bundle: true, platform: 'node', format: 'cjs', write: false });
const filename = path.resolve('tests/cloudflare-worker.test.cjs');
const m = new Module(filename);
m.filename = filename;
m.paths = Module._nodeModulePaths(path.resolve('.'));
m._compile(outputFiles[0].text, filename);
const { ROTAS, funcaoDaRota, default: worker } = m.exports;

test('toda rota de Function do vercel.json está no run_worker_first do wrangler.json', () => {
  const exatas = vercel.rewrites.map((r) => r.source).filter((s) => !/[:(]/.test(s));
  const primeiro = new Set(wrangler.assets.run_worker_first);
  for (const rota of exatas) assert.ok(primeiro.has(rota), `${rota} falta no run_worker_first`);
  assert.equal(Object.keys(ROTAS).length, exatas.length);
  assert.equal(wrangler.assets.not_found_handling, 'single-page-application');
  assert.ok(wrangler.compatibility_flags.includes('nodejs_compat'));
});

test('caminho -> Function', () => {
  assert.equal(funcaoDaRota('/api-check-user'), 'check-user');
  assert.equal(funcaoDaRota('/item_padrao/decisao'), 'item-padrao-decisao');
  assert.equal(funcaoDaRota('/trilha_pa/'), 'trilha-pa');
  assert.equal(funcaoDaRota('/.netlify/functions/notificacoes-pa'), 'notificacoes-pa');
  assert.equal(funcaoDaRota('/meus-envios'), '');
  assert.equal(funcaoDaRota('/assets/index-abc.js'), '');
});

test('Worker: tela vai para os assets; rota de API roda a Function', async () => {
  const assets = { fetch: async (req) => new Response(`asset ${new URL(req.url).pathname}`) };
  const tela = await worker.fetch(new Request('https://portal.exemplo/meus-envios'), { ASSETS: assets });
  assert.equal(await tela.text(), 'asset /meus-envios');

  const original = globalThis.fetch;
  globalThis.fetch = async (url) => new Response(JSON.stringify({ items: [{ usuario: 'POSTO01', trilha_ok: 'S' }], url: String(url) }));
  try {
    const api = await worker.fetch(new Request('https://portal.exemplo/trilha_pa?usuario=posto01'), { ASSETS: assets });
    assert.equal(api.status, 200);
    const corpo = await api.json();
    assert.match(corpo.url, /trilha_pa\/progresso\?usuario=POSTO01/);
  } finally {
    globalThis.fetch = original;
  }

  const inexistente = await worker.fetch(new Request('https://portal.exemplo/api/netlify?__fn=nao-existe'), { ASSETS: assets });
  assert.equal(inexistente.status, 404);
});

test('_headers da Cloudflare tem os mesmos cabeçalhos de segurança do vercel.json', () => {
  const texto = montarHeaders(vercel);
  assert.match(texto, /^\/\*\n  Content-Security-Policy: default-src 'self';/m);
  assert.match(texto, /X-Frame-Options: DENY/);
  assert.match(texto, /^\/assets\/\*\n  Cache-Control: public, max-age=31536000, immutable/m);
});
