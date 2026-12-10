import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/constants/theme';

export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <View style={styles.header}><View style={styles.copy}>{eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}<Text accessibilityRole="header" style={styles.title}>{title}</Text>{description && <Text style={styles.description}>{description}</Text>}</View>{action}</View>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.xl, paddingHorizontal: spacing.xxl, paddingTop: spacing.xxl, paddingBottom: spacing.xl }, copy: { flex: 1 },
  eyebrow: { color: colors.leaf, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.9, marginBottom: 5 },
  title: { color: colors.ink, fontFamily: typography.display, fontSize: 31, lineHeight: 38, fontWeight: '700' }, description: { color: colors.inkMuted, fontSize: 14, lineHeight: 21, marginTop: 6, maxWidth: 680 },
});
