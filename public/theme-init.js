/* global document, localStorage, window */
(() => {
  try {
    const rawTheme = localStorage.getItem('theme');
    let theme = null;

    if (rawTheme !== null) {
      try {
        const parsed = JSON.parse(rawTheme);
        if (parsed === 'light' || parsed === 'dark') {
          theme = parsed;
        }
      } catch {
        if (rawTheme === 'light' || rawTheme === 'dark') {
          theme = rawTheme;
        }
      }
    }

    if (!theme) {
      theme =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    }

    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
  } catch {
    // Ignore storage access errors in restricted environments.
  }
})();
