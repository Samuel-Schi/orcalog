import { oracleApi, parseMaybeJson } from './oracle';

// Trilha de boas-vindas: videos que todo usuario novo assiste antes de usar o portal.
// Banco: oracle/trilha_pa.sql (colunas TRILHA_OK / TRILHA_VIDEOS na tabela de usuarios).
// Video sem link fica "Em gravacao" e nao conta para os 100%.

/**
 * duracao: segundos do vídeo. Vídeo sem duração espera SEGUNDOS_MINIMOS.
 * Lida do MP4 no Drive (regravados da pasta "Trilha do Portal AT", 16/12/2026). Vídeo novo: informe a duração.
 * O vídeo precisa estar aberto a "qualquer pessoa com o link", senão o posto não assiste.
 */
export type VideoTrilha = { codigo: string; titulo: string; descricao: string; url: string; passos: string[]; duracao?: number };
export type EtapaTrilha = { id: number; titulo: string; objetivo: string; videos: VideoTrilha[] };

const drive = (id: string) => `https://drive.google.com/file/d/${id}/view`;

export const ETAPAS: EtapaTrilha[] = [
  {
    id: 1,
    titulo: 'Cadastro e acesso ao portal',
    objetivo: 'Fazer o primeiro cadastro do posto e entrar no Portal AT.',
    videos: [
      {
        codigo: 'ET1-V01', titulo: 'Cadastro no Portal AT', url: drive('1LtQ8tjEqZia8V6VwyMBqEGr_NL-K2sW2'), duracao: 87,
        descricao: 'Passo a passo do cadastro inicial do posto no Portal AT.',
        passos: ['Abra o link oficial do Portal AT no navegador.', 'Preencha os dados do posto.', 'Confirme o cadastro para liberar o acesso.']
      },
      {
        codigo: 'ET1-V02', titulo: 'Acesso ao Portal AT', url: drive('13oR9gJg1s6ajY9QdkhREVE1rQX9L38oS'), duracao: 30,
        descricao: 'Como entrar, conhecer a tela inicial e os menus do portal.',
        passos: ['Informe a chave de acesso e a senha na tela de login.', 'Confira se os dados do posto estão corretos.', 'Use o menu para chegar aos orçamentos.']
      }
    ]
  },
  {
    id: 2,
    titulo: 'Planilha e envio do orçamento',
    objetivo: 'Preencher a planilha padrão e enviar o orçamento pelo portal.',
    videos: [
      {
        codigo: 'ET2-V01', titulo: 'Preenchimento da planilha (orçamento e garantia)', url: drive('1pXACQHO19QXTeKF7MCZTwMrcKBRwgE4c'), duracao: 188,
        descricao: 'Como preencher cada coluna obrigatória da planilha, no lançamento de orçamento e de garantia.',
        passos: ['Baixe o modelo atualizado da planilha.', 'Preencha os campos obrigatórios sem mudar as colunas.', 'Salve no formato original antes de enviar.']
      },
      {
        codigo: 'ET2-V02', titulo: 'Envio de orçamento com avaria estética', url: drive('1AMA-wAD52e8CayUf6KjSwUTI54YEuO0K'), duracao: 116,
        descricao: 'Envio do orçamento quando o produto tem avaria estética (com as fotos da avaria).',
        passos: ['Abra Importar Orçamento.', 'Envie a planilha preenchida e confira os itens.', 'Envie o lote e acompanhe o protocolo.']
      },
      {
        codigo: 'ET2-V03', titulo: 'Envio de orçamento sem avaria estética', url: drive('1Ps564ZUTrjo3BQ7ZsnhnfZ_PtChlwFCY'), duracao: 80,
        descricao: 'Envio do orçamento quando o produto não tem avaria estética.',
        passos: ['Revise o orçamento antes de confirmar.', 'Confira se os anexos e os campos obrigatórios foram aceitos.', 'Finalize o lote em Meus Envios para ir à análise.']
      }
    ]
  },
  {
    id: 3,
    titulo: 'Negociação e retorno do orçamento',
    objetivo: 'Acompanhar a análise, responder propostas e ver o resultado.',
    videos: [
      {
        codigo: 'ET3-V01', titulo: 'Negociação dos produtos', url: drive('1JELeCgcCgmjtXq_3WHAT6u3Q_gislBEg'), duracao: 74,
        descricao: 'Como funciona a negociação de valores pelo portal.',
        passos: ['Abra o orçamento em negociação em Meus Envios.', 'Confira itens, valores e a observação do AT.', 'Aceite, faça contraproposta ou recuse.']
      },
      {
        codigo: 'ET3-V02', titulo: 'Retorno do orçamento', url: drive('1rXRvcqodWD7X6kZDRIx2BbK6FvagvZx6'), duracao: 53,
        descricao: 'Como consultar o resultado da análise.',
        passos: ['Encontre o orçamento com retorno.', 'Confira os itens e os valores aprovados.', 'Siga para o romaneio de retorno.']
      }
    ]
  },
  {
    id: 4,
    titulo: 'Romaneio de retorno',
    objetivo: 'Gerar e imprimir o romaneio que acompanha os produtos.',
    videos: [
      {
        codigo: 'ET4-V01', titulo: 'Impressão do romaneio de retorno', url: drive('18o7Mo-7Mx73b4ZghPw6Xvs7_QyRw7ycA'), duracao: 45,
        descricao: 'Como localizar, gerar e imprimir o romaneio sem erros.',
        passos: ['Abra Romaneio e encontre o lote.', 'Gere a prévia e imprima.', 'Confira itens e quantidades antes do envio.']
      }
    ]
  },
  {
    id: 5,
    titulo: 'Notas fiscais e pagamento',
    objetivo: 'Enviar as notas de produto e de serviço e acompanhar o pagamento.',
    videos: [
      {
        codigo: 'ET5-V01', titulo: 'Envio e acompanhamento das notas fiscais', url: drive('1Z2GoVzl_PovqFdRmdDI9ulbdX8Pou7rT'), duracao: 102,
        descricao: 'Como anexar as notas de produto e de serviço e acompanhar o pagamento.',
        passos: ['Separe as notas de produto e de serviço.', 'Envie cada nota no protocolo certo, em Pagamentos.', 'Acompanhe a situação até o pagamento.']
      }
    ]
  }
];

/** Vídeos que contam para os 100%, na ordem da trilha. */
export const VIDEOS_OBRIGATORIOS = ETAPAS.flatMap((e) => e.videos.filter((v) => v.url));
const CODIGOS_OBRIGATORIOS = new Set(VIDEOS_OBRIGATORIOS.map((v) => v.codigo));

/** Vídeo sem duração cadastrada: tempo mínimo padrão antes de liberar "Concluí este vídeo". */
export const SEGUNDOS_MINIMOS = 40;
/** O botão libera esta quantidade de segundos antes do fim do vídeo. */
export const FOLGA_FIM_SEGUNDOS = 20;

/**
 * Tempo com o vídeo aberto antes de liberar "Concluí este vídeo": a duração menos 20 s
 * (o Drive não avisa quando o vídeo termina). Vídeo com menos de 40 s espera pelo menos a metade.
 */
export const segundosMinimos = (video: Pick<VideoTrilha, 'duracao'>) => {
  if (!video.duracao || video.duracao <= 0) return SEGUNDOS_MINIMOS;
  const duracao = Math.ceil(video.duracao);
  return Math.max(duracao - FOLGA_FIM_SEGUNDOS, Math.ceil(duracao / 2));
};

/** Link do Drive ou do YouTube no formato que abre dentro da página. */
export const linkIncorporado = (url: string) => {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}?rel=0`;
  const dr = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (dr) return `https://drive.google.com/file/d/${dr[1]}/preview`;
  return url;
};

export const percentual = (vistos: Iterable<string>) => {
  const feitos = [...new Set(vistos)].filter((c) => CODIGOS_OBRIGATORIOS.has(c)).length;
  return VIDEOS_OBRIGATORIOS.length ? Math.round((feitos / VIDEOS_OBRIGATORIOS.length) * 100) : 100;
};

export const trilhaCompleta = (vistos: Iterable<string>) => {
  const v = new Set(vistos);
  return VIDEOS_OBRIGATORIOS.every((x) => v.has(x.codigo));
};

/** Na primeira vez a trilha é em ordem: um vídeo abre quando os obrigatórios anteriores foram vistos. */
export const videoLiberado = (codigo: string, vistos: Set<string>, concluida: boolean) => {
  if (concluida) return true;
  const i = VIDEOS_OBRIGATORIOS.findIndex((v) => v.codigo === codigo);
  if (i < 0) return true;
  return VIDEOS_OBRIGATORIOS.slice(0, i).every((v) => vistos.has(v.codigo));
};

/** Ordem da trilha e só códigos conhecidos, no formato que o banco aceita. */
export const ordenarVistos = (vistos: Iterable<string>) => {
  const v = new Set(vistos);
  return ETAPAS.flatMap((e) => e.videos.map((x) => x.codigo)).filter((c) => v.has(c));
};

// ---------- Estado no navegador (para o bloqueio não depender de rede em cada tela) ----------

export type ProgressoTrilha = { usuario: string; ok: boolean; vistos: string[] };
const CHAVE = 'gat_trilha';

export const lerProgressoLocal = (): ProgressoTrilha | null => {
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE) || 'null') as ProgressoTrilha | null;
    const usuario = (localStorage.getItem('gat_user') || '').toUpperCase();
    return p && p.usuario === usuario ? p : null;
  } catch {
    return null;
  }
};

export const gravarProgressoLocal = (p: ProgressoTrilha) => {
  try { localStorage.setItem(CHAVE, JSON.stringify(p)); } catch { /* sem storage */ }
};

/** Só bloqueia quando o banco disse que falta (sem resposta do banco, o portal segue liberado). */
export const trilhaPendente = () => {
  const p = lerProgressoLocal();
  return !!p && !p.ok;
};

// ---------- Banco ----------

/** Progresso salvo no banco, ou null se o serviço não respondeu (ainda sem o SQL, rede fora etc.). */
export async function buscarTrilha(usuario: string): Promise<ProgressoTrilha | null> {
  const u = usuario.trim().toUpperCase();
  if (!u) return null;
  try {
    const res = await oracleApi.get('/trilha_pa', { params: { usuario: u, _ts: Date.now() }, timeout: 8000 });
    const dados = parseMaybeJson(res.data);
    const item = Array.isArray(dados?.items) ? dados.items[0] : null;
    if (!item) return null;
    const vistos = String(item.trilha_videos ?? item.TRILHA_VIDEOS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    return { usuario: u, ok: String(item.trilha_ok ?? item.TRILHA_OK ?? '').toUpperCase() === 'S', vistos };
  } catch {
    return null;
  }
}

export async function salvarTrilha(usuario: string, vistos: Iterable<string>, concluida: boolean) {
  await oracleApi.post('/trilha_pa', {
    usuario: usuario.trim().toUpperCase(),
    videos: ordenarVistos(vistos).join(','),
    concluida: concluida ? 'S' : 'N'
  }, { headers: { 'Content-Type': 'application/json' }, timeout: 12000 });
}
