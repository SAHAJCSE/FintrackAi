/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class', '[data-theme="dark"]', 'body.theme-dark'],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: 'var(--color-background, #ffffff)',
        foreground: 'var(--color-foreground, #171717)',
        muted: {
          DEFAULT: 'var(--color-muted, #f5f5f5)',
          foreground: 'var(--color-muted-foreground, #737373)',
        },
        border: 'var(--color-border, #e5e5e5)',
      },
    },
  },
  plugins: [],
};
