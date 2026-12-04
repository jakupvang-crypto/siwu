import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// viteSingleFile inlines JS, CSS and fonts so `dist/index.html` is one self-contained file.
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
});
