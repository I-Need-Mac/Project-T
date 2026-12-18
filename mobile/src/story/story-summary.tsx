import type { ReactNode } from 'react';
import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { catalog } from './access';
import { titles, type BookId } from './books';
import { useLibrary } from './library';
import { artwork } from './media';

export function StorySummary({ id, label, disabled, onPress, children }: {
  id: BookId; label: string; disabled: boolean; onPress: () => void; children?: ReactNode;
}) {
  const { theme } = useLibrary();
  const title = titles[id], info = catalog[id], author = title.author;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [s.summary, pressed && s.pressed]}>
    <Image source={artwork[title.cover] ?? artwork[info.image]} style={[s.thumb, { backgroundColor: title.color }]} />
    <View style={s.body}>
      <Text style={[s.name, { color: theme.color }]}>{title.name} ›</Text>
      <Text style={[s.meta, { color: theme.muted }]}>{info.genre}{author && <Text accessibilityRole="link" onPress={event => {
        event.stopPropagation();
        router.push({ pathname: '/author/[id]', params: { id: author.slug } });
      }}>  ·  {author.display_name} ›</Text>}</Text>
      <Text numberOfLines={2} style={[s.hook, { color: theme.muted }]}>{info.hook}</Text>
      {children}
    </View>
  </Pressable>;
}

const s = StyleSheet.create({
  summary: { flexDirection: 'row', gap: 14 },
  thumb: { alignSelf: 'flex-start', width: '28%', aspectRatio: .75, borderRadius: 8 },
  body: { flex: 1, gap: 3 },
  name: { fontSize: 17, fontWeight: '700', lineHeight: 24 },
  meta: { fontSize: 13, lineHeight: 19 },
  hook: { fontSize: 14, lineHeight: 20, marginVertical: 3 },
  pressed: { opacity: .75 },
});
