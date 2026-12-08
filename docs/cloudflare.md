# Portal AT na Cloudflare (plano B da Vercel)

Hoje o portal roda na **Vercel** (principal) e no Netlify. A Cloudflare fica **pronta, sem publicar**: quando
precisar, são os passos abaixo. Nada aqui muda a Vercel nem o Netlify.

## Como funciona

| Peça | Arquivo | Observação |
|---|---|---|
| Worker | `cloudflare/worker.ts` | Recebe só as rotas de API e roda as mesmas Functions de `netlify/functions` pelo adaptador da Vercel (`api/netlify.ts`). |
| Rotas | `vercel.json` (`rewrites`) | O Worker lê as rotas daqui. Rota nova: `vercel.json` + `run_worker_first` do `wrangler.json` (o teste `tests/cloudflare.test.mjs` acusa se faltar). |
| Telas e assets | `wrangler.json` (`assets`) | `dist-cloudflare/`, fallback de SPA para o `index.html`. Telas e `/assets` não chamam o Worker (não gastam cota). |
| Cabeçalhos | `scripts/cloudflare-headers.mjs` | Gera `dist-cloudflare/_headers` com o CSP e o cache de `/assets` do `vercel.json`. |
| Segredos | `.dev.vars.example` | Lista do que cadastrar. Em local o wrangler também lê o `.env`. |

O build da Cloudflare vai para `dist-cloudflare/` (ignorado no git) e nunca mexe no `dist/`.

## Testar local

```powershell
npm.cmd run cf:dev      # build + wrangler dev em http://localhost:8787
```

Testado em 08/12/2026 (wrangler 4.171): telas, fallback de SPA, CSP, cache de `/assets`, `/trilha_pa` no ORDS,
`/pagamentos_supa` no Supabase e assinatura RSA + `Buffer` do upload do Drive no runtime da Cloudflare.

## Ativar (quando precisar)

1. Conta Cloudflare e login: `npx wrangler@4 login` (abre o navegador).
2. Segredos (mesmos valores da Vercel), um por vez:
   ```powershell
   npx wrangler@4 secret put SUPABASE_URL
   npx wrangler@4 secret put SUPABASE_SERVICE_ROLE_KEY
   npx wrangler@4 secret put SUPABASE_ORCAMENTOS_URL
   npx wrangler@4 secret put SUPABASE_ORCAMENTOS_SERVICE_ROLE_KEY
   npx wrangler@4 secret put GOOGLE_SERVICE_ACCOUNT_JSON_ENVIO
   ```
   (os opcionais estão no `.dev.vars.example`).
3. Publicar: `npm.cmd run cf:deploy` (typecheck + build + deploy). Sai num endereço `portal-at.<conta>.workers.dev`.
4. Domínio próprio, se for trocar de vez: Workers > portal-at > Settings > Domains & Routes.

## Atenção

- **Plano:** o upload de fotos/notas (`upload-foto-drive`) assina o token do Google e processa arquivos em base64.
  No teste local, 3 MB levaram 11 a 36 ms de CPU; o plano gratuito limita 10 ms por chamada. Para uso real,
  usar o **Workers Paid** (US$ 5/mês, até 30 s de CPU). As outras Functions cabem no gratuito.
- **Tempo de resposta:** a Vercel dá 60 s (`maxDuration`); no Worker o limite é de CPU, não de espera de rede,
  então chamadas lentas ao ORDS/Supabase não são cortadas pelo tempo de espera.
- **CSP:** se o portal ganhar domínio novo em `connect-src`, mudar no `vercel.json` (vale para os dois).
