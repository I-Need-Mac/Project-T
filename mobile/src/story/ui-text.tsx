import type { CSSProperties } from 'react';
import { Platform, Text, type TextProps, type TextStyle } from 'react-native';
import { useLibrary } from './library';

// Balance interface messages without changing how story text flows.
export function UiText({ style, ...props }: TextProps) {
  const korean = useLibrary().prefs.language === 'ko';
  const webStyle: TextStyle & Pick<CSSProperties, 'textWrap' | 'wordBreak'> = {
    textWrap: 'balance', wordBreak: korean ? 'keep-all' : 'normal',
  };
  return <Text {...props}
    lineBreakStrategyIOS={korean ? 'hangul-word' : 'push-out'}
    textBreakStrategy="balanced"
    style={[style, Platform.OS === 'web' && webStyle]} />;
}
