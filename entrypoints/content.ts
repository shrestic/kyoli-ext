import ReactDOM from 'react-dom/client';
import { createElement } from 'react';
import { ContentApp } from '@/lib/content-app';
import { getTheme, applyTheme, onThemeChange } from '@/lib/theme';
import '~/assets/tailwind.css';

export default defineContentScript({
  matches: ['<all_urls>'],
  cssInjectionMode: 'ui',
  async main(ctx) {
    const ui = await createShadowRootUi(ctx, {
      name: 'kyoli-ui',
      position: 'overlay',
      anchor: 'body',
      isolateEvents: true,
      onMount(container, _shadow, shadowHost) {
        // Apply persisted theme to the shadow host and react to live changes.
        getTheme()
          .then((theme) => applyTheme(shadowHost as HTMLElement, theme))
          .catch(() => {});
        const unsubscribe = onThemeChange((theme) => applyTheme(shadowHost as HTMLElement, theme));

        const root = ReactDOM.createRoot(container);
        root.render(createElement(ContentApp));
        return { root, unsubscribe };
      },
      onRemove(mounted) {
        mounted?.unsubscribe();
        mounted?.root.unmount();
      },
    });

    ui.mount();
  },
});
