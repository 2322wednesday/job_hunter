import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import './styles/question.css';
import './styles/player.css';
import './styles/apt.css';
import './styles/packs.css';
import './styles/games.css';
import './styles/abc.css';
import './styles/pet.css';
import './styles/home.css';
import './styles/me.css';
import App from './App';

if (import.meta.env.DEV) await import('./dev');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
