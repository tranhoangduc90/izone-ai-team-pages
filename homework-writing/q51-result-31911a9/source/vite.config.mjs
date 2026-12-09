import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';

export default defineConfig({
  plugins:[react()],
  define:{"process.env.NODE_ENV":JSON.stringify("production")},
  build:{ target:'es2022',minify:true,outDir:'out',emptyOutDir:true,
    lib:{entry:fileURLToPath(new URL('./view.tsx',import.meta.url)),formats:['es'],fileName:()=> 'view.js'},
  }
});
