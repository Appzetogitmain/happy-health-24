import fs from 'fs';
import path from 'path';

const read = dir =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .map(f => (f.isDirectory() ? read(path.join(dir, f.name)) : fs.readFileSync(path.join(dir, f.name), 'utf8')))
    .join('\n');

export default () => read(path.resolve(__dirname, '..', 'src'));
