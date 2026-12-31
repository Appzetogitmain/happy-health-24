/* eslint-env node */
// App Builder sends only this folder, but the app also needs ../../shared.
// This copies it to ./shared-copy just before a build. Never edit the copy.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const from = path.resolve(__dirname, '..', '..', '..', 'shared');
const to = path.resolve(__dirname, '..', 'shared-copy');

if (!fs.existsSync(path.join(from, 'theme.ts'))) {
  throw new Error(`Nothing to copy: ${from} is missing`);
}
fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true });
fs.writeFileSync(path.join(to, 'README.md'), 'Made by `npm run pack`. Edit `../../shared` instead: this folder is replaced before every build.\n');
console.log(`Copied ${fs.readdirSync(to, { recursive: true }).length} files to shared-copy`);
