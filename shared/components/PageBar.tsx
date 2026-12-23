import React from 'react';
import { StatusBar } from 'react-native';
import { isDark } from '../theme';

/** Clock and battery icons that can be read on the page colour. */
export const PageBar = () => <StatusBar barStyle={isDark() ? 'light-content' : 'dark-content'} />;
