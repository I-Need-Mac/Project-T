import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { windowLayout } from './window-layout';

export function useWindowLayout() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return windowLayout(width - insets.left - insets.right, height - insets.top - insets.bottom,
    process.env.EXPO_PUBLIC_READER_EDITION === 'tablet');
}
