// Runs before every commit (via Husky). Only the package whose files changed is checked.
export default {
  'backend/**/*.ts': () => ['npm --prefix backend run lint', 'npm --prefix backend run typecheck'],
  'frontend/**/*.{ts,tsx}': () => ['npm --prefix frontend run lint', 'npm --prefix frontend run typecheck'],
}
