import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../lib/auth';
import { colors } from '../lib/theme';

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerTintColor: colors.accent, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="propiedad/[id]" options={{ title: 'Propiedad' }} />
        <Stack.Screen name="panel" options={{ title: 'Panel AMA' }} />
        <Stack.Screen name="poliza" options={{ title: 'Póliza jurídica' }} />
        <Stack.Screen name="nosotros" options={{ title: 'Quiénes somos' }} />
      </Stack>
    </AuthProvider>
  );
}
