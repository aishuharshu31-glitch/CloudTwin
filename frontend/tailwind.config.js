/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cloud: {
          bg: '#0a0e17',
          card: '#111827',
          cardSubtle: '#161f30',
          border: '#1f293d',
          borderLight: '#2b3954',
          accent: '#06b6d4',
          accentHover: '#0891b2',
          blue: '#3b82f6',
          textMuted: '#94a3b8',
          textHead: '#f1f5f9',
          success: '#10b981',
          warning: '#f59e0b',
          danger: '#ef4444',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace']
      }
    },
  },
  plugins: [],
}
