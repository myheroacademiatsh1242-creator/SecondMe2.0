import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

/**
 * Lists public/assets/<folder> as assets/<folder>/index.json so the game can pick audio by
 * file name (music: src/game/logic/music.ts, sound effects: src/game/logic/sfx.ts). Live in
 * dev (new files work after a page reload), written once into the build.
 */
function audioIndex(folder: string): Plugin {
  const dir = path.resolve(import.meta.dirname, 'public/assets', folder);
  const list = () => (fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /\.(mp3|ogg|wav|m4a)$/i.test(f)).sort() : []);
  return {
    name: `${folder}-index`,
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.split('?')[0].endsWith(`/assets/${folder}/index.json`)) return next();
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(list()));
      });
    },
    generateBundle() {
      this.emitFile({type: 'asset', fileName: `assets/${folder}/index.json`, source: JSON.stringify(list())});
    },
  };
}

/**
 * Lists every game asset under public/assets with its size as assets/index.json, so the
 * loading screen can preload them and report progress by real bytes
 * (src/game/loading/preloader.ts). Live in dev, written once into the build.
 */
function assetIndex(): Plugin {
  const root = path.resolve(import.meta.dirname, 'public');
  const dir = path.join(root, 'assets');
  const list = () => {
    const out: {path: string; bytes: number}[] = [];
    const walk = (d: string) => {
      if (!fs.existsSync(d)) return;
      for (const e of fs.readdirSync(d, {withFileTypes: true})) {
        const full = path.join(d, e.name);
        if (e.isDirectory()) walk(full);
        else if (/\.(png|jpe?g|webp|gif|mp3|ogg|wav|m4a)$/i.test(e.name))
          out.push({path: path.relative(root, full).split(path.sep).join('/'), bytes: fs.statSync(full).size});
      }
    };
    walk(dir);
    return out.sort((a, b) => a.path.localeCompare(b.path));
  };
  return {
    name: 'asset-index',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.split('?')[0].endsWith('/assets/index.json')) return next();
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(list()));
      });
    },
    generateBundle() {
      this.emitFile({type: 'asset', fileName: 'assets/index.json', source: JSON.stringify(list())});
    },
  };
}

/**
 * Readable text everywhere: players sit 50-80 cm from the screen and found settings, rune, shop and HUD
 * text too small. Every CSS font size gets a 14px floor (7-13px are lifted into 14-15px, keeping their order),
 * then body text (up to 18px) grows with the screen: 1x on a 1366px-wide window, up to 1.4x on 1900px and wider.
 * Tiny 1-6px marks are left alone. Canvas text and inline styles are not touched.
 */
function readableSize(px: number) {
  const base = px >= 7 && px < 14 ? Math.round((14 + (px - 7) / 7) * 10) / 10 : px;
  if (px < 7 || px > 18) return `${px}px`;   // headings and big numbers are already readable; growing them breaks fixed frames
  const r = (n: number) => Math.round(n * 100) / 100;
  return `clamp(${base}px, ${r(base * 100 / 1366)}vw, ${r(base * 1.4)}px)`;
}
const readableText = {
  postcssPlugin: 'readable-text',
  Declaration(decl: {prop: string; value: string}) {
    if (decl.prop === 'font-size') decl.value = decl.value.replace(/^(\d+(?:\.\d+)?)px/, (_, n) => readableSize(Number(n)));
    // Sizes that already scale (clamp) keep their curve, but their minimum gets the same 14px floor.
    if (decl.prop === 'font-size') decl.value = decl.value.replace(/^clamp\(\s*(\d+(?:\.\d+)?)px/, (_, n) => `clamp(${Number(n) >= 7 && Number(n) < 14 ? 14 : n}px`);
    else if (decl.prop === 'font') decl.value = decl.value.replace(/(^|\s)(\d+(?:\.\d+)?)px(?=[\s/])/, (_, lead, n) => `${lead}${readableSize(Number(n))}`);
  },
};

export default defineConfig(() => {
  return {
    css: {postcss: {plugins: [readableText]}},
    plugins: [react(), tailwindcss(), audioIndex('music'), audioIndex('sfx'), assetIndex()],
    resolve: {
      alias: {
        '@': import.meta.dirname,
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
