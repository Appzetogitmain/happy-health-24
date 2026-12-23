const fs = require('fs');
const path = require('path');

const app = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(app, file), 'utf8');
const code = folder =>
  fs
    .readdirSync(path.join(app, folder), { withFileTypes: true })
    .map(f => (f.isDirectory() ? code(`${folder}/${f.name}`) : read(`${folder}/${f.name}`)))
    .join('\n');

/** Android stops the app when it uses one of these without the permission in the manifest. */
it('declares the permission behind every phone feature the app uses', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const source = code('src');
  const needs = [
    [/Vibration\.vibrate/, 'VIBRATE'],
    [/launchCamera/, 'CAMERA'],
    ...[...new Set(source.match(/android\.permission\.[A-Z_]+/g))].map(p => [/./, p.replace('android.permission.', '')]),
  ];
  for (const [use, permission] of needs) {
    if (use.test(source)) {
      expect(manifest).toContain(`android.permission.${permission}"`);
    }
  }
});
