import { StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <View accessibilityLabel="RootNote" style={styles.container}>
      <View style={styles.mark}>
        <View style={styles.stem} />
        <View style={[styles.branch, styles.branchLeft]} />
        <View style={[styles.branch, styles.branchRight]} />
        <View style={[styles.dot, styles.dotTop]} />
        <View style={[styles.dot, styles.dotLeft]} />
        <View style={[styles.dot, styles.dotRight]} />
      </View>
      {!compact && <Text style={styles.wordmark}>RootNote</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 30, height: 30, borderRadius: 9, backgroundColor: colors.lime, position: 'relative', overflow: 'hidden' },
  stem: { position: 'absolute', width: 2, height: 20, backgroundColor: colors.sidebar, left: 14, top: 5, borderRadius: 2 },
  branch: { position: 'absolute', width: 10, height: 2, backgroundColor: colors.sidebar, top: 15, borderRadius: 2 },
  branchLeft: { left: 6, transform: [{ rotate: '-35deg' }] },
  branchRight: { right: 6, transform: [{ rotate: '35deg' }] },
  dot: { position: 'absolute', width: 5, height: 5, borderRadius: 3, backgroundColor: colors.sidebar },
  dotTop: { left: 13, top: 4 }, dotLeft: { left: 4, top: 12 }, dotRight: { right: 4, top: 12 },
  wordmark: { color: colors.ink, fontFamily: typography.display, fontSize: 23, lineHeight: 28, fontWeight: '700' },
});
