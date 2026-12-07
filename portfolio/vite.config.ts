import {defineConfig, loadEnv, type ProxyOptions} from 'vite';
import {fileURLToPath} from 'node:url';

export default defineConfig(({mode}) => {
  const project = loadEnv(mode, process.cwd(), 'VITE_SANITY_').VITE_SANITY_PROJECT_ID || 'bxr88bn5';
  const proxy: Record<string, ProxyOptions> = {
    '^/api/sanity-public/v[^/]+/data/query/': {
      target: `https://${project}.apicdn.sanity.io`, changeOrigin: true,
      rewrite: path => path.replace(/^\/api\/sanity-public/, ''),
      configure(server) {
        server.on('proxyReq', request => {
          for (const header of ['origin', 'cookie', 'authorization']) request.removeHeader(header);
        });
      },
    },
  };
  return {
    build: {rollupOptions: {input: ['index.html', 'education/index.html', 'feed/index.html', 'settings/index.html']
      .map(path => fileURLToPath(new URL(path, import.meta.url)))}},
    server: {proxy}, preview: {proxy},
  };
});
