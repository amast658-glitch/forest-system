/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#eef7f1',
          100: '#d6ecde',
          200: '#b0d9c0',
          300: '#7dc09a',
          400: '#49a172',
          500: '#278254',
          600: '#1b6641',
          700: '#165235',
          800: '#13422b',
          900: '#0f3523',
        },
        pine: {
          50: '#fdf8ee',
          100: '#faecd1',
          200: '#f3d7a1',
          300: '#eab966',
          400: '#df9c3b',
          500: '#c88424',
          600: '#a9681b',
        },
        canvas: {
          base: '#f1f5f2',
          card: '#ffffff',
          border: '#d6e3da',
          ink: '#13261c',
          muted: '#4d6558',
        },
      },
      fontFamily: {
        sans: [
          '"PingFang SC"',
          '"Microsoft YaHei UI"',
          '"Microsoft YaHei"',
          '"Noto Sans SC"',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
      },
      boxShadow: {
        kiosk: '0 6px 20px -4px rgba(19, 66, 43, 0.08), 0 2px 6px -1px rgba(19, 66, 43, 0.04)',
        'kiosk-lg': '0 14px 34px -8px rgba(19, 66, 43, 0.14), 0 4px 12px -2px rgba(19, 66, 43, 0.06)',
        dock: '0 -4px 24px -6px rgba(19, 66, 43, 0.12)',
      },
    },
  },
  plugins: [],
}
