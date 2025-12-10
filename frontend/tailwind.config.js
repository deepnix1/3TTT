/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: '#833cf6',
        'background-light': '#f7f5f8',
        'background-dark': '#171023',
        'electric-blue': '#00BFFF',
        turquoise: '#40E0D0',
        'neon-magenta': '#FF00FF',
        magenta: '#D946EF',
      },
      fontFamily: {
        display: ['Inter', 'Space Grotesk', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '0.5rem',
        lg: '0.75rem',
        xl: '1rem',
        full: '9999px',
      },
      animation: {
        'spin-slow': 'spin 30s linear infinite',
        'pulse-slow': 'pulse 5s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'radar-pulse': 'radar 4s ease-out infinite',
        'fade-in': 'fadeIn 0.5s ease-in',
        'slide-up': 'slideUp 0.5s ease-out',
        'scale-in': 'scaleIn 0.3s ease-out',
      },
      keyframes: {
        radar: {
          '0%': { transform: 'scale(0.1)', opacity: '0' },
          '50%': { opacity: '0.7' },
          '100%': { transform: 'scale(1)', opacity: '0' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.9)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      boxShadow: {
        'glow-blue': '0 0 15px rgba(0, 191, 255, 0.3)',
        'glow-magenta': '0 0 15px rgba(255, 0, 255, 0.3)',
        'glow-primary': '0 0 20px rgba(131, 60, 246, 0.5)',
      },
    },
  },
  plugins: [],
}

  darkMode: 'class',
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: '#833cf6',
        'background-light': '#f7f5f8',
        'background-dark': '#171023',
        'electric-blue': '#00BFFF',
        turquoise: '#40E0D0',
        'neon-magenta': '#FF00FF',
        magenta: '#D946EF',
      },
      fontFamily: {
        display: ['Inter', 'Space Grotesk', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '0.5rem',
        lg: '0.75rem',
        xl: '1rem',
        full: '9999px',
      },
      animation: {
        'spin-slow': 'spin 30s linear infinite',
        'pulse-slow': 'pulse 5s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'radar-pulse': 'radar 4s ease-out infinite',
        'fade-in': 'fadeIn 0.5s ease-in',
        'slide-up': 'slideUp 0.5s ease-out',
        'scale-in': 'scaleIn 0.3s ease-out',
      },
      keyframes: {
        radar: {
          '0%': { transform: 'scale(0.1)', opacity: '0' },
          '50%': { opacity: '0.7' },
          '100%': { transform: 'scale(1)', opacity: '0' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.9)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      boxShadow: {
        'glow-blue': '0 0 15px rgba(0, 191, 255, 0.3)',
        'glow-magenta': '0 0 15px rgba(255, 0, 255, 0.3)',
        'glow-primary': '0 0 20px rgba(131, 60, 246, 0.5)',
      },
    },
  },
  plugins: [],
}
