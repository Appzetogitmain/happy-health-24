import React, { useCallback, useState } from 'react';
import { Redirect } from 'expo-router';
import { nextPath, useStore } from '../src/lib/store';
import { Splash } from '../src/features/splash/Splash';

/** The logo shows once per app launch, not again after logging out. */
let splashShown = false;

export default function Index() {
  const { state } = useStore();
  const [done, setDone] = useState(splashShown);
  const finish = useCallback(() => {
    splashShown = true;
    setDone(true);
  }, []);
  if (!done) {
    return <Splash onDone={finish} />;
  }
  return <Redirect href={nextPath(state)} />;
}
