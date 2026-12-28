/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        navy: {
          50: '#f0f4f9',
          100: '#dce5f2',
          200: '#bccce4',
          300: '#8faad3',
          400: '#5b80ba',
          500: '#395e9d',
          600: '#27467e',
          700: '#1d3766',
          800: '#152b52',
          900: '#0f203d',
          950: '#091529',
        },
        triservice: {
          army: '#b91c1c',
          naval: '#0f203d',
          air: '#0284c7',
          brass: '#d97706',
        },
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(9, 21, 41, 0.05), 0 1px 3px 0 rgba(9, 21, 41, 0.06)',
        elevated: '0 10px 25px -5px rgba(9, 21, 41, 0.08), 0 8px 10px -6px rgba(9, 21, 41, 0.04)',
      },
    },
  },
  plugins: [],
};
