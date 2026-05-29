/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0E1116',
        graphite: '#1A1F27',
        slate: '#2A313C',
        fog: '#6E7889',
        paper: '#FAF8F2',
        bone: '#F4F1EA',
        mist: '#E5E1D6',
        rule: '#DAD4C4',
        ember: '#C84A1F',
        'ember-deep': '#8E2F12',
        'ember-soft': '#F2D9CC',
        olive: '#6B7B4F',
        rust: '#A8431E',
        indigo: '#2C3E6E',
      },

      fontFamily: {
        sans: ['"Inter Tight"', 'ui-sans-serif', 'system-ui'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        serif: ['Newsreader', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
}
