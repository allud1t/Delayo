import packageJson from '../package.json';
import { ManifestV3Export } from '@crxjs/vite-plugin';

const manifest: ManifestV3Export & { optional_host_permissions: string[] } = {
  manifest_version: 3,
  name: '__MSG_appName__',
  version: packageJson.version,
  description: '__MSG_appDesc__',
  default_locale: 'en',
  permissions: ['storage', 'tabs', 'tabGroups', 'alarms', 'notifications', 'contextMenus'],
  optional_permissions: ['scripting'],
  optional_host_permissions: ['http://*/*', 'https://*/*'],
  action: {
    default_popup: 'public/html/popup.html',
    default_icon: {
      '16': 'icons/icon16.png',
      '32': 'icons/icon32.png',
      '48': 'icons/icon48.png',
      '128': 'icons/icon128.png',
    },
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  icons: {
    '16': 'icons/icon16.png',
    '32': 'icons/icon32.png',
    '48': 'icons/icon48.png',
    '128': 'icons/icon128.png',
  },
  options_page: 'public/html/options.html',
};

export default manifest;
