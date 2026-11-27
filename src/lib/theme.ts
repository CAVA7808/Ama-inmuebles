import { StyleSheet } from 'react-native';

export const colors = {
  bg: '#f3f5f6',
  surface: '#ffffff',
  ink: '#16212b',
  muted: '#5b6873',
  line: '#d9dfe3',
  accent: '#1f4e6e',
  accentInk: '#ffffff',
  brass: '#a87a26',
  chip: '#e6ecf0',
  ok: '#2e7d4f',
  warn: '#a35a12',
  bad: '#b03a2e',
};

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: 16, gap: 14 },
  h1: { fontSize: 26, fontWeight: '800', color: colors.ink },
  h2: { fontSize: 18, fontWeight: '700', color: colors.ink },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink, marginBottom: 4 },
  legend: { fontSize: 12, fontWeight: '700', letterSpacing: 1.2, color: colors.brass, textTransform: 'uppercase', marginTop: 8 },
  muted: { color: colors.muted, fontSize: 14 },
  input: {
    backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: 6,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.ink,
  },
  card: { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  btn: { backgroundColor: colors.accent, borderRadius: 6, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  btnText: { color: colors.accentInk, fontWeight: '700', fontSize: 15 },
  btnGhost: { borderColor: colors.accent, borderWidth: 1, borderRadius: 6, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center' },
  btnGhostText: { color: colors.accent, fontWeight: '700' },
  notice: { backgroundColor: colors.chip, borderLeftColor: colors.brass, borderLeftWidth: 3, padding: 12, borderRadius: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
});
