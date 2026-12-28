import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: ({ browser }) => ({
    name: 'Playstash',
    short_name: 'Playstash',
    description: 'A local-first YouTube playlist manager. Save videos and public playlists without an account.',
    version: '1.0.0',
    permissions: [
      'storage',
      'activeTab',
      ...(browser === 'firefox' ? ['webRequest', 'webRequestBlocking'] : ['declarativeNetRequestWithHostAccess']),
    ],
    host_permissions: ['https://www.youtube.com/*'],
    ...(browser === 'firefox'
      ? {}
      : {
          declarative_net_request: {
            rule_resources: [
              {
                id: 'youtube-origin',
                enabled: true,
                path: 'rules/youtube-origin.json',
              },
            ],
          },
        }),
    action: {
      default_title: 'Playstash',
      default_icon: {
        16: 'icon/16.png',
        32: 'icon/32.png',
        48: 'icon/48.png',
      },
    },
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      96: 'icon/96.png',
      128: 'icon/128.png',
    },
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              id: 'playstash@playstash.local',
              strict_min_version: '140.0',
              data_collection_permissions: {
                required: ['none'],
              },
            },
          },
        }
      : {}),
  }),
});
