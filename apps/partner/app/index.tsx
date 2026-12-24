import { Redirect } from 'expo-router';
import { nextPath, useStore } from '../src/lib/store';

export default function Index() {
  return <Redirect href={nextPath(useStore().state)} />;
}
