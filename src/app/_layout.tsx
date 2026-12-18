import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="auth" />
        <Stack.Screen name="register" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="recipe/create" />
        <Stack.Screen name="recipe/create-steps" />
        <Stack.Screen name="recipe/[id]" />
        <Stack.Screen name="recipe/[id]/reviews" />
        <Stack.Screen name="notifications" />
      </Stack>
    </>
  );
}