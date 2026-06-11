import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { getTheme, applyTheme, onThemeChange } from '@/lib/theme';
import '~/assets/tailwind.css';

void getTheme().then((t) => applyTheme(document.documentElement, t));
onThemeChange((t) => applyTheme(document.documentElement, t));

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
