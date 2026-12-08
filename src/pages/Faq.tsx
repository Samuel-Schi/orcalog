import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import '../styles/faq.css';
import AjudaAbas from '../components/AjudaAbas';
import { CATEGORIAS, normalizar, PERGUNTAS, slug, type Pergunta } from '../lib/faqBase';

// Pergunta nova: acrescentar em PERGUNTAS (lib/faqBase.tsx). Ela aparece aqui e no assistente.
const TEMAS_VALIDOS = new Set(CATEGORIAS.map((c) => c.id));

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
      <div className="faq-topo faq-topo-linha">
        <div>
          <h2 className="page-title faq-titulo">Dúvidas frequentes</h2>
          <p>Envio de orçamentos, análise, nota fiscal e romaneio.</p>
        </div>
        <AjudaAbas />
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
