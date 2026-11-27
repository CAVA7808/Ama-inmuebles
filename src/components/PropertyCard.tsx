import { Link } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { cap, money, specs, type Property } from '../lib/catalog';
import { mediaUrl } from '../lib/supabase';
import { colors, ui } from '../lib/theme';

export function Cover({ p, height = 190 }: { p: Property; height?: number }) {
  const uri = mediaUrl(p.fotos?.[0]);
  return (
    <View style={[s.media, { height }]}>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <Text style={s.ph}>{p.tipo}</Text>}
      <View style={s.tags}>
        <Text style={[s.tag, s.tagOp]}>{cap(p.operacion)}</Text>
        <Text style={s.tag}>{cap(p.giro)}</Text>
      </View>
    </View>
  );
}

export function PropertyCard({ p }: { p: Property }) {
  return (
    <Link href={{ pathname: '/propiedad/[id]', params: { id: p.id } }} asChild>
      <Pressable style={ui.card} accessibilityRole="link" accessibilityLabel={`${p.tipo} en ${p.municipio}`}>
        <Cover p={p} />
        <View style={s.body}>
          <Text style={s.price}>{money(p)}</Text>
          <Text style={s.title}>{p.tipo} · {p.municipio}</Text>
          <Text style={ui.muted} numberOfLines={1}>{p.direccion}</Text>
          <View style={s.specs}>
            {specs(p).map((x) => <Text key={x} style={s.spec}>{x}</Text>)}
          </View>
        </View>
      </Pressable>
    </Link>
  );
}

const s = StyleSheet.create({
  media: { backgroundColor: colors.chip, alignItems: 'center', justifyContent: 'center' },
  ph: { color: colors.muted, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', fontSize: 12 },
  tags: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 6 },
  tag: { backgroundColor: colors.surface, color: colors.ink, fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, overflow: 'hidden', textTransform: 'uppercase' },
  tagOp: { backgroundColor: colors.accent, color: colors.accentInk },
  body: { padding: 14, gap: 4 },
  price: { fontSize: 18, fontWeight: '600', color: colors.ink, fontVariant: ['tabular-nums'] },
  title: { fontSize: 15, fontWeight: '600', color: colors.ink },
  specs: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2, marginTop: 4 },
  spec: { fontSize: 12, color: colors.muted },
});
