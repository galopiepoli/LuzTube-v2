import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const html = await readFile('luztube_v5.html', 'utf8');
const source = html.match(/<script type="text\/babel">([\s\S]+)<\/script>/);
if (!source) throw new Error('Falta el código de la interfaz');
const policy = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src data: blob: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src https://www.googleapis.com",
  "frame-src https://www.youtube-nocookie.com/embed/",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');
await mkdir('dist', {recursive:true});
const output = html.replace(/<script[\s\S]*?<\/script>\s*/g, '')
  .replace('<meta charset="UTF-8"/>', `<meta charset="UTF-8"/>\n<meta http-equiv="Content-Security-Policy" content="${policy}"/>`)
  .replace('</body>', '<script src="app.js" defer></script>\n</body>');
await writeFile('dist/index.html', output);
await build({
  stdin: {
    contents: `import React from 'react'; import * as ReactDOM from 'react-dom/client'; import Chart from 'chart.js/auto';\n${source[1]}`,
    sourcefile:'luztube_v5.jsx',
    resolveDir:process.cwd(),
    loader:'jsx',
  },
  bundle:true, minify:true, target:['chrome109'], outfile:'dist/app.js',
  define:{'process.env.NODE_ENV':'"production"'},
});
