import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { normalizar } from './faqBase';
import { oracleApi, ORACLE_ENDPOINTS, parseMaybeJson } from './oracle';

type EtapaPagamento = 'aguardando' | 'validacao' | 'solicitado' | 'pago';

/** Etapa do pagamento do protocolo (mesma regra da tela Pagamentos; EM_PAGAMENTO é o nome antigo de "solicitado"). */
const etapaPagamento = (status?: string | null): EtapaPagamento => {
  const s = String(status || '').trim().toUpperCase();
  if (!s || s === 'AGUARDANDO_NOTA') return 'aguardando';
  if (s === 'PAGAMENTO_SOLICITADO' || s === 'EM_PAGAMENTO') return 'solicitado';
  if (s === 'PAGO') return 'pago';
  return 'validacao';
};

// Assistente com os dados do próprio posto: status de um protocolo, o que falta fazer, propostas
// e saldo a faturar. Usa as mesmas consultas das telas (Meus Envios e Pagamentos), só quando a
// pergunta pede, e guarda 1 minuto em memória para não gerar requisição a cada mensagem.

export type Intencao = 'protocolo' | 'pendencias' | 'propostas' | 'saldo' | 'lotes';

type LinhaEnvio = { protocolo?: string | null; status?: number | string | null; status_text?: string | null; orcamento_pronto?: boolean | null; envio_finalizado?: boolean | null; total_orcamento?: number | string | null };
type LinhaNegociacao = { protocolo?: string | null; status?: string | null; acao_pendente_de?: string | null; valor_proposto_at?: number | string | null };
type LinhaPagamento = { protocolo?: string | null; pagamento_status?: string | null; total_protocolo?: number | null; produto_faturado?: number | null; servico_faturado?: number | null };

export type DadosPosto = { envios: LinhaEnvio[]; negociacoes: LinhaNegociacao[]; pagamentos: LinhaPagamento[] };

export type Situacao = 'montagem' | 'pendente' | 'analise' | 'negociacao' | 'finalizado';
export type Lote = {
  protocolo: string; itens: number; situacao: Situacao; semOrcamento: number; propostaAberta: boolean;
  valorProposto: number | null; totalPedido: number;
  pagamento: { etapa: ReturnType<typeof etapaPagamento>; total: number; saldo: number } | null;
};

const PROTOCOLO = /\bP\d{2,5}-\d{2,6}\b/i;
const chave = (p?: string | null) => String(p || '').trim().toUpperCase();
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Qual pergunta sobre os dados do posto (ou null = pergunta geral, vai para o FAQ). */
export function intencaoDados(texto: string): { tipo: Intencao; protocolo?: string } | null {
  const t = normalizar(texto);
  const protocolo = texto.match(PROTOCOLO)?.[0]?.toUpperCase();
  if (protocolo) return { tipo: 'protocolo', protocolo };
  // Só frases sobre os dados da pessoa ("meus lotes", "tenho proposta?"). "O que significa pendente?" segue para o FAQ.
  if (/\bo que (eu )?(falta|preciso|tenho que|devo)( eu)? (fazer|resolver)\b|\bminhas pendencias\b|\btenho (alguma )?pendencia/.test(t)) return { tipo: 'pendencias' };
  const meu = /\b(meu|meus|minha|minhas|tenho|temos|nosso|nossa|nossos|nossas)\b/.test(t);
  // "Como envio minha nota?" e "onde baixo..." são dúvidas de uso: ficam no FAQ.
  if (!meu || /\b(esqueci|onde)\b|\bcomo (eu )?(envio|enviar|mando|mandar|faco|fazer|anexo|respondo|corrijo|imprimo|crio|baixo|preencho|vejo|acho)\b/.test(t)) return null;
  if (/\b(proposta|propostas|negociacao|negociacoes|contraproposta)\b/.test(t)) return { tipo: 'propostas' };
  if (/\b(saldo|faturar|receber|dinheiro|a pagar)\b/.test(t)) return { tipo: 'saldo' };
  if (/\b(lote|lotes|envio|envios|protocolo|protocolos|orcamentos|status|situacao|andamento)\b/.test(t)) return { tipo: 'lotes' };
  return null;
}

function situacaoItem(l: LinhaEnvio): Situacao {
  const s = num(l.status);
  if (s === 8 || chave(l.status_text) === 'MONTAGEM') return 'montagem';
  if (s === 4 || s === 10) return 'finalizado';
  if (s === 7) return 'negociacao';
  if (s === 3) return 'analise';
  return 'pendente';
}

// O lote fica na situação do item mais "atrasado": um item em montagem segura o lote inteiro.
const ORDEM: Situacao[] = ['montagem', 'negociacao', 'pendente', 'analise', 'finalizado'];

export function montarLotes(dados: DadosPosto): Lote[] {
  const negociacao = new Map<string, LinhaNegociacao>();
  for (const n of dados.negociacoes) { const k = chave(n.protocolo); if (k && !negociacao.has(k)) negociacao.set(k, n); }
  const pagamento = new Map<string, LinhaPagamento>();
  for (const p of dados.pagamentos) { const k = chave(p.protocolo); if (k && !pagamento.has(k)) pagamento.set(k, p); }

  const porProtocolo = new Map<string, LinhaEnvio[]>();
  for (const e of dados.envios) { const k = chave(e.protocolo); if (k) porProtocolo.set(k, [...(porProtocolo.get(k) ?? []), e]); }

  return [...porProtocolo.entries()].map(([protocolo, itens]) => {
    const situacoes = itens.map(situacaoItem);
    const situacao = ORDEM.find((s) => situacoes.includes(s)) ?? 'pendente';
    const neg = negociacao.get(protocolo);
    const pag = pagamento.get(protocolo);
    const total = num(pag?.total_protocolo);
    return {
      protocolo,
      itens: itens.length,
      situacao,
      semOrcamento: itens.filter((i) => situacaoItem(i) === 'montagem' && i.orcamento_pronto === false && i.envio_finalizado !== true).length,
      propostaAberta: chave(neg?.acao_pendente_de) === 'POSTO',
      valorProposto: neg?.valor_proposto_at != null ? num(neg.valor_proposto_at) : null,
      totalPedido: itens.reduce((s, i) => s + num(i.total_orcamento), 0),
      pagamento: pag ? { etapa: etapaPagamento(pag.pagamento_status), total, saldo: Math.max(0, Number((total - num(pag.produto_faturado) - num(pag.servico_faturado)).toFixed(2))) } : null
    };
  });
}

const NOME_SITUACAO: Record<Situacao, string> = {
  montagem: 'Montagem (ainda não finalizado)', pendente: 'Pendente (na fila do AT)', analise: 'Em análise pelo AT',
  negociacao: 'Em negociação', finalizado: 'Finalizado'
};
const NOME_ETAPA = { aguardando: 'Aguardando nota', validacao: 'Em validação', solicitado: 'Pagamento solicitado', pago: 'Pago' } as const;

const linkLote = (p: string) => <Link to={`/meus-envios?protocolo=${encodeURIComponent(p)}`}>{p}</Link>;

function proximoPasso(l: Lote): ReactNode {
  if (l.propostaAberta) return <>O AT enviou uma proposta{l.valorProposto != null ? <> de <b>{moeda(l.valorProposto)}</b></> : null}. Responda em {linkLote(l.protocolo)}: aceitar, recusar ou contraproposta.</>;
  if (l.situacao === 'montagem' && l.semOrcamento) return <>{l.semOrcamento} item(ns) sem orçamento. Abra {linkLote(l.protocolo)} e clique em <b>Corrigir</b>; depois finalize o lote.</>;
  if (l.situacao === 'montagem') return <>Falta você clicar em <b>Finalizar lote</b> em {linkLote(l.protocolo)}. Sem isso, ele não vai para a análise.</>;
  if (l.situacao === 'finalizado' && l.pagamento) {
    if (l.pagamento.etapa === 'pago') return <>Pagamento concluído.</>;
    if (l.pagamento.saldo > 0 && (l.pagamento.etapa === 'aguardando' || l.pagamento.etapa === 'validacao')) return <>Falta enviar nota de <b>{moeda(l.pagamento.saldo)}</b> em <Link to="/pagamentos">Pagamentos</Link>.</>;
    return <>Nota enviada; acompanhe em <Link to="/pagamentos">Pagamentos</Link>.</>;
  }
  if (l.situacao === 'finalizado') return <>Análise concluída. O protocolo aparece em <Link to="/pagamentos">Pagamentos</Link> para envio da nota.</>;
  return <>Nada a fazer agora: o lote está com o AT.</>;
}

/** Resposta com os dados do posto. */
export function responderComDados(intencao: { tipo: Intencao; protocolo?: string }, lotes: Lote[]): ReactNode {
  const fazer = lotes.filter((l) => l.propostaAberta || l.situacao === 'montagem');
  const aFaturar = lotes.filter((l) => l.pagamento && l.pagamento.saldo > 0 && (l.pagamento.etapa === 'aguardando' || l.pagamento.etapa === 'validacao'));

  if (intencao.tipo === 'protocolo') {
    const l = lotes.find((x) => x.protocolo === intencao.protocolo);
    if (!l) return <p>Não encontrei o protocolo <b>{intencao.protocolo}</b> entre os envios do seu posto. Confira o número (ex.: P812-6670) ou procure em <Link to="/meus-envios">Meus Envios</Link>.</p>;
    return (
      <>
        <p>Protocolo {linkLote(l.protocolo)} · {l.itens} item(ns)</p>
        <ul>
          <li><b>Situação:</b> {NOME_SITUACAO[l.situacao]}</li>
          {l.pagamento && <li><b>Pagamento:</b> {NOME_ETAPA[l.pagamento.etapa]} · aprovado {moeda(l.pagamento.total)}{l.pagamento.saldo > 0 ? ` · falta faturar ${moeda(l.pagamento.saldo)}` : ''}</li>}
        </ul>
        <p><b>Próximo passo:</b> {proximoPasso(l)}</p>
      </>
    );
  }

  if (intencao.tipo === 'propostas') {
    const abertas = lotes.filter((l) => l.propostaAberta);
    if (!abertas.length) return <p>Nenhuma proposta do AT aguardando sua resposta agora.</p>;
    return (
      <>
        <p>{abertas.length === 1 ? 'Há 1 proposta' : `Há ${abertas.length} propostas`} do AT aguardando sua resposta:</p>
        <ul>{abertas.map((l) => <li key={l.protocolo}>{linkLote(l.protocolo)}{l.valorProposto != null ? ` · proposta de ${moeda(l.valorProposto)}` : ''}</li>)}</ul>
        <p>Abra o lote e escolha: aceitar, recusar ou fazer contraproposta.</p>
      </>
    );
  }

  if (intencao.tipo === 'saldo') {
    const total = aFaturar.reduce((s, l) => s + (l.pagamento?.saldo ?? 0), 0);
    const andamento = lotes.filter((l) => l.pagamento && l.pagamento.etapa === 'solicitado');
    return (
      <>
        {aFaturar.length
          ? <>
            <p>Você tem <b>{moeda(total)}</b> para faturar em {aFaturar.length} protocolo(s):</p>
            <ul>{aFaturar.slice(0, 8).map((l) => <li key={l.protocolo}>{l.protocolo} · {moeda(l.pagamento!.saldo)} ({NOME_ETAPA[l.pagamento!.etapa]})</li>)}</ul>
            <p>Envie as notas em <Link to="/pagamentos">Pagamentos</Link>.</p>
          </>
          : <p>Nenhum protocolo com saldo para faturar agora.</p>}
        {andamento.length > 0 && <p>{andamento.length} protocolo(s) com <b>Pagamento solicitado</b>, aguardando o pagamento.</p>}
      </>
    );
  }

  if (intencao.tipo === 'pendencias') {
    if (!fazer.length && !aFaturar.length) return <p>Tudo em dia: nenhum lote para finalizar, nenhuma proposta para responder e nenhuma nota para enviar.</p>;
    return (
      <>
        <p>O que falta você fazer:</p>
        <ul>
          {fazer.slice(0, 8).map((l) => <li key={l.protocolo}>{proximoPasso(l)}</li>)}
          {aFaturar.slice(0, 5).map((l) => <li key={`nf-${l.protocolo}`}>{l.protocolo}: enviar nota de <b>{moeda(l.pagamento!.saldo)}</b> em <Link to="/pagamentos">Pagamentos</Link>.</li>)}
        </ul>
      </>
    );
  }

  // Visão geral dos lotes.
  if (!lotes.length) return <p>Seu posto ainda não tem envios. Para começar, use <Link to="/importar-orcamento">Importar Orçamento</Link>.</p>;
  const conta = (s: Situacao) => lotes.filter((l) => l.situacao === s).length;
  return (
    <>
      <p>Seus {lotes.length} lote(s):</p>
      <ul>
        {conta('montagem') > 0 && <li><b>{conta('montagem')}</b> em Montagem: falta finalizar</li>}
        {conta('negociacao') > 0 && <li><b>{conta('negociacao')}</b> em negociação</li>}
        {conta('pendente') + conta('analise') > 0 && <li><b>{conta('pendente') + conta('analise')}</b> com o AT (pendente ou em análise)</li>}
        {conta('finalizado') > 0 && <li><b>{conta('finalizado')}</b> finalizado(s)</li>}
      </ul>
      {fazer.length > 0 && <p>Pergunte "o que falta eu fazer?" para ver as pendências.</p>}
    </>
  );
}

// ---------- Consulta (mesmas APIs das telas) ----------

let cache: { cnpj: string; quando: number; dados: DadosPosto } | null = null;
const VALIDADE_MS = 60_000;

const lista = (data: unknown): any[] => {
  const d = parseMaybeJson(data);
  return Array.isArray(d?.items) ? d.items : Array.isArray(d) ? d : [];
};

export function cnpjDaSessao() {
  try { return String(JSON.parse(localStorage.getItem('gat_user_profile') || '{}').cnpj || '').replace(/\D/g, ''); } catch { return ''; }
}

export async function buscarDadosPosto(): Promise<DadosPosto> {
  const cnpj = cnpjDaSessao();
  if (!cnpj) throw new Error('sem cnpj');
  if (cache && cache.cnpj === cnpj && Date.now() - cache.quando < VALIDADE_MS) return cache.dados;
  const params = { cnpj, _ts: Date.now() };
  const [envios, negociacoes, pagamentos] = await Promise.all([
    oracleApi.get(ORACLE_ENDPOINTS.getEnvios, { params, responseType: 'arraybuffer' }),
    oracleApi.get(ORACLE_ENDPOINTS.getEnviosNegociacoesSupabase, { params }).catch(() => ({ data: [] })),
    oracleApi.get(ORACLE_ENDPOINTS.getPagamentosSupabase, { params }).catch(() => ({ data: [] }))
  ]);
  const dados = { envios: lista(envios.data), negociacoes: lista(negociacoes.data), pagamentos: lista(pagamentos.data) };
  cache = { cnpj, quando: Date.now(), dados };
  return dados;
}
