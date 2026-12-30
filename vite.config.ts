import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import pkg from './package.json' with { type: 'json' };

/** Lets the level viewer save rejected and hand-edited levels. Dev server only, never in the app. */
const curation: Plugin = {
  name: 'level-curation',
  apply: 'serve',
  configureServer(server) {
    const files = { rejects: ['levels/rejects.json', '[]'], edits: ['levels/edits.json', '{}'] } as const;
    server.middlewares.use('/curation', (req, res) => {
      const reply = () => {
        const read = ([path, empty]: readonly [string, string]) => (existsSync(path) ? readFileSync(path, 'utf8') : empty);
        res.setHeader('Content-Type', 'application/json');
        res.end(`{"rejects":${read(files.rejects)},"edits":${read(files.edits)}}`);
      };
      if (req.method !== 'POST') return reply();
      // A page on another site cannot send this type without permission.
      if (req.headers['content-type'] !== 'application/json') return void res.writeHead(415).end();
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        const data = JSON.parse(body) as Partial<Record<keyof typeof files, unknown>>;
        for (const name of ['rejects', 'edits'] as const)
          if (data[name]) writeFileSync(files[name][0], `${JSON.stringify(data[name], null, 1)}\n`);
        reply();
      });
    });
  },
};

export default defineConfig({
  base: './',
  define: { __VERSION__: JSON.stringify(pkg.version) },
  plugins: [curation],
  build: { target: 'es2022' },
  server: { port: 5173, strictPort: true },
});
