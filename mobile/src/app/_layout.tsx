import { useEffect, useState } from 'react';
import { prepareStories } from '../story/downloads';
import { SoundProvider } from '../story/sound';
import { StoreProvider } from '../story/store';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LibraryProvider, useAppearance } from '../story/library';

export default function Layout() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    prepareStories().catch(error => console.warn('Story catalog unavailable', error))
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);
  if (!ready) return null;
  return <StoreProvider><LibraryProvider><SoundProvider>
    <Navigation />
  </SoundProvider></LibraryProvider></StoreProvider>;
}

function Navigation() {
  const t = useAppearance();
  return <>
    <StatusBar style={t.dark ? 'light' : 'dark'} />
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.page } }} />
  </>;
}
