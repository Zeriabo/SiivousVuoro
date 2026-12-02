/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#18181b',
        sage: { 50: '#f0f7f4', 100: '#dcece4', 500: '#4a896e', 600: '#39745a', 700: '#285c47' },
        lime: '#d5ee86',
      },
      boxShadow: { card: '0 1px 2px rgba(24,24,27,.03), 0 8px 30px rgba(24,24,27,.03)' },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
}
