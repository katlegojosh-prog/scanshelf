import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, mode }) => {
  // VITE_API_URL is optional at build time now: the app reads the server URL
  // from localStorage at runtime, falling back to the placeholder default.
  loadEnv(mode, process.cwd(), '');

  return {
    plugins:[react()],
    build:{ outDir:'dist' },
    server:{ port:5173, host:true, proxy:{ '/api':'http://localhost:5000' } },
  };
});
