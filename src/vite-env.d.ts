/// <reference types="svelte" />
/// <reference types="vite/client" />
/// <reference path="./types/api.d.ts" />
/// <reference path="./types/electron.d.ts" />

/** package.json version, injected by vite.config.mts. */
declare const __ANIXAPP_VERSION__: string;

interface ImportMetaEnv {
  readonly VITE_MOBILE_MODE?: string;
  readonly VITE_VPN_67_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

