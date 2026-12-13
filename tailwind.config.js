/** All values map to CSS variables in src/styles/tokens.css */
const v = (n) => `var(--${n})`;
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    screens: { sm: '640px', md: '900px', lg: '1200px' },
    extend: {
      colors: {
        bg: v('bg'), surface: v('surface'), 'surface-2': v('surface-2'), 'surface-3': v('surface-3'),
        line: v('border'), 'line-strong': v('border-strong'),
        ink: v('text'), muted: v('text-muted'), faint: v('text-faint'),
        accent: v('accent'), 'accent-hover': v('accent-hover'), 'accent-soft': v('accent-soft'), 'on-accent': v('on-accent'),
        success: v('success'), 'success-soft': v('success-soft'), warning: v('warning'), 'warning-soft': v('warning-soft'),
        danger: v('danger'), 'danger-soft': v('danger-soft'), info: v('info'), 'info-soft': v('info-soft'),
      },
      fontFamily: { sans: v('font-sans'), mono: v('font-mono') },
      fontSize: {
        xs: [v('text-xs'), v('lh-body')], sm: [v('text-sm'), v('lh-body')], md: [v('text-md'), v('lh-body')],
        lg: [v('text-lg'), v('lh-tight')], xl: [v('text-xl'), v('lh-tight')], '2xl': [v('text-2xl'), v('lh-tight')],
      },
      borderRadius: { sm: v('radius-sm'), md: v('radius-md') },
      boxShadow: { 1: v('elev-1'), 2: v('elev-2'), 3: v('elev-3') },
      height: { 'c-sm': v('control-sm'), 'c-md': v('control-md'), 'c-lg': v('control-lg') },
      minHeight: { touch: v('touch-min'), 'c-md': v('control-md') },
      minWidth: { touch: v('touch-min') },
      maxWidth: { content: v('content-max') },
      width: { side: v('sidebar-w') },
      transitionDuration: { DEFAULT: v('motion') },
      transitionTimingFunction: { DEFAULT: v('ease') },
    },
  },
  plugins: [],
};
