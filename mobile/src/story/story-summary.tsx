import type { ReactNode } from 'react';
import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { catalog } from './access';
import { titles, type BookId } from './books';
import { useLibrary } from './library';
import { artwork } from './media';

export function StorySummary({ id, label, disabled, onPress, showHook = true, compact = false, featured = false, children }: {
  id: BookId; label: string; disabled: boolean; onPress: () => void; showHook?: boolean; compact?: boolean; featured?: boolean; children?: ReactNode;
}) {
  const { theme } = useLibrary();
  const title = titles[id], info = catalog[id], author = title.author;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [featured ? s.feature : s.summary, pressed && s.pressed]}>
    <Image source={artwork[title.cover] ?? artwork[info.image]} style={[featured ? s.cover : s.thumb, compact && { width: 62 }, { backgroundColor: title.color }]} />
    <View style={featured ? s.caption : s.body}>
      <Text style={[featured ? s.title : s.name, theme.title, { color: theme.color }]}>{title.name}<Text style={{ color: theme.muted, fontFamily: 'System', fontSize: featured ? 20 : 15 }}> ›</Text></Text>
      <Text style={[s.meta, featured && s.center, { color: theme.muted }]}>{info.genre}{author && <Text accessibilityRole="link" onPress={event => {
        event.stopPropagation();
        router.push({ pathname: '/author/[id]', params: { id: author.slug } });
      }}>  ·  {author.display_name} ›</Text>}</Text>
      {showHook && <Text numberOfLines={featured ? undefined : compact ? 1 : 2} style={[featured ? s.tagline : s.hook, { color: featured ? theme.color : theme.muted }]}>{info.hook}</Text>}
      {children}
    </View>
  </Pressable>;
}

const s = StyleSheet.create({
  feature: { alignItems: 'center', gap: 18 },
  cover: { width: '84%', maxWidth: 320, aspectRatio: 1, borderRadius: 16 },
  caption: { width: '100%', gap: 5 },
  center: { textAlign: 'center' },
  title: { textAlign: 'center', fontSize: 26, lineHeight: 36 },
  tagline: { textAlign: 'center', fontSize: 16, lineHeight: 24, marginTop: 5 },
  summary: { flexDirection: 'row', gap: 14 },
  thumb: { alignSelf: 'flex-start', width: '28%', aspectRatio: .75, borderRadius: 8 },
  body: { flex: 1, gap: 3 },
  name: { fontSize: 18, lineHeight: 26 },
  meta: { fontSize: 13, lineHeight: 19 },
  hook: { fontSize: 14, lineHeight: 20, marginVertical: 3 },
  pressed: { opacity: .75 },
});
