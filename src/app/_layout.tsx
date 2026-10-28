import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useSavesLoaded } from '@/store/useSavesLoaded';

// keep the splash screen up until the saves are read, so no screen ever shows an empty career
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const loaded = useSavesLoaded();

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null; // still behind the splash screen

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar hidden />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0B0E1A' } }}>
        {/* no swipe-back in the game: a drag from the left edge pans the map instead of quitting */}
        <Stack.Screen name="game" options={{ gestureEnabled: false }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
