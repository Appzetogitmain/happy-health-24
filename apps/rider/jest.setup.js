/* eslint-env jest */
import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
import mockSafeAreaContext from 'react-native-safe-area-context/jest/mock';

jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({ assets: [{ uri: 'file:///photo.jpg' }] })),
  launchCameraAsync: jest.fn(async () => ({ assets: [{ uri: 'file:///photo.jpg' }] })),
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
}));
jest.mock('react-native-safe-area-context', () => mockSafeAreaContext);
