import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';

import { MapView } from '@/render/MapView';

export default function Index() {
  return (
    <View style={styles.container}>
      <StatusBar hidden />
      <MapView />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0E1A' },
});
