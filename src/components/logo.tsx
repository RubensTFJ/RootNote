import { Image, StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <View accessibilityLabel="RootNote" style={styles.container}>
      <Image source={require('../../assets/images/rootnote-logo.png')} style={styles.mark} />
      {!compact && <Text style={styles.wordmark}>RootNote</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 30, height: 30, borderRadius: 9 },
  wordmark: { color: colors.ink, fontFamily: typography.display, fontSize: 23, lineHeight: 28, fontWeight: '700' },
});
