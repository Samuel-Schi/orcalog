import { NavLink } from 'react-router-dom';
import '../styles/trilha.css';

/** Barra de abas da Ajuda: primeiro os vídeos (trilha), depois as perguntas frequentes. */
const AjudaAbas = () => (
  <nav className="ajuda-abas" aria-label="Ajuda">
    <NavLink to="/trilha" className={({ isActive }) => (isActive ? 'ativo' : '')}>
      <i className="material-icons" aria-hidden="true">play_circle_outline</i>Vídeos
    </NavLink>
    <NavLink to="/duvidas" className={({ isActive }) => (isActive ? 'ativo' : '')}>
      <i className="material-icons" aria-hidden="true">help_outline</i>Perguntas frequentes
    </NavLink>
  </nav>
);

export default AjudaAbas;
