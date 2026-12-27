/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Where the backend is served from. Unset, the app runs as a local demo. */
  readonly VITE_API_BASE?: string;
}
