import { Stack } from "expo-router";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="login" />

      <Stack.Screen
        name="cadastro"
        options={{
          headerShown: true,
          title: "Criar Conta",
        }}
      />

      <Stack.Screen name="recuperar-senha" />

      <Stack.Screen name="link-enviado" />
    </Stack>
  );
}
