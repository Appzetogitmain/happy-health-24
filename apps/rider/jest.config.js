const preset = require('jest-expo/jest-preset');

// jest-expo turns every tsconfig path into a real mapping. The ones that only point at types must not be used to run code.
const mapped = Object.entries(preset.moduleNameMapper).filter(([, to]) => !/@types|types_generated|dist.types/.test(String(to)));

module.exports = {
  ...preset,
  testTimeout: 60000,
  setupFiles: [...preset.setupFiles, '<rootDir>/jest.setup.js'],
  transformIgnorePatterns: ['node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|lucide-react-native|standard-navigation|expo(nent)?|@expo(nent)?)(/|-))'],
  modulePaths: ['<rootDir>/node_modules'],
  moduleNameMapper: {
    ...Object.fromEntries(mapped),
    '^@shared/(.*)$': '<rootDir>/../../shared/$1',
    '^@core/(.*)$': '<rootDir>/../../packages/mobile-core/$1',
    '^lucide-react-native/icons/(.*)$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/icons/$1.js',
    '^react-native-reanimated$': '<rootDir>/__mocks__/react-native-reanimated.js',
    '^react-native-reanimated/mock$': '<rootDir>/__mocks__/react-native-reanimated.js',
  },
};
