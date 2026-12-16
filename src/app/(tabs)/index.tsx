import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { Choice } from '../../components/Field';
import { PropertyCard } from '../../components/PropertyCard';
import { MUNICIPIOS, type Giro, type Operacion, type Property } from '../../lib/catalog';
import { isConfigured, supabase } from '../../lib/supabase';
import { colors, ui } from '../../lib/theme';

export default function Catalogo() {
  const [items, setItems] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [op, setOp] = useState<Operacion | null>(null);
  const [giro, setGiro] = useState<Giro | null>(null);
  const [mun, setMun] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const cols = width >= 1100 ? 3 : width >= 720 ? 2 : 1;

  const load = useCallback(async () => {
    if (!isConfigured) { setLoading(false); setError('Falta configurar Supabase en el archivo .env.'); return; }
    setLoading(true);
    const { data, error } = await supabase.from('properties').select('*').eq('status', 'publicada').order('published_at', { ascending: false });
    setLoading(false);
    if (error) setError('No se pudieron cargar las propiedades. Desliza hacia abajo para reintentar.');
    else { setError(null); setItems((data ?? []) as Property[]); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const shown = useMemo(() => items.filter((p) => (!op || p.operacion === op) && (!giro || p.giro === giro) && (!mun || p.municipio === mun)), [items, op, giro, mun]);

  const header = (
    <View style={{ gap: 14, paddingBottom: 6 }}>
      <Text style={ui.h1}>Naves, locales y casas en el área metropolitana de Monterrey</Text>
      <Text style={ui.muted}>Cada inmueble pasa por revisión legal de nuestro equipo de abogados antes de publicarse. <Link href="/nosotros" style={{ color: colors.accent, fontWeight: '700' }}>Quiénes somos →</Link></Text>
      <Link href="/poliza" asChild>
        <Pressable style={StyleSheet.flatten([ui.notice, { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }])} accessibilityRole="link">
          <Text style={{ color: colors.ink, flexShrink: 1 }}><Text style={{ fontWeight: '700' }}>¿Rentas tu inmueble?</Text> Protégelo con nuestra póliza jurídica: investigación del inquilino, contrato y juicio con abogados propios.</Text>
          <Text style={{ color: colors.accent, fontWeight: '700' }}>Contratar póliza →</Text>
        </Pressable>
      </Link>
      <Choice label="Operación" value={op} onChange={setOp} options={[{ value: null, label: 'Todas' }, { value: 'venta', label: 'Venta' }, { value: 'renta', label: 'Renta' }]} />
      <Choice label="Giro" value={giro} onChange={setGiro} options={[{ value: null, label: 'Todos' }, { value: 'industrial', label: 'Industrial' }, { value: 'comercial', label: 'Comercial' }, { value: 'residencial', label: 'Residencial' }]} />
      <Choice label="Municipio" value={mun} onChange={setMun} options={[{ value: null, label: 'Todos' }, ...MUNICIPIOS.map((m) => ({ value: m, label: m }))]} />
      <Text style={[ui.muted, { fontVariant: ['tabular-nums'] }]}>{loading ? '' : `${shown.length} ${shown.length === 1 ? 'inmueble' : 'inmuebles'}`}</Text>
    </View>
  );

  return (
    <FlatList
      style={ui.screen}
      key={cols}
      numColumns={cols}
      data={shown}
      keyExtractor={(p) => p.id}
      contentContainerStyle={[ui.pad, { maxWidth: 1160, width: '100%', alignSelf: 'center' }]}
      columnWrapperStyle={cols > 1 ? { gap: 16 } : undefined}
      ListHeaderComponent={header}
      renderItem={({ item }) => <View style={{ flex: 1 / cols }}><PropertyCard p={item} /></View>}
      refreshControl={<RefreshControl refreshing={loading && items.length > 0} onRefresh={load} />}
      ListEmptyComponent={loading ? <ActivityIndicator color={colors.accent} style={{ marginTop: 32 }} /> : (
        <View style={[ui.card, { padding: 24, alignItems: 'center', gap: 4 }]}>
          <Text style={ui.h2}>{error ? 'Algo salió mal' : items.length ? 'Sin resultados con estos filtros' : 'Aún no hay propiedades publicadas'}</Text>
          <Text style={[ui.muted, { textAlign: 'center' }]}>{error ?? (items.length ? 'Prueba con otra operación, giro o municipio.' : 'Aparecen aquí cuando el equipo AMA aprueba su revisión legal.')}</Text>
        </View>
      )}
    />
  );
}
