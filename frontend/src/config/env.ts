/** Frontend configuration, read from Vite env variables (see .env.example). */
export const env = {
  /** Base URL of the Express API, e.g. http://localhost:4000/api */
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api').replace(/\/$/, ''),
}
