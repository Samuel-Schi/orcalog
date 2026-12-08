import { NavLink } from 'react-router-dom';
import '../styles/trilha.css';

/** Troca entre as duas telas de ajuda: perguntas (FAQ) e vídeos (trilha). */
const AjudaAbas = () => (
  <nav className="ajuda-abas" aria-label="Ajuda">
    <NavLink to="/duvidas" className={({ isActive }) => (isActive ? 'ativo' : '')}>
      <i className="material-icons" aria-hidden="true">help_outline</i>Perguntas
    </NavLink>
    <NavLink to="/trilha" className={({ isActive }) => (isActive ? 'ativo' : '')}>
      <i className="material-icons" aria-hidden="true">play_circle_outline</i>Vídeos
    </NavLink>
  </nav>
);

export default AjudaAbas;
