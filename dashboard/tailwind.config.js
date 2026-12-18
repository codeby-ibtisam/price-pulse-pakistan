/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Every colour is a CSS variable from src/index.css (style guide section 3), so
      // light, dark and colour-blind mode only change the variable values.
      colors: {
        // style-guide tokens
        'bg': 'var(--bg)', 'surface': 'var(--surface)', 'surface-2': 'var(--surface-2)', 'surface-3': 'var(--surface-3)',
        'line': 'var(--line)', 'ink': 'var(--text)', 'ink-2': 'var(--text-2)', 'ink-3': 'var(--text-3)',
        'accent': 'var(--accent)', 'accent-hover': 'var(--accent-hover)', 'accent-soft': 'var(--accent-soft)', 'on-accent': 'var(--on-accent)',
        'good': 'var(--good-fg)', 'good-bg': 'var(--good-soft)', 'good-solid': 'var(--good)',
        'warn': 'var(--warn-fg)', 'warn-bg': 'var(--warn-soft)', 'warn-solid': 'var(--warn)',
        'bad': 'var(--avoid-fg)', 'bad-bg': 'var(--avoid-soft)', 'bad-solid': 'var(--avoid)',
        'white': '#FFFFFF',
        // older names used in the panels, mapped onto the same tokens
        'background': 'var(--bg)', 'surface-bright': 'var(--bg)', 'surface-dim': 'var(--surface-3)',
        'surface-container-lowest': 'var(--surface)', 'surface-container-low': 'var(--surface-2)',
        'surface-container': 'var(--surface-2)', 'surface-container-high': 'var(--surface-3)',
        'surface-container-highest': 'var(--surface-3)', 'surface-variant': 'var(--surface-2)',
        'on-surface': 'var(--text)', 'on-background': 'var(--text)', 'on-surface-variant': 'var(--text-2)',
        'outline': 'var(--text-3)', 'outline-variant': 'var(--line)',
        'primary': 'var(--accent)', 'on-primary': 'var(--on-accent)', 'primary-container': 'var(--accent-soft)',
        'on-primary-container': 'var(--accent)', 'secondary': 'var(--accent)', 'tertiary': 'var(--text)',
        'error': 'var(--avoid-fg)', 'on-error': 'var(--on-accent)', 'error-container': 'var(--avoid-soft)',
        'on-error-container': 'var(--avoid-fg)', 'inverse-surface': 'var(--text)', 'inverse-on-surface': 'var(--bg)',
        transparent: 'transparent', current: 'currentColor',
      },
      fontFamily: {
        sans: ['Google Sans Flex', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['Google Sans Flex', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'label-sm': ['11px', { lineHeight: '14px', letterSpacing: '0.05em', fontWeight: '600' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.02em', fontWeight: '500' }],
        'body-sm': ['13px', { lineHeight: '18px', fontWeight: '400' }],
        'body-md': ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'body-lg': ['16px', { lineHeight: '24px', fontWeight: '400' }],
        'headline-sm': ['18px', { lineHeight: '28px', fontWeight: '600' }],
        'headline-md': ['24px', { lineHeight: '32px', letterSpacing: '-0.01em', fontWeight: '600' }],
        'headline-lg': ['30px', { lineHeight: '36px', letterSpacing: '-0.02em', fontWeight: '600' }],
        'data-mono': ['14px', { lineHeight: '20px', fontWeight: '500' }],
      },
      // Style guide section 4: rounding goes down as the element gets smaller
      borderRadius: {
        DEFAULT: '10px', sm: '6px', md: '13px', lg: '14px', xl: '20px', '2xl': '22px', '3xl': '26px',
      },
      spacing: {
        'gutter': '1.5rem',
        'margin-desktop': '2rem',
      },
    },
  },
  plugins: [],
}
