import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { whatsappLink } from '../lib/catalog';
import { mxn, PAQUETES, POLIZA_STATUS, type PolicyRequest, type PolizaStatus } from '../lib/polizas';
import { supabase } from '../lib/supabase';
import { colors, ui } from '../lib/theme';
import { Choice, Field } from './Field';

type Filtro = 'activas' | 'cerradas';
const ABIERTAS: PolizaStatus[] = ['recibida', 'en_investigacion', 'aprobada', 'aprobada_condicion'];
const ACCIONES: { status: PolizaStatus; label: string }[] = [
  { status: 'en_investigacion', label: 'En investigación' },
  { status: 'aprobada', label: 'Aprobar' },
  { status: 'aprobada_condicion', label: 'Aprobar con condición' },
  { status: 'rechazada', label: 'No aprobar' },
  { status: 'emitida', label: 'Emitir póliza' },
];

function nombreArchivo(path: string) {
  return path.split('/').pop()?.replace(/^\d+-[a-z0-9]{4}-/, '') ?? path;
}

function Solicitud({ r, onChanged }: { r: PolicyRequest; onChanged: () => void }) {
  const [notas, setNotas] = useState(r.notas_ama ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const st = POLIZA_STATUS[r.status];
  const tone = st.tone === 'ok' ? colors.ok : st.tone === 'bad' ? colors.bad : st.tone === 'warn' ? colors.warn : colors.muted;
  const paquete = PAQUETES.find((p) => p.value === r.paquete)?.label ?? r.paquete;
  const wa = whatsappLink(`Hola ${r.arrendador_nombre}, te escribimos de AMA Inmuebles y Capital sobre tu solicitud de póliza jurídica para ${r.tipo_inmueble.toLowerCase()} en ${r.municipio}.`, r.arrendador_telefono);

  async function abrir(path: string) {
    const { data, error } = await supabase.storage.from('polizas').createSignedUrl(path, 300);
    if (error || !data) { setErr('No se pudo abrir el documento.'); return; }
    Linking.openURL(data.signedUrl);
  }

  async function cambiar(status: PolizaStatus) {
    setBusy(true); setErr('');
    const patch: Partial<PolicyRequest> = { status, notas_ama: notas.trim() || null, updated_at: new Date().toISOString() };
    if (status === 'emitida' && !r.numero_poliza) {
      patch.numero_poliza = `AMA-PJ-${new Date().getFullYear()}-${r.id.slice(0, 6).toUpperCase()}`;
    }
    const { error } = await supabase.from('policy_requests').update(patch).eq('id', r.id);
    setBusy(false);
    if (error) setErr('No se pudo guardar. Intenta de nuevo.'); else onChanged();
  }

  return (
    <View style={[ui.card, { padding: 14, gap: 4 }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
        <Text style={ui.h2}>{paquete} · {r.tipo_inmueble} en {r.municipio}</Text>
        <Text style={{ color: tone, fontWeight: '700', fontSize: 12, textTransform: 'uppercase' }}>{st.label}</Text>
      </View>
      <Text style={ui.muted}>{r.direccion} · Renta ${Math.round(r.renta).toLocaleString('es-MX')} {r.moneda} · {r.precio_estimado ? `${mxn(r.precio_estimado)} + IVA` : 'Cotización a la medida'}</Text>
      <Text style={{ color: colors.ink }}>Arrendador: {r.arrendador_nombre} · {r.arrendador_telefono}{r.arrendador_email ? ` · ${r.arrendador_email}` : ''}</Text>
      <Text style={{ color: colors.ink }}>Inquilino ({r.inquilino_tipo === 'fisica' ? 'persona física' : 'empresa'}): {r.inquilino_nombre}{r.inquilino_telefono ? ` · ${r.inquilino_telefono}` : ''}{r.inquilino_email ? ` · ${r.inquilino_email}` : ''}</Text>
      {r.obligado_nombre ? <Text style={{ color: colors.ink }}>Obligado solidario: {r.obligado_nombre}{r.obligado_telefono ? ` · ${r.obligado_telefono}` : ''}</Text> : null}
      {r.comentarios ? <Text style={ui.muted}>"{r.comentarios}"</Text> : null}
      {r.numero_poliza ? <Text style={{ color: colors.ok, fontWeight: '700' }}>Póliza {r.numero_poliza}</Text> : null}
      <Text style={[ui.label, { marginTop: 6 }]}>Documentos ({r.documentos.length})</Text>
      {r.documentos.length ? r.documentos.map((d) => (
        <Pressable key={d} onPress={() => abrir(d)} accessibilityRole="link"><Text style={{ color: colors.accent }} numberOfLines={1}>{nombreArchivo(d)}</Text></Pressable>
      )) : <Text style={ui.muted}>Sin documentos: pídelos al arrendador o al inquilino.</Text>}
      <Field label="Notas internas (dictamen, condición, faltantes)" value={notas} onChangeText={setNotas} multiline />
      <Text style={[ui.muted, { fontSize: 12 }]}>Antes de aprobar: identificación vigente (no cédula profesional), beneficiario controlador, consulta PEP y listas de riesgo.</Text>
      <View style={[ui.row, { marginTop: 6 }]}>
        {wa ? <Pressable style={ui.btnGhost} onPress={() => Linking.openURL(wa)}><Text style={ui.btnGhostText}>WhatsApp</Text></Pressable> : null}
        {ACCIONES.filter((a) => a.status !== r.status).map((a) => (
          <Pressable key={a.status} disabled={busy} onPress={() => cambiar(a.status)}
            style={a.status === 'rechazada' ? [ui.btnGhost, { borderColor: colors.bad }] : a.status === 'emitida' ? ui.btn : ui.btnGhost}>
            <Text style={a.status === 'rechazada' ? { color: colors.bad, fontWeight: '700' } : a.status === 'emitida' ? ui.btnText : ui.btnGhostText}>{a.label}</Text>
          </Pressable>
        ))}
      </View>
      {err ? <Text style={{ color: colors.bad }}>{err}</Text> : null}
    </View>
  );
}

export function PolizasAdmin() {
  const [items, setItems] = useState<PolicyRequest[]>([]);
  const [filtro, setFiltro] = useState<Filtro>('activas');
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.from('policy_requests').select('*').order('created_at', { ascending: false });
    setItems((data ?? []) as PolicyRequest[]);
    setLoaded(true);
  }, []);
  useEffect(() => { load(); }, [load]);

  const shown = items.filter((r) => (filtro === 'activas') === ABIERTAS.includes(r.status));
  return (
    <View style={{ gap: 12 }}>
      <Choice label="Solicitudes" value={filtro} onChange={setFiltro} options={[{ value: 'activas', label: 'En proceso' }, { value: 'cerradas', label: 'Emitidas y cerradas' }]} />
      {shown.length ? shown.map((r) => <Solicitud key={r.id + r.updated_at} r={r} onChanged={load} />)
        : <Text style={ui.muted}>{loaded ? 'No hay solicitudes aquí.' : 'Cargando…'}</Text>}
    </View>
  );
}
