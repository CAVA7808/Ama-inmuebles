import { Link, Stack, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Field } from '../../components/Field';
import { AMA_EMAIL, AMA_TEL, cap, money, specs, whatsappLink, type Property } from '../../lib/catalog';
import { mediaUrl, supabase } from '../../lib/supabase';
import { colors, ui } from '../../lib/theme';

function Video({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri);
  return <VideoView player={player} style={{ width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' }} nativeControls />;
}

export default function Detalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [p, setP] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [nombre, setNombre] = useState('');
  const [tel, setTel] = useState('');
  const [msg, setMsg] = useState('');
  const [out, setOut] = useState('');
  const [sending, setSending] = useState(false);
  const { width } = useWindowDimensions();

  useEffect(() => {
    supabase.from('properties').select('*').eq('id', id).maybeSingle().then(({ data }) => { setP(data as Property | null); setLoading(false); });
  }, [id]);

  if (loading) return <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />;
  if (!p) return <View style={ui.pad}><Text style={ui.h2}>Esta propiedad ya no está disponible.</Text></View>;

  const titulo = `${p.tipo} en ${p.municipio}`;
  const wa = whatsappLink(`Hola AMA, me interesa: ${titulo} (${p.direccion}).`);
  const photoW = Math.min(width, 900);

  async function sendLead() {
    if (nombre.trim().length < 2 || tel.trim().length < 7) { setOut('Escribe tu nombre y un teléfono válido.'); return; }
    setSending(true);
    const { error } = await supabase.from('leads').insert({ property_id: p!.id, nombre: nombre.trim(), telefono: tel.trim(), mensaje: msg.trim() || null });
    setSending(false);
    if (error) setOut('No se pudo enviar. Intenta de nuevo.');
    else { setOut('Listo. Un asesor AMA te contactará.'); setNombre(''); setTel(''); setMsg(''); }
  }

  const rows: [string, string | number | null][] = [
    ['Operación', cap(p.operacion)], ['Giro', cap(p.giro)], ['Tipo', p.tipo], ['Municipio', p.municipio], ['Ubicación', p.direccion],
    ['Terreno', p.terreno_m2 && `${p.terreno_m2} m²`], ['Construcción', p.construccion_m2 && `${p.construccion_m2} m²`],
    ['Altura libre', p.altura_m && `${p.altura_m} m`], ['Energía', p.kva && `${p.kva} kVA`], ['Andenes', p.andenes],
    ['Carga de piso', p.carga_ton_m2 && `${p.carga_ton_m2} ton/m²`], ['Recámaras', p.recamaras], ['Baños', p.banos], ['Estacionamientos', p.estacionamientos],
  ];

  return (
    <ScrollView style={ui.screen} contentContainerStyle={{ paddingBottom: 40 }}>
      <Stack.Screen options={{ title: titulo }} />
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator style={{ backgroundColor: colors.chip }}>
        {p.fotos.length ? p.fotos.map((f) => (
          <Image key={f} source={{ uri: mediaUrl(f)! }} style={{ width: photoW, height: photoW * 0.62 }} resizeMode="cover" accessibilityLabel="Foto del inmueble" />
        )) : <View style={{ width, height: 200, alignItems: 'center', justifyContent: 'center' }}><Text style={ui.muted}>Sin fotos todavía</Text></View>}
      </ScrollView>
      {p.video ? <Video uri={mediaUrl(p.video)!} /> : null}
      <View style={[ui.pad, { maxWidth: 900, width: '100%', alignSelf: 'center' }]}>
        <Text style={{ fontSize: 22, fontWeight: '600', color: colors.ink }}>{money(p)}</Text>
        <Text style={ui.h1}>{titulo}</Text>
        <Text style={ui.muted}>{specs(p).join(' · ')}</Text>
        {p.descripcion ? <Text style={{ color: colors.ink, fontSize: 15, lineHeight: 22 }}>{p.descripcion}</Text> : null}
        <View style={ui.card}>
          {rows.filter((r) => r[1]).map(([k, v]) => (
            <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 12 }}>
              <Text style={ui.muted}>{k}</Text><Text style={{ color: colors.ink, flexShrink: 1, textAlign: 'right' }}>{String(v)}</Text>
            </View>
          ))}
        </View>
        <View style={ui.notice}>
          <Text style={{ color: colors.ink }}>Inmueble con revisión legal AMA. Al rentar, puedes contratar nuestra póliza jurídica de arrendamiento.</Text>
          {p.operacion === 'renta' ? <Link href={{ pathname: '/poliza', params: { paquete: p.giro === 'residencial' ? 'plus' : p.giro } }} style={{ color: colors.accent, fontWeight: '700', marginTop: 6 }}>Contratar póliza jurídica →</Link> : null}
        </View>
        {wa ? (
          <Pressable style={[ui.btn, { backgroundColor: '#1f7a4d' }]} onPress={() => Linking.openURL(wa)} accessibilityRole="link">
            <Text style={ui.btnText}>Escríbenos por WhatsApp</Text>
          </Pressable>
        ) : null}
        <Text style={ui.muted} selectable>WhatsApp {AMA_TEL} · {AMA_EMAIL}</Text>
        <Text style={ui.legend}>Me interesa</Text>
        <View style={ui.row}>
          <Field label="Nombre" value={nombre} onChangeText={setNombre} autoComplete="name" />
          <Field label="Teléfono o WhatsApp" value={tel} onChangeText={setTel} keyboardType="phone-pad" autoComplete="tel" />
        </View>
        <Field label="Mensaje" value={msg} onChangeText={setMsg} placeholder="¿Cuándo puedo visitarla?" maxLength={400} />
        <Pressable style={[ui.btn, sending && { opacity: 0.6 }]} onPress={sendLead} disabled={sending}><Text style={ui.btnText}>Enviar</Text></Pressable>
        {out ? <Text style={ui.muted} accessibilityLiveRegion="polite">{out}</Text> : null}
      </View>
    </ScrollView>
  );
}
