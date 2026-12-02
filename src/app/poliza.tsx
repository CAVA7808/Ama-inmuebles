import * as DocumentPicker from 'expo-document-picker';
import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Choice, Field } from '../components/Field';
import { AMA_TEL, MUNICIPIOS, TIPOS, whatsappLink, type Giro } from '../lib/catalog';
import { useAuth } from '../lib/auth';
import { documentosRequeridos, INDUSTRIAL_TOPE, mxn, PAQUETES, precioPoliza, type Paquete } from '../lib/polizas';
import { supabase } from '../lib/supabase';
import { colors, ui } from '../lib/theme';

type Doc = DocumentPicker.DocumentPickerAsset;
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_DOCS = 15;
const num = (s: string) => Number(s.replace(/[,\s$]/g, ''));

async function uploadDoc(uid: string, d: Doc): Promise<string> {
  const safe = d.name.normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-80);
  const path = `${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${safe}`;
  const body = await (await fetch(d.uri)).arrayBuffer();
  const { error } = await supabase.storage.from('polizas').upload(path, body, { contentType: d.mimeType ?? 'application/octet-stream' });
  if (error) throw error;
  return path;
}

export default function ContratarPoliza() {
  const { session } = useAuth();
  const params = useLocalSearchParams<{ paquete?: string }>();
  const initial = PAQUETES.find((p) => p.value === params.paquete && p.disponible);
  const [giro, setGiro] = useState<Giro>(initial?.giro ?? 'residencial');
  const [paquete, setPaquete] = useState<Paquete | null>(initial?.value ?? null);
  const [tipo, setTipo] = useState<string | null>(null);
  const [mun, setMun] = useState<string | null>(null);
  const [moneda, setMoneda] = useState<'MXN' | 'USD'>('MXN');
  const [inqTipo, setInqTipo] = useState<'fisica' | 'moral'>('fisica');
  const [f, setF] = useState<Record<string, string>>({});
  const [docs, setDocs] = useState<Doc[]>([]);
  const [legal, setLegal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState(false);
  const set = (k: string) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (session?.user.email) setF((x) => (x.a_email ? x : { ...x, a_email: session.user.email! }));
  }, [session]);
  useEffect(() => { setInqTipo(giro === 'residencial' ? 'fisica' : 'moral'); }, [giro]);

  const opciones = PAQUETES.filter((p) => p.giro === giro);
  const elegido = PAQUETES.find((p) => p.value === paquete);
  const renta = num(f.renta ?? '');
  const precio = paquete ? precioPoliza(paquete, renta, moneda) : null;
  const cotizacion = useMemo(() => {
    if (!paquete || !renta) return 'Escribe la renta para ver el precio estimado.';
    if (moneda === 'USD') return 'Renta en USD: el precio se calcula al tipo de cambio FIX del día de la firma.';
    if (paquete === 'industrial' && renta > INDUSTRIAL_TOPE) return 'Renta mayor a $300,000: te enviamos una cotización a la medida.';
    return `Precio estimado: ${mxn(precio!)} + IVA por un año.`;
  }, [paquete, renta, moneda, precio]);

  async function pickDocs() {
    const r = await DocumentPicker.getDocumentAsync({ multiple: true, type: ['application/pdf', 'image/*'], copyToCacheDirectory: true });
    if (r.canceled) return;
    setDocs((cur) => [...cur, ...r.assets].slice(0, MAX_DOCS));
  }

  async function submit() {
    const uid = session?.user.id;
    if (!uid) { setMsg('Entra a "Mi cuenta" para enviar tu solicitud.'); return; }
    const missing = !paquete ? 'el paquete' : !tipo ? 'el tipo de inmueble' : !mun ? 'el municipio' : !f.direccion?.trim() ? 'la dirección'
      : !renta || renta <= 0 ? 'la renta mensual' : !f.a_nombre?.trim() ? 'tu nombre' : !f.a_tel?.trim() ? 'tu teléfono'
      : !f.i_nombre?.trim() ? 'el nombre del inquilino' : null;
    if (missing) { setMsg(`Falta ${missing}.`); return; }
    if (!legal) { setMsg('Acepta la declaración y el aviso de privacidad para enviar.'); return; }
    if (docs.some((d) => d.size && d.size > MAX_BYTES)) { setMsg('Un documento pesa más de 20 MB. Redúcelo e intenta de nuevo.'); return; }

    setBusy(true);
    try {
      const paths: string[] = [];
      for (let i = 0; i < docs.length; i++) { setMsg(`Subiendo documento ${i + 1} de ${docs.length}…`); paths.push(await uploadDoc(uid, docs[i])); }
      setMsg('Guardando…');
      const { error } = await supabase.from('policy_requests').insert({
        paquete, municipio: mun, direccion: f.direccion.trim(), tipo_inmueble: tipo, renta, moneda, precio_estimado: precio,
        arrendador_nombre: f.a_nombre.trim(), arrendador_telefono: f.a_tel.trim(), arrendador_email: f.a_email?.trim() || null,
        inquilino_tipo: inqTipo, inquilino_nombre: f.i_nombre.trim(), inquilino_telefono: f.i_tel?.trim() || null, inquilino_email: f.i_email?.trim() || null,
        obligado_nombre: f.o_nombre?.trim() || null, obligado_telefono: f.o_tel?.trim() || null,
        documentos: paths, comentarios: f.comentarios?.trim() || null,
      });
      if (error) throw error;
      setDone(true);
      setMsg('');
    } catch {
      setMsg('No se pudo enviar. Revisa tu conexión e intenta de nuevo.');
    } finally { setBusy(false); }
  }

  const wrap = [ui.pad, { maxWidth: 820, width: '100%' as const, alignSelf: 'center' as const, paddingBottom: 48 }];

  if (done) {
    const wa = whatsappLink(`Hola AMA, acabo de solicitar una póliza jurídica ${elegido?.label ?? ''} para ${tipo} en ${mun}.`);
    return (
      <ScrollView style={ui.screen} contentContainerStyle={wrap}>
        <Text style={ui.h1}>Recibimos tu solicitud</Text>
        <Text style={{ color: colors.ink, fontSize: 15, lineHeight: 22 }}>
          Nuestro equipo jurídico revisa los documentos y te da el dictamen en 24 a 48 horas hábiles (3 a 5 días para comercial e industrial).
          Si falta algo, te escribimos. Puedes ver el avance en Mi cuenta.
        </Text>
        {wa ? <Pressable style={[ui.btn, { backgroundColor: '#1f7a4d' }]} onPress={() => Linking.openURL(wa)}><Text style={ui.btnText}>Avisar por WhatsApp</Text></Pressable> : null}
        <Link href="/cuenta" asChild><Pressable style={ui.btnGhost}><Text style={ui.btnGhostText}>Ver mis pólizas</Text></Pressable></Link>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={ui.screen} contentContainerStyle={wrap} keyboardShouldPersistTaps="handled">
      <Text style={ui.h1}>Póliza jurídica de arrendamiento</Text>
      <Text style={ui.muted}>
        Investigamos a tu inquilino, redactamos el contrato y, si deja de pagar, nuestros abogados llevan la cobranza y el juicio hasta recuperar tu inmueble.
        No es un seguro: es un servicio legal con abogados propios.
      </Text>
      {!session ? (
        <View style={ui.notice}><Text style={{ color: colors.ink }}>Para enviar necesitas una cuenta. <Link href="/cuenta" style={{ color: colors.accent, fontWeight: '700' }}>Entra con tu correo</Link>, es un código de 6 dígitos.</Text></View>
      ) : null}

      <Text style={ui.legend}>1 · Elige tu póliza</Text>
      <Choice label="Tipo de inmueble" value={giro} onChange={(g) => { setGiro(g); setPaquete(null); setTipo(null); }}
        options={[{ value: 'residencial', label: 'Casa o departamento' }, { value: 'comercial', label: 'Local u oficina' }, { value: 'industrial', label: 'Nave o bodega' }]} />
      <View style={{ gap: 10 }}>
        {opciones.map((p) => {
          const on = paquete === p.value;
          return (
            <Pressable key={p.value} disabled={!p.disponible} onPress={() => setPaquete(p.value)} accessibilityRole="radio" accessibilityState={{ selected: on, disabled: !p.disponible }}
              style={[ui.card, { padding: 14, gap: 4, borderColor: on ? colors.accent : colors.line, borderWidth: on ? 2 : 1, opacity: p.disponible ? 1 : 0.55 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text style={ui.h2}>{p.label}</Text>
                <Text style={{ color: colors.brass, fontWeight: '700' }}>{p.disponible ? `${Math.round(p.pct * 100)}% de una renta · mín. ${mxn(p.minimo)}` : 'Próximamente'}</Text>
              </View>
              <Text style={ui.muted}>{p.resumen}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={ui.legend}>2 · El inmueble</Text>
      <Choice label="Tipo" value={tipo} onChange={setTipo} options={TIPOS[giro].map((t) => ({ value: t, label: t }))} />
      <Choice label="Municipio" value={mun} onChange={setMun} options={MUNICIPIOS.map((m) => ({ value: m, label: m }))} />
      <View style={ui.row}><Field label="Dirección (calle, número y colonia)" value={f.direccion ?? ''} onChangeText={set('direccion')} maxLength={200} /></View>
      <View style={ui.row}>
        <Field label="Renta mensual" value={f.renta ?? ''} onChangeText={set('renta')} keyboardType="numeric" />
        <Choice label="Moneda" value={moneda} onChange={setMoneda} options={[{ value: 'MXN', label: 'MXN' }, { value: 'USD', label: 'USD' }]} />
      </View>
      <View style={ui.notice}><Text style={{ color: colors.ink, fontWeight: '600' }} accessibilityLiveRegion="polite">{cotizacion}</Text></View>

      <Text style={ui.legend}>3 · Tus datos (arrendador)</Text>
      <View style={ui.row}>
        <Field label="Nombre o razón social" value={f.a_nombre ?? ''} onChangeText={set('a_nombre')} autoComplete="name" />
        <Field label="Teléfono o WhatsApp" value={f.a_tel ?? ''} onChangeText={set('a_tel')} keyboardType="phone-pad" autoComplete="tel" />
      </View>
      <View style={ui.row}><Field label="Correo" value={f.a_email ?? ''} onChangeText={set('a_email')} keyboardType="email-address" autoCapitalize="none" /></View>

      <Text style={ui.legend}>4 · El inquilino</Text>
      <Choice label="El inquilino es" value={inqTipo} onChange={setInqTipo} options={[{ value: 'fisica', label: 'Persona física' }, { value: 'moral', label: 'Empresa' }]} />
      <View style={ui.row}>
        <Field label={inqTipo === 'fisica' ? 'Nombre completo' : 'Razón social'} value={f.i_nombre ?? ''} onChangeText={set('i_nombre')} />
        <Field label="Teléfono" value={f.i_tel ?? ''} onChangeText={set('i_tel')} keyboardType="phone-pad" />
      </View>
      <View style={ui.row}><Field label="Correo del inquilino" value={f.i_email ?? ''} onChangeText={set('i_email')} keyboardType="email-address" autoCapitalize="none"
        hint="Si no tienes sus documentos, le escribimos para pedírselos." /></View>
      <View style={ui.row}>
        <Field label="Obligado solidario o fiador (opcional)" value={f.o_nombre ?? ''} onChangeText={set('o_nombre')} />
        <Field label="Su teléfono" value={f.o_tel ?? ''} onChangeText={set('o_tel')} keyboardType="phone-pad" />
      </View>

      <Text style={ui.legend}>5 · Documentos</Text>
      <View style={[ui.card, { padding: 14, gap: 4 }]}>
        <Text style={{ fontWeight: '600', color: colors.ink }}>Lo que vamos a revisar</Text>
        {documentosRequeridos(inqTipo).map((d) => <Text key={d} style={ui.muted}>• {d}</Text>)}
        <Text style={[ui.muted, { fontSize: 12, marginTop: 4 }]}>PDF o foto, hasta 20 MB cada uno. Se guardan en una carpeta privada que solo ve el equipo AMA.</Text>
      </View>
      <Pressable style={ui.btnGhost} onPress={pickDocs}><Text style={ui.btnGhostText}>{docs.length ? 'Agregar más documentos' : 'Subir documentos'}</Text></Pressable>
      {docs.map((d, i) => (
        <View key={d.uri + i} style={[ui.row, { justifyContent: 'space-between' }]}>
          <Text style={{ color: colors.ink, flexShrink: 1 }} numberOfLines={1}>{d.name}</Text>
          <Pressable onPress={() => setDocs((cur) => cur.filter((_, j) => j !== i))} accessibilityLabel={`Quitar ${d.name}`}><Text style={{ color: colors.bad, fontWeight: '700' }}>Quitar</Text></Pressable>
        </View>
      ))}
      <View style={ui.row}><Field label="Comentarios (opcional)" value={f.comentarios ?? ''} onChangeText={set('comentarios')} multiline maxLength={600} placeholder="Fecha de entrada, depósito, algo que debamos saber" /></View>

      <View style={[ui.row, { flexWrap: 'nowrap' }]}>
        <Switch value={legal} onValueChange={setLegal} trackColor={{ true: colors.accent }} />
        <Text style={[ui.muted, { flex: 1 }]}>Declaro que los datos son verdaderos, que el inquilino y su obligado autorizan la investigación, y acepto el aviso de privacidad de AMA Inmuebles y Capital.</Text>
      </View>
      <Pressable style={[ui.btn, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy}><Text style={ui.btnText}>{busy ? 'Enviando…' : 'Solicitar póliza'}</Text></Pressable>
      {msg ? <Text style={ui.muted} accessibilityLiveRegion="polite">{msg}</Text> : null}
      <Text style={[ui.muted, { fontSize: 12 }]}>¿Dudas? WhatsApp {AMA_TEL}. Precios más IVA; el precio final se confirma al aprobar la investigación.</Text>
    </ScrollView>
  );
}
