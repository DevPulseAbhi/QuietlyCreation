/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#F7F0E8',
        beige: '#E8D5C5',
        rose: '#D7B5A5',
        'muted-rose': '#A87968',
        espresso: '#59443C',
        'soft-white': '#FFFDFC',
      },
      fontFamily: {
        heading: ['Cormorant Garamond', 'Georgia', 'serif'],
        body: ['Manrope', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 18px 60px rgba(89, 68, 60, 0.10)',
      },
    },
  },
  plugins: [],
}
