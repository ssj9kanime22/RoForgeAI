import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forge: {
          void: '#050a18',
          deep: '#070f24',
          navy: '#0b1631',
          panel: '#101e3d',
          line: '#1c2f57',
          text: '#dbe7ff',
          muted: '#8ba3cc',
          blue: '#3b82f6',
          sky: '#38bdf8',
          cyan: '#22d3ee',
        },
      },
      fontFamily: {
        sans: ['var(--font-ui)', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 24px rgba(56, 189, 248, 0.18)',
        panel: '0 18px 50px rgba(2, 6, 23, 0.55)',
      },
      backgroundImage: {
        grid: 'linear-gradient(rgba(59,130,246,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.07) 1px, transparent 1px)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
};

export default config;
