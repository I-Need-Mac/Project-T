import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useLibrary } from './library';
import { inputValue, type VariableInput } from './variables';

const labels = {
  ko: ['계속', '글자나 숫자를 포함해 64자 이내로 적어 주세요.'],
  ja: ['続ける', '文字や数字を含めて64文字以内で入力してください。'],
  en: ['Continue', 'Enter up to 64 characters including a letter or number.'],
};

export function StoryInput({ input, onConfirm }: { input: VariableInput; onConfirm: (value: string) => void }) {
  const { prefs, theme: t } = useLibrary();
  const [draft, setDraft] = useState(input.initial);
  const [label, hint] = labels[prefs.language];
  const value = inputValue(draft);
  const submit = () => { if (value) onConfirm(value); };
  return <View style={{ gap: 12 }}>
    <Text style={t.prose}>{input.question}</Text>
    <TextInput accessibilityLabel={input.question} selectTextOnFocus autoCorrect={false} maxLength={64}
      value={draft} onChangeText={setDraft} returnKeyType="done" onSubmitEditing={submit}
      style={[t.choice, { backgroundColor: t.page, borderWidth: 1, borderColor: t.muted, paddingHorizontal: 14, minHeight: 50, borderRadius: 10 }]} />
    {!!draft && !value && <Text style={{ color: t.muted }}>{hint}</Text>}
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !value }} disabled={!value} onPress={submit}
      style={({ pressed }) => ({ backgroundColor: t.color, borderRadius: 10, padding: 14, opacity: !value ? .45 : pressed ? .7 : 1 })}>
      <Text style={[t.choice, { color: t.page, textAlign: 'center' }]}>{label}</Text>
    </Pressable>
  </View>;
}
