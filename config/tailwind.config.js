import daisyui from 'daisyui';
import daisyui0 from 'daisyui/src/theming/themes';

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./src/**/*.{js,jsx,ts,tsx}', './*.html', './src/**/*.html'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Onest', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['"Bricolage Grotesque"', 'Onest', 'sans-serif'],
        mono: ['Onest', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        'delayo-orange': '#D84A0A',
        'delayo-ember': '#FF6B24',
        'delayo-paper': '#F6F5F0',
        'delayo-obsidian': '#12151C',
      },
      transitionTimingFunction: {
        expo: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [daisyui],
  daisyui: {
    themes: [
      {
        light: {
          ...daisyui0.light,
          primary: '#D84A0A',
          'primary-content': '#FFFFFF',
          'base-100': '#FFFFFF',
          'base-200': '#ECEAE3',
          'base-300': '#F6F5F0',
          'base-content': '#141518',
          success: '#15803D',
          error: '#DC2626',
        },
      },
      {
        dark: {
          ...daisyui0.dark,
          primary: '#FF6B24',
          'primary-content': '#140802',
          'base-100': '#1A1E28',
          'base-200': '#272D3C',
          'base-300': '#12151C',
          'base-content': '#F4F3EF',
          success: '#34D399',
          error: '#F87171',
        },
      },
    ],
    darkTheme: 'dark',
  },
};
