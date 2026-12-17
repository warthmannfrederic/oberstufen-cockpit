import esbuild from 'esbuild';
import fs from 'fs';

const isDev = process.argv.includes('--dev') || process.argv.includes('dev');

await esbuild.build({
  entryPoints: ['main.ts'],
  bundle: true,
  outfile: 'main.js',
  external: ['obsidian'],
  format: 'cjs',
  target: 'es2020',
  sourcemap: isDev,
  minify: !isDev,
  define: {
    'process.env.NODE_ENV': isDev ? "'development'" : "'production'",
  },
}).then(() => {
  // Obsidian erwartet, dass module.exports.default direkt die Plugin-Klasse ist,
  // nicht eine Wrapper-Funktion. esbuild übersetzt export default manchmal als
  // default:()=>Klasse – das muss auf default:Klasse korrigiert werden.
  let code = fs.readFileSync('main.js', 'utf8');
  code = code.replace(/default:\(\)=>Fe/g, 'default:Fe');
  fs.writeFileSync('main.js', code);
  console.log('[esbuild] main.js gebaut und Default-Export korrigiert');
}).catch(() => process.exit(1));
