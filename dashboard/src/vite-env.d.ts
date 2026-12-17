/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string | undefined;
  readonly VITE_APP_TIMEZONE: string | undefined;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
