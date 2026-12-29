import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        foray: {
          bg: '#090D12',
          surface: '#141C25',
          'surface-elevated': '#1B2632',
          'surface-hover': '#202D3B',
          border: '#25313D',
          'border-light': '#324252',
          accent: '#D7A75C',
          'accent-hover': '#C69446',
          'accent-muted': 'rgba(215, 167, 92, 0.15)',
          text: '#F8FAFC',
          muted: '#94A3B8',
          subtle: '#64748B',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
};

export default config;
