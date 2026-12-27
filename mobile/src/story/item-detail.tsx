import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Book } from './engine';
import { useLibrary } from './library';
import { readerCopy } from './reader-copy';
import { artwork, artworkRatio, clips } from './media';
import { setVolume } from './sound';

export function ItemDialog({ item, zoom, expand, close }: {
  item: Book['items'][string]; zoom: string | null; expand: (image: string) => void; close: () => void;
}) {
  const { theme: t, prefs } = useLibrary();
  const copy = readerCopy[prefs.language];
  // A single player is shared by all clips and released when the dialog closes.
  const player = useAudioPlayer(null, { keepAudioSessionActive: true, updateInterval: 100 });
  const status = useAudioPlayerStatus(player);
  const [active, setActive] = useState<number | null>(null);
  const level = prefs.effects ? prefs.effectsLevel : 0;
  useEffect(() => {
    setVolume(player, level);
    if (!level) player.pause();
  }, [level, player]);

  function toggle(index: number, sound: string) {
    if (active !== index) {
      player.pause();
      player.replace(clips[sound]);
      setVolume(player, level);
      setActive(index);
    } else if (status.playing) {
      player.pause();
      return;
    } else if (status.didJustFinish || (status.duration && status.currentTime >= status.duration)) {
      void player.seekTo(0);
    }
    player.play();
  }

  return <SafeAreaView style={s.shade} accessibilityViewIsModal>
    <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
    <View style={[s.card, { backgroundColor: t.page }]} accessibilityElementsHidden={!!zoom}
      importantForAccessibility={zoom ? 'no-hide-descendants' : 'auto'}>
      <View style={[s.heading, { borderColor: t.line }]}>
        {item.image && <Image source={artwork[item.image]} style={s.icon} resizeMode="contain" />}
        <Text accessibilityRole="header" style={[s.title, { color: t.color }]}>{item.name}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={copy.closeDetails} onPress={close} style={s.close}>
          <Text style={{ fontSize: 26, color: t.muted }}>×</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={s.content}>
        {item.details?.map((block, index) => {
          if (block.type === 'text') return <Text key={index} style={[s.text, { color: t.color }]}>{block.text}</Text>;
          if (block.type === 'image') return <Pressable key={index} accessibilityRole="button"
            accessibilityLabel={copy.enlargeImage(block.caption || item.name)} onPress={() => expand(block.image)}>
            <View style={{ width: '100%', aspectRatio: artworkRatio[block.image] || 1 }}>
              <Image resizeMode="contain" source={artwork[block.image]}
                style={{ width: '100%', height: '100%', borderRadius: 10 }} />
            </View>
            <Text style={[s.caption, { color: t.muted }]}>{block.caption ? block.caption + '  ·  ' : ''}{copy.enlarge}</Text>
          </Pressable>;
          const playing = active === index && status.playing;
          const action = level ? playing ? copy.pause : copy.play : copy.enableSound;
          return <Pressable key={index} accessibilityRole="button" disabled={!level} onPress={() => toggle(index, block.sound)}
            accessibilityLabel={block.label + ' ' + action} style={[s.audio, { borderColor: t.line, backgroundColor: t.panel }]}>
            <Text style={{ color: t.color }}>{playing ? 'Ⅱ' : '▶'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: '600', color: t.color }}>{block.label}</Text>
              <Text style={{ fontSize: 13, marginTop: 4, color: t.muted }}>{action}</Text>
            </View>
            {active === index && status.duration > 0 && <View style={[s.progress, { backgroundColor: t.muted,
              width: `${Math.min(100, 100 * status.currentTime / status.duration)}%` }]} />}
          </Pressable>;
        })}
      </ScrollView>
    </View>
    {zoom && <ImageZoom image={zoom} close={close} />}
  </SafeAreaView>;
}

export function ImageZoom({ image, close }: { image: string; close: () => void }) {
  const { prefs } = useLibrary();
  const copy = readerCopy[prefs.language];
  return <SafeAreaView style={s.shade} accessibilityViewIsModal>
    <Pressable accessibilityRole="button" accessibilityLabel={copy.closeImage} onPress={close} style={s.zoom}>
      <Image source={artwork[image]} resizeMode="contain" style={{ width: '100%', flex: 1 }} />
      <Text style={{ color: 'white', padding: 18 }}>{copy.tapClose}</Text>
    </Pressable>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  shade: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center', backgroundColor: '#16110db0' },
  card: { width: '91%', maxWidth: 520, maxHeight: '88%', borderRadius: 20, overflow: 'hidden' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingLeft: 18, borderBottomWidth: 1 },
  title: { flex: 1, fontSize: 19, fontWeight: '700' },
  icon: { width: 46, height: 46 },
  close: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 20, gap: 18 },
  text: { fontSize: 17, lineHeight: 29 },
  caption: { fontSize: 13, textAlign: 'center', marginTop: 8 },
  audio: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  progress: { position: 'absolute', bottom: 0, left: 0, height: 3 },
  zoom: { ...StyleSheet.absoluteFill, backgroundColor: '#101010', alignItems: 'center', paddingVertical: 30 },
});
