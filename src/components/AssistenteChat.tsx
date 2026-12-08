import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { buscarEntrada, responder, sugestoesDaTela, type Entrada } from '../lib/assistente';
import { buscarDadosPosto, intencaoDados, montarLotes, responderComDados } from '../lib/assistenteDados';

// Atalhos que consultam os dados do próprio posto.
const ATALHOS_DADOS = ['O que falta eu fazer?', 'Tenho proposta para responder?', 'Quanto tenho para faturar?'];
import '../styles/assistente.css';

// Bolinha no canto da tela que abre o assistente: responde pelas Dúvidas frequentes,
// sem IA externa. Fica montado no layout, então a conversa sobrevive à troca de tela.

type Mensagem =
  | { id: number; de: 'posto'; texto: string }
  | { id: number; de: 'bot'; corpo: ReactNode; opcoes?: Entrada[]; tituloOpcoes?: string; faq?: string };

let proximoId = 1;

const AssistenteChat = () => {
  const location = useLocation();
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  const [digitando, setDigitando] = useState(false);
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const fimRef = useRef<HTMLDivElement>(null);
  const campoRef = useRef<HTMLInputElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<number>();

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (!aberto) return;
    campoRef.current?.focus();
    const fechar = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); botaoRef.current?.focus(); } };
    window.addEventListener('keydown', fechar);
    return () => window.removeEventListener('keydown', fechar);
  }, [aberto]);

  useEffect(() => { fimRef.current?.scrollIntoView({ block: 'end' }); }, [mensagens, digitando, aberto]);

  const botResponde = (msg: Omit<Extract<Mensagem, { de: 'bot' }>, 'id' | 'de'>) => {
    setDigitando(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setDigitando(false);
      setMensagens((m) => [...m, { id: proximoId++, de: 'bot', ...msg }]);
    }, 450);
  };

  const mostrarEntrada = (e: Entrada, relacionadas: Entrada[] = []) =>
    botResponde({ corpo: e.resposta, opcoes: relacionadas.length ? relacionadas : undefined, tituloOpcoes: 'Veja também:', faq: e.faq });

  const perguntar = (pergunta: string) => {
    const limpo = pergunta.trim();
    if (!limpo) return;
    setMensagens((m) => [...m, { id: proximoId++, de: 'posto', texto: limpo }]);
    setTexto('');
    const dados = intencaoDados(limpo);
    if (dados) {
      setDigitando(true);
      window.clearTimeout(timer.current);
      void buscarDadosPosto()
        .then((d) => responderComDados(dados, montarLotes(d)))
        .catch(() => (
          <p>Não consegui consultar os dados do seu posto agora (conexão ou serviço fora do ar). Tente de novo em instantes ou veja direto em <Link to="/meus-envios">Meus Envios</Link> e <Link to="/pagamentos">Pagamentos</Link>.</p>
        ))
        .then((corpo) => botResponde({ corpo }));
      return;
    }
    const r = responder(limpo);
    if (r.tipo === 'conversa') botResponde({ corpo: r.resposta });
    else if (r.tipo === 'achou') mostrarEntrada(r.entrada, r.relacionadas);
    else if (r.tipo === 'talvez') botResponde({ corpo: <p>Encontrei estas respostas. Qual delas é a sua dúvida?</p>, opcoes: r.opcoes });
    else botResponde({
      corpo: (
        <>
          <p>Não encontrei uma resposta para isso. Tente com outras palavras (ex.: "nota fiscal", "serial", "foto") ou cole a mensagem de erro que apareceu.</p>
          <p>Você também pode ver todas as <Link to="/duvidas">Dúvidas frequentes</Link> ou falar com a equipe do AT, informando o protocolo do lote.</p>
        </>
      ),
      opcoes: sugestoesDaTela(location.pathname)
    });
  };

  const escolher = (e: Entrada) => {
    setMensagens((m) => [...m, { id: proximoId++, de: 'posto', texto: e.pergunta }]);
    mostrarEntrada(e);
  };

  const enviar = (ev: FormEvent) => { ev.preventDefault(); perguntar(texto); };
  const recomecar = () => { window.clearTimeout(timer.current); setDigitando(false); setMensagens([]); campoRef.current?.focus(); };

  // No celular o painel cobre a tela: ao seguir um link da resposta, fecha.
  const aoClicar = (ev: MouseEvent<HTMLElement>) => {
    if ((ev.target as HTMLElement).closest('a') && window.matchMedia('(max-width: 640px)').matches) setAberto(false);
  };

  const sugestoes = sugestoesDaTela(location.pathname);

  return (
    <div className="assist">
      {aberto && (
        <section className="assist-painel" role="dialog" aria-label="Assistente do portal" onClick={aoClicar}>
          <header className="assist-topo">
            <span className="assist-avatar" aria-hidden="true"><i className="material-icons">support_agent</i></span>
            <div className="assist-topo-texto">
              <b>Assistente do portal</b>
              <span>Respostas automáticas e dados do seu posto</span>
            </div>
            {mensagens.length > 0 && (
              <button type="button" className="assist-icone" onClick={recomecar} title="Nova conversa" aria-label="Nova conversa">
                <i className="material-icons">refresh</i>
              </button>
            )}
            <button type="button" className="assist-icone" onClick={() => { setAberto(false); botaoRef.current?.focus(); }} title="Fechar" aria-label="Fechar assistente">
              <i className="material-icons">close</i>
            </button>
          </header>

          <div className="assist-conversa" aria-live="polite">
            <div className="assist-msg bot">
              <p>Olá! Pergunte sobre envio de orçamento, planilha, fotos, negociação, romaneio ou nota fiscal. Se apareceu um erro, cole a mensagem aqui. Para ver a situação de um lote, digite o protocolo (ex.: P812-6670).</p>
              {mensagens.length === 0 && (
                <div className="assist-opcoes">
                  {ATALHOS_DADOS.map((a) => <button key={a} type="button" className="assist-atalho" onClick={() => perguntar(a)}>{a}</button>)}
                  {sugestoes.map((s) => <button key={s.id} type="button" onClick={() => escolher(s)}>{s.pergunta}</button>)}
                </div>
              )}
            </div>
            {mensagens.map((m) => m.de === 'posto' ? (
              <div key={m.id} className="assist-msg posto">{m.texto}</div>
            ) : (
              <div key={m.id} className="assist-msg bot">
                <div className="assist-resposta">{m.corpo}</div>
                {m.faq && <Link className="assist-faq" to={`/duvidas?p=${m.faq}`}>Ver nas Dúvidas frequentes</Link>}
                {m.opcoes && (
                  <div className="assist-opcoes">
                    {m.tituloOpcoes && <span>{m.tituloOpcoes}</span>}
                    {m.opcoes.map((o) => <button key={o.id} type="button" onClick={() => escolher(buscarEntrada(o.id) ?? o)}>{o.pergunta}</button>)}
                  </div>
                )}
              </div>
            ))}
            {digitando && <div className="assist-msg bot assist-digitando" aria-label="Digitando"><span /><span /><span /></div>}
            <div ref={fimRef} />
          </div>

          <form className="assist-entrada" onSubmit={enviar}>
            <input
              ref={campoRef}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Digite sua dúvida"
              aria-label="Sua dúvida"
              maxLength={300}
              autoComplete="off"
            />
            <button type="submit" disabled={!texto.trim()} aria-label="Enviar pergunta" title="Enviar">
              <i className="material-icons">send</i>
            </button>
          </form>
        </section>
      )}

      <button
        ref={botaoRef}
        type="button"
        className={`assist-bolinha${aberto ? ' aberta' : ''}`}
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-label={aberto ? 'Fechar assistente' : 'Abrir assistente de dúvidas'}
        title={aberto ? 'Fechar' : 'Dúvidas? Pergunte aqui'}
      >
        <i className="material-icons" aria-hidden="true">{aberto ? 'close' : 'chat_bubble_outline'}</i>
      </button>
    </div>
  );
};

export default AssistenteChat;
