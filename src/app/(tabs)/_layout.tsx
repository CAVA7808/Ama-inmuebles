import { Tabs } from 'expo-router/js-tabs';
import { colors } from '../../lib/theme';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      tabBarActiveTintColor: colors.accent,
      tabBarInactiveTintColor: colors.muted,
      headerTitleStyle: { fontWeight: '800' },
      tabBarIconStyle: { display: 'none' },
      tabBarLabelStyle: { fontSize: 14, fontWeight: '600' },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Propiedades', headerTitle: 'AMA Inmuebles y Capital' }} />
      <Tabs.Screen name="publicar" options={{ title: 'Publicar', headerTitle: 'Publica tu propiedad' }} />
      <Tabs.Screen name="cuenta" options={{ title: 'Mi cuenta' }} />
    </Tabs>
  );
}
