import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

// https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    // cast: @tailwindcss/vite ships vite@8 plugin types; wxt runs vite@6. Runtime is fine.
    plugins: [tailwindcss() as never],
  }),
  manifest: {
    name: 'Kyoli',
    description: 'Live web annotation — highlight, comment, and re-anchor on revisit.',
    permissions: ['storage', 'activeTab', 'scripting'],
    host_permissions: ['http://localhost:8000/*', '<all_urls>'],
  },
});
