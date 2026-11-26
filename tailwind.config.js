/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Golos Text"', '"X5 Sans UI"', '"X5 Sans"', 'Helvetica', 'Arial', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        x5: {
          green: '#5FAF2D',
          'green-fill': '#4E9C1F',
          'green-deep': '#3A8918',
          forest: '#042E09',
          ink: '#0C1A0E',
          charcoal: '#1D1F23',
          sage: '#F4F6F3',
          mint: '#F3FDF0',
          'mint-soft': '#E7F8DF',
          pistachio: '#D0F0BB',
          lime: '#C3EB91',
          'lime-bright': '#84C950',
          border: '#E5E9E3',
          muted: '#616860',
          caption: '#8B928A',
          red: '#D82A13',
          lilac: '#7E4BB8',
          'lilac-bg': '#F6F1FC',
        },
      },
      borderRadius: {
        card: '16px',
        section: '20px',
      },
      boxShadow: {
        x5: '0 12px 32px rgba(4, 46, 9, 0.05)',
      },
    },
  },
  plugins: [],
};
