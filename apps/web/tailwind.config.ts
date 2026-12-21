import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          navy: '#10243A',
          slate: '#1E293B',
          orange: '#EA580C',
          'orange-hover': '#C2410C',
          surface: '#FFFFFF',
          background: '#F5F6F8',
          border: '#E2E8F0',
          text: '#1F2937',
          muted: '#64748B',
          whatsapp: '#15803D',
        },
      },
      fontFamily: {
        sans: [
          'var(--font-inter, "Inter")',
          'var(--font-devanagari, "Noto Sans Devanagari")',
          'Inter',
          '"Noto Sans Devanagari"',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
        heading: [
          'var(--font-manrope, "Manrope")',
          'var(--font-devanagari, "Noto Sans Devanagari")',
          'Manrope',
          '"Noto Sans Devanagari"',
          'system-ui',
          'sans-serif',
        ],
        devanagari: [
          'var(--font-devanagari, "Noto Sans Devanagari")',
          '"Noto Sans Devanagari"',
          'var(--font-inter, "Inter")',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};

export default config;
