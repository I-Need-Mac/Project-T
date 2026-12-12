import { router } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { artwork } from '../data/artwork';
import { bookIds, books, titles, type BookId } from '../story/books';
import { useLibrary } from '../story/library';
import { start } from '../story/engine';

export default function Shelf() {
  const { shelf, ready, issue, change } = useLibrary();
  function open(id: BookId) {
    if (!ready) return;
    change(id, p => p ?? start(books[id]));
    router.push({ pathname: '/book/[id]', params: { id } });
  }
  return <SafeAreaView style={s.safe}>
    <ScrollView contentContainerStyle={s.page}>
      <View style={s.mast}><Text style={s.brand}>Project T</Text><Text style={s.caption}>스토리 라이브러리</Text></View>
      <View style={s.heading}><Text accessibilityRole="header" style={s.headingText}>서재</Text><Text style={s.count}>{bookIds.length}편</Text></View>
      {issue ? <Text accessibilityRole="alert" style={s.error}>{issue}</Text> : null}
      {bookIds.map(id => {
        const title = titles[id], progress = shelf[id];
        const action = !ready ? '불러오는 중' : !progress ? '읽기 시작' : books[id].endings[progress.run.node] ? '결말 보기' : '이어 읽기';
        return <Pressable accessibilityRole="button" accessibilityLabel={title.name + ' ' + action} disabled={!ready}
          key={id} onPress={() => open(id)} style={({ pressed }) => [s.card, pressed && s.pressed]}>
          <View style={[s.cover, { backgroundColor: title.color }]}>
            {artwork[title.cover] ? <Image source={artwork[title.cover]} resizeMode="cover" style={{ width: '100%', height: '100%' }} /> : <Text style={s.coverTitle}>{title.name}</Text>}
          </View>
          <View style={s.cardBody}>
            <View style={s.row}><Text style={[s.title, { color: title.color }]}>{title.name}</Text><Text style={s.action}>{action}  ›</Text></View>
            <Text style={s.description}>{title.description}</Text>
          </View>
        </Pressable>;
      })}
    </ScrollView>
  </SafeAreaView>;
}
const serif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' });
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8f5ef' }, page: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 24, paddingBottom: 32 },
  mast: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingVertical: 15, borderBottomWidth: 1, borderColor: '#b9afa0' },
  brand: { fontFamily: serif, fontSize: 25, color: '#302b27', letterSpacing: -1 }, caption: { color: '#635c54', fontSize: 12 },
  heading: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 24, marginBottom: 16 },
  headingText: { color: '#262320', fontWeight: '800', fontSize: 33, letterSpacing: -1.4 }, count: { fontSize: 14, color: '#716960' },
  card: { backgroundColor: '#fffcf5', borderWidth: 1, borderColor: '#dcd4c8', borderRadius: 10, overflow: 'hidden', marginBottom: 20 },
  coverTitle: { margin: 18, color: 'white', fontSize: 30, fontFamily: serif },
  cover: { width: '100%', aspectRatio: 2.25 }, cardBody: { paddingHorizontal: 17, paddingVertical: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 28, fontFamily: serif, fontWeight: 'bold', letterSpacing: -1 },
  action: { color: '#4c463d', fontSize: 14, fontWeight: '600' }, description: { color: '#5e574e', fontSize: 14, lineHeight: 21, marginTop: 5 },
  pressed: { opacity: .82 }, error: { color: '#9e332d', paddingVertical: 10 },
});
