import type { Handler } from '@netlify/functions';
import { fetchWithTimeout, handleFunctionError, jsonResponse, methodNotAllowed, parseJsonBody, proxyResponse } from './_shared.js';

// Progresso da trilha de videos do posto (oracle/trilha_pa.sql).
const URL_TRILHA = 'https://g6ddac1ab68a179-database01.adb.sa-saopaulo-1.oraclecloudapps.com/ords/admin/trilha_pa/progresso';

const USUARIO = /^[A-Z0-9._@-]{1,100}$/;
const VIDEOS = /^(ET\d-V\d{2})(,ET\d-V\d{2})*$/;

export const handler: Handler = async (event) => {
  try {
    if (event.httpMethod === 'GET') {
      const usuario = String(event.queryStringParameters?.usuario || '').trim().toUpperCase();
      if (!USUARIO.test(usuario)) return jsonResponse(400, { error: 'Usuário inválido.' });
      const res = await fetchWithTimeout(`${URL_TRILHA}?usuario=${encodeURIComponent(usuario)}`, {
        method: 'GET', headers: { Accept: 'application/json' }
      });
      return proxyResponse(res);
    }
    if (event.httpMethod !== 'POST') return methodNotAllowed(['GET', 'POST']);

    const parsed = parseJsonBody(event);
    if (!parsed.ok) return parsed.response;
    const body = (parsed.value && typeof parsed.value === 'object' ? parsed.value : {}) as Record<string, unknown>;
    const usuario = String(body.usuario || '').trim().toUpperCase();
    const videos = String(body.videos || '').replace(/\s/g, '').toUpperCase();
    const concluida = body.concluida === 'S' ? 'S' : 'N';
    if (!USUARIO.test(usuario)) return jsonResponse(400, { error: 'Usuário inválido.' });
    if (videos && (videos.length > 500 || !VIDEOS.test(videos))) return jsonResponse(400, { error: 'Lista de vídeos inválida.' });

    const res = await fetchWithTimeout(URL_TRILHA, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ usuario, videos, concluida })
    });
    return proxyResponse(res);
  } catch (err) {
    return handleFunctionError(err);
  }
};
