import { settingsCopy } from './settings-copy';
import { testReader } from './test-reader';
import { BackButton } from './reader-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useImperativeHandle, useState, type Ref } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLibrary } from './library';
import { highlight, notesKey, saveNote, type Citation, type Note, type Pen } from './notes';

const blank = (): Note => ({ id: '', body: '', quote: '', updated: 0 });
const pens: Pen[] = ['yellow', 'mint', 'pink'];

export function Notebook({ bookId, quote, close, menu, ref, list, setList, jump, resolve }: {
  bookId: string; quote: Citation | null; close: () => void; menu: () => void; ref: Ref<{ back: () => void }>;
  resolve: (n: Note) => Note; list: Note[] | null | undefined; setList: (notes: Note[]) => void; jump: (note: Note) => boolean;
}) {
  const { theme: t, prefs } = useLibrary();
  const ui = settingsCopy[prefs.language];
  const key = notesKey(testReader ? 'test:' + bookId : bookId);
  const [draft, edit] = useState<Note | null>(() => quote
    ? list?.find(n => n.anchor === quote.anchor && n.quote === quote.quote) ?? { ...blank(), ...quote, pen: 'yellow' }
    : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, ask] = useState<'delete' | 'discard' | null>(null);
  function finish() {
    ask(null);
    setError('');
    if (quote) close();
    else edit(null);
  }
  function back() {
    if (busy) return;
    if (confirm) return ask(null);
    if (!draft) return menu();
    const original = list?.find(n => n.id === draft.id);
    if (draft.body !== (original?.body ?? '') || draft.pen !== (original ? original.pen : quote ? 'yellow' : undefined)) return ask('discard');
    finish();
  }
  useImperativeHandle(ref, () => ({ back }));

  async function persist(next: Note[]) {
    if (busy) return;
    setBusy(true);
    try {
      await AsyncStorage.setItem(key, JSON.stringify(next));
      setList(next);
      finish();
    } catch {
      ask(null);
      setError(ui.saveError);
    } finally { setBusy(false); }
  }

  const action = (label: string, press: () => void, disabled = false, primary = false) =>
    <Pressable accessibilityRole="button" disabled={busy || disabled} accessibilityState={{ disabled: busy || disabled }}
      onPress={press} style={({ pressed }) => [s.button, { backgroundColor: primary ? t.color : undefined,
        opacity: busy || disabled ? .4 : pressed ? .65 : 1 }]}>
      <Text style={{ color: primary ? t.page : t.color, fontWeight: '600', fontSize: 16 }}>{label}</Text>
    </Pressable>;
  const citation = (note: Note, preview = false) => <View style={[s.quote, { backgroundColor: highlight(note.pen, t.dark) ?? t.panel, borderColor: t.muted }]}>
    <Text selectable={!preview} numberOfLines={preview ? 3 : undefined} style={[s.body, { color: t.muted }]}>{note.quote}</Text>
  </View>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: t.page }} accessibilityViewIsModal>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.frame}>
      <View style={[s.row, { borderColor: t.line }]}>
        <BackButton onPress={back} label={draft ? ui.back : ui.menu} disabled={busy} />
        <Text accessibilityRole="header" style={[s.title, { color: t.color }]}>{draft ? draft.id ? ui.editNote : ui.newNote : ui.note}</Text>
        {draft ? action(ui.save, () => list && persist(saveNote(list, draft)),
          !list || !!confirm || (!draft.body.trim() && !draft.quote), true) : action(ui.done, close)}
      </View>
      {list === undefined && <Text style={[s.hint, { color: t.muted }]}>{ui.loadingNotes}</Text>}
      {list === null && <Text style={[s.hint, { color: t.muted }]}>{ui.noteError}</Text>}
      {!!error && <Text accessibilityRole="alert" style={[s.hint, { color: t.color }]}>{error}</Text>}
      {confirm && draft ? <View style={s.content}>
        <Text style={[s.body, { color: t.color }]}>{confirm === 'delete' ? ui.confirmDelete : ui.confirmDiscard}</Text>
        <View style={s.actions}>
          {action(ui.goBack, () => ask(null))}
          {confirm === 'delete' ? action(ui.remove, () => list && persist(list.filter(n => n.id !== draft.id)), false, true)
            : action(ui.discard, finish, false, true)}
        </View>
      </View> : draft ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
        {!!draft.quote && <>
          {citation(draft)}
          {draft.anchor && <View style={s.pens}>
            <Text style={{ color: t.muted }}>{ui.highlighter}</Text>
            {pens.map(pen => <Pressable key={pen} accessibilityRole="button"
              accessibilityLabel={ui.pens[pen]} accessibilityState={{ selected: pen === draft.pen }}
              style={s.swatch} onPress={() => edit({ ...draft, pen: draft.pen === pen ? undefined : pen })}>
              <View style={[s.tint, { backgroundColor: highlight(pen, t.dark) }]}>
                <Text style={{ color: t.color }}>{pen === draft.pen ? '✓' : ''}</Text>
              </View>
            </Pressable>)}
            {action(ui.none, () => edit({ ...draft, pen: undefined }))}
          </View>}
        </>}
        <TextInput multiline autoFocus editable={!busy} accessibilityLabel={ui.noteBody} value={draft.body}
          onChangeText={body => edit({ ...draft, body })} placeholder={draft.quote ? ui.quotePlaceholder : ui.notePlaceholder}
          placeholderTextColor={t.muted} style={[s.body, s.input, { color: t.color, borderColor: t.line, backgroundColor: t.card }]} />
        {!!draft.id && action(ui.deleteNote, () => ask('delete'))}
      </ScrollView> : <ScrollView contentContainerStyle={s.content}>
        {action(ui.addNote, () => edit(blank()), !list, true)}
        {list?.length === 0 && <Text style={[s.hint, { color: t.muted }]}>{ui.emptyNotes}</Text>}
        {list?.map(note => <View key={note.id} style={[s.card, { borderColor: t.line, backgroundColor: t.card }]}>
          {!!note.quote && <Pressable accessibilityRole="button" accessibilityLabel={ui.jump + ' ' + note.quote}
            onPress={() => {
              if (!jump(note)) setError(ui.jumpError);
            }}>
            {citation(note, true)}
            <Text style={{ color: t.muted, marginTop: 6, fontSize: 13 }}>{ui.jump}  ›</Text>
          </Pressable>}
          <Pressable accessibilityRole="button" onPress={() => { setError(''); edit(resolve(note)); }}>
            {!!note.body && <Text numberOfLines={4} style={[s.body, { color: t.color }]}>{note.body}</Text>}
            <View style={s.meta}>
              <Text style={{ color: t.muted, fontSize: 13 }}>{new Date(note.updated).toLocaleString(ui.dateLocale)}</Text>
              <Text style={{ color: t.color }}>{ui.edit}</Text>
            </View>
          </Pressable>
        </View>)}
      </ScrollView>}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  frame: { flex: 1, maxWidth: 680, alignSelf: 'center', width: '100%' },
  row: { padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  title: { fontSize: 20, fontWeight: '700' },
  button: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', borderRadius: 12 },
  actions: { flexDirection: 'row', gap: 10, justifyContent: 'flex-end' },
  content: { padding: 20, gap: 16 },
  meta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44, flexWrap: 'wrap' },
  pens: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  swatch: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tint: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
  quote: { padding: 14, borderLeftWidth: 3, borderRadius: 6 },
  body: { fontSize: 16, lineHeight: 26 },
  input: { padding: 16, minHeight: 160, borderWidth: 1, borderRadius: 12, textAlignVertical: 'top' },
  hint: { fontSize: 15, lineHeight: 24, textAlign: 'center', marginTop: 18 },
});
