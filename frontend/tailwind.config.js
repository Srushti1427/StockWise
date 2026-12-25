/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        sw: {
          forest: '#166534',
          deep: '#14532D',
          sage: '#86A98A',
          olive: '#A5C86A',
          orange: '#D97706',
          mint: '#ECF5EE',
          bg: '#F8FAF8',
          white: '#FFFFFF',
          charcoal: '#202820',
          muted: '#555E55',
          border: '#E2E8E2',
          danger: '#DC4C4C',
          warning: '#D97706',
          success: '#15803D',
        },
      },
      fontFamily: {
        serif: ['Fraunces', 'Georgia', 'serif'],
        display: [
          'Manrope',
          'Noto Sans Devanagari',
          'system-ui',
          'sans-serif',
        ],
        sans: [
          'Inter',
          'Noto Sans Devanagari',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(23, 74, 53, 0.05), 0 1px 2px -1px rgba(23, 74, 53, 0.04)',
        'card-hover':
          '0 4px 12px -2px rgba(23, 74, 53, 0.08), 0 2px 4px -2px rgba(23, 74, 53, 0.04)',
      },
    },
  },
  plugins: [],
};
