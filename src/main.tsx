import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { MotionConfig } from 'motion/react';
import './styles/app.css';
import './styles/lobby.css';
import './styles/history.css';
import './styles/stage.css';
import './styles/draw-stage.css';

import './styles/art-direction.css';
import './styles/home.css';
import './styles/arcade.css';
import './styles/talent.css';
import './styles/select.css';
import './styles/landscape.css';
import './styles/options.css';
import './styles/records.css';
import './styles/appeal.css';
import './styles/bout.css';
import './styles/cinema.css';
import './styles/entrance.css';
import './arena.css';
import './arena.js';
import { preferLandscape } from './services/orientation';
preferLandscape();
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </React.StrictMode>,
);
