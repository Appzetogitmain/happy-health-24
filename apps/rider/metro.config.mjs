import path from 'node:path';
import { fileURLToPath } from 'node:url';
import metroConfig from 'expo/metro-config';

const { getDefaultConfig } = metroConfig;
const root = path.dirname(fileURLToPath(import.meta.url));
const aliases = {
  '@shared/': path.resolve(root, '../../shared'),
  '@core/': path.resolve(root, '../../packages/mobile-core'),
};

const config = getDefaultConfig(root);
config.watchFolders = [...(config.watchFolders ?? []), ...Object.values(aliases)];
// Code outside this folder uses this app's copy of React and the libraries.
config.resolver.nodeModulesPaths = [path.join(root, 'node_modules')];
config.resolver.resolveRequest = (context, name, platform) => {
  const alias = Object.keys(aliases).find(a => name.startsWith(a));
  return context.resolveRequest(context, alias ? path.join(aliases[alias], name.slice(alias.length)) : name, platform);
};

export default config;
