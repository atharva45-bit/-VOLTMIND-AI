/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        midnight: {
          DEFAULT: '#080D18',
          900: '#080D18',
          800: '#101827',
          700: '#141F30',
          600: '#1B2A41',
        },
        limevolt: {
          DEFAULT: '#B8F36B',
          hover: '#C8F786',
          muted: 'rgba(184, 243, 107, 0.14)',
        },
        cyantech: {
          DEFAULT: '#53D5E8',
          muted: 'rgba(83, 213, 232, 0.14)',
        },
        ink: {
          primary: '#F4F7FA',
          secondary: '#9AA9BB',
          muted: '#64748B',
        },
        line: {
          DEFAULT: '#1E2D45',
          subtle: '#172336',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.03)',
        panel: '0 12px 32px -8px rgba(0, 0, 0, 0.55)',
      },
    },
  },
  plugins: [],
};
