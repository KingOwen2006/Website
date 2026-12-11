import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import { fileURLToPath } from "node:url";
import { catalog, checkout, status, webhook } from "../server/shop";
import { account } from "../server/account";
import {feedApi} from './feed-api-plugin';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_SANITY_");
  const projectId = env.VITE_SANITY_PROJECT_ID || "bxr88bn5";
  const proxy: Record<string, ProxyOptions> = {
    "^/api/sanity-public/v[^/]+/data/query/": {
      target: `https://${projectId}.apicdn.sanity.io`,
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/api\/sanity-public/, ""),
      configure: (server) => {
        server.on("proxyReq", (request) => {
          request.removeHeader("origin");
          request.removeHeader("cookie");
          request.removeHeader("authorization");
        });
      },
    },
  };
  return {
    plugins: [feedApi(), {
      name: "shop-api",
      configureServer(server) {
        process.env.LOCAL_SHOP_SERVER = 'true';
        server.httpServer?.once('listening', () => {
          const address = server.httpServer?.address();
          if (address && typeof address !== 'string') process.env.SITE_URL = `http://127.0.0.1:${address.port}`;
        });
        const config = loadEnv(mode, fileURLToPath(new URL("../", import.meta.url)), "");
        for (const key of ["ALLOW_LOCAL_LIVE_PAYMENTS", "SANITY_API_TOKEN", "SANITY_PROJECT_ID", "SANITY_DATASET", "STRIPE_SECRET_KEY", "STRIPE_PUBLISHABLE_KEY", "STRIPE_WEBHOOK_SECRET", "SITE_URL", "CLERK_SECRET_KEY", "CLERK_PUBLISHABLE_KEY", "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"]) {
          if (!process.env[key] && config[key]) process.env[key] = config[key];
        }
        server.middlewares.use((req, res, next) => {
          const routes = {"/api/account": account, "/api/shop": catalog, "/api/checkout": checkout, "/api/order-status": status, "/api/stripe-webhook": webhook};
          const route = routes[(req.url ?? "").split("?")[0] as keyof typeof routes];
          if (route) void route(req, res).catch(next);
          else next();
        });
      },
    }],
    build: {
      rollupOptions: {
        input: [
          fileURLToPath(new URL("./projects/index.html", import.meta.url)),
          fileURLToPath(new URL("./account/index.html", import.meta.url)),
          fileURLToPath(new URL("./shop/index.html", import.meta.url)),
          fileURLToPath(new URL("./index.html", import.meta.url)),
          fileURLToPath(new URL("./education/index.html", import.meta.url)),
          fileURLToPath(new URL("./feed/index.html", import.meta.url)),
          fileURLToPath(new URL("./settings/index.html", import.meta.url)),
        ],
      },
    },
    server: { proxy },
    preview: { proxy },
  };
});
