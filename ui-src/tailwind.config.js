// Rebuild app/assets/ui/app.css after editing the UI:
//   npx tailwindcss@3 -c ui-src/tailwind.config.js -i ui-src/input.css -o app/assets/ui/app.css --minify
const v = n => `rgb(var(--${n}) / <alpha-value>)`;
module.exports = {
  darkMode: 'class',
  content: ['app/assets/ui/index.html', 'app/assets/ui/app.js'],
  theme: { extend: {
    fontFamily: { sans: ['Tajawal', 'sans-serif'], mono: ['JetBrains Mono', 'monospace'] },
    colors: {
      obsidian: v('obsidian'), surface: v('surface'), card: v('card'), borderSubtle: v('border'),
      ink: v('ink'), ink2: v('ink2'), muted: v('muted'),
      brand: { DEFAULT: '#E11D48', hover: '#BE123C' }, accent: { DEFAULT: '#3B82F6' }
    }
  } }
};
