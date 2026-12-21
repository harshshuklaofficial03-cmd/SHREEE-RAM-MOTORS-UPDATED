import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';

export default defineConfig([
  ...nextVitals,
  // React 18 screens use effects to load server state and update loading indicators.
  // Report this React Compiler recommendation without blocking the current application.
  { rules: { 'react-hooks/set-state-in-effect': 'warn' } },
  globalIgnores(['.next/**', '.next-dev/**', 'next-env.d.ts']),
]);
