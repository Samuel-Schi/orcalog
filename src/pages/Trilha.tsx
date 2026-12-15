import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AjudaAbas from '../components/AjudaAbas';
import {
  buscarTrilha, ETAPAS, gravarProgressoLocal, lerProgressoLocal, linkIncorporado, percentual, salvarTrilha,
  segundosMinimos, trilhaCompleta, VIDEOS_OBRIGATORIOS, videoLiberado, type VideoTrilha
} from '../lib/trilha';
import '../styles/trilha.css';

// Trilha de vídeos: obrigatória no primeiro acesso (o portal só libera com 100%) e depois
// fica aberta em "Ajuda" (aba Vídeos, antes da aba Perguntas frequentes).
const Trilha = () => {
  const navigate = useNavigate();
  const usuario = (localStorage.getItem('gat_user') || '').toUpperCase();
  const inicial = useMemo(lerProgressoLocal, []);
  // Obrigatória = o banco disse que falta. Ao concluir, continua na tela com a mensagem de liberado.
  const [obrigatoria] = useState(() => !!inicial && !inicial.ok);
  const [concluida, setConcluida] = useState(() => !inicial || inicial.ok);
  const [vistos, setVistos] = useState<Set<string>>(() => new Set(inicial?.vistos ?? []));
  const [atual, setAtual] = useState<string>(() => primeiroPendente(new Set(inicial?.vistos ?? [])));
  const [restante, setRestante] = useState(() =>
    segundosMinimos(VIDEOS_OBRIGATORIOS.find((v) => v.codigo === primeiroPendente(new Set(inicial?.vistos ?? []))) ?? {}));
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  // Confere com o banco (outro computador pode ter avançado a trilha).
  useEffect(() => {
    let ativo = true;
    void buscarTrilha(usuario).then((banco) => {
      if (!ativo || !banco) return;
      setVistos((local) => {
        const juntos = new Set([...local, ...banco.vistos]);
        gravarProgressoLocal({ usuario, ok: banco.ok || (lerProgressoLocal()?.ok ?? false), vistos: [...juntos] });
        return juntos;
      });
      if (banco.ok) setConcluida(true);
    });
    return () => { ativo = false; };
  }, [usuario]);

  const video = ETAPAS.flatMap((e) => e.videos).find((v) => v.codigo === atual) ?? VIDEOS_OBRIGATORIOS[0];
  const jaVisto = vistos.has(video.codigo);

  // Tempo com o vídeo aberto antes de marcar como visto (só na primeira vez): até 20 s antes do fim do vídeo.
  const espera = segundosMinimos(video);
  useEffect(() => {
    setRestante(espera);
    if (jaVisto || !video.url) return;
    const t = window.setInterval(() => setRestante((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => window.clearInterval(t);
  }, [video.codigo, video.url, jaVisto, espera]);

  const pct = percentual(vistos);
  const feitos = VIDEOS_OBRIGATORIOS.filter((v) => vistos.has(v.codigo)).length;
  const proximo = VIDEOS_OBRIGATORIOS.find((v) => !vistos.has(v.codigo) && v.codigo !== video.codigo);

  async function gravar(novos: Set<string>) {
    const completa = trilhaCompleta(novos);
    setSalvando(true);
    setErro('');
    try {
      await salvarTrilha(usuario, novos, completa);
      gravarProgressoLocal({ usuario, ok: concluida || completa, vistos: [...novos] });
      if (completa) setConcluida(true);
    } catch {
      gravarProgressoLocal({ usuario, ok: concluida, vistos: [...novos] });
      // Fora da trilha obrigatória o vídeo é só consulta: não incomoda com erro de gravação.
      if (obrigatoria && !concluida) setErro('Não foi possível salvar o progresso. Confira a internet e tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  const concluirVideo = () => {
    const novos = new Set(vistos).add(video.codigo);
    setVistos(novos);
    void gravar(novos);
    const seguinte = VIDEOS_OBRIGATORIOS.find((v) => !novos.has(v.codigo));
    if (seguinte) setAtual(seguinte.codigo);
  };

  const liberado = (v: VideoTrilha) => videoLiberado(v.codigo, vistos, concluida);

  return (
    <div className="view-section trilha-page">
      {(!obrigatoria || concluida) && <AjudaAbas />}
      <div className="trilha-topo">
        <div>
          <h2 className="page-title trilha-titulo">{obrigatoria ? 'Trilha de boas-vindas' : 'Vídeos de ajuda'}</h2>
          <p>{obrigatoria
            ? 'Antes de usar o portal, assista aos vídeos do passo a passo. Seu progresso fica salvo.'
            : 'O passo a passo do portal em vídeos curtos, do cadastro ao pagamento.'}</p>
        </div>
      </div>

      {obrigatoria && concluida ? (
        <div className="trilha-liberado" role="status">
          <i className="material-icons" aria-hidden="true">check_circle</i>
          <div>
            <b>Trilha concluída. O portal está liberado.</b>
            <span>Os vídeos continuam aqui, em Ajuda no menu, junto com as Perguntas frequentes.</span>
          </div>
          <button type="button" className="trilha-botao" onClick={() => navigate('/importar-orcamento', { replace: true })}>Ir para o portal</button>
        </div>
      ) : obrigatoria ? (
        <div className="trilha-aviso">
          <i className="material-icons" aria-hidden="true">info_outline</i>
          <span>Os outros menus aparecem quando você concluir os {VIDEOS_OBRIGATORIOS.length} vídeos. Assista em ordem e clique em <b>Concluí este vídeo</b> ao final de cada um.</span>
        </div>
      ) : null}

      <div className="trilha-progresso" aria-label="Progresso da trilha">
        <div className="trilha-progresso-texto">
          <span><b>{feitos}</b> de {VIDEOS_OBRIGATORIOS.length} vídeos</span>
          <b>{pct}%</b>
        </div>
        <div className="trilha-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <span style={{ width: `${pct}%` }} />
        </div>
      </div>

      {erro && (
        <p className="trilha-erro" role="alert">
          {erro} <button type="button" onClick={() => void gravar(vistos)} disabled={salvando}>Tentar de novo</button>
        </p>
      )}

      <div className="trilha-corpo">
        <ol className="trilha-etapas">
          {ETAPAS.map((etapa) => {
            const obrig = etapa.videos.filter((v) => v.url);
            const prontos = obrig.filter((v) => vistos.has(v.codigo)).length;
            const etapaOk = obrig.length > 0 && prontos === obrig.length;
            return (
              <li key={etapa.id} className={`trilha-etapa${etapaOk ? ' ok' : ''}`}>
                <div className="trilha-etapa-topo">
                  <span className="trilha-etapa-num" aria-hidden="true">{etapaOk ? <i className="material-icons">check</i> : etapa.id}</span>
                  <div>
                    <h3>{etapa.titulo}</h3>
                    <span className="trilha-etapa-qtd">{prontos} de {obrig.length} vistos</span>
                  </div>
                </div>
                <ul>
                  {etapa.videos.map((v) => {
                    const aberto = liberado(v) && !!v.url;
                    const visto = vistos.has(v.codigo);
                    return (
                      <li key={v.codigo}>
                        <button
                          type="button"
                          className={`trilha-video${v.codigo === video.codigo ? ' atual' : ''}${visto ? ' visto' : ''}`}
                          disabled={!aberto}
                          aria-current={v.codigo === video.codigo ? 'true' : undefined}
                          onClick={() => setAtual(v.codigo)}
                        >
                          <i className="material-icons" aria-hidden="true">
                            {!v.url ? 'schedule' : visto ? 'check_circle' : aberto ? 'play_circle_outline' : 'lock_outline'}
                          </i>
                          <span>{v.titulo}</span>
                          {!v.url && <em>Em gravação</em>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ol>

        <section className="trilha-player" aria-label={video.titulo}>
          <div className="trilha-video-frame">
            {video.url
              ? <iframe key={video.codigo} src={linkIncorporado(video.url)} title={video.titulo} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
              : <p>Este vídeo ainda está em gravação.</p>}
          </div>
          <div className="trilha-player-info">
            <span className="trilha-codigo">{video.codigo}</span>
            <h3>{video.titulo}</h3>
            <p>{video.descricao}</p>
            <ol className="trilha-passos">
              {video.passos.map((p) => <li key={p}>{p}</li>)}
            </ol>
          </div>
          {video.url && (
            <div className="trilha-acoes">
              {jaVisto ? (
                <span className="trilha-visto"><i className="material-icons" aria-hidden="true">check_circle</i>Vídeo concluído</span>
              ) : (
                <button type="button" className="trilha-botao" disabled={restante > 0 || salvando} onClick={concluirVideo}>
                  {restante > 0 ? `Concluí este vídeo (libera em ${restante} s)` : 'Concluí este vídeo'}
                </button>
              )}
              {jaVisto && proximo && liberado(proximo) && (
                <button type="button" className="trilha-botao secundario" onClick={() => setAtual(proximo.codigo)}>Próximo vídeo</button>
              )}
            </div>
          )}
          {!obrigatoria && <p className="trilha-rodape">Ainda com dúvida? Veja as <Link to="/duvidas">Dúvidas frequentes</Link>.</p>}
        </section>
      </div>
    </div>
  );
};

function primeiroPendente(vistos: Set<string>) {
  return (VIDEOS_OBRIGATORIOS.find((v) => !vistos.has(v.codigo)) ?? VIDEOS_OBRIGATORIOS[0]).codigo;
}

export default Trilha;
