import { Stack } from "expo-router";

import { DialogoApp } from "@/components/ui/dialogo-app";

export default function RootLayout() {
  return (
    <>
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

      {/* Diálogos do app (substituem os pop-ups do navegador) */}
      <DialogoApp />
    </>
  );
}
