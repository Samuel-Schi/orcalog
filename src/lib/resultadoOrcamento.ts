export type ItemResultado = {
  negociacaoAplicada?: boolean;
  supabaseId?: string;
  status: number;
  statusText?: string | null;
  totalOrcamento?: number;
};

export type NegociacaoResultado = {
  status?: string | null;
  negotiation_scope?: string | null;
  item_ids?: string[] | null;
  valor_proposto_at?: number | string | null;
  valor_contraproposta_posto?: number | string | null;
};

export const resultadoItem = (item: ItemResultado) => {
  const decisao = String(item.statusText || '').trim().toUpperCase();
  if (decisao === 'RETIFICADO') return 'Retificado';
  if (decisao === 'REPROVADO') return 'Reprovado';
  if (decisao === 'APROVADO') return 'Aprovado';
  return 'Aguardando análise';
};

// Motivo da retificação feita pela AT, como o posto deve ler (no lugar de "Retificado").
export const rotuloRetificacao = (motivo?: string | null) => {
  const chave = String(motivo || '').trim().toUpperCase();
  if (chave === 'DEVOLUCAO') return 'Devolução';
  if (chave === 'DESCONSIDERAR_REPARO' || chave === 'SEM_REOPERACAO') return 'Sem reoperação';
  if (chave === 'REAPROVADO') return 'Reaprovado';
  return 'Retificado';
};

/**
 * Status final do orçamento para o relatório: Aprovado, Reprovado, Devolução, Sem reoperação, Retificado
 * ou "Em análise" enquanto o AT não decidiu.
 */
export const statusFinalItem = (item: ItemResultado & { retificacao?: { motivo?: string | null } | null }) => {
  const decisao = String(item.statusText || '').trim().toUpperCase();
  if (decisao === 'APROVADO') return 'Aprovado';
  if (decisao === 'REPROVADO' || decisao === 'RECUSADO') return 'Reprovado';
  if (decisao === 'DEVOLUCAO') return 'Devolução';
  if (decisao === 'RETIFICADO') return rotuloRetificacao(item.retificacao?.motivo);
  return 'Em análise';
};

export const valorAceito =(negociacao: NegociacaoResultado): number | null => {
  // Uma contraproposta enviada ainda nao representa um acordo fechado.
  const status = String(negociacao.status || '').trim().toUpperCase();
  const raw = status === 'ACEITA_POSTO' ? negociacao.valor_proposto_at : null;
  if (raw == null || String(raw).trim() === '') return null;
  const valor = Number(raw);
  return Number.isFinite(valor) && valor >= 0 ? valor : null;
};

// Negociação de lote antiga não guarda itens e cobre o lote todo; as novas guardam os itens que estavam em aberto.
export const negociacaoDoItem = (item: ItemResultado, negociacao?: NegociacaoResultado) =>
  Boolean(negociacao && (
    (negociacao.negotiation_scope === 'LOTE' && !negociacao.item_ids?.length) ||
    (item.supabaseId && negociacao.item_ids?.map(String).includes(item.supabaseId))
  ));

export const valorFinalItem = (item: ItemResultado, negociacao?: NegociacaoResultado): number | null => {
  const resultado = resultadoItem(item);
  if (resultado === 'Retificado') return 0;
  if (resultado === 'Reprovado') return 0;
  if (resultado !== 'Aprovado') return null;
  if (item.negociacaoAplicada) return item.totalOrcamento ?? null;
  if (negociacao && negociacaoDoItem(item, negociacao)) {
    // O valor de um lote ou de varios itens nao pode ser repetido em cada linha.
    if (negociacao.negotiation_scope !== 'ITEM' || negociacao.item_ids?.length !== 1) return null;
    return valorAceito(negociacao);
  }
  return item.totalOrcamento ?? null;
};
