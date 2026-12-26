import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Ensures scroll content in tab screens always clears the floating bottom dock + Android/iOS system nav bar. */
export function TabBottomSpacer() {
  const insets = useSafeAreaInsets();
  return <View style={{ height: Math.max(insets.bottom, 12) + 88 }} />;
}
