import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

// The built page may run only its own scripts and cannot send data anywhere, because there is no server yet.
// Change connect-src to 'self' when the API exists. 'wasm-unsafe-eval' is needed by Argon2id.
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  'img-src data:',
  "connect-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

// Only for builds: the development server needs inline scripts and a live connection.
const securityPolicy: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY }, injectTo: 'head-prepend' },
  ],
};

export default defineConfig({ plugins: [react(), securityPolicy] });
