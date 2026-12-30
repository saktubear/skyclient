import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function resolveLocalInstallersJson(): string {
  const downloadsDir = path.resolve(__dirname, 'public/downloads');
  const manifestPath = path.join(downloadsDir, 'installers.json');
  const base: Record<string, string | null> = {
    tagName: null,
    windowsExe: null,
    windowsMsi: null,
    linuxAppImage: null,
    linuxDeb: null,
  };

  if (fs.existsSync(manifestPath)) {
    try {
      Object.assign(base, JSON.parse(fs.readFileSync(manifestPath, 'utf8')));
    } catch {
      // Ignore malformed installers.json
    }
  }

  if (fs.existsSync(downloadsDir)) {
    const files = fs.readdirSync(downloadsDir);
    const findUrl = (ext: string) => {
      const match = files.find((f) => f.endsWith(ext));
      return match ? `/downloads/${encodeURIComponent(match)}` : null;
    };
    base.windowsExe = base.windowsExe ?? findUrl('.exe');
    base.windowsMsi = base.windowsMsi ?? findUrl('.msi');
    base.linuxAppImage = base.linuxAppImage ?? findUrl('.AppImage');
    base.linuxDeb = base.linuxDeb ?? findUrl('.deb');
  }

  return JSON.stringify(base, null, 2) + '\n';
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const distDownloadsDir = path.resolve(distDir, 'downloads');
          if (fs.existsSync(distDir)) {
            fs.mkdirSync(distDownloadsDir, {recursive: true});
            fs.writeFileSync(
              path.join(distDownloadsDir, 'installers.json'),
              resolveLocalInstallersJson(),
            );
          }
        },
      },
      {
        name: 'sky-launcher-preview-route',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url && req.url.split('?')[0] === '/downloads/installers.json') {
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(resolveLocalInstallersJson());
              return;
            }
            if (req.url && /^\/launcher\/?(\?|$)/.test(req.url)) {
              req.url = req.url.replace(/^\/launcher\/?(\?|$)/, '/launcher.html$1');
            } else if (req.url && /^\/client\/?(\?|$)/.test(req.url)) {
              req.url = req.url.replace(/^\/client\/?(\?|$)/, '/client.html$1');
            } else if (req.url && /^\/preview\/?(\?|$)/.test(req.url)) {
              req.url = req.url.replace(/^\/preview\/?(\?|$)/, '/preview.html$1');
            } else if (req.url && /^\/scenery\/?(\?|$)/.test(req.url)) {
              req.url = req.url.replace(/^\/scenery\/?(\?|$)/, '/scenery.html$1');
            } else if (req.url && /^\/titlescreen\/?(\?|$)/.test(req.url)) {
              req.url = req.url.replace(/^\/titlescreen\/?(\?|$)/, '/titlescreen.html$1');
            } else if (req.url && /^\/nametags\/?(\?|$)/.test(req.url)) {
              req.url = req.url.replace(/^\/nametags\/?(\?|$)/, '/nametags.html$1');
            }
            next();
          });
        },
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url && req.url.split('?')[0] === '/downloads/installers.json') {
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(resolveLocalInstallersJson());
              return;
            }
            if (req.url && /^\/launcher\/?(\?|$)/.test(req.url)) {
              req.url = req.url.replace(/^\/launcher\/?(\?|$)/, '/launcher.html$1');
            } else if (req.url && /^\/client\/?(\?|$)/.test(req.url)) {
              req.url = req.url.replace(/^\/client\/?(\?|$)/, '/client.html$1');
            } else if (req.url && /^\/preview\/?(\?|$)/.test(req.url)) {
              req.url = req.url.replace(/^\/preview\/?(\?|$)/, '/preview.html$1');
            } else if (req.url && /^\/scenery\/?(\?|$)/.test(req.url)) {
              req.url = req.url.replace(/^\/scenery\/?(\?|$)/, '/scenery.html$1');
            } else if (req.url && /^\/titlescreen\/?(\?|$)/.test(req.url)) {
              req.url = req.url.replace(/^\/titlescreen\/?(\?|$)/, '/titlescreen.html$1');
            } else if (req.url && /^\/nametags\/?(\?|$)/.test(req.url)) {
              req.url = req.url.replace(/^\/nametags\/?(\?|$)/, '/nametags.html$1');
            }
            next();
          });
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          launcher: path.resolve(__dirname, 'launcher.html'),
          client: path.resolve(__dirname, 'client.html'),
          preview: path.resolve(__dirname, 'preview.html'),
          scenery: path.resolve(__dirname, 'scenery.html'),
          titlescreen: path.resolve(__dirname, 'titlescreen.html'),
          nametags: path.resolve(__dirname, 'nametags.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
