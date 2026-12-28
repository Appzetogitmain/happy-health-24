const preset = require('jest-expo/jest-preset');

// jest-expo turns every tsconfig path into a real mapping. The ones that only point at types must not be used to run code.
const mapped = Object.entries(preset.moduleNameMapper).filter(([, to]) => !/@types|types_generated|dist.types/.test(String(to)));

module.exports = {
  ...preset,
  // Whole-app walks with a fake clock need more than the usual 5 seconds.
  testTimeout: 90000,
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/__tests__/helpers.tsx', '<rootDir>/__tests__/readSource'],
  setupFiles: [...preset.setupFiles, '<rootDir>/jest.setup.js'],
  transformIgnorePatterns: ['node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|lucide-react-native|expo(nent)?|@expo(nent)?)(/|-))'],
  roots: ['<rootDir>', '<rootDir>/../../shared'],
  modulePaths: ['<rootDir>/node_modules'],
  modulePathIgnorePatterns: ['<rootDir>/shared-copy'],
  moduleNameMapper: {
    ...Object.fromEntries(mapped),
    '^@shared/(.*)$': '<rootDir>/../../shared/$1',
    '^lucide-react-native/icons/(.*)$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/icons/$1.js',
  },
};
