import { Linking, Pressable, Text, View } from 'react-native';
import { REDES } from '../lib/redes';
import { ui } from '../lib/theme';

/** Botones a las redes de AMA. No muestra nada mientras no haya ligas en lib/redes.ts. */
export function Redes() {
  const activas = REDES.filter((r) => r.url);
  if (!activas.length) return null;
  return (
    <View style={{ gap: 8, paddingVertical: 16 }}>
      <Text style={ui.label}>Síguenos en redes</Text>
      <View style={ui.row}>
        {activas.map((r) => (
          <Pressable key={r.nombre} style={ui.btnGhost} accessibilityRole="link" accessibilityLabel={`AMA en ${r.nombre}`} onPress={() => Linking.openURL(r.url)}>
            <Text style={ui.btnGhostText}>{r.nombre}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
