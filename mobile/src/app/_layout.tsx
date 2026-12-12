import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LibraryProvider } from '../story/library';

export default function Layout() {
  return <LibraryProvider>
    <StatusBar style="dark" />
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#f8f5ef' } }} />
  </LibraryProvider>;
}
