import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Production backend URL (Railway)
const PRODUCTION_API = 'https://api.hoshiyaar.info';

// App builds (APK / AAB / Capgo): all the CSS goes INSIDE index.html as one <style>. In the app the page lives at
// https://localhost, so a <link> to /assets/x.css cannot be fetched by Microsoft Clarity when it replays a recording:
// every replay showed the screens without styling. Inline styles are captured with the page, so replays look right.
// The website keeps a normal cached CSS file. Turn on with HY_APP_BUILD=1 (or --mode android).
const inlineCssIntoHtml = () => ({
  name: 'hy-inline-css',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = Object.values(bundle).find((f) => f.type === 'asset' && f.fileName === 'index.html');
    if (!html) return;
    let src = String(html.source);
    for (const f of Object.values(bundle)) {
      if (f.type !== 'asset' || !f.fileName.endsWith('.css')) continue;
      const tag = new RegExp(`<link[^>]+href="[^"]*${f.fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`);
      if (!tag.test(src)) continue;
      src = src.replace(tag, () => `<style data-hy-inline="${f.fileName}">${String(f.source)}</style>`);
    }
    html.source = src;
  },
});

// Website: each build writes /version.json with its own id, and an open tab compares it (src/utils/newVersion.js) to
// reload onto a new release instead of showing old screens. The id is also baked into the code as __BUILD_ID__.
const BUILD_ID = String(Date.now());
const writeVersionFile = () => ({
  name: 'hy-version-file',
  apply: 'build',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id: BUILD_ID }) }); },
});

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isAndroid = mode === 'android';
  const appBuild = isAndroid || process.env.HY_APP_BUILD === '1';

  // For Android builds, bake in the absolute production URL
  // For web builds, use proxy as usual
  const apiBase = String(env.VITE_API_BASE || '').trim().replace(/\/+$/, '');
  const proxyTarget = apiBase || PRODUCTION_API;

  return {
    plugins: [react(), writeVersionFile(), ...(appBuild ? [inlineCssIntoHtml()] : [])],

    // Built apps (website and Android) leave out console.log / info / debug: the dashboard alone printed whole server
    // answers on every open, which costs time and memory on a cheap phone. Warnings and errors stay. Dev mode keeps all.
    esbuild: command === 'build' ? { pure: ['console.log', 'console.info', 'console.debug'] } : {},

    // Define global constant so components can use absolute URL in Android builds
    define: {
      __API_BASE__: JSON.stringify(isAndroid ? PRODUCTION_API : ''),
      __BUILD_ID__: JSON.stringify(command === 'build' ? BUILD_ID : 'dev'),
    },

    server: {
      port: 5173,
      watch: {
        ignored: ['**/android/**', '**/dist/**'],
      },
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          secure: proxyTarget.startsWith('https'),
          // The website's own shared files in api/ (e.g. api/_seo-pages.js, imported by the app) are code, not
          // server calls: serve them here instead of sending them to the backend
          bypass: (req) => (/^\/api\/_[\w-]+\.js(\?|$)/.test(req.url || '') ? req.url : undefined),
        },
      },
    },

    optimizeDeps: {
      entries: ['index.html', 'src/**/*.{js,jsx,ts,tsx}'],
    },

    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      chunkSizeWarningLimit: 1000,
      // App builds: one CSS file (inlined into index.html, see inlineCssIntoHtml); the website keeps per-page CSS
      cssCodeSplit: !appBuild,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            'vendor-recharts': ['recharts'],
            'vendor-utils': ['axios'],
          },
        },
      },
    },

    // Capacitor requires './' base for file:// loading on Android
    // Web deployment still uses '/'
    base: isAndroid ? './' : '/',

    preview: {
      port: 4173,
      host: true,
      historyApiFallback: true,
    },
  };
});