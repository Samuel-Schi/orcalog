// Relatório de Meus Envios: uma linha por produto, com linha, status final e data da aprovação.
import { statusFinalItem } from './resultadoOrcamento';

export type ItemRelatorio = {
  protocolo: string; criadoEm?: string; codGemco: string; descricao: string; serial: string; fornecedor: string;
  linha: string; tipoOrc?: string; totalOrcamento?: number; status: number; statusText?: string | null;
  retificacao?: { motivo?: string | null } | null; aprovadoEm?: string | null;
};

/** Data e hora em pt-BR ("24/11/2026 14:05"), ou '' sem data. */
export const dataHoraAprovacao = (valor?: string | null) => {
  if (!valor) return '';
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? '' : data.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
};

export const linhasRelatorio = <T extends ItemRelatorio>(itens: T[], valorFinal: (item: T) => number | null) =>
  [...itens]
    .sort((a, b) => a.protocolo.localeCompare(b.protocolo, 'pt-BR') || a.codGemco.localeCompare(b.codGemco))
    .map((item) => {
      const status = statusFinalItem(item);
      const final = valorFinal(item);
      return {
        'Protocolo': item.protocolo,
        'Data do envio': dataHoraAprovacao(item.criadoEm),
        'Cód. GEMCO': item.codGemco,
        'Descrição': item.descricao,
        'Serial': item.serial,
        'Fornecedor': item.fornecedor,
        'Linha': item.linha,
        'Classificação': item.tipoOrc || '',
        'Total informado (R$)': Number(item.totalOrcamento || 0),
        'Valor final aprovado (R$)': final ?? '',
        'Status final': status,
        'Data da aprovação': status === 'Aprovado' ? dataHoraAprovacao(item.aprovadoEm) : '',
      };
    });

export async function baixarRelatorioEnvios(linhas: ReturnType<typeof linhasRelatorio>) {
  const { utils, writeFile } = await import('xlsx');
  const planilha = utils.json_to_sheet(linhas);
  planilha['!cols'] = [18, 17, 12, 36, 18, 18, 16, 14, 16, 18, 16, 17].map((wch) => ({ wch }));
  const livro = utils.book_new();
  utils.book_append_sheet(livro, planilha, 'Envios');
  writeFile(livro, `relatorio-envios-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
