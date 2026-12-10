import type { PropsWithChildren, ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/constants/theme';
import type { Profile } from '@/lib/types';

import { Icon, type IconName } from './icon';

export function Avatar({ profile, size = 32 }: { profile?: Profile; size?: number }) {
  return (
    <View accessibilityLabel={profile?.displayName ?? 'Deleted user'} style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: profile?.color ?? colors.inkMuted }]}>
      <Text style={[styles.avatarText, { fontSize: Math.max(11, size * 0.34) }]}>{profile?.initials ?? 'DU'}</Text>
    </View>
  );
}

type ButtonProps = PressableProps & {
  children: ReactNode;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  compact?: boolean;
};

export function Button({ children, icon, variant = 'secondary', loading, compact, disabled, style, ...props }: ButtonProps) {
  const tone = variant === 'primary' ? colors.forest : variant === 'danger' ? colors.dangerSoft : variant === 'ghost' ? 'transparent' : colors.surface;
  const foreground = variant === 'primary' ? colors.white : variant === 'danger' ? colors.danger : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      style={({ pressed }) => [styles.button, compact && styles.buttonCompact, { backgroundColor: tone, borderColor: variant === 'secondary' ? colors.lineStrong : tone, opacity: disabled ? 0.45 : pressed ? 0.76 : 1 }, style as StyleProp<ViewStyle>]}
      {...props}>
      {loading ? <ActivityIndicator size="small" color={foreground} /> : icon ? <Icon name={icon} size={18} color={foreground} /> : null}
      <Text style={[styles.buttonText, { color: foreground }]}>{children}</Text>
    </Pressable>
  );
}

export function StatusPill({ children, tone = 'green' }: PropsWithChildren<{ tone?: 'green' | 'amber' | 'gray' }>) {
  const backgroundColor = tone === 'green' ? colors.leafSoft : tone === 'amber' ? colors.amberSoft : colors.surfaceMuted;
  const color = tone === 'green' ? colors.leaf : tone === 'amber' ? colors.amber : colors.inkMuted;
  return <View style={[styles.pill, { backgroundColor }]}><Text style={[styles.pillText, { color }]}>{children}</Text></View>;
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.white, fontWeight: '800', letterSpacing: 0.2 },
  button: { minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  buttonCompact: { minHeight: 36, paddingHorizontal: spacing.md, borderRadius: radius.sm },
  buttonText: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
  pill: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingVertical: 5, paddingHorizontal: 10 },
  pillText: { fontSize: 12, lineHeight: 16, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
});
