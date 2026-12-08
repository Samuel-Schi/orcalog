import assert from 'node:assert/strict';
import Module from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { build } from 'esbuild';

const carregar = async (entrada, nome) => {
  const { outputFiles } = await build({ entryPoints: [entrada], bundle: true, platform: 'node', format: 'cjs', write: false });
  const filename = path.resolve(`tests/${nome}.test.cjs`);
  const m = new Module(filename);
  m.filename = filename;
  m.paths = Module._nodeModulePaths(path.resolve('.'));
  m._compile(outputFiles[0].text, filename);
  return m.exports;
};

const { handler } = await carregar('netlify/functions/trilha-pa.ts', 'trilha-pa');
const trilha = await carregar('src/lib/trilha.ts', 'trilha-lib');

const comFetch = async (falso, fn) => {
  const original = globalThis.fetch;
  globalThis.fetch = falso;
  try { return await fn(); } finally { globalThis.fetch = original; }
};

test('GET consulta o progresso do usuário em maiúsculas', async () => {
  const r = await comFetch(async (url, init) => {
    assert.equal(new URL(url).searchParams.get('usuario'), 'POSTO01');
    assert.equal(init.method, 'GET');
    return new Response(JSON.stringify({ items: [{ usuario: 'POSTO01', trilha_ok: 'N', trilha_videos: 'ET1-V01' }] }));
  }, () => handler({ httpMethod: 'GET', queryStringParameters: { usuario: ' posto01 ' } }, {}));
  assert.equal(r.statusCode, 200);
  assert.equal(JSON.parse(r.body).items[0].trilha_videos, 'ET1-V01');
});

test('POST manda usuário, vídeos e conclusão normalizados', async () => {
  const r = await comFetch(async (_url, init) => {
    assert.equal(init.method, 'POST');
    assert.deepEqual(JSON.parse(init.body), { usuario: 'POSTO01', videos: 'ET1-V01,ET1-V02', concluida: 'S' });
    return new Response('{"ok":true}');
  }, () => handler({ httpMethod: 'POST', body: JSON.stringify({ usuario: 'posto01', videos: 'et1-v01, et1-v02', concluida: 'S' }) }, {}));
  assert.equal(r.statusCode, 200);
});

test('rejeita usuário ou lista de vídeos inválidos sem chamar o banco', async () => {
  await comFetch(async () => { throw new Error('não devia chamar o banco'); }, async () => {
    assert.equal((await handler({ httpMethod: 'GET', queryStringParameters: {} }, {})).statusCode, 400);
    assert.equal((await handler({ httpMethod: 'GET', queryStringParameters: { usuario: "x' or 1=1" } }, {})).statusCode, 400);
    assert.equal((await handler({ httpMethod: 'POST', body: JSON.stringify({ usuario: 'A', videos: 'ET1-V01;drop' }) }, {})).statusCode, 400);
    assert.equal((await handler({ httpMethod: 'DELETE' }, {})).statusCode, 405);
  });
});

test('percentual conta só os vídeos com link; o em gravação fica de fora', () => {
  const obrig = trilha.VIDEOS_OBRIGATORIOS.map((v) => v.codigo);
  assert.ok(!obrig.includes('ET2-V01'));
  assert.equal(trilha.percentual([]), 0);
  assert.equal(trilha.percentual(obrig.slice(0, 2)), Math.round((2 / obrig.length) * 100));
  assert.equal(trilha.percentual([...obrig, 'ET2-V01', 'XX']), 100);
  assert.equal(trilha.trilhaCompleta(obrig), true);
  assert.equal(trilha.trilhaCompleta(obrig.slice(1)), false);
});

test('na primeira vez a trilha é em ordem; depois de concluída tudo fica aberto', () => {
  const [a, b, c] = trilha.VIDEOS_OBRIGATORIOS.map((v) => v.codigo);
  assert.equal(trilha.videoLiberado(a, new Set(), false), true);
  assert.equal(trilha.videoLiberado(b, new Set(), false), false);
  assert.equal(trilha.videoLiberado(b, new Set([a]), false), true);
  assert.equal(trilha.videoLiberado(c, new Set([a]), false), false);
  assert.equal(trilha.videoLiberado(c, new Set(), true), true);
  assert.deepEqual(trilha.ordenarVistos([b, 'ZZ', a]), [a, b]);
});

test('link do Drive e do YouTube abrem dentro da página', () => {
  assert.equal(trilha.linkIncorporado('https://drive.google.com/file/d/abc_1/view?usp=drive_link'), 'https://drive.google.com/file/d/abc_1/preview');
  assert.equal(trilha.linkIncorporado('https://youtu.be/dQw4w9WgXcQ'), 'https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0');
});
