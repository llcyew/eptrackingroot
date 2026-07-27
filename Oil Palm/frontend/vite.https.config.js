import { defineConfig, mergeConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import baseConfig from './vite.config.js';

export default mergeConfig(baseConfig, defineConfig({
  plugins: [basicSsl()],
  server: {
    host: '127.0.0.1',
    port: 5175,
    strictPort: true
  }
}));
