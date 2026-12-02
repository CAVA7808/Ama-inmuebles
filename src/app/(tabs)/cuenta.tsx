import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Field } from '../../components/Field';
import { Cover } from '../../components/PropertyCard';
import { money, STATUS_LABEL, type Property } from '../../lib/catalog';
import { useAuth } from '../../lib/auth';
import { mxn, PAQUETES, POLIZA_STATUS, type PolicyRequest } from '../../lib/polizas';
import { authRedirect, supabase } from '../../lib/supabase';
import { colors, ui } from '../../lib/theme';

const statusColor = { en_revision: colors.warn, publicada: colors.ok, rechazada: colors.bad } as const;

function Login() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState('');

  async function send() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setMsg('Escribe un correo válido.'); return; }
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: authRedirect() } });
    if (error) setMsg(`No se pudo enviar el código (${error.message}). Intenta en un minuto.`);
    else { setSent(true); setMsg('Te enviamos un correo: escribe aquí el código de 6 dígitos o abre el enlace desde este mismo navegador.'); }
  }
  async function verify() {
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    if (error) setMsg(`El código no es correcto o ya venció (${error.message}). Pide uno nuevo.`);
  }

  return (
    <View style={{ gap: 12 }}>
      <Text style={ui.h2}>Entra con tu correo</Text>
      <Text style={ui.muted}>Sin contraseñas: te mandamos un código cada vez que entras.</Text>
      <Field label="Correo" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" editable={!sent} />
      {sent ? <Field label="Código" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" /> : null}
      <Pressable style={ui.btn} onPress={sent ? verify : send}><Text style={ui.btnText}>{sent ? 'Entrar' : 'Enviar código'}</Text></Pressable>
      {sent ? <Pressable onPress={() => { setSent(false); setCode(''); setMsg(''); }}><Text style={{ color: colors.accent }}>Usar otro correo</Text></Pressable> : null}
      {msg ? <Text style={ui.muted}>{msg}</Text> : null}
    </View>
  );
}

export default function Cuenta() {
  const { session, isAdmin } = useAuth();
  const [mine, setMine] = useState<Property[]>([]);
  const [polizas, setPolizas] = useState<PolicyRequest[]>([]);

  useFocusEffect(useCallback(() => {
    if (!session) return;
    supabase.from('properties').select('*').eq('owner_id', session.user.id).order('created_at', { ascending: false })
      .then(({ data }) => setMine((data ?? []) as Property[]));
    supabase.from('policy_requests').select('*').eq('owner_id', session.user.id).order('created_at', { ascending: false })
      .then(({ data }) => setPolizas((data ?? []) as PolicyRequest[]));
  }, [session]));

  return (
    <ScrollView style={ui.screen} contentContainerStyle={[ui.pad, { maxWidth: 820, width: '100%', alignSelf: 'center' }]}>
      {!session ? <Login /> : (<>
        <Text style={ui.muted}>Sesión iniciada como {session.user.email}</Text>
        {isAdmin ? <Link href="/panel" asChild><Pressable style={ui.btn}><Text style={ui.btnText}>Abrir Panel AMA</Text></Pressable></Link> : null}
        <Text style={ui.h2}>Tus propiedades enviadas</Text>
        {mine.length ? mine.map((p) => (
          <View key={p.id} style={[ui.card, { flexDirection: 'row' }]}>
            <View style={{ width: 110 }}><Cover p={p} height={90} /></View>
            <View style={{ padding: 10, flex: 1, gap: 2 }}>
              <Text style={{ fontWeight: '600', color: colors.ink }}>{p.tipo} · {p.municipio}</Text>
              <Text style={ui.muted}>{money(p)}</Text>
              <Text style={{ color: statusColor[p.status], fontWeight: '700', fontSize: 12, textTransform: 'uppercase' }}>{STATUS_LABEL[p.status]}</Text>
            </View>
          </View>
        )) : <Text style={ui.muted}>Aún no envías propiedades. Hazlo desde la pestaña Publicar.</Text>}
        <Text style={ui.h2}>Tus pólizas jurídicas</Text>
        {polizas.length ? polizas.map((r) => {
          const st = POLIZA_STATUS[r.status];
          const tone = st.tone === 'ok' ? colors.ok : st.tone === 'bad' ? colors.bad : st.tone === 'warn' ? colors.warn : colors.muted;
          return (
            <View key={r.id} style={[ui.card, { padding: 12, gap: 2 }]}>
              <Text style={{ fontWeight: '600', color: colors.ink }}>Póliza {PAQUETES.find((p) => p.value === r.paquete)?.label} · {r.tipo_inmueble} en {r.municipio}</Text>
              <Text style={ui.muted}>Inquilino: {r.inquilino_nombre}{r.precio_estimado ? ` · ${mxn(r.precio_estimado)} + IVA` : ''}{r.numero_poliza ? ` · ${r.numero_poliza}` : ''}</Text>
              <Text style={{ color: tone, fontWeight: '700', fontSize: 12, textTransform: 'uppercase' }}>{st.label}</Text>
            </View>
          );
        }) : <Text style={ui.muted}>Aún no solicitas pólizas.</Text>}
        <Link href="/poliza" asChild><Pressable style={ui.btnGhost}><Text style={ui.btnGhostText}>Contratar póliza jurídica</Text></Pressable></Link>
        <Pressable style={ui.btnGhost} onPress={() => supabase.auth.signOut()}><Text style={ui.btnGhostText}>Cerrar sesión</Text></Pressable>
      </>)}
    </ScrollView>
  );
}
