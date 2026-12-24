import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { paintStyles } from '../../components_modern/core/roomColors';

const Screenboard: React.FC<any> = () => {
  const styles = paintStyles(sheet);
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Screenboard is currently unsupported because native screen sharing is unavailable.</Text>
    </View>
  );
};

const sheet = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    padding: 20,
  },
  text: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
  },
});

export default Screenboard;
