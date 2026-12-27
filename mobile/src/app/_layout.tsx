import { useFonts } from 'expo-font';
import { displayFonts } from '../story/typography';
import { AppState } from 'react-native';
import { metric } from '../story/metrics';
import { useEffect, useState } from 'react';
import { prepareStories, refreshCatalog } from '../story/downloads';
import { SoundProvider } from '../story/sound';
import { StoreProvider } from '../story/store';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { LibraryProvider, useAppearance, useLibrary } from '../story/library';

void SplashScreen.preventAutoHideAsync().catch(error => console.warn('Splash unavailable', error));

export default function Layout() {
  const [fontsLoaded, fontError] = useFonts(displayFonts);
  const [revision, setRevision] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    metric('page');
    let initialized = false, refreshing = false;
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') return;
      metric('page');
      if (!initialized || refreshing) return;
      refreshing = true;
      refreshCatalog().then(changed => {
        if (active && changed) setRevision(v => v + 1);
      }).catch(() => {}).finally(() => { refreshing = false; });
    });
    prepareStories().catch(error => console.warn('Story catalog unavailable', error))
      .finally(() => { initialized = true; if (active) setReady(true); });
    return () => { active = false; subscription.remove(); };
  }, []);
  if (!ready || (!fontsLoaded && !fontError)) return null;
  return <StoreProvider key={revision}><LibraryProvider><SoundProvider>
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
    <Stack screenOptions={{ headerShown: false, statusBarStyle: t.dark ? 'light' : 'dark', contentStyle: { backgroundColor: t.page } }} />
  </>;
}
