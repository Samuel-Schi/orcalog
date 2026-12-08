import { atender } from '../api/netlify';
import vercel from '../vercel.json';

/*
 * Portal AT na Cloudflare (Workers + Static Assets). Plano B da Vercel: mesmo código, mesmas Functions.
 * - As rotas das Functions vêm do vercel.json ("rewrites"): nada de uma quarta lista para manter.
 * - Cada pedido vira o "event" do Netlify pelo mesmo adaptador da Vercel (api/netlify.ts).
 * - O resto (telas, /assets) é servido pelos Static Assets, com fallback de SPA para o index.html.
 * - O wrangler.json só chama o Worker nessas rotas (run_worker_first): telas e assets não gastam Worker.
 * Variáveis/segredos (SUPABASE_*, GOOGLE_*) chegam em process.env pelo nodejs_compat. Ver docs/cloudflare.md.
 */

type Fetcher = { fetch: (request: Request) => Promise<Response> };
type Env = { ASSETS: Fetcher };

const DESTINO = /^\/api\/netlify\?__fn=([a-z0-9-]+)$/;

/** Caminho exato -> nome da Function, a partir dos rewrites do vercel.json. */
export const ROTAS: Record<string, string> = Object.fromEntries(
  vercel.rewrites
    .map((r) => [r.source, r.destination.match(DESTINO)?.[1]] as const)
    .filter((par): par is readonly [string, string] => !!par[1] && !/[:(]/.test(par[0]))
);

/** Nome da Function para o caminho, ou '' se for tela/arquivo estático. */
export function funcaoDaRota(caminho: string): string {
  const semBarra = caminho.length > 1 ? caminho.replace(/\/+$/, '') : caminho;
  if (ROTAS[semBarra]) return ROTAS[semBarra];
  const direta = semBarra.match(/^\/(?:\.netlify\/functions|api\/netlify)\/([a-z0-9-]+)$/);
  return direta?.[1] ?? '';
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const nome = funcaoDaRota(url.pathname) || (url.pathname === '/api/netlify' ? url.searchParams.get('__fn') ?? '' : '');
    if (!nome) return env.ASSETS.fetch(request);
    url.searchParams.set('__fn', nome);
    return atender(new Request(url, request));
  }
};
