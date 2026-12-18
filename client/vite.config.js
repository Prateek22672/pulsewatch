import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // The browser talks to one origin; Vite forwards /api to the backend.
    proxy: { '/api': 'http://127.0.0.1:4000' },
  },
});
