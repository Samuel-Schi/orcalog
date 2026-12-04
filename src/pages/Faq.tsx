import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import '../styles/faq.css';

// Pergunta nova: acrescentar em PERGUNTAS. "termos" entra na busca.
// Duvidas de acesso ficam no login (lib/faqAcesso.tsx).
type Pergunta = { categoria: string; pergunta: string; termos?: string; resposta: ReactNode };

const CATEGORIAS = [
  { id: 'envio', nome: 'Enviar orçamento' },
  { id: 'planilha', nome: 'Planilha' },
  { id: 'fotos', nome: 'Fotos e avaria' },
  { id: 'status', nome: 'Meus Envios e status' },
  { id: 'negociacao', nome: 'Negociação e retificação' },
  { id: 'pagamento', nome: 'Nota fiscal e pagamento' },
  { id: 'romaneio', nome: 'Romaneio' },
  { id: 'avisos', nome: 'Notificações' },
  { id: 'erros', nome: 'Erros comuns' }
];

const PERGUNTAS: Pergunta[] = [
  // ---------- Envio ----------
  {
    categoria: 'envio',
    pergunta: 'Qual é o caminho para enviar os orçamentos?',
    termos: 'importar planilha lote enviar passo a passo',
    resposta: (
      <>
        <p>O caminho principal é a tela <Link to="/importar-orcamento">Importar Orçamento</Link>, em 3 etapas:</p>
        <ol>
          <li><b>Dados do envio:</b> informe o e-mail de retorno e a unidade.</li>
          <li><b>Planilha:</b> baixe o modelo, preencha e envie o arquivo.</li>
          <li><b>Conferência e envio:</b> revise os itens, anexe as fotos e clique em <b>Enviar lote</b>.</li>
        </ol>
        <p>Depois, abra <Link to="/meus-envios">Meus Envios</Link> e clique em <b>Finalizar lote</b>. Sem esse passo, o lote <b>não vai para análise</b>.</p>
      </>
    )
  },
  {
    categoria: 'envio',
    pergunta: 'Enviei o lote. Ele já foi para aprovação?',
    termos: 'finalizar lote montagem aprovacao analise',
    resposta: (
      <>
        <p><b>Ainda não.</b> Depois do envio, os itens ficam em <b>Montagem</b>, e você ainda pode revisar e corrigir.</p>
        <p>Quando o lote estiver completo, abra <Link to="/meus-envios">Meus Envios</Link> e clique em <b>Finalizar lote</b>. Só então os itens passam para <b>Pendente</b> e entram na fila de análise do AT.</p>
      </>
    )
  },
  {
    categoria: 'planilha',
    pergunta: 'Onde baixo a planilha modelo?',
    termos: 'modelo excel xlsx baixar',
    resposta: (
      <p>Na etapa 2 de <Link to="/importar-orcamento">Importar Orçamento</Link>, clique em <b>Baixar modelo</b>. O arquivo tem a aba <b>Orçamento</b>, para preencher, e a aba <b>Instruções</b>. Não altere o cabeçalho das colunas.</p>
    )
  },
  {
    categoria: 'planilha',
    pergunta: 'Quais colunas da planilha são obrigatórias?',
    termos: 'colunas obrigatorio campos em branco tipo orc garantia defeito',
    resposta: (
      <>
        <p>São obrigatórias: <b>Nota fiscal</b>, <b>Gemco ou Código de barras</b>, <b>Defeito encontrado</b>, <b>Defeito funcional</b>, <b>Garantia</b> e <b>Tipo Orc.</b></p>
        <ul>
          <li><b>Defeito funcional</b>, <b>Garantia</b> e <b>Avaria estética</b> aceitam apenas <b>SIM</b> ou <b>NAO</b>.</li>
          <li><b>Tipo Orc.</b> aceita <b>SALDO A</b>, <b>NOVO</b>, <b>GARANTIA</b> ou <b>SUCATA</b>.</li>
          <li>Mão de obra, embalagem e higienização são opcionais. Em branco, valem R$ 0,00.</li>
        </ul>
      </>
    )
  },
  {
    categoria: 'planilha',
    pergunta: 'Como preencho as colunas de peças e acessórios?',
    termos: 'pecas acessorios valor formato',
    resposta: (
      <>
        <p>Escreva o nome e o valor de cada peça, separando as peças com ponto e vírgula:</p>
        <p className="faq-exemplo">Display: 300; Flex: 50</p>
        <p>Também funciona "Display 300" ou uma peça por linha dentro da célula. Toda peça precisa de nome e valor.</p>
      </>
    )
  },
  {
    categoria: 'planilha',
    pergunta: 'O produto não tem serial. Como faço?',
    termos: 'sem serial id unico identificacao',
    resposta: (
      <p>Deixe a coluna <b>Serial</b> em branco e preencha <b>ID único</b> apenas com números. Sem serial e sem ID único, o item fica com pendência e o lote não é enviado. "0", "SEM SERIAL" e "S/ SERIAL" contam como serial em branco.</p>
    )
  },
  {
    categoria: 'planilha',
    pergunta: 'Existe limite de produtos ou de tamanho da planilha?',
    termos: 'limite 200 tamanho 5 mb',
    resposta: (
      <p>Sim: no máximo <b>200 produtos por lote</b> e arquivo Excel (.xlsx ou .xls) de até <b>5 MB</b>. Se passar disso, divida em mais de uma planilha. Cada planilha gera um protocolo novo.</p>
    )
  },
  {
    categoria: 'planilha',
    pergunta: 'Apareceu "Serial repetido". Por quê?',
    termos: 'serial repetido duplicado',
    resposta: (
      <p>Cada peça só pode aparecer uma vez na planilha. Quando um serial ou ID único se repete, todas as linhas repetidas ficam de fora. Corrija a planilha e envie o arquivo de novo.</p>
    )
  },
  {
    categoria: 'planilha',
    pergunta: 'O portal mudou o nome da minha peça. Isso está certo?',
    termos: 'padronizacao peca nome catalogo desfazer',
    resposta: (
      <>
        <p>Sim. O portal troca o nome digitado pelo nome oficial do catálogo, por exemplo "tela" vira "Display". Quando a troca é por um nome parecido, aparece um aviso e você pode clicar em <b>Desfazer</b> no painel <b>Padronização das peças</b>.</p>
        <p>Peças fora do catálogo vão com o nome que você escreveu. A padronização nunca bloqueia o envio.</p>
      </>
    )
  },
  {
    categoria: 'planilha',
    pergunta: 'Apareceu "Código não encontrado no cadastro de produtos".',
    termos: 'gemco codigo barras ean nao encontrado produto',
    resposta: (
      <p>O Gemco ou o código de barras da linha não existe no cadastro. Confira o número na etiqueta do produto. Se estiver certo, fale com o AT. Se a mensagem for "Falha ao consultar o produto", foi um problema de conexão: envie a planilha de novo.</p>
    )
  },
  {
    categoria: 'envio',
    pergunta: 'Posso corrigir um item direto na tela de conferência?',
    termos: 'corrigir editar pendencia bloqueado',
    resposta: (
      <p>Não. Qualquer item <b>Pendente</b> bloqueia o lote inteiro. Corrija a linha na planilha e envie o arquivo de novo. Use o filtro <b>Com pendência ou aviso</b> para ver só o que precisa de ajuste. Itens <b>Pronto, com aviso</b> não bloqueiam o envio.</p>
    )
  },
  {
    categoria: 'envio',
    pergunta: 'Deu erro no envio. Se eu tentar de novo, o lote fica duplicado?',
    termos: 'erro envio tentar novamente duplicar',
    resposta: (
      <p>Não. Clique em <b>Tentar novamente</b>: os itens que já foram salvos não são gravados de novo.</p>
    )
  },
  {
    categoria: 'envio',
    pergunta: 'Para que servem "Lançamento manual" e "Lançar Orçamentos"?',
    termos: 'opcional manual lancar orcamentos bip camera',
    resposta: (
      <ul>
        <li><b>Lançamento manual:</b> monta o lote produto a produto, sem planilha. Os campos e as regras são os mesmos.</li>
        <li><b>Lançar Orçamentos:</b> completa ou edita um item que já está em Montagem, por exemplo para anexar a foto que faltou. Você pode bipar o código ou usar a câmera (<b>Bip Câmera</b>).</li>
      </ul>
    )
  },

  // ---------- Fotos ----------
  {
    categoria: 'fotos',
    pergunta: 'Quando a foto é obrigatória?',
    termos: 'foto obrigatoria avaria estetica',
    resposta: (
      <p>Com <b>Avaria estética = SIM</b>, é obrigatório anexar pelo menos uma foto do produto. Sem a foto, o item fica pendente e o lote não é enviado. Nos outros casos a foto é opcional, mas ajuda na análise.</p>
    )
  },
  {
    categoria: 'fotos',
    pergunta: 'Como anexo fotos e vídeos?',
    termos: 'anexar evidencias foto video galeria',
    resposta: (
      <>
        <p>Na conferência, clique em <b>Anexar</b>, na coluna Evidências do item. Escolha <b>Tirar foto</b>, <b>Gravar vídeo</b> ou <b>Galeria</b> e depois clique em <b>Concluir</b>.</p>
        <ul>
          <li>Até <b>20 arquivos</b> por produto.</li>
          <li>Apenas fotos ou vídeos. Cada vídeo pode ter até <b>100 MB</b>.</li>
          <li>Fotos grandes são reduzidas automaticamente.</li>
        </ul>
      </>
    )
  },
  {
    categoria: 'fotos',
    pergunta: 'Esqueci a foto da avaria. Como corrijo?',
    termos: 'corrigir foto faltando avaria',
    resposta: (
      <p>Em <Link to="/meus-envios">Meus Envios</Link>, abra o lote: o item sem foto aparece com o botão vermelho <b>Corrigir</b>. Ele leva para Lançar Orçamentos, onde você anexa a foto e clica em <b>Salvar</b>. Isso só é possível antes de finalizar o lote.</p>
    )
  },

  // ---------- Status ----------
  {
    categoria: 'status',
    pergunta: 'O que significa cada status?',
    termos: 'status montagem pendente analise negociacao finalizado',
    resposta: (
      <ul>
        <li><b>Montagem:</b> lote enviado, mas não finalizado. Você ainda pode editar.</li>
        <li><b>Pendente:</b> lote finalizado, na fila do AT.</li>
        <li><b>Em análise:</b> o AT está analisando.</li>
        <li><b>Em negociação:</b> existe uma proposta de valor em andamento.</li>
        <li><b>Finalizado:</b> análise concluída. O protocolo aparece em Pagamentos para envio da nota.</li>
      </ul>
    )
  },
  {
    categoria: 'status',
    pergunta: 'O botão "Finalizar lote" não aparece. Por quê?',
    termos: 'finalizar lote botao nao aparece',
    resposta: (
      <p>O botão só aparece quando todos os itens do lote estão em Montagem e com orçamento salvo. Se o aviso "N item(ns) sem orçamento" aparecer, clique em <b>Corrigir</b> nos itens indicados e atualize a página.</p>
    )
  },
  {
    categoria: 'status',
    pergunta: 'Posso editar um item depois de finalizar o lote?',
    termos: 'editar depois finalizado bloqueado',
    resposta: (
      <p>Não. Depois de finalizado, o lote está com o AT e a edição fica bloqueada. Confira tudo antes de clicar em Finalizar lote.</p>
    )
  },
  {
    categoria: 'status',
    pergunta: 'O que significam Aprovado, Reprovado e Retificado na coluna Resultado?',
    termos: 'resultado aprovado reprovado retificado valor final',
    resposta: (
      <ul>
        <li><b>Aprovado:</b> o valor aprovado aparece em <b>Valor final aprovado</b>. Pode ser o valor pedido ou o valor negociado.</li>
        <li><b>Reprovado:</b> o item não será pago (R$ 0,00).</li>
        <li><b>Retificado:</b> o AT revisou o item depois da aprovação. Veja a pergunta sobre retificação.</li>
        <li><b>Aguardando análise:</b> o AT ainda não concluiu o item.</li>
      </ul>
    )
  },
  {
    categoria: 'status',
    pergunta: 'Onde ficam os lotes antigos?',
    termos: 'historico antigos finalizados aba',
    resposta: (
      <p>Em <Link to="/meus-envios">Meus Envios</Link>, na aba <b>Finalizados</b>. Um lote vai para essa aba quando todos os itens foram concluídos. Use a busca por protocolo para encontrá-lo.</p>
    )
  },

  // ---------- Negociação ----------
  {
    categoria: 'negociacao',
    pergunta: 'O AT mandou uma proposta. Como respondo?',
    termos: 'proposta negociacao aceitar recusar contraproposta',
    resposta: (
      <>
        <p>O lote mostra o aviso <b>O AT enviou uma proposta: responda</b>. No card <b>Negociação</b> aparecem o valor pedido, a proposta do AT e a observação. Você pode:</p>
        <ul>
          <li><b>Aceitar:</b> o valor proposto passa a valer.</li>
          <li><b>Fazer contraproposta:</b> informe um novo valor, maior que zero, e se quiser uma observação.</li>
          <li><b>Recusar proposta:</b> o AT é avisado da recusa.</li>
        </ul>
        <p>Depois da resposta, a negociação volta para o AT e fica recolhida em "Ver detalhes da negociação".</p>
      </>
    )
  },
  {
    categoria: 'negociacao',
    pergunta: 'O que é um item "Retificado"?',
    termos: 'retificado retificacao devolucao reoperacao reaprovado',
    resposta: (
      <>
        <p>É um item que o AT revisou depois da aprovação. O motivo aparece no item:</p>
        <ul>
          <li><b>Devolução</b> ou <b>Sem reoperação:</b> o valor do item passa a ser R$ 0,00.</li>
          <li><b>Reaprovado:</b> o item volta a valer o total aprovado.</li>
        </ul>
        <p>Aparecem também o valor anterior, o valor atual, quem retificou e a data. Se tiver dúvida sobre uma retificação, fale com o AT.</p>
      </>
    )
  },

  // ---------- Pagamento ----------
  {
    categoria: 'pagamento',
    pergunta: 'Quando posso enviar a nota fiscal?',
    termos: 'nota fiscal quando enviar finalizado',
    resposta: (
      <p>Quando o protocolo estiver <b>Finalizado</b>. Nesse momento ele aparece em <Link to="/pagamentos">Pagamentos</Link> com a situação <b>Aguardando nota</b> e o <b>Total aprovado</b> para faturar.</p>
    )
  },
  {
    categoria: 'pagamento',
    pergunta: 'Como envio a nota fiscal?',
    termos: 'enviar nota pdf numero valor',
    resposta: (
      <ol>
        <li>Em <Link to="/pagamentos">Pagamentos</Link>, clique em <b>Enviar nota</b> no protocolo.</li>
        <li>Escolha o tipo: <b>Produto</b> ou <b>Serviço</b>.</li>
        <li>Informe o <b>número</b> e o <b>valor</b> da nota. O atalho <b>Usar saldo</b> preenche o valor.</li>
        <li>Anexe o <b>PDF</b> da nota, com até 20 MB.</li>
        <li>Clique em <b>Enviar nota</b> e espere a confirmação sem fechar a página.</li>
      </ol>
    )
  },
  {
    categoria: 'pagamento',
    pergunta: 'Qual a diferença entre nota de Produto e de Serviço?',
    termos: 'produto servico tipo nota saldo',
    resposta: (
      <p>Cada tipo tem um saldo próprio. <b>Produto</b> soma peças, acessórios e embalagem. <b>Serviço</b> soma mão de obra e higienização. O valor da nota não pode passar do saldo do tipo escolhido.</p>
    )
  },
  {
    categoria: 'pagamento',
    pergunta: 'Posso enviar mais de uma nota para o mesmo protocolo?',
    termos: 'nota parcial varias notas saldo pendente',
    resposta: (
      <p>Sim. Pode enviar notas parciais até completar o total aprovado. A coluna <b>Saldo pendente</b> mostra quanto falta faturar, e o link <b>Ver notas</b> mostra as notas já enviadas.</p>
    )
  },
  {
    categoria: 'pagamento',
    pergunta: 'O que significa cada situação do pagamento?',
    termos: 'situacao aguardando nota validacao pagamento pago',
    resposta: (
      <ul>
        <li><b>Aguardando nota:</b> falta você enviar a nota fiscal.</li>
        <li><b>Nota enviada / Em validação:</b> a Magalu está conferindo a nota.</li>
        <li><b>Em pagamento:</b> a nota foi aprovada e o pagamento está em processamento.</li>
        <li><b>Pago:</b> pagamento concluído.</li>
      </ul>
    )
  },
  {
    categoria: 'pagamento',
    pergunta: 'Apareceu "Há uma nota antiga sem valor registrado".',
    termos: 'nota antiga sem valor regularizar',
    resposta: (
      <p>Uma nota foi enviada antes sem informar o valor, e por isso o portal não consegue calcular o saldo para uma nota parcial. Fale com o AT para regularizar essa nota antes de enviar outra.</p>
    )
  },

  // ---------- Romaneio ----------
  {
    categoria: 'romaneio',
    pergunta: 'Para que serve o romaneio e como imprimo?',
    termos: 'romaneio imprimir devolucao',
    resposta: (
      <>
        <p>O romaneio é a folha que acompanha os produtos na devolução. Em <Link to="/romaneio">Romaneio</Link>, encontre o lote, que pode ser buscado por protocolo, razão social ou Gemco, e clique em <b>Imprimir</b>. Use <b>Ver prévia</b> para conferir antes.</p>
        <p>O número do romaneio é o próprio <b>protocolo</b> do lote. Os itens saem agrupados pela classificação (Saldo A, Reprovados, Novo, Garantia, Sucata).</p>
      </>
    )
  },
  {
    categoria: 'romaneio',
    pergunta: 'Para que servem os QR codes do romaneio?',
    termos: 'qr code recebimento',
    resposta: (
      <p>Eles aparecem só na impressão. O QR do cabeçalho abre o romaneio inteiro no recebimento da Magalu. O QR de cada item, que só existe para itens com serial, abre aquele item direto e agiliza a conferência na chegada.</p>
    )
  },
  {
    categoria: 'romaneio',
    pergunta: 'O que preencho à mão no romaneio?',
    termos: 'assinatura rodape recebedor',
    resposta: (
      <p>O rodapé tem os campos Observação, Recebemos da empresa, Data do recebimento, Assinatura do recebedor e Nº do romaneio. Eles são preenchidos na entrega dos produtos.</p>
    )
  },

  // ---------- Notificações ----------
  {
    categoria: 'avisos',
    pergunta: 'Que avisos aparecem no sino de Notificações?',
    termos: 'sino notificacao aviso proposta retificado',
    resposta: (
      <>
        <p>O sino fica no rodapé do menu e mostra dois tipos de aviso:</p>
        <ul>
          <li><b>Nova proposta:</b> o AT enviou uma negociação para você responder.</li>
          <li><b>Itens retificados:</b> o AT retificou itens de um orçamento.</li>
        </ul>
        <p><b>Ver orçamento</b> abre o lote em Meus Envios. <b>Marcar como lido</b> remove o aviso para todos os usuários do posto.</p>
      </>
    )
  },
  {
    categoria: 'avisos',
    pergunta: 'Os avisos aparecem sozinhos?',
    termos: 'atualizar notificacao nova',
    resposta: (
      <p>Os avisos são carregados quando o portal abre. Para ver avisos novos, atualize a página (F5).</p>
    )
  },

  // ---------- Erros ----------
  {
    categoria: 'erros',
    pergunta: '"Não foi possível identificar o posto" ou "CNPJ não encontrado".',
    termos: 'identificar posto cnpj erro',
    resposta: (
      <p>Os dados do seu posto não foram carregados corretamente no login. Clique em <b>Sair</b>, no rodapé do menu, e entre de novo.</p>
    )
  },
  {
    categoria: 'erros',
    pergunta: '"A requisição demorou demais" ou "Falha de rede".',
    termos: 'rede internet demorou timeout lento',
    resposta: (
      <p>A conexão caiu ou o serviço demorou a responder. Confira a internet e tente de novo em alguns instantes. Em envios de lote e de nota, tentar de novo é seguro.</p>
    )
  },
  {
    categoria: 'erros',
    pergunta: 'O lote foi salvo, mas as fotos não foram enviadas.',
    termos: 'fotos nao enviadas drive erro upload',
    resposta: (
      <p>Os orçamentos estão salvos. Antes de finalizar o lote, abra o item pelo botão <b>Corrigir</b> ou <b>Editar</b> em Meus Envios e anexe as fotos de novo. Se o erro continuar, fale com o AT e informe o protocolo.</p>
    )
  },
  {
    categoria: 'erros',
    pergunta: '"Coluna(s) não encontrada(s)" ao importar a planilha.',
    termos: 'coluna cabecalho planilha modelo',
    resposta: (
      <p>O cabeçalho da planilha foi alterado ou a planilha é de outro modelo. Baixe o modelo de novo, copie os dados para ele sem mudar a primeira linha e envie outra vez.</p>
    )
  },
  {
    categoria: 'erros',
    pergunta: 'A página recarregou sozinha.',
    termos: 'recarregou atualizou versao nova',
    resposta: (
      <p>Saiu uma versão nova do portal, e a página recarregou para usá-la. Não é preciso fazer nada. Se você estava preenchendo algo, confira se os dados continuam lá.</p>
    )
  },
  {
    categoria: 'erros',
    pergunta: 'Posso usar o portal pelo celular?',
    termos: 'celular mobile menu camera',
    resposta: (
      <p>Sim. No celular, toque em <b>Menu</b>, no topo da tela, para abrir as opções. Pelo celular também dá para tirar fotos e bipar códigos com a câmera.</p>
    )
  }
];

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const TEMAS_VALIDOS = new Set(CATEGORIAS.map((c) => c.id));

// id da pergunta para o link direto (?p=...), gerado do proprio texto
const slug = (texto: string) => normalizar(texto).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const PERGUNTA_POR_SLUG = new Map(PERGUNTAS.map((p) => [slug(p.pergunta), p]));

const Faq = () => {
  const [params] = useSearchParams();
  const temaInicial = params.get('tema') || '';
  const linkado = PERGUNTA_POR_SLUG.has(params.get('p') || '') ? params.get('p') || '' : '';
  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState(
    linkado ? PERGUNTA_POR_SLUG.get(linkado)!.categoria : TEMAS_VALIDOS.has(temaInicial) ? temaInicial : ''
  );
  const [copiado, setCopiado] = useState('');
  const buscaRef = useRef<HTMLInputElement>(null);

  // ?tema= vem do link do menu (abre no assunto da tela atual)
  useEffect(() => {
    if (!linkado && TEMAS_VALIDOS.has(temaInicial)) setCategoria(temaInicial);
  }, [temaInicial, linkado]);

  // ?p= abre a pergunta do link e rola ate ela
  useEffect(() => {
    if (!linkado) return;
    setBusca('');
    setCategoria(PERGUNTA_POR_SLUG.get(linkado)!.categoria);
    const t = window.setTimeout(() => document.getElementById(`faq-${linkado}`)?.scrollIntoView({ block: 'center' }), 60);
    return () => window.clearTimeout(t);
  }, [linkado]);

  const copiarLink = async (id: string) => {
    const url = `${window.location.origin}/duvidas?p=${id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(id);
      window.setTimeout(() => setCopiado((atual) => (atual === id ? '' : atual)), 2000);
    } catch {
      window.prompt('Copie o link:', url);
    }
  };

  const termos = useMemo(() => normalizar(busca).split(/\s+/).filter(Boolean), [busca]);
  const combina = (p: Pergunta) => !termos.length || termos.every((t) => normalizar(`${p.pergunta} ${p.termos || ''}`).includes(t));

  const porCategoria: Record<string, number> = {};
  for (const p of PERGUNTAS) if (combina(p)) porCategoria[p.categoria] = (porCategoria[p.categoria] || 0) + 1;
  const totalBusca = Object.values(porCategoria).reduce((a, b) => a + b, 0);

  const grupos = CATEGORIAS
    .filter((c) => !categoria || c.id === categoria)
    .map((c) => ({ ...c, itens: PERGUNTAS.filter((p) => p.categoria === c.id && combina(p)) }))
    .filter((c) => c.itens.length);
  const visiveis = grupos.reduce((a, g) => a + g.itens.length, 0);
  const abrirTudo = termos.length > 0 && visiveis <= 3;

  const limpar = () => { setBusca(''); setCategoria(''); buscaRef.current?.focus(); };

  return (
    <div className="view-section faq-page">
      <div className="faq-topo">
        <h2 className="page-title faq-titulo">Dúvidas frequentes</h2>
        <p>Envio de orçamentos, análise, nota fiscal e romaneio.</p>
      </div>

      <div className="faq-aviso">
        <i className="material-icons" aria-hidden="true">info_outline</i>
        <span>
          Enviar o lote não manda para análise. Depois do envio, abra <Link to="/meus-envios">Meus Envios</Link> e
          clique em <b>Finalizar lote</b>.
        </span>
      </div>

      <div className="faq-corpo">
        <nav className="faq-nav" aria-label="Assuntos">
          <button type="button" className={!categoria ? 'ativo' : ''} aria-pressed={!categoria} onClick={() => setCategoria('')}>
            <span>Todos</span>
            <span className="faq-nav-qtd">{totalBusca}</span>
          </button>
          {CATEGORIAS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={categoria === c.id ? 'ativo' : ''}
              aria-pressed={categoria === c.id}
              disabled={!porCategoria[c.id]}
              onClick={() => setCategoria(c.id)}
            >
              <span>{c.nome}</span>
              <span className="faq-nav-qtd">{porCategoria[c.id] || 0}</span>
            </button>
          ))}
        </nav>

        <div className="faq-coluna">
          <div className="faq-busca">
            <i className="material-icons" aria-hidden="true">search</i>
            <input
              ref={buscaRef}
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar (ex.: nota fiscal, serial, foto)"
              aria-label="Buscar dúvida"
            />
            {busca && (
              <button type="button" className="faq-busca-limpar" aria-label="Limpar busca" onClick={() => { setBusca(''); buscaRef.current?.focus(); }}>
                <i className="material-icons">close</i>
              </button>
            )}
          </div>

          {!visiveis && (
            <p className="faq-vazio" role="status">
              {categoria && totalBusca > 0 ? (
                <>
                  Nada em {CATEGORIAS.find((c) => c.id === categoria)?.nome} para "{busca.trim()}", mas há {totalBusca} em outros assuntos.{' '}
                  <button type="button" onClick={() => setCategoria('')}>Ver em todos</button>
                </>
              ) : (
                <>
                  Nada encontrado para "{busca.trim()}". Tente outra palavra.{' '}
                  <button type="button" onClick={limpar}>Limpar busca</button>
                </>
              )}
            </p>
          )}

          {grupos.map((g) => (
            <section key={g.id} className="faq-grupo" aria-labelledby={`faq-g-${g.id}`}>
              <h3 id={`faq-g-${g.id}`} className="faq-grupo-titulo">{g.nome}</h3>
              <div className="faq-itens">
                {g.itens.map((p) => {
                  const id = slug(p.pergunta);
                  const destacada = id === linkado;
                  return (
                    <details
                      key={`${id}-${abrirTudo}-${destacada}`}
                      id={`faq-${id}`}
                      className={`faq-item${destacada ? ' faq-item-linkado' : ''}`}
                      open={abrirTudo || destacada}
                    >
                      <summary>
                        <span>{p.pergunta}</span>
                        <i className="material-icons" aria-hidden="true">expand_more</i>
                      </summary>
                      <div className="faq-resposta">
                        {p.resposta}
                        <button type="button" className="faq-copiar" onClick={() => void copiarLink(id)}>
                          <i className="material-icons" aria-hidden="true">{copiado === id ? 'check' : 'link'}</i>
                          {copiado === id ? 'Link copiado' : 'Copiar link desta resposta'}
                        </button>
                      </div>
                    </details>
                  );
                })}
              </div>
            </section>
          ))}

          <p className="faq-rodape">Não achou o que procurava? Fale com a equipe do AT e informe o protocolo do lote.</p>
        </div>
      </div>
    </div>
  );
};

export default Faq;
