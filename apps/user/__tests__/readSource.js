const fs = require('fs');
const path = require('path');
const read = dir =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .map(f => (f.isDirectory() ? read(path.join(dir, f.name)) : fs.readFileSync(path.join(dir, f.name), 'utf8')))
    .join('\n');
module.exports = () => read(path.resolve(__dirname, '..', 'src'));
