/**
 * Set, the app talks to the real backend. Unset — tests, and the standalone
 * demo — every store keeps its browser-held mock.
 */
export const API_BASE = import.meta.env.VITE_API_BASE ?? "";
export const backendEnabled = API_BASE !== "";
