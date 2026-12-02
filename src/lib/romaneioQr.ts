// QRs da folha do romaneio, lidos no Recebimento PA do RMS (magalog-system,
// RecebimentoQualidade/recebimentoPaApi.ts -> lerQrRomaneio). Nº do romaneio = protocolo do lote.
// - QR do romaneio (cabeçalho): abre o romaneio inteiro, com todos os itens de orçamento finalizado.
// - QR do item (coluna "QR recebimento"): abre o mesmo romaneio com aquele item já selecionado.
// Com VITE_RMS_URL o QR é um link (a câmera do celular abre o Recebimento PA direto). Sem ela, vai o texto
// RAVENAS|protocolo[|serial], que só o botão "Ler QR do romaneio" da tela entende.
const RMS_URL = String(import.meta.env.VITE_RMS_URL || '').trim().replace(/\/$/, '');

export const textoQrRomaneio = (protocolo: string, serial = '', rmsUrl = RMS_URL) => {
  if (!rmsUrl) return serial ? `RAVENAS|${protocolo}|${serial}` : `RAVENAS|${protocolo}`;
  const params = new URLSearchParams(serial ? { protocolo, serial } : { protocolo });
  return `${rmsUrl}/recebimento-qualidade/pa?${params.toString()}`;
};

const gerarSvg = async (texto: string) => {
  // Biblioteca carregada so na hora de imprimir o romaneio.
  const { default: QRCode } = await import('qrcode');
  return QRCode.toString(texto, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
};

/** SVG do QR de um item (string pronta para o HTML de impressão); '' quando o item não tem protocolo ou serial. */
export const gerarQrRomaneioSvg = async (protocolo: string, serial: string) => {
  if (!protocolo.trim() || !serial.trim()) return '';
  return gerarSvg(textoQrRomaneio(protocolo.trim(), serial.trim()));
};

/** SVG do QR do romaneio inteiro (cabeçalho da folha); '' sem protocolo. */
export const gerarQrProtocoloSvg = async (protocolo: string) => {
  if (!protocolo.trim()) return '';
  return gerarSvg(textoQrRomaneio(protocolo.trim()));
};
