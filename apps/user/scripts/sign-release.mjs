/* eslint-env node */
// Signs a build downloaded from App Builder with the real Happy Health 24 key.
//   npm run sign -- "C:\path\to\build.apk"     (or .aab for Google Play)
// The key and its passwords stay on this PC: passwords go to the signing tool
// through its environment and are never printed or written anywhere.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// The key and its passwords live in ./credentials, which git ignores. HH_KEYS_DIR can point elsewhere.
const KEYS = process.env.HH_KEYS_DIR || path.resolve(__dirname, '..', 'credentials');
const PACKAGE = 'com.happyhealth24.app';
/** Fingerprint of the real key. It is public: every signed app shows it. Never change it. */
const FINGERPRINT = '102387e7e9c8db6bc75b21da574690f78729bedde5a05f68f775883ef4230045';

const fail = text => {
  console.error(`Not signed: ${text}`);
  process.exit(1);
};

const input = process.argv[2] && path.resolve(process.argv[2]);
const type = input && path.extname(input).toLowerCase();
if (!input || !fs.existsSync(input) || !['.apk', '.aab'].includes(type)) {
  fail('give the path of a downloaded .apk or .aab');
}
const propsFile = path.join(KEYS, 'keystore.properties');
if (!fs.existsSync(propsFile)) {
  fail(`${propsFile} is missing`);
}
const props = Object.fromEntries(
  fs
    .readFileSync(propsFile, 'utf8')
    .split(/\r?\n/)
    .filter(line => line.includes('=') && !line.trim().startsWith('#'))
    .map(line => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
);
const keystore = path.resolve(KEYS, props.storeFile);

const JAVA = path.join(process.env.JAVA_HOME || 'C:/Program Files/Microsoft/jdk-17.0.13.11-hotspot', 'bin');
const SDK = process.env.ANDROID_HOME || 'C:/Android';
const tools = path.join(SDK, 'build-tools', fs.readdirSync(path.join(SDK, 'build-tools')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).pop());
const env = { ...process.env, HH_STORE: props.storePassword, HH_KEY: props.keyPassword };
const run = (program, args) => {
  const r = spawnSync(program, args, { env, encoding: 'utf8' });
  if (r.error || r.status !== 0) {
    fail(`${path.basename(program)} failed.\n${r.error || r.stderr || r.stdout}`);
  }
  return r.stdout;
};
const java = path.join(JAVA, 'java');
const apksigner = ['-jar', path.join(tools, 'lib', 'apksigner.jar')];

const folder = path.resolve(__dirname, '..', 'release');
fs.mkdirSync(folder, { recursive: true });
const name = `${path.basename(input, path.extname(input)).replace(/-app-release$/, '')}-signed${type}`;
const output = path.join(folder, name);
const draft = `${output}.part${type}`;

let shown;
if (type === '.apk') {
  const about = run(path.join(tools, 'aapt2'), ['dump', 'badging', input]);
  if (!about.includes(`package: name='${PACKAGE}'`)) {
    fail(`this is not ${PACKAGE}`);
  }
  run(java, [
    ...apksigner, 'sign', '--ks', keystore, '--ks-key-alias', props.keyAlias,
    '--ks-pass', 'env:HH_STORE', '--key-pass', 'env:HH_KEY', '--v4-signing-enabled', 'false', '--out', draft, input,
  ]);
  shown = run(java, [...apksigner, 'verify', '--print-certs', draft]);
} else {
  run(path.join(JAVA, 'jarsigner'), [
    '-keystore', keystore, '-storepass:env', 'HH_STORE', '-keypass:env', 'HH_KEY', '-signedjar', draft, input, props.keyAlias,
  ]);
  shown = run(path.join(JAVA, 'keytool'), ['-printcert', '-jarfile', draft]);
}
// Every SHA-256 fingerprint on the result must be ours: one key, and the right one.
const found = [...shown.matchAll(/(?:SHA-256 digest: |SHA256: )([0-9A-Fa-f:]+)/g)].map(m => m[1].replace(/:/g, '').toLowerCase()).filter(x => x.length === 64);
const certs = type === '.apk' ? [...shown.matchAll(/certificate SHA-256 digest: ([0-9a-f]{64})/g)].map(m => m[1]) : found;
if (!certs.length || certs.some(x => x !== FINGERPRINT)) {
  fs.rmSync(draft, { force: true });
  fail('the result does not carry the real Happy Health 24 key alone');
}
fs.renameSync(draft, output);
console.log(`Signed with the real Happy Health 24 key: ${output}`);
