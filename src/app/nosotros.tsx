import { Link } from 'expo-router';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { whatsappLink } from '../lib/catalog';
import { colors, ui } from '../lib/theme';

// Datos del equipo: confirmarlos con AMA antes de publicar.
const ABOGADOS = 18;

const SERVICIOS = [
  { t: 'Compra, venta y renta', d: 'Naves, bodegas, locales y casas en el área metropolitana de Monterrey. Cada inmueble pasa por revisión legal antes de publicarse.' },
  { t: 'Póliza jurídica para arrendadores', d: 'Investigación del inquilino, contrato de arrendamiento y, si hace falta, el juicio con nuestros propios abogados.' },
  { t: 'Opinión de valor', d: 'Te decimos cuánto vale o en cuánto rentar tu inmueble con base en comparables reales de la zona.' },
];

export default function Nosotros() {
  const wa = whatsappLink('Hola, quiero hablar con un abogado de AMA Inmuebles y Capital.');
  return (
    <ScrollView style={ui.screen} contentContainerStyle={[ui.pad, { maxWidth: 820, width: '100%', alignSelf: 'center' }]}>
      <Text style={ui.legend}>Quiénes somos</Text>
      <Text style={ui.h1}>{ABOGADOS} abogados con experiencia en temas inmobiliarios</Text>
      <Text style={[ui.muted, { fontSize: 16, lineHeight: 24 }]}>
        AMA Inmuebles y Capital nace de un despacho de abogados en Monterrey. Comprar, vender o rentar un inmueble es, ante todo, un acto jurídico, y lo tratamos así: revisamos cada operación antes de que firmes.
      </Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {[
          [String(ABOGADOS), 'abogados en el equipo'],
          ['100%', 'de los inmuebles publicados con revisión legal'],
        ].map(([n, l]) => (
          <View key={l} style={[ui.card, { padding: 16, flexGrow: 1, flexBasis: 220, gap: 2 }]}>
            <Text style={{ fontSize: 32, fontWeight: '800', color: colors.accent, fontVariant: ['tabular-nums'] }}>{n}</Text>
            <Text style={ui.muted}>{l}</Text>
          </View>
        ))}
      </View>

      <Text style={ui.h2}>Qué hacemos</Text>
      {SERVICIOS.map((s) => (
        <View key={s.t} style={[ui.card, { padding: 16, gap: 4 }]}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink }}>{s.t}</Text>
          <Text style={[ui.muted, { lineHeight: 21 }]}>{s.d}</Text>
        </View>
      ))}

      <View style={ui.notice}>
        <Text style={{ color: colors.ink, lineHeight: 21 }}>
          <Text style={{ fontWeight: '700' }}>Por qué con abogados. </Text>
          Un contrato mal hecho o un inmueble con problemas de escrituras cuesta más que la comisión. Nosotros revisamos documentos, redactamos el contrato y, si algo sale mal, te defendemos.
        </Text>
      </View>

      <View style={ui.row}>
        {wa && (
          <Pressable style={ui.btn} onPress={() => Linking.openURL(wa)} accessibilityRole="link">
            <Text style={ui.btnText}>Habla con un abogado</Text>
          </Pressable>
        )}
        <Link href="/poliza" asChild>
          <Pressable style={ui.btnGhost} accessibilityRole="link">
            <Text style={ui.btnGhostText}>Ver la póliza jurídica</Text>
          </Pressable>
        </Link>
      </View>
    </ScrollView>
  );
}
