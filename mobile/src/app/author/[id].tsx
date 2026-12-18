import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { bookIds, titles } from '../../story/books';
import { artwork } from '../../story/media';
import { useLibrary } from '../../story/library';
import { BackButton } from '../../story/reader-icons';
import { shelfCopy } from '../../story/shelf-copy';

export default function AuthorPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { theme: t, prefs } = useLibrary();
  const works = bookIds.filter(key => titles[key].author?.slug === id);
  const author = titles[works[0]]?.author;
  if (!id || !author) return <Redirect href="/" />;
  return <SafeAreaView style={{ flex: 1, backgroundColor: t.page }}>
    <ScrollView contentContainerStyle={{ width: '100%', maxWidth: 680, alignSelf: 'center', padding: 22, gap: 16 }}>
      <BackButton label={shelfCopy[prefs.language].back} onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />
      <Text accessibilityRole="header" style={{ color: t.color, fontSize: 32, fontWeight: 'bold' }}>{author.display_name}</Text>
      {!!author.bio && <Text style={{ color: t.muted, fontSize: 16, lineHeight: 26 }}>{author.bio}</Text>}
      {works.map(key => <Pressable accessibilityRole="button" key={key}
        onPress={() => router.push({ pathname: '/book/[id]', params: { id: key } })}
        style={{ borderTopWidth: 1, borderColor: t.line, paddingVertical: 16, flexDirection: 'row', gap: 18 }}>
        <Image source={artwork[titles[key].cover]} style={{ width: 88, height: 108, borderRadius: 6 }} />
        <View style={{ flex: 1, gap: 8 }}>
          <Text style={{ color: t.color, fontWeight: 'bold', fontSize: 20 }}>{titles[key].name} ›</Text>
          <Text style={{ color: t.muted, lineHeight: 22 }}>{titles[key].description}</Text>
        </View>
      </Pressable>)}
    </ScrollView>
  </SafeAreaView>;
}
