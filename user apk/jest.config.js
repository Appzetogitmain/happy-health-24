module.exports = {
  preset: '@react-native/jest-preset',
  // Whole-app walks with a fake clock need more than the usual 5 seconds.
  testTimeout: 90000,
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/__tests__/helpers.tsx', '<rootDir>/__tests__/readSource'],
  setupFiles: ['<rootDir>/jest.setup.js'],
  transformIgnorePatterns: ['node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|lucide-react-native)(/|-))'],
  roots: ['<rootDir>', '<rootDir>/../shared'],
  modulePaths: ['<rootDir>/node_modules'],
  modulePathIgnorePatterns: ['<rootDir>/shared-copy'],
  moduleNameMapper: {
    '^@shared/(.*)$': '<rootDir>/../shared/$1',
    '^lucide-react-native/icons/(.*)$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/icons/$1.js',
  },
};
