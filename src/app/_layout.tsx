import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export default function RootLayout() {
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
