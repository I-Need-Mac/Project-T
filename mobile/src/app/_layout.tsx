import { AppState } from 'react-native';
import { metric } from '../story/metrics';
import { useEffect, useState } from 'react';
import { prepareStories } from '../story/downloads';
import { SoundProvider } from '../story/sound';
import { StoreProvider } from '../story/store';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { LibraryProvider, useAppearance, useLibrary } from '../story/library';

void SplashScreen.preventAutoHideAsync().catch(error => console.warn('Splash unavailable', error));

export default function Layout() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    metric('page');
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') metric('page');
    });
    prepareStories().catch(error => console.warn('Story catalog unavailable', error))
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; subscription.remove(); };
  }, []);
  if (!ready) return null;
  return <StoreProvider><LibraryProvider><SoundProvider>
    <Navigation />
  </SoundProvider></LibraryProvider></StoreProvider>;
}

function Navigation() {
  const t = useAppearance();
  const { ready, issue } = useLibrary();
  useEffect(() => {
    if (ready || issue) SplashScreen.hide();
  }, [ready, issue]);
  return <>
    <StatusBar style={t.dark ? 'light' : 'dark'} />
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.page } }} />
  </>;
}
