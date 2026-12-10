import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';

import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/primitives';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { AuthCard } from '@/features/auth/auth-card';
import { isPreviewMode } from '@/lib/supabase/config';
import { supabase } from '@/lib/supabase/client';

export default function ResetPasswordRoute() {
  const router = useRouter();
  const [checking, setChecking] = useState(!isPreviewMode);
  const [canSetPassword, setCanSetPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);

  useEffect(() => {
    if (isPreviewMode) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) { setCanSetPassword(Boolean(data.session)); setChecking(false); }
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || session) setCanSetPassword(true);
      setChecking(false);
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);

  if (isPreviewMode || (!checking && !canSetPassword)) return <AuthCard mode="reset" />;
  if (checking) return <View style={styles.loadingScreen}><ActivityIndicator color={colors.leaf} size="large" /></View>;

  const updatePassword = async () => {
    setError(null);
    if (password.length < 12) { setError('Use at least 12 characters.'); return; }
    if (password !== confirmation) { setError('The passwords do not match.'); return; }
    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updateError) { setError('Your password could not be updated. Request a fresh reset link and try again.'); return; }
    setUpdated(true);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.logo}><Logo /></View>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>Account recovery</Text>
        <Text style={styles.title}>{updated ? 'Password updated' : 'Choose a new password'}</Text>
        <Text style={styles.copy}>{updated ? 'Your RootNote account is secure and ready to use.' : 'Use at least 12 characters. A unique passphrase is easiest to remember.'}</Text>
        {updated ? <Button variant="primary" onPress={() => router.replace('/task/root')}>Return to RootNote</Button> : (
          <>
            <Text style={styles.label}>New password</Text><TextInput secureTextEntry autoComplete="new-password" value={password} onChangeText={setPassword} placeholder="At least 12 characters" placeholderTextColor={colors.inkMuted} style={styles.input} />
            <Text style={styles.label}>Confirm password</Text><TextInput secureTextEntry autoComplete="new-password" value={confirmation} onChangeText={setConfirmation} placeholder="Repeat your new password" placeholderTextColor={colors.inkMuted} style={styles.input} />
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Button variant="primary" loading={loading} onPress={updatePassword}>Update password</Button>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingScreen: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas },
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas, padding: spacing.lg },
  logo: { position: 'absolute', top: spacing.xxl, left: spacing.xxl },
  card: { width: '100%', maxWidth: 450, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.surface, padding: spacing.xxl },
  eyebrow: { color: colors.leaf, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.9 },
  title: { color: colors.ink, fontFamily: typography.display, fontSize: 30, lineHeight: 38, fontWeight: '700', marginTop: spacing.sm },
  copy: { color: colors.inkMuted, fontSize: 14, lineHeight: 21, marginTop: spacing.sm, marginBottom: spacing.xl },
  label: { color: colors.ink, fontSize: 13, fontWeight: '800', marginBottom: spacing.sm },
  input: { minHeight: 50, color: colors.ink, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, paddingHorizontal: spacing.md, marginBottom: spacing.lg },
  error: { color: colors.danger, backgroundColor: colors.dangerSoft, borderRadius: radius.md, padding: spacing.md, fontSize: 12, lineHeight: 18, marginBottom: spacing.lg },
});
