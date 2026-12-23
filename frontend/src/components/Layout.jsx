import { NavLink } from 'react-router-dom';
import { FilePlus2, History, Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function Layout({ children }) {
  const [dark, setDark] = useState(() => localStorage.getItem('vale-theme') === 'dark');
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('vale-theme', dark ? 'dark' : 'light');
  }, [dark]);

  return <div className="app-shell">
    <header className="app-header">
      <div className="brand"><img src="./rowan-symbol.png" alt="" /><span>ROWAN<small>NETWORKS</small></span></div>
      <nav className="top-tabs" aria-label="Secciones">
        <NavLink to="/nuevo" className={({isActive}) => isActive ? 'tab active' : 'tab'}><FilePlus2 size={17}/> Nuevo vale</NavLink>
        <NavLink to="/historico" className={({isActive}) => isActive ? 'tab active' : 'tab'}><History size={17}/> Histórico</NavLink>
      </nav>
      <button className="theme-toggle" type="button" onClick={() => setDark(v => !v)} aria-label={dark ? 'Activar tema claro' : 'Activar tema oscuro'} title={dark ? 'Tema claro' : 'Tema oscuro'}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</button>
    </header>
    <main className="main-area"><div className="page-content">{children}</div></main>
  </div>;
}
