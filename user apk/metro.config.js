const path = require('path');
const fs = require('fs');

const root = fs.realpathSync.native(__dirname);

if (root.toLowerCase() !== __dirname.toLowerCase()) {
  // Windows builds run from a short "subst" drive (see README). Metro cannot
  // hash files there, so load this same file from the real folder instead.
  module.exports = require(path.join(root, 'metro.config.js'));
} else {
  const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
  // Code shared by the User, Partner and Rider apps lives next to this folder.
  // The build server receives only this folder, so there the packed copy is used
  // (scripts/pack-shared.js). USE_SHARED_COPY tries that on this PC.
  const original = path.resolve(root, '..', 'shared');
  const useCopy = process.env.USE_SHARED_COPY === '1' || !fs.existsSync(path.join(original, 'theme.ts'));
  const shared = useCopy ? path.join(root, 'shared-copy') : original;

  /** @type {import('@react-native/metro-config').MetroConfig} */
  const config = {
    projectRoot: root,
    watchFolders: useCopy ? [] : [shared],
    resolver: {
      // "@shared/theme" means ../shared/theme
      resolveRequest: (context, name, platform) =>
        context.resolveRequest(
          context,
          name.startsWith('@shared/') ? path.join(shared, name.slice('@shared/'.length)) : name,
          platform,
        ),
      // Shared files use this app's copy of React and the libraries.
      nodeModulesPaths: [path.join(root, 'node_modules')],
    },
  };

  module.exports = mergeConfig(getDefaultConfig(root), config);
}
