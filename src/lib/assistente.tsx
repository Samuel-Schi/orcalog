import { Children, isValidElement, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PERGUNTAS, normalizar, slug } from './faqBase';
import { PERGUNTAS_ACESSO } from './faqAcesso';

// Assistente do portal: responde sozinho, sem IA externa (sem chave, sem custo, nada sai do navegador).
// Base = Dúvidas frequentes (faqBase) + dúvidas de acesso (faqAcesso) + as respostas abaixo, tiradas das
// mensagens que o próprio portal mostra. Resposta nova: acrescentar em EXTRAS (ou no FAQ, que vale para os dois).
// "gatilhos" = trechos de mensagens do portal: se o posto colar o erro, a resposta certa ganha com folga.

export type Entrada = {
  id: string;
  pergunta: string;
  termos?: string;
  gatilhos?: string[];
  resposta: ReactNode;
  /** Link "Ver nas Dúvidas frequentes" (só para as que vêm do FAQ). */
  faq?: string;
};

const EXTRAS: Entrada[] = [
  // ---------- Nota fiscal / pagamento ----------
  {
    id: 'nota-maior-saldo',
    pergunta: 'O valor da nota é maior que o saldo. O que faço?',
    termos: 'valor maior saldo passou excede ultrapassa nota recusada',
    gatilhos: ['maior que o saldo', 'passar do saldo'],
    resposta: (
      <>
        <p>O valor da nota não pode passar do <b>saldo do tipo escolhido</b> (Produto ou Serviço). Confira:</p>
        <ul>
          <li>Se escolheu o tipo certo: <b>Produto</b> soma peças, acessórios e embalagem; <b>Serviço</b> soma mão de obra e higienização.</li>
          <li>Se já enviou outra nota para o mesmo protocolo: o saldo é só o que falta faturar.</li>
        </ul>
        <p>O atalho <b>Usar saldo</b>, ao lado do campo Valor, preenche o valor máximo permitido.</p>
      </>
    )
  },
  {
    id: 'nota-pdf',
    pergunta: 'A nota não anexa ou aparece erro no PDF.',
    termos: 'pdf anexar arquivo nota xml imagem foto da nota 20mb vazio',
    gatilhos: ['selecione uma nota fiscal em pdf', 'pdf de ate 20 mb', 'nao foi possivel ler o pdf', 'envio do pdf nao foi confirmado'],
    resposta: (
      <>
        <p>A nota precisa ser um arquivo <b>PDF</b> de até <b>20 MB</b>. XML, foto ou print da nota não são aceitos.</p>
        <p>Se aparecer "O envio do PDF não foi confirmado", a conexão caiu no meio: clique em <b>Enviar nota</b> de novo, sem fechar a página.</p>
      </>
    )
  },
  {
    id: 'nota-campos',
    pergunta: 'Apareceu "Preencha o número e o valor da nota e anexe o PDF".',
    termos: 'numero valor campos obrigatorios nota',
    gatilhos: ['preencha o numero e o valor da nota'],
    resposta: <p>Para enviar a nota são obrigatórios: o <b>número da nota</b>, o <b>valor</b> (ex.: 300,00) e o <b>PDF</b> anexado. Preencha os três e clique em <b>Enviar nota</b>.</p>
  },
  {
    id: 'protocolo-nao-aparece-pagamentos',
    pergunta: 'Meu protocolo não aparece em Pagamentos.',
    termos: 'protocolo nao aparece pagamentos sumiu lista',
    resposta: (
      <>
        <p>O protocolo só entra em <Link to="/pagamentos">Pagamentos</Link> depois que a análise do AT termina (status <b>Finalizado</b> em <Link to="/meus-envios">Meus Envios</Link>).</p>
        <p>Se ele já está pago, procure na aba de pagos. Também dá para buscar por protocolo, produto ou serial.</p>
      </>
    )
  },
  {
    id: 'saldo-faturar',
    pergunta: 'O que é o "Saldo a faturar"?',
    termos: 'saldo faturar total quanto falta receber',
    resposta: <p>É a soma do que ainda falta você mandar em nota fiscal, em todos os protocolos finalizados. Cada protocolo mostra o próprio <b>Saldo pendente</b>, separado em Produto e Serviço.</p>
  },
  {
    id: 'quando-pago',
    pergunta: 'Quando vou receber o pagamento?',
    termos: 'prazo receber quando pago dinheiro deposito pagamento demora',
    resposta: (
      <>
        <p>Depois do envio da nota, ela passa por <b>Em validação</b> (a Magalu confere a nota), depois <b>Pagamento solicitado</b> e por fim <b>Pago</b>. Acompanhe em <Link to="/pagamentos">Pagamentos</Link>.</p>
        <p>O portal não informa a data prevista do pagamento. Para prazo, fale com a equipe do AT e informe o protocolo.</p>
      </>
    )
  },
  {
    id: 'historico-pagamentos',
    pergunta: 'Onde vejo o que já foi pago?',
    termos: 'historico pagamentos pagos pago data comprovante oc kirk excel',
    resposta: <p>Em <Link to="/pagamentos">Pagamentos</Link>, na aba <b>Pagos</b>. O botão <b>Histórico de pagamentos</b> baixa um Excel com cada nota paga: protocolo, tipo, número, valor, data do pagamento, OC e chamado.</p>
  },
  {
    id: 'nota-em-validacao',
    pergunta: 'Posso enviar outra nota com o protocolo em validação?',
    termos: 'nota validacao outra nota corrigir substituir mais uma',
    resposta: <p>Sim, enquanto o protocolo está em <b>Aguardando nota</b> ou <b>Em validação</b> e ainda há saldo. Depois que vira <b>Pagamento solicitado</b>, não dá mais para enviar nota. Para trocar uma nota enviada errada, fale com o AT.</p>
  },

  // ---------- Planilha ----------
  {
    id: 'planilha-peca-sem-valor',
    pergunta: 'Apareceu erro em "Peças" ou "Acessórios" na conferência.',
    termos: 'peca sem valor sem nome acessorio erro pendencia valores',
    gatilhos: ['pecas:', 'acessorios:', 'sem nome', 'sem valor'],
    resposta: (
      <>
        <p>Toda peça e todo acessório precisa de <b>nome e valor</b>, separados por ponto e vírgula:</p>
        <p className="faq-exemplo">Display: 300; Flex: 50</p>
        <p>A mensagem mostra qual parte ficou sem nome ou sem valor. Corrija a célula na planilha e envie o arquivo de novo.</p>
      </>
    )
  },
  {
    id: 'planilha-nf-branco',
    pergunta: 'Apareceu "Nota fiscal em branco".',
    termos: 'nota fiscal branco vazia coluna planilha',
    gatilhos: ['nota fiscal em branco'],
    resposta: <p>A coluna <b>Nota fiscal</b> é obrigatória em todas as linhas da planilha, porque é ela que identifica o item. Preencha o número da nota de entrada do produto e envie a planilha de novo.</p>
  },
  {
    id: 'planilha-avaria-sim-nao',
    pergunta: 'Apareceu "Avaria estética não é aceita: use SIM ou NAO".',
    termos: 'avaria estetica sim nao aceita branco',
    gatilhos: ['use sim ou nao', 'avaria estetica em branco', 'nao e aceita'],
    resposta: <p>As colunas <b>Avaria estética</b>, <b>Defeito funcional</b> e <b>Garantia</b> só aceitam <b>SIM</b> ou <b>NAO</b> (sem acento, sem "S"/"N" e sem deixar em branco). Corrija na planilha e envie de novo.</p>
  },
  {
    id: 'planilha-sem-valores',
    pergunta: 'Apareceu "Sem valores: total R$ 0,00".',
    termos: 'sem valores zero total aviso',
    gatilhos: ['sem valores', 'total r$ 0,00'],
    resposta: <p>É só um aviso, não bloqueia o envio: o item não tem nenhuma peça, acessório ou serviço com valor. Se for um item de garantia ou sucata sem custo, pode seguir. Se esqueceu os valores, corrija a planilha e envie de novo.</p>
  },
  {
    id: 'planilha-vazia',
    pergunta: 'Apareceu "A planilha está vazia" ou "Não foi possível ler o arquivo".',
    termos: 'planilha vazia ler arquivo excel invalido csv formato',
    gatilhos: ['planilha esta vazia', 'nao possui linhas preenchidas', 'nao foi possivel ler o arquivo', 'planilha excel valida'],
    resposta: (
      <ul>
        <li>Use o arquivo Excel (<b>.xlsx</b> ou <b>.xls</b>) baixado em <b>Baixar modelo</b>. CSV, PDF ou foto da planilha não funcionam.</li>
        <li>Preencha os produtos na aba <b>Orçamento</b>, a partir da segunda linha, sem apagar o cabeçalho.</li>
        <li>Se o arquivo veio de outro programa, abra no Excel e salve de novo como .xlsx.</li>
      </ul>
    )
  },
  {
    id: 'planilha-tipo-orc',
    pergunta: 'O que coloco em "Tipo Orc."?',
    termos: 'tipo orc saldo a novo garantia sucata classificacao',
    resposta: (
      <>
        <p>A coluna <b>Tipo Orc.</b> aceita só: <b>SALDO A</b>, <b>NOVO</b>, <b>GARANTIA</b> ou <b>SUCATA</b>.</p>
        <p>Ela também define em que grupo o item sai no romaneio. Em caso de dúvida sobre qual usar para um produto, confirme com o AT.</p>
      </>
    )
  },
  {
    id: 'padrao-catalogo-falhou',
    pergunta: 'Apareceu "pedido(s) de padrão novo não foram registrados no catálogo".',
    termos: 'padrao novo catalogo nao registrado',
    gatilhos: ['padrao novo nao foram registrados'],
    resposta: <p>O lote <b>foi enviado</b> normalmente. Só o pedido para incluir os nomes novos de peça no catálogo não foi gravado. Não é preciso fazer nada: as peças seguem com o nome que você escreveu.</p>
  },

  {
    id: 'catalogo-indisponivel',
    pergunta: 'Apareceu "Catálogo de peças indisponível agora".',
    termos: 'catalogo indisponivel pecas padronizadas recarregar',
    gatilhos: ['catalogo de pecas indisponivel', 'nao foram padronizadas'],
    resposta: <p>O catálogo de peças não carregou, e por isso os nomes não foram padronizados. <b>Recarregue a página (F5) antes de enviar</b> e importe a planilha de novo. Se continuar, dá para enviar assim: as peças vão com o nome que você escreveu.</p>
  },
  {
    id: 'email-unidade',
    pergunta: 'O que coloco em "E-mail de retorno" e "Unidade"?',
    termos: 'email retorno unidade dqs dados do envio etapa 1',
    gatilhos: ['preencha o e-mail de retorno e a unidade'],
    resposta: (
      <>
        <p>Os dois são obrigatórios na etapa 1 de <Link to="/importar-orcamento">Importar Orçamento</Link>:</p>
        <ul>
          <li><b>E-mail de retorno:</b> o e-mail do posto que deve receber o retorno do orçamento.</li>
          <li><b>Unidade:</b> a unidade Magalu (DQS) que atende o seu posto. Se não souber qual é, confirme com o AT.</li>
        </ul>
      </>
    )
  },
  {
    id: 'defeito-x-avaria',
    pergunta: 'Qual a diferença entre defeito funcional, avaria estética e garantia?',
    termos: 'defeito funcional avaria estetica garantia diferenca prazo quebrado riscado',
    resposta: (
      <ul>
        <li><b>Defeito funcional:</b> o produto não funciona direito (não liga, não carrega, falha).</li>
        <li><b>Avaria estética:</b> dano visível (risco, amassado, trinca). Com <b>SIM</b>, a foto é obrigatória.</li>
        <li><b>Garantia:</b> se o produto está dentro do prazo de garantia.</li>
      </ul>
    )
  },
  {
    id: 'custos-opcionais',
    pergunta: 'O que são mão de obra, embalagem e higienização?',
    termos: 'mao de obra embalagem higienizacao custos opcionais servico valor',
    resposta: (
      <>
        <p>São custos opcionais do produto. Preencha só o que se aplica; em branco vale <b>R$ 0,00</b>.</p>
        <p>Na hora da nota: <b>embalagem</b> entra no saldo de <b>Produto</b> (com peças e acessórios), e <b>mão de obra</b> e <b>higienização</b> entram no saldo de <b>Serviço</b>.</p>
      </>
    )
  },
  {
    id: 'manual-falha-produto',
    pergunta: 'No lançamento manual aparece "Falha ao consultar o produto".',
    termos: 'lancamento manual consultar produto enter falha',
    gatilhos: ['tecle enter para tentar de novo'],
    resposta: <p>A consulta do Gemco/código de barras não respondeu. Clique no campo do código e tecle <b>Enter</b> para tentar de novo. Se aparecer "não encontrado", confira o número na etiqueta.</p>
  },
  {
    id: 'manual-bloqueado',
    pergunta: 'No lançamento manual aparece "Envio bloqueado" ou "Corrija antes de adicionar".',
    termos: 'envio bloqueado corrija antes de adicionar editar item manual',
    gatilhos: ['envio bloqueado', 'corrija antes de adicionar'],
    resposta: <p>Algum item tem campo obrigatório faltando ou inválido. A lista mostra o que falta em cada item: clique em <b>editar</b> no item indicado, corrija e salve. Os campos e as regras são os mesmos da planilha.</p>
  },
  {
    id: 'bip-nao-achou',
    pergunta: 'Ao bipar aparece "Código ou serial não encontrado nos itens".',
    termos: 'bipar bip camera codigo serial nao encontrado lancar orcamentos',
    gatilhos: ['codigo ou serial nao encontrado nos itens'],
    resposta: <p>Em <b>Lançar Orçamentos</b>, o bip procura só entre os itens dos seus lotes que ainda estão em <b>Montagem</b>. Confira se o lote já foi finalizado (aí não dá mais para editar) e se o código bipado é o mesmo da planilha. Você também pode clicar no item direto na lista.</p>
  },
  {
    id: 'edicao-bloqueada',
    pergunta: 'Aparece "Este orçamento já está em análise e não pode mais ser editado".',
    termos: 'editar bloqueado analise pendente nao pode editar',
    gatilhos: ['nao pode mais ser editado', 'edicao so e permitida'],
    resposta: <p>O lote já foi finalizado e está com o AT, então a edição fica bloqueada. Se precisar mudar algo, fale com o AT e informe o protocolo.</p>
  },
  {
    id: 'foto-antes-de-lancar',
    pergunta: 'Aparece "Anexe ao menos uma foto da avaria antes de lançar os valores".',
    termos: 'foto avaria lancar valores obrigatoria',
    gatilhos: ['anexe ao menos uma foto da avaria'],
    resposta: <p>O item tem <b>Avaria estética = SIM</b>, então precisa de pelo menos uma foto. Anexe a foto em Evidências e depois clique em <b>Salvar</b>.</p>
  },
  {
    id: 'consultar-produtos-banco',
    pergunta: 'Aparece "Não foi possível consultar os produtos no banco".',
    termos: 'consultar produtos banco erro carregar lista',
    gatilhos: ['consultar os produtos no banco'],
    resposta: <p>A lista de itens não carregou por falha de conexão. Atualize a página (F5) em alguns instantes.</p>
  },
  {
    id: 'negociacao-sincronizando',
    pergunta: 'Aparece "Negociação ainda sincronizando".',
    termos: 'negociacao sincronizando atualizar',
    gatilhos: ['negociacao ainda sincronizando'],
    resposta: <p>A proposta do AT ainda está chegando no portal. Atualize a página em alguns instantes para ver os valores e responder.</p>
  },
  {
    id: 'retificacao-depois-negociacao',
    pergunta: 'Aparece "Houve retificação depois da negociação".',
    termos: 'retificacao depois negociacao valor mudou',
    gatilhos: ['houve retificacao depois da negociacao'],
    resposta: <p>Depois da negociação, o AT retificou algum item do lote, e o valor final pode ter mudado. Confira os itens abaixo: cada item retificado mostra o motivo, o valor anterior e o valor atual. O que vale é o <b>Valor oficial aprovado</b>.</p>
  },
  {
    id: 'valor-oficial',
    pergunta: 'Qual a diferença entre "Total informado" e "Valor final aprovado"?',
    termos: 'total informado valor final aprovado oficial diferenca menor',
    resposta: <p><b>Total informado</b> é o valor que você pediu no orçamento. <b>Valor final aprovado</b> é o que o AT aprovou depois da análise, da negociação e de eventuais retificações. É ele que vai para Pagamentos.</p>
  },
  {
    id: 'lote-sumiu',
    pergunta: 'Não acho meu lote em Meus Envios.',
    termos: 'lote sumiu nao aparece nao acho meus envios protocolo sumiu',
    resposta: (
      <>
        <p><Link to="/meus-envios">Meus Envios</Link> tem duas abas: <b>Em andamento</b> e <b>Finalizados</b>. Busque pelo protocolo: se ele estiver na outra aba, aparece o botão "encontrado(s) em ...: ver".</p>
        <p>Se o envio deu erro e não gerou protocolo, o lote não foi gravado: envie a planilha de novo.</p>
      </>
    )
  },

  // ---------- Fotos ----------
  {
    id: 'fotos-grandes',
    pergunta: 'Apareceu "As fotos são grandes demais" ou "O Drive não confirmou as fotos".',
    termos: 'fotos grandes demais drive nao confirmou upload pesada',
    gatilhos: ['grandes demais', 'nao confirmou todas as fotos', 'drive nao confirmou', 'grande demais para enviar'],
    resposta: (
      <>
        <p>O envio das fotos não terminou e <b>esse orçamento não foi salvo</b>. Tente de novo com menos fotos de cada vez (ou fotos menores) e uma conexão estável.</p>
        <p>Se o erro continuar com uma foto só, fale com o AT e informe o protocolo.</p>
      </>
    )
  },
  {
    id: 'fotos-limites',
    pergunta: 'Apareceu "envie apenas foto ou vídeo", "vídeo maior que 100 MB" ou "Limite de 20 arquivos".',
    termos: 'video grande limite arquivos tipo arquivo nao aceito',
    gatilhos: ['envie apenas foto ou video', 'video maior que', 'limite de 20 arquivos'],
    resposta: (
      <ul>
        <li>Em Evidências só entram <b>fotos</b> e <b>vídeos</b> (PDF e documentos não).</li>
        <li>Cada vídeo pode ter até <b>100 MB</b>: grave vídeos curtos, só mostrando o defeito.</li>
        <li>São no máximo <b>20 arquivos por produto</b>.</li>
      </ul>
    )
  },
  {
    id: 'camera-nao-abre',
    pergunta: 'A câmera não abre para tirar foto ou bipar.',
    termos: 'camera nao abre permissao bip bipar celular',
    resposta: (
      <>
        <p>O navegador precisa de permissão para usar a câmera. Quando ele perguntar, toque em <b>Permitir</b>.</p>
        <p>Se negou antes, libere a câmera nas configurações do site (ícone de cadeado ao lado do endereço) e atualize a página. Use o Chrome ou o Safari atualizados.</p>
      </>
    )
  },

  // ---------- Meus Envios / Romaneio ----------
  {
    id: 'relatorio-envios',
    pergunta: 'Consigo baixar um relatório dos meus envios?',
    termos: 'relatorio excel exportar baixar planilha envios lista',
    gatilhos: ['nao foi possivel gerar o relatorio'],
    resposta: <p>Sim. Em <Link to="/meus-envios">Meus Envios</Link>, clique em <b>Baixar relatório</b>. Ele gera um Excel com todos os envios (das duas abas), com status e valor final aprovado. Se der erro, atualize a página e tente de novo.</p>
  },
  {
    id: 'achar-protocolo',
    pergunta: 'Como encontro um protocolo?',
    termos: 'encontrar achar procurar buscar protocolo numero lote',
    resposta: (
      <ul>
        <li><Link to="/meus-envios">Meus Envios</Link>: campo <b>Buscar por protocolo</b> (lotes antigos ficam na aba Finalizados).</li>
        <li><Link to="/pagamentos">Pagamentos</Link>: busca por protocolo, produto ou serial.</li>
        <li><Link to="/romaneio">Romaneio</Link>: busca por protocolo, razão social ou Gemco.</li>
      </ul>
    )
  },
  {
    id: 'romaneio-erro',
    pergunta: 'Apareceu "Não foi possível carregar os romaneios".',
    termos: 'romaneio carregar erro desatualizado',
    gatilhos: ['nao foi possivel carregar os romaneios'],
    resposta: <p>A lista não foi atualizada (conexão ou serviço fora do ar), e o que aparece pode estar desatualizado. Atualize a página em alguns instantes antes de imprimir.</p>
  },
  {
    id: 'romaneio-nao-aparece',
    pergunta: 'Meu lote não aparece no Romaneio.',
    termos: 'romaneio lote nao aparece sumiu imprimir',
    resposta: <p>Confira em <Link to="/meus-envios">Meus Envios</Link> se o lote foi <b>finalizado</b>: lote em Montagem ainda está com você. Depois, procure no Romaneio pelo número do protocolo.</p>
  },
  {
    id: 'aviso-lido-erro',
    pergunta: 'Não consigo marcar o aviso como lido.',
    termos: 'aviso lido notificacao sino erro marcar',
    gatilhos: ['marcar o aviso como lido', 'nao foi possivel atualizar os avisos'],
    resposta: <p>Foi uma falha de conexão. Atualize a página (F5) e clique em <b>Marcar como lido</b> de novo. Lembre que marcar como lido remove o aviso para todos os usuários do posto.</p>
  },

  // ---------- Acesso / conta ----------
  {
    id: 'cadastro-cnpj',
    pergunta: 'No cadastro aparece "Não foi possível localizar esse CNPJ".',
    termos: 'cnpj nao localizado cadastro razao social',
    gatilhos: ['nao foi possivel localizar esse cnpj', 'sem razao social'],
    resposta: <p>A consulta automática do CNPJ não achou a razão social. Confira os números do CNPJ. Se estiverem certos, digite o <b>nome do posto</b> manualmente e continue o cadastro.</p>
  },
  {
    id: 'sair',
    pergunta: 'Como saio ou troco de usuário?',
    termos: 'sair logout trocar usuario conta deslogar',
    resposta: <p>Clique no ícone de <b>Sair</b>, no rodapé do menu (no celular, abra o Menu no topo). Depois entre com a outra chave de acesso.</p>
  },
  {
    id: 'navegador',
    pergunta: 'Apareceu "Navegador sem suporte a criptografia".',
    termos: 'navegador suporte criptografia https antigo',
    gatilhos: ['navegador sem suporte'],
    resposta: <p>O navegador está desatualizado ou o endereço foi aberto sem <b>https://</b>. Abra o portal pelo endereço oficial, com https, no Chrome, Edge ou Safari atualizados.</p>
  },
  {
    id: 'chave-acesso',
    pergunta: 'O que é a chave de acesso?',
    termos: 'chave acesso usuario login nome maiuscula',
    resposta: <p>É o seu usuário no portal, escolhido no cadastro. Ela sempre fica em <b>letras maiúsculas</b>. Cada pessoa do posto pode ter a sua chave; os lotes e avisos são do posto (CNPJ).</p>
  },
  {
    id: 'trilha',
    pergunta: 'Onde estão os vídeos de ajuda?',
    termos: 'video videos trilha tutorial treinamento aula menus sumiram',
    resposta: (
      <>
        <p>Em <Link to="/trilha">Ajuda</Link>, no rodapé do menu: a primeira aba é Vídeos e a segunda, Perguntas frequentes. São vídeos curtos do passo a passo: cadastro, planilha, envio, negociação, romaneio e nota fiscal.</p>
        <p>No primeiro acesso, os vídeos são obrigatórios: os outros menus só aparecem depois de concluir todos.</p>
      </>
    )
  }
];

/** Conversa: saudação, agradecimento e pedido de atendente não procuram no FAQ. */
const CONVERSA: { padrao: RegExp; resposta: ReactNode }[] = [
  {
    padrao: /^(oi+|ola|opa|e ai|eai|bom dia|boa tarde|boa noite|hey|hello|alo)\b[\s!.,?]*$/,
    resposta: <p>Olá! Me conte sua dúvida sobre o portal, por exemplo: "como envio a nota fiscal?" ou cole a mensagem de erro que apareceu.</p>
  },
  {
    padrao: /^(obrigad[oa]|valeu|vlw|brigad[oa]|show|perfeito|ok|certo|entendi|blz|beleza)\b/,
    resposta: <p>Por nada! Se surgir outra dúvida, é só perguntar.</p>
  },
  {
    padrao: /\b(atendente|humano|pessoa|suporte|telefone|whats|whatsapp|contato|falar com (alguem|o at|a magalu))\b/,
    resposta: (
      <>
        <p>Eu sou o assistente automático do portal. Para falar com uma pessoa, procure a <b>equipe do AT</b> que acompanha o seu posto.</p>
        <p>Para agilizar, informe o <b>protocolo do lote</b> e, se houver, a mensagem de erro que apareceu.</p>
      </>
    )
  }
];

const SINONIMOS: Record<string, string> = {
  nf: 'nota', nfe: 'nota', notas: 'nota', fiscal: 'nota',
  imagem: 'foto', imagens: 'foto', fotografia: 'foto', fotos: 'foto', print: 'foto',
  xlsx: 'planilha', excel: 'planilha', tabela: 'planilha',
  pagar: 'pagamento', pago: 'pagamento', pagamentos: 'pagamento', receber: 'pagamento', recebo: 'pagamento', dinheiro: 'pagamento',
  mandar: 'enviar', mando: 'enviar', subir: 'enviar', envio: 'enviar', envia: 'enviar', enviei: 'enviar',
  ean: 'codigo', gemco: 'codigo', barras: 'codigo',
  senah: 'senha', sneha: 'senha', login: 'acesso', entrar: 'acesso', logar: 'acesso',
  orcamentos: 'orcamento', orcamneto: 'orcamento', orcamento: 'orcamento',
  serie: 'serial',
  lotes: 'lote', protocolos: 'protocolo',
  imprimir: 'romaneio', impressao: 'romaneio',
  aprovacao: 'analise', aprovado: 'analise',
  sino: 'notificacao', avisos: 'notificacao', aviso: 'notificacao',
  videos: 'video', tutorial: 'video'
};

const PALAVRAS_VAZIAS = new Set(('a o e de da do das dos em no na nos nas um uma uns umas para pra pro por com sem que se ' +
  'eu me meu minha meus minhas voce vc ele ela isso esse essa este esta aqui ali ja nao sim mas mais muito como onde ' +
  'quando qual quais porque pq por que quero queria gostaria preciso consigo posso pode fazer faco tem ter tenho estou ' +
  'esta sao foi ser era ao aos as os ou the la le lo tipo coisa ai entao algum alguma dia favor ajuda ajudar duvida').split(/\s+/));

/** Palavras da frase, sem acento, sem palavras vazias, com sinônimo trocado. */
export function palavras(texto: string): string[] {
  return normalizar(texto)
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length >= 2 && !PALAVRAS_VAZIAS.has(p))
    .map((p) => SINONIMOS[p] ?? p);
}

// "enviar"/"envio"/"enviado" batem: compara pelo começo da palavra.
const raiz = (p: string) => (p.length > 5 ? p.slice(0, 5) : p);

/** Texto puro de um ReactNode (para buscar também dentro das respostas). */
function textoDe(no: ReactNode): string {
  if (no == null || typeof no === 'boolean') return '';
  if (typeof no === 'string' || typeof no === 'number') return String(no);
  if (Array.isArray(no)) return no.map(textoDe).join(' ');
  if (isValidElement<{ children?: ReactNode }>(no)) return Children.toArray(no.props.children).map(textoDe).join(' ');
  return '';
}

export const BASE: Entrada[] = [
  ...PERGUNTAS.map((p) => ({ id: slug(p.pergunta), pergunta: p.pergunta, termos: p.termos, resposta: p.resposta, faq: slug(p.pergunta) })),
  ...PERGUNTAS_ACESSO.map((p) => ({ id: `acesso-${p.id}`, pergunta: p.pergunta, termos: 'senha acesso login entrar chave usuario', resposta: p.resposta })),
  ...EXTRAS
];

type Indice = { entrada: Entrada; pesos: Map<string, number>; gatilhos: string[]; perguntaNorm: string };

const INTERROGATIVAS = ['como', 'quando', 'onde', 'qual', 'quais', 'quanto', 'posso', 'por que', 'o que'];

const INDICE: Indice[] = BASE.map((entrada) => {
  const pesos = new Map<string, number>();
  const somar = (texto: string, peso: number) => {
    for (const p of palavras(texto)) {
      const r = raiz(p);
      pesos.set(r, Math.max(pesos.get(r) ?? 0, peso));
    }
  };
  somar(textoDe(entrada.resposta), 0.6);
  somar(entrada.termos ?? '', 1.6);
  somar(entrada.pergunta, 2);
  // Pergunta entre aspas (ex.: 'Apareceu "Serial repetido"') = mensagem do portal: vira gatilho também.
  const citados = [...entrada.pergunta.matchAll(/"([^"]{8,})"/g)].map((m) => m[1]);
  const gatilhos = [...(entrada.gatilhos ?? []), ...citados].map((g) => normalizar(g).replace(/\s+/g, ' ').trim());
  return { entrada, pesos, gatilhos, perguntaNorm: normalizar(entrada.pergunta) };
});

// Palavra que aparece em quase todas as respostas ("lote", "item") pesa pouco.
const RARIDADE = (() => {
  const doc = new Map<string, number>();
  for (const i of INDICE) for (const r of i.pesos.keys()) doc.set(r, (doc.get(r) ?? 0) + 1);
  const n = INDICE.length;
  return (r: string) => Math.log(1 + n / (doc.get(r) ?? n));
})();

export type Resposta =
  | { tipo: 'conversa'; resposta: ReactNode }
  | { tipo: 'achou'; entrada: Entrada; relacionadas: Entrada[] }
  | { tipo: 'talvez'; opcoes: Entrada[] }
  | { tipo: 'nada' };

export function responder(pergunta: string): Resposta {
  const limpo = normalizar(pergunta).replace(/\s+/g, ' ').trim();
  if (!limpo) return { tipo: 'nada' };
  for (const c of CONVERSA) if (c.padrao.test(limpo)) return { tipo: 'conversa', resposta: c.resposta };

  const raizes = [...new Set(palavras(pergunta).map(raiz))];
  // "como" x "quando" x "onde": separa "Como envio a nota" de "Quando posso enviar a nota".
  const interrogativas = INTERROGATIVAS.filter((q) => new RegExp(`\\b${q}\\b`).test(limpo));
  const pontos = INDICE.map((i) => {
    let p = 0;
    for (const r of raizes) p += (i.pesos.get(r) ?? 0) * RARIDADE(r);
    if (p > 0) for (const q of interrogativas) if (new RegExp(`\\b${q}\\b`).test(i.perguntaNorm)) p += 1.5;
    if (i.gatilhos.some((g) => limpo.includes(g))) p += 12;
    return { entrada: i.entrada, p };
  }).filter((x) => x.p > 0).sort((a, b) => b.p - a.p);

  if (!pontos.length) return { tipo: 'nada' };
  const [melhor, segundo] = pontos;
  const minimo = Math.max(2.2, raizes.length * 0.9);
  if (melhor.p < minimo * 0.6) return { tipo: 'nada' };
  // Dois empatados ou resposta fraca: oferece as opções em vez de chutar.
  if (melhor.p < minimo || (segundo && segundo.p > melhor.p * 0.92)) {
    return { tipo: 'talvez', opcoes: pontos.slice(0, 3).map((x) => x.entrada) };
  }
  const relacionadas = pontos.slice(1, 4).filter((x) => x.p >= melhor.p * 0.55).slice(0, 2).map((x) => x.entrada);
  return { tipo: 'achou', entrada: melhor.entrada, relacionadas };
}

export const buscarEntrada = (id: string) => BASE.find((e) => e.id === id);

/** Sugestões de abertura conforme a tela em que o posto está. */
const SUGESTOES_POR_TELA: Record<string, string[]> = {
  '/importar-orcamento': ['qual-e-o-caminho-para-enviar-os-orcamentos', 'quais-colunas-da-planilha-sao-obrigatorias', 'o-produto-nao-tem-serial-como-faco'],
  '/novo-orcamento': ['quais-colunas-da-planilha-sao-obrigatorias', 'quando-a-foto-e-obrigatoria', 'o-produto-nao-tem-serial-como-faco'],
  '/lancar-orcamentos': ['como-anexo-fotos-e-videos', 'camera-nao-abre', 'esqueci-a-foto-da-avaria-como-corrijo'],
  '/meus-envios': ['enviei-o-lote-ele-ja-foi-para-aprovacao', 'o-at-mandou-uma-proposta-como-respondo', 'o-botao-finalizar-lote-nao-aparece-por-que'],
  '/romaneio': ['para-que-serve-o-romaneio-e-como-imprimo', 'romaneio-nao-aparece', 'para-que-servem-os-qr-codes-do-romaneio'],
  '/pagamentos': ['como-envio-a-nota-fiscal', 'nota-maior-saldo', 'quando-pago'],
  '/trilha': ['trilha', 'qual-e-o-caminho-para-enviar-os-orcamentos', 'como-envio-a-nota-fiscal']
};
const SUGESTOES_PADRAO = ['qual-e-o-caminho-para-enviar-os-orcamentos', 'como-envio-a-nota-fiscal', 'o-que-significa-cada-status'];

export function sugestoesDaTela(caminho: string): Entrada[] {
  return (SUGESTOES_POR_TELA[caminho] ?? SUGESTOES_PADRAO).map(buscarEntrada).filter((e): e is Entrada => !!e);
}
