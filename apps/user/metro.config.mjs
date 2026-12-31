import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import metroConfig from 'expo/metro-config';

const { getDefaultConfig } = metroConfig;
const root = path.dirname(fileURLToPath(import.meta.url));
// Code shared by the User, Partner and Rider apps lives next to this folder.
// A build server that receives only this folder uses the packed copy
// (scripts/pack-shared.mjs). USE_SHARED_COPY tries that on this PC.
const original = path.resolve(root, '..', '..', 'shared');
const useCopy = process.env.USE_SHARED_COPY === '1' || !fs.existsSync(path.join(original, 'theme.ts'));
const shared = useCopy ? path.join(root, 'shared-copy') : original;

const config = getDefaultConfig(root);
config.watchFolders = useCopy ? config.watchFolders : [...(config.watchFolders ?? []), shared];
// Shared files use this app's copy of React and the libraries.
config.resolver.nodeModulesPaths = [path.join(root, 'node_modules')];
// "@shared/theme" means ../../shared/theme
config.resolver.resolveRequest = (context, name, platform) =>
  context.resolveRequest(context, name.startsWith('@shared/') ? path.join(shared, name.slice('@shared/'.length)) : name, platform);

export default config;
