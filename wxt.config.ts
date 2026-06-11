import { defineConfig } from 'wxt';
import { createRequire } from 'node:module';
import tailwindcss from '@tailwindcss/vite';

const require = createRequire(import.meta.url);
// optimal-select (transitive via @apache-annotator/dom) declares a "module"
// entry pointing at a non-existent src/; resolve its CJS lib explicitly,
// from the @apache-annotator/dom package that depends on it.
const apacheDom = require.resolve('@apache-annotator/dom');
const optimalSelectLib = createRequire(apacheDom).resolve('optimal-select/lib/index.js');

// https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    // cast: @tailwindcss/vite ships vite@8 plugin types; wxt runs vite@6. Runtime is fine.
    plugins: [tailwindcss() as never],
    resolve: {
      alias: {
        'optimal-select': optimalSelectLib,
      },
    },
  }),
  manifest: {
    name: 'Kyoli',
    description: 'Live web annotation — highlight, comment, and re-anchor on revisit.',
    permissions: ['storage', 'activeTab', 'scripting'],
    host_permissions: ['http://localhost:8000/*', '<all_urls>'],
  },
});
