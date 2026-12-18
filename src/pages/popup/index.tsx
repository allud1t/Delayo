import React from 'react';
import ReactDOM from 'react-dom/client';
import { i18nReady } from '../../i18n';

import Popup from './Popup';
import { initializeTheme } from '../../utils/useTheme';

import '../../index.css';

void Promise.all([i18nReady, initializeTheme()]).then(() => {
  const root = document.getElementById('root');
  if (!root) return;
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <Popup />
    </React.StrictMode>
  );
});
