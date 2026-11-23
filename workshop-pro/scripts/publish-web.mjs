// Kopiert den Produktionsbuild nach ../werkstatt – den Unterordner, aus dem die Web-App
// (z. B. über GitHub Pages) ausgeliefert wird. Die Hotel-Website im Repository-Stamm bleibt unberührt.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const target = join(root, '..', 'werkstatt');
if (!existsSync(join(dist, 'index.html'))) throw new Error('dist/ fehlt – zuerst "npm run build" ausführen.');
rmSync(target, { recursive: true, force: true });
cpSync(dist, target, { recursive: true });
console.log(`Web-App veröffentlicht nach ${target}`);
