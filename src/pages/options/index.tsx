import React from 'react';
import { createRoot } from 'react-dom/client';
import { i18nReady } from '../../i18n';

import Options from './Options';
import { initializeTheme } from '@utils/useTheme';

import '../../index.css';

const root = document.getElementById('root');

void Promise.all([i18nReady, initializeTheme()]).then(() => {
  if (!root) return;
  createRoot(root).render(
    <React.StrictMode>
      <Options />
    </React.StrictMode>
  );
});
