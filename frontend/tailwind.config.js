// Design tokens live here so every page uses the same palette and type.
// Warm paper background, near black ink, one lime accent, green and coral for status.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#ECE9E2',
        card: '#F6F4EF',
        ink: { DEFAULT: '#121211', soft: '#2A2926' },
        line: '#D9D4C9',
        mute: '#76726A',
        lime: '#D2EF5A',
        moss: '#2E6A4C',
        coral: '#E85D3F',
      },
      fontFamily: {
        sans: ['"Inter Tight"', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      screens: { xs: '420px' },
    },
  },
  plugins: [],
}
