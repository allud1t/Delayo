import React from 'react';
import ReactDOM from 'react-dom/client';
import { i18nReady } from '../../i18n';

import Popup from './Popup';

import '../../index.css';

void i18nReady.then(() => {
  const root = document.getElementById('root');
  if (!root) return;
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <Popup />
    </React.StrictMode>
  );
});
