import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    >
      {/* Tela de boas-vindas */}
      <Stack.Screen name="index" />

      {/* Autenticação */}
      <Stack.Screen name="(auth)" />

      {/* Navegação do paciente */}
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}