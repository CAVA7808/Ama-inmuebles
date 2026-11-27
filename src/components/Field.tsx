import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, ui } from '../lib/theme';

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: 150 }}>
      <Text style={ui.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted} style={[ui.input, props.multiline && { minHeight: 100, textAlignVertical: 'top' }]} {...props} />
      {hint ? <Text style={[ui.muted, { fontSize: 12, marginTop: 4 }]}>{hint}</Text> : null}
    </View>
  );
}

/** Selector de opciones en "chips", funciona igual en iOS, Android y web. */
export function Choice<T extends string | null>({ label, options, value, onChange }: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={ui.label}>{label}</Text>
      <View style={ui.row}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable key={String(o.value)} onPress={() => onChange(o.value)} accessibilityRole="radio" accessibilityState={{ selected: on }}
              style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: on ? colors.accent : colors.line, backgroundColor: on ? colors.accent : colors.surface }}>
              <Text style={{ color: on ? colors.accentInk : colors.ink, fontWeight: '600', fontSize: 13 }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
