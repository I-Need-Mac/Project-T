import { isLoaded } from 'expo-font';
import { Platform } from 'react-native';
import type { StoryLanguage } from './locale';

export const displayFonts = {
  NanumMyeongjoExtraBold: require('../../assets/fonts/NanumMyeongjo-ExtraBold.ttf'),
};

export function titleStyle(language: StoryLanguage) {
  if (language === 'ko' && isLoaded('NanumMyeongjoExtraBold')) {
    // The file already contains the heavy face. Avoid synthetic bold on Android.
    return { fontFamily: 'NanumMyeongjoExtraBold', fontWeight: 'normal' as const, letterSpacing: -.5 };
  }
  const japanese = language === 'ja';
  return {
    fontFamily: Platform.select({
      ios: japanese ? 'HiraMinProN-W6' : 'Georgia',
      android: 'serif',
      default: japanese ? '"Hiragino Mincho ProN", serif' : 'Georgia, serif',
    }),
    fontWeight: '700' as const,
    letterSpacing: japanese ? 0 : -.3,
  };
}
