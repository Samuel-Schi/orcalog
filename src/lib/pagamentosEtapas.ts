// Pagamentos do posto: etapa de cada protocolo (abas da tela) e o histórico do que já foi pago.
// Etapas na mesma ordem do AT (Orçamento AT > Pagamentos): Aguardando nota -> Em validação -> Pagamento solicitado -> Pago.
// NOTA_ENVIADA e EM_PAGAMENTO são nomes antigos dessas mesmas etapas.

export type EtapaPagamento = 'aguardando' | 'validacao' | 'solicitado' | 'pago';

export const ETAPAS: { id: EtapaPagamento; rotulo: string; vazio: string }[] = [
  { id: 'aguardando', rotulo: 'Aguardando nota', vazio: 'Nenhum protocolo aguardando nota fiscal.' },
  { id: 'validacao', rotulo: 'Em validação', vazio: 'Nenhuma nota em validação pelo AT.' },
  { id: 'solicitado', rotulo: 'Pagamento solicitado', vazio: 'Nenhum pagamento solicitado no momento.' },
  { id: 'pago', rotulo: 'Pagos', vazio: 'Nenhum protocolo pago ainda.' },
];

export const etapaPagamento = (status?: string | null): EtapaPagamento => {
  const s = String(status || '').trim().toUpperCase();
  if (!s || s === 'AGUARDANDO_NOTA') return 'aguardando';
  if (s === 'PAGAMENTO_SOLICITADO' || s === 'EM_PAGAMENTO') return 'solicitado';
  if (s === 'PAGO') return 'pago';
  return 'validacao';
};

/** O posto ainda pode mandar nota nestas etapas (mesma regra da function save-pagamento-supabase). */
export const aceitaNota = (etapa: EtapaPagamento) => etapa === 'aguardando' || etapa === 'validacao';

export type NotaPaga = { tipo?: string; valor?: number | string; numero?: string; pago_em?: string | null; oc?: string | null; kirk?: string | null };
type PagamentoHistorico = { protocolo: string; pagamento_status?: string; kirk_numero?: string; notas_fiscais?: NotaPaga[] };

/** "2026-11-24" ou "2026-11-24T10:00:00" -> "24/11/2026". */
export const dataBr = (valor?: string | null) => {
  const m = String(valor || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
};

/** Data do último pagamento das notas do protocolo ("2026-11-24"), ou '' se nenhuma nota tem baixa. */
export const ultimoPagamento = (p: PagamentoHistorico) =>
  (p.notas_fiscais || []).map((n) => String(n.pago_em || '').slice(0, 10)).filter(Boolean).sort().pop() || '';

export type LinhaHistorico = {
  protocolo: string; tipo: string; numero: string; valor: number; pagoEm: string; oc: string; kirk: string;
};

/**
 * Pagamentos efetivamente realizados: cada nota com baixa (pago_em), e as notas de protocolo já PAGO
 * que foram baixadas antes de existir a data por nota (ficam sem data). Mais recentes primeiro.
 */
export const linhasHistorico = (pagamentos: PagamentoHistorico[]): LinhaHistorico[] =>
  pagamentos.flatMap((p) => (p.notas_fiscais || [])
    .filter((n) => n.pago_em || etapaPagamento(p.pagamento_status) === 'pago')
    .map((n) => ({
      protocolo: p.protocolo,
      tipo: String(n.tipo || '').toUpperCase() === 'SERVICO' ? 'Serviço' : String(n.tipo || '').toUpperCase() === 'PRODUTO' ? 'Produto' : (n.tipo || ''),
      numero: String(n.numero || ''),
      valor: Number(n.valor || 0),
      pagoEm: String(n.pago_em || '').slice(0, 10),
      oc: String(n.oc || ''),
      kirk: String(n.kirk || p.kirk_numero || ''),
    })))
    .sort((a, b) => b.pagoEm.localeCompare(a.pagoEm) || a.protocolo.localeCompare(b.protocolo, 'pt-BR'));

export async function baixarHistoricoPagamentos(linhas: LinhaHistorico[]) {
  const { utils, writeFile } = await import('xlsx');
  const dados = linhas.map((l) => ({
    'Protocolo': l.protocolo,
    'Tipo da nota': l.tipo,
    'Nº da nota': l.numero,
    'Valor pago (R$)': l.valor,
    'Data do pagamento': dataBr(l.pagoEm) || 'Sem data registrada',
    'OC': l.oc,
    'Chamado Kirk': l.kirk,
  }));
  const planilha = utils.json_to_sheet(dados);
  planilha['!cols'] = [{ wch: 22 }, { wch: 12 }, { wch: 14 }, { wch: 16 }, { wch: 18 }, { wch: 14 }, { wch: 16 }];
  const livro = utils.book_new();
  utils.book_append_sheet(livro, planilha, 'Pagamentos');
  const hoje = new Date().toISOString().slice(0, 10);
  writeFile(livro, `historico-pagamentos-${hoje}.xlsx`);
}
