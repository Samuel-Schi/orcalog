// Gera dist-cloudflare/_headers (formato da Cloudflare) a partir dos "headers" do vercel.json: CSP, nosniff, cache de /assets.
// Só roda no build da Cloudflare (npm run cf:build). Fica fora do public/ de propósito: o Netlify também lê _headers.
// Uso: node scripts/cloudflare-headers.mjs [pasta]   (padrão: dist-cloudflare)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

/** "/(.*)" -> "/*", "/assets/(.*)" -> "/assets/*" (só os padrões que o vercel.json usa). */
export function padraoCloudflare(fonte) {
  const convertido = fonte.replace(/\(\.\*\)$/, '*');
  if (/[()[\]:]/.test(convertido)) throw new Error(`Padrão de header sem tradução para a Cloudflare: ${fonte}`);
  return convertido;
}

export function montarHeaders(vercel) {
  return (vercel.headers || [])
    .map((bloco) => [padraoCloudflare(bloco.source), ...bloco.headers.map((h) => `  ${h.key}: ${h.value}`)].join('\n'))
    .join('\n\n') + '\n';
}

// Só executa quando chamado direto (o teste importa as funções sem gerar arquivo).
if (/cloudflare-headers\.mjs$/.test(process.argv[1] || '')) {
  const pasta = process.argv[2] || 'dist-cloudflare';
  if (!existsSync(pasta)) throw new Error(`Pasta ${pasta} não existe: rode o build antes.`);
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));
  writeFileSync(path.join(pasta, '_headers'), montarHeaders(vercel));
  console.log(`_headers gerado em ${pasta}/_headers`);
}
