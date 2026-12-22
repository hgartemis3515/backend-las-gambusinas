/** Tailwind compilado solo para comandas.html y los componentes que inyecta. */
module.exports = {
  content: [
    './public/comandas.html',
    './public/assets/components/**/*.html',
    './public/assets/js/shared.js',
    './public/assets/js/cosmos-search.js',
    './public/assets/js/page-transitions.js',
    './public/assets/js/notificaciones-dashboard.js',
    './public/assets/js/chat-dashboard.js',
    './public/assets/js/notifications.js',
    './public/assets/js/dashboard-cart-helpers.js',
    './public/assets/js/blendy-wrapper.js',
    './public/assets/js/thinking-orbs-vanilla.js',
    './public/assets/js/turnosDiaNoche.js',
    './public/assets/js/totalesVistaComanda.js',
  ],
  theme: {
    extend: {
      colors: {
        bg: { primary: '#0a0a0f', card: '#1a1a28', sidebar: '#12121a' },
        gold: { DEFAULT: '#d4af37', 20: 'rgba(212,175,55,0.125)', 40: 'rgba(212,175,55,0.25)' },
        st: {
          libre: '#00d4aa',
          esperando: '#ffa502',
          pedido: '#3498db',
          preparado: '#2ecc71',
          pagado: '#ff4757',
          reservado: '#7e22ce',
          pendiente_aprobar: '#ff9800',
          completado: '#9e9e9e',
        },
        txt: { primary: '#ffffff', secondary: '#a0a0b8', muted: '#5a5a7a' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
