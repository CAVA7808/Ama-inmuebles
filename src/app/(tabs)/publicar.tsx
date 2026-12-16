import * as ImagePicker from 'expo-image-picker';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Choice, Field } from '../../components/Field';
import { MUNICIPIOS, SESIONES, TIPOS, type Giro, type Operacion, type Sesion } from '../../lib/catalog';
import { useAuth } from '../../lib/auth';
import { supabase } from '../../lib/supabase';
import { colors, ui } from '../../lib/theme';

type Asset = ImagePicker.ImagePickerAsset;
const MAX_BYTES = 50 * 1024 * 1024;
const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(/,/g, '')));

async function upload(uid: string, a: Asset): Promise<string> {
  const ext = (a.fileName?.split('.').pop() || (a.type === 'video' ? 'mp4' : 'jpg')).toLowerCase();
  const path = `${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const body = await (await fetch(a.uri)).arrayBuffer();
  const contentType = a.mimeType ?? (a.type === 'video' ? 'video/mp4' : 'image/jpeg');
  const { error } = await supabase.storage.from('media').upload(path, body, { contentType });
  if (error) throw error;
  return path;
}

export default function Publicar() {
  const { session } = useAuth();
  const [op, setOp] = useState<Operacion | null>(null);
  const [giro, setGiro] = useState<Giro | null>(null);
  const [tipo, setTipo] = useState<string | null>(null);
  const [mun, setMun] = useState<string | null>(null);
  const [f, setF] = useState<Record<string, string>>({});
  const [moneda, setMoneda] = useState<'MXN' | 'USD'>('MXN');
  const [fotos, setFotos] = useState<Asset[]>([]);
  const [video, setVideo] = useState<Asset | null>(null);
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [legal, setLegal] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  async function pickPhotos() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 12, quality: 0.8 });
    if (!r.canceled) setFotos(r.assets.slice(0, 12));
  }
  async function pickVideo() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 1 });
    if (!r.canceled) setVideo(r.assets[0]);
  }

  async function submit() {
    const uid = session?.user.id;
    if (!uid) { setMsg('Inicia sesión en "Mi cuenta" para enviar tu propiedad.'); return; }
    const missing = !op ? 'la operación' : !giro ? 'el giro' : !tipo ? 'el tipo' : !mun ? 'el municipio' : !f.direccion?.trim() ? 'la ubicación'
      : !f.precio?.trim() ? 'el precio' : !f.nombre?.trim() ? 'tu nombre' : !f.telefono?.trim() ? 'tu teléfono' : null;
    if (missing) { setMsg(`Falta ${missing}.`); return; }
    const cp = f.cp?.trim() || null;
    if (cp && !/^\d{5}$/.test(cp)) { setMsg('El código postal debe tener 5 dígitos.'); return; }
    if (!legal) { setMsg('Acepta la declaración y el aviso de privacidad para enviar.'); return; }
    const big = [...fotos, video].find((a) => a?.fileSize && a.fileSize > MAX_BYTES);
    if (big) { setMsg('Un archivo pesa más de 50 MB. Redúcelo e intenta de nuevo.'); return; }

    setBusy(true);
    try {
      const paths: string[] = [];
      for (let i = 0; i < fotos.length; i++) { setMsg(`Subiendo foto ${i + 1} de ${fotos.length}…`); paths.push(await upload(uid, fotos[i])); }
      let videoPath: string | null = null;
      if (video) { setMsg('Subiendo video…'); videoPath = await upload(uid, video); }
      setMsg('Guardando…');
      const ind = giro === 'industrial', res = giro === 'residencial';
      const { data, error } = await supabase.from('properties').insert({
        operacion: op, giro, tipo, municipio: mun, direccion: f.direccion.trim(), codigo_postal: cp, precio: num(f.precio), moneda,
        terreno_m2: num(f.terreno ?? ''), construccion_m2: num(f.construccion ?? ''),
        altura_m: ind ? num(f.altura ?? '') : null, kva: ind ? num(f.kva ?? '') : null, andenes: ind ? num(f.andenes ?? '') : null, carga_ton_m2: ind ? num(f.carga ?? '') : null,
        recamaras: res ? num(f.recamaras ?? '') : null, banos: res ? num(f.banos ?? '') : null, estacionamientos: res ? num(f.est ?? '') : null,
        descripcion: f.descripcion?.trim() || null, fotos: paths, video: videoPath, sesion,
      }).select('id').single();
      if (error) throw error;
      const c = await supabase.from('property_contacts').insert({ property_id: data.id, nombre: f.nombre.trim(), telefono: f.telefono.trim(), email: f.email?.trim() || null });
      if (c.error) throw c.error;
      setF({}); setFotos([]); setVideo(null); setSesion(null); setLegal(false); setOp(null); setGiro(null); setTipo(null); setMun(null);
      setMsg('Recibimos tu propiedad. Te contactaremos para la revisión legal y el contrato de exclusividad.');
    } catch {
      setMsg('No se pudo enviar. Revisa tu conexión e intenta de nuevo.');
    } finally { setBusy(false); }
  }

  return (
    <ScrollView style={ui.screen} contentContainerStyle={[ui.pad, { maxWidth: 820, width: '100%', alignSelf: 'center', paddingBottom: 48 }]} keyboardShouldPersistTaps="handled">
      <Text style={ui.muted}>Llena el formulario y sube fotos y video. Nuestro equipo jurídico revisa la documentación y te contacta para firmar electrónicamente el contrato de comisión con exclusividad.</Text>
      {!session ? (
        <View style={ui.notice}><Text style={{ color: colors.ink }}>Para enviar necesitas una cuenta. <Link href="/cuenta" style={{ color: colors.accent, fontWeight: '700' }}>Entra con tu correo</Link>, es un código de 6 dígitos.</Text></View>
      ) : null}

      <Text style={ui.legend}>El inmueble</Text>
      <Choice label="Operación" value={op} onChange={setOp} options={[{ value: 'venta', label: 'Venta' }, { value: 'renta', label: 'Renta' }]} />
      <Choice label="Giro" value={giro} onChange={(g) => { setGiro(g); setTipo(null); }} options={[{ value: 'industrial', label: 'Industrial' }, { value: 'comercial', label: 'Comercial' }, { value: 'residencial', label: 'Residencial' }]} />
      {giro ? <Choice label="Tipo" value={tipo} onChange={setTipo} options={TIPOS[giro].map((t) => ({ value: t, label: t }))} /> : null}
      <Choice label="Municipio" value={mun} onChange={setMun} options={MUNICIPIOS.map((m) => ({ value: m, label: m }))} />
      <View style={ui.row}>
        <Field label="Colonia, parque industrial o calle" value={f.direccion ?? ''} onChangeText={set('direccion')} maxLength={160} />
        <Field label="Código postal (opcional)" value={f.cp ?? ''} onChangeText={set('cp')} keyboardType="numeric" maxLength={5} />
      </View>
      <View style={ui.row}>
        <Field label={op === 'renta' ? 'Renta mensual' : 'Precio'} value={f.precio ?? ''} onChangeText={set('precio')} keyboardType="numeric" />
        <Choice label="Moneda" value={moneda} onChange={setMoneda} options={[{ value: 'MXN', label: 'MXN' }, { value: 'USD', label: 'USD' }]} />
      </View>
      <View style={ui.row}>
        <Field label="Terreno (m²)" value={f.terreno ?? ''} onChangeText={set('terreno')} keyboardType="numeric" />
        <Field label="Construcción (m²)" value={f.construccion ?? ''} onChangeText={set('construccion')} keyboardType="numeric" />
      </View>
      {giro === 'industrial' ? (<>
        <Text style={ui.legend}>Datos técnicos</Text>
        <View style={ui.row}>
          <Field label="Altura libre (m)" value={f.altura ?? ''} onChangeText={set('altura')} keyboardType="decimal-pad" />
          <Field label="Energía (kVA)" value={f.kva ?? ''} onChangeText={set('kva')} keyboardType="numeric" />
          <Field label="Andenes" value={f.andenes ?? ''} onChangeText={set('andenes')} keyboardType="numeric" />
          <Field label="Carga de piso (ton/m²)" value={f.carga ?? ''} onChangeText={set('carga')} keyboardType="decimal-pad" />
        </View>
      </>) : null}
      {giro === 'residencial' ? (<>
        <Text style={ui.legend}>Distribución</Text>
        <View style={ui.row}>
          <Field label="Recámaras" value={f.recamaras ?? ''} onChangeText={set('recamaras')} keyboardType="numeric" />
          <Field label="Baños" value={f.banos ?? ''} onChangeText={set('banos')} keyboardType="decimal-pad" />
          <Field label="Estacionamientos" value={f.est ?? ''} onChangeText={set('est')} keyboardType="numeric" />
        </View>
      </>) : null}

      <Text style={ui.legend}>Descripción, fotos y video</Text>
      <Field label="Descripción" value={f.descripcion ?? ''} onChangeText={set('descripcion')} multiline maxLength={2000} placeholder="Estado, amenidades, accesos…" />
      <View style={ui.row}>
        <Pressable style={ui.btnGhost} onPress={pickPhotos}><Text style={ui.btnGhostText}>{fotos.length ? `${fotos.length} fotos elegidas` : 'Elegir fotos (hasta 12)'}</Text></Pressable>
        <Pressable style={ui.btnGhost} onPress={pickVideo}><Text style={ui.btnGhostText}>{video ? 'Video elegido' : 'Elegir video'}</Text></Pressable>
      </View>
      {fotos.length ? <View style={ui.row}>{fotos.map((a) => <Image key={a.uri} source={{ uri: a.uri }} style={{ width: 72, height: 54, borderRadius: 4 }} />)}</View> : null}
      <Choice label="¿No tienes fotos o video? Vamos a tu inmueble a hacerlos" value={sesion} onChange={setSesion} options={SESIONES} />
      <Text style={[ui.muted, { fontSize: 12 }]}>Precios más IVA; el final depende del tamaño y municipio. Si firmas exclusividad con AMA, el costo se descuenta de nuestra comisión al cerrar la operación.</Text>

      <Text style={ui.legend}>Tus datos de contacto</Text>
      <View style={ui.row}>
        <Field label="Nombre completo" value={f.nombre ?? ''} onChangeText={set('nombre')} autoComplete="name" />
        <Field label="Teléfono o WhatsApp" value={f.telefono ?? ''} onChangeText={set('telefono')} keyboardType="phone-pad" autoComplete="tel" />
        <Field label="Correo" value={f.email ?? ''} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      </View>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Switch value={legal} onValueChange={setLegal} trackColor={{ true: colors.accent }} accessibilityLabel="Acepto la declaración y el aviso de privacidad" />
        <Text style={{ flex: 1, color: colors.ink }}>Declaro que soy propietario o representante legal del inmueble, que mis datos son verídicos y acepto el aviso de privacidad de AMA Inmuebles y Capital.</Text>
      </View>
      <Pressable style={[ui.btn, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy}><Text style={ui.btnText}>Enviar a revisión</Text></Pressable>
      {msg ? <Text style={ui.muted} accessibilityLiveRegion="polite">{msg}</Text> : null}
    </ScrollView>
  );
}
