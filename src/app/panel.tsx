import { Link, Redirect, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { Choice } from '../components/Field';
import { Cover } from '../components/PropertyCard';
import { PolizasAdmin } from '../components/PolizasAdmin';
import { money, SESIONES, whatsappLink, type Property } from '../lib/catalog';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { colors, ui } from '../lib/theme';

type Contact = { property_id: string; nombre: string; telefono: string; email: string | null };
type Lead = { id: string; property_id: string; nombre: string; telefono: string; mensaje: string | null; created_at: string };
type Tab = 'pend' | 'pub' | 'leads' | 'polizas';

export default function Panel() {
  const { isAdmin, loading } = useAuth();
  const [tab, setTab] = useState<Tab>('pend');
  const [props, setProps] = useState<Property[]>([]);
  const [contacts, setContacts] = useState<Record<string, Contact>>({});
  const [leads, setLeads] = useState<Lead[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [ebMsg, setEbMsg] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const [p, c, l] = await Promise.all([
      supabase.from('properties').select('*').order('created_at', { ascending: false }),
      supabase.from('property_contacts').select('*'),
      supabase.from('leads').select('*').order('created_at', { ascending: false }),
    ]);
    setProps((p.data ?? []) as Property[]);
    setContacts(Object.fromEntries(((c.data ?? []) as Contact[]).map((x) => [x.property_id, x])));
    setLeads((l.data ?? []) as Lead[]);
  }, []);
  useFocusEffect(useCallback(() => { if (isAdmin) load(); }, [isAdmin, load]));

  if (loading) return null;
  if (!isAdmin) return <Redirect href="/cuenta" />;

  async function setStatus(p: Property, status: Property['status']) {
    setBusy(p.id);
    await supabase.from('properties').update({ status, published_at: status === 'publicada' ? new Date().toISOString() : null }).eq('id', p.id);
    setBusy(null); load();
  }

  async function enviarEasyBroker(p: Property) {
    setBusy(p.id);
    const { data, error } = await supabase.functions.invoke('easybroker', { body: { id: p.id } });
    const texto = error ? 'No se pudo contactar el servicio. ¿Ya se instaló la función "easybroker"?'
      : data?.omitido ? 'Falta la API key de EasyBroker en Supabase.'
      : data?.error ?? data?.aviso ?? `Enviada a EasyBroker (${data?.eb_id ?? 'sin ID'}). Los portales tardan de 15 a 30 minutos.`;
    setEbMsg((m) => ({ ...m, [p.id]: texto }));
    setBusy(null); load();
  }

  const byId = Object.fromEntries(props.map((p) => [p.id, p]));
  const list = tab === 'pend' ? props.filter((p) => p.status === 'en_revision') : props.filter((p) => p.status === 'publicada');

  return (
    <ScrollView style={ui.screen} contentContainerStyle={[ui.pad, { maxWidth: 900, width: '100%', alignSelf: 'center' }]}>
      <Choice label="Ver" value={tab} onChange={setTab} options={[{ value: 'pend', label: 'Por revisar' }, { value: 'pub', label: 'Publicadas' }, { value: 'leads', label: 'Interesados' }, { value: 'polizas', label: 'Pólizas' }]} />
      {tab === 'polizas' ? <PolizasAdmin /> : null}
      {tab === 'polizas' ? null : tab !== 'leads' ? (list.length ? list.map((p) => {
        const c = contacts[p.id];
        const wa = c ? whatsappLink(`Hola ${c.nombre}, te escribimos de AMA Inmuebles y Capital sobre tu ${p.tipo.toLowerCase()} en ${p.municipio}.`, c.telefono) : null;
        return (
          <View key={p.id} style={ui.card}>
            <Cover p={p} height={150} />
            <View style={{ padding: 14, gap: 4 }}>
              <Text style={ui.h2}>{p.tipo} · {p.municipio}</Text>
              <Text style={ui.muted}>{p.direccion} · {money(p)} · {p.fotos.length} fotos{p.video ? ' + video' : ''}</Text>
              {p.sesion ? <Text style={{ color: colors.warn, fontWeight: '700' }}>Pidió sesión: {SESIONES.find((s) => s.value === p.sesion)?.label}</Text> : null}
              {c ? <Text style={ui.muted}>Propietario: {c.nombre} · {c.telefono}{c.email ? ` · ${c.email}` : ''}</Text> : null}
              <View style={[ui.row, { marginTop: 8 }]}>
                <Link href={{ pathname: '/propiedad/[id]', params: { id: p.id } }} asChild><Pressable style={ui.btnGhost}><Text style={ui.btnGhostText}>Ver ficha</Text></Pressable></Link>
                {wa ? <Pressable style={ui.btnGhost} onPress={() => Linking.openURL(wa)}><Text style={ui.btnGhostText}>WhatsApp</Text></Pressable> : null}
                {c?.email ? <Pressable style={ui.btnGhost} onPress={() => Linking.openURL(`mailto:${c.email}?subject=${encodeURIComponent('Tu propiedad en AMA Inmuebles y Capital')}`)}><Text style={ui.btnGhostText}>Correo</Text></Pressable> : null}
                {tab === 'pend' ? (<>
                  <Pressable style={ui.btn} disabled={busy === p.id} onPress={() => setStatus(p, 'publicada')}><Text style={ui.btnText}>Publicar</Text></Pressable>
                  <Pressable style={[ui.btnGhost, { borderColor: colors.bad }]} disabled={busy === p.id} onPress={() => setStatus(p, 'rechazada')}><Text style={{ color: colors.bad, fontWeight: '700' }}>No aprobar</Text></Pressable>
                </>) : (
                  <>
                    <Pressable style={ui.btnGhost} disabled={busy === p.id} onPress={() => enviarEasyBroker(p)}><Text style={ui.btnGhostText}>{p.eb_id ? 'Actualizar en EasyBroker' : 'Enviar a EasyBroker'}</Text></Pressable>
                    <Pressable style={[ui.btnGhost, { borderColor: colors.bad }]} disabled={busy === p.id} onPress={() => setStatus(p, 'en_revision')}><Text style={{ color: colors.bad, fontWeight: '700' }}>Quitar del catálogo</Text></Pressable>
                  </>
                )}
              </View>
              {tab === 'pub' ? <Text style={[ui.muted, { fontSize: 12, color: p.eb_estado === 'error' || p.eb_error ? colors.bad : colors.muted }]}>
                {ebMsg[p.id] ?? (p.eb_error ? `EasyBroker: ${p.eb_error}`
                  : p.eb_estado === 'published' ? `En EasyBroker y portales (${p.eb_id})`
                  : p.eb_estado === 'not_published' ? `En EasyBroker como borrador (${p.eb_id})`
                  : 'Aún no está en EasyBroker.')}
              </Text> : null}
              {tab === 'pend' ? <Text style={[ui.muted, { fontSize: 12 }]}>Antes de publicar: checklist del Módulo 1 y contrato de exclusividad firmado.</Text> : null}
            </View>
          </View>
        );
      }) : <Text style={ui.muted}>{tab === 'pend' ? 'Nada por revisar.' : 'Catálogo vacío.'}</Text>)
      : (leads.length ? leads.map((l) => {
        const p = byId[l.property_id];
        const wa = whatsappLink(`Hola ${l.nombre}, te escribimos de AMA Inmuebles y Capital${p ? ` sobre ${p.tipo.toLowerCase()} en ${p.municipio}` : ''}.`, l.telefono);
        return (
          <View key={l.id} style={[ui.card, { padding: 14, gap: 4 }]}>
            <Text style={ui.h2}>{l.nombre} · {l.telefono}</Text>
            <Text style={ui.muted}>{p ? `${p.tipo} · ${p.municipio}` : 'Propiedad retirada'} · {new Date(l.created_at).toLocaleString('es-MX')}</Text>
            {l.mensaje ? <Text style={{ color: colors.ink }}>"{l.mensaje}"</Text> : null}
            {wa ? <Pressable style={[ui.btnGhost, { alignSelf: 'flex-start', marginTop: 6 }]} onPress={() => Linking.openURL(wa)}><Text style={ui.btnGhostText}>Responder por WhatsApp</Text></Pressable> : null}
          </View>
        );
      }) : <Text style={ui.muted}>Sin interesados todavía.</Text>)}
    </ScrollView>
  );
}
