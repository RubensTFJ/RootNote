import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, type Control, type Resolver, useForm } from 'react-hook-form';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/primitives';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { isPreviewMode } from '@/lib/supabase/config';
import { supabase } from '@/lib/supabase/client';
import { useWorkspace } from '@/lib/workspace-context';

import { resetSchema, signInSchema, signUpSchema, type SignInValues } from './schemas';

type Mode = 'sign-in' | 'sign-up' | 'reset';
type Values = SignInValues & { displayName?: string };

async function withTimeout<T>(promise: PromiseLike<T>, timeoutMs = 30_000): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => reject(new Error('The request timed out.')), timeoutMs);
  });
  try {
    return await Promise.race([Promise.resolve(promise), expired]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export function AuthCard({ mode }: { mode: Mode }) {
  const router = useRouter();
  const { dataReady, isAuthenticated } = useWorkspace();
  const { width } = useWindowDimensions();
  const compact = width < 760;
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [message, setMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pendingDestination, setPendingDestination] = useState<Href | null>(null);
  const schema = mode === 'sign-up' ? signUpSchema : mode === 'reset' ? resetSchema : signInSchema;
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema) as unknown as Resolver<Values>, defaultValues: { displayName: '', email: '', password: '' },
  });

  useEffect(() => {
    if (pendingDestination && isAuthenticated && dataReady) router.replace(pendingDestination);
  }, [dataReady, isAuthenticated, pendingDestination, router]);

  const submit = async (values: Values) => {
    setServerError(null);
    setMessage(null);
    const destination = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next as Href : '/task/root';
    if (isPreviewMode) { router.replace(destination); return; }
    try {
      if (mode === 'sign-in') {
        setPendingDestination(destination);
        const { error } = await withTimeout(supabase.auth.signInWithPassword({ email: values.email.trim(), password: values.password }));
        if (error) {
          setPendingDestination(null);
          setServerError(error.message.toLowerCase().includes('invalid login')
            ? 'That email or password does not match. Check both fields and try again.'
            : 'RootNote could not sign you in. Please try again.');
          return;
        }
        setMessage('Signed in. Opening your workspace…');
        return;
      }
      if (mode === 'sign-up') {
        const { data, error } = await withTimeout(supabase.auth.signUp({ email: values.email.trim(), password: values.password, options: { data: { display_name: values.displayName?.trim() }, emailRedirectTo: Linking.createURL('/sign-in') } }));
        if (error) { setServerError('We couldn’t create the account. Review your details and try again.'); return; }
        if (data.session) { setPendingDestination(destination); return; }
        setMessage('Check your email to confirm your account, then return to RootNote.');
        return;
      }
      const { error } = await withTimeout(supabase.auth.resetPasswordForEmail(values.email.trim(), { redirectTo: Linking.createURL('/reset-password') }));
      if (error) { setServerError('We couldn’t start a password reset. Try again in a moment.'); return; }
      setMessage('If an account matches that email, a reset link is on its way.');
    } catch {
      setPendingDestination(null);
      setServerError('RootNote could not reach the server. Check your connection and try again.');
    }
  };

  const invalid = () => {
    setMessage(null);
    setServerError('Check the highlighted fields, then try again.');
  };
  const submitForm = () => { void handleSubmit(submit, invalid)(); };

  const title = mode === 'sign-in' ? 'Welcome back' : mode === 'sign-up' ? 'Grow your first branch' : 'Reset your password';
  const description = mode === 'sign-in' ? 'Sign in to pick up where you left off.' : mode === 'sign-up' ? 'One private task tree, ready to share only where you choose.' : 'Enter your email and we’ll send a secure reset link.';

  return (
    <SafeAreaView style={[styles.screen, compact && styles.screenCompact]} edges={['top', 'bottom']}>
      <View style={[styles.brandPanel, compact && styles.brandPanelCompact]}><View style={[styles.brandInner, compact && styles.brandInnerCompact]}><Logo /><Text style={[styles.quote, compact && styles.quoteCompact]}>“Everything in its place, without losing the conversation.”</Text>{!compact && <><Text style={styles.quoteDetail}>Nested tasks and comments for work that grows.</Text><View style={styles.branchArt}><View style={styles.trunk} /><View style={[styles.branch, styles.branchOne]} /><View style={[styles.branch, styles.branchTwo]} /><View style={[styles.leaf, styles.leafOne]} /><View style={[styles.leaf, styles.leafTwo]} /><View style={[styles.leaf, styles.leafThree]} /></View></>}</View></View>
      <ScrollView style={styles.formPanel} contentContainerStyle={[styles.formContent, compact && styles.formContentCompact]} keyboardShouldPersistTaps="always" automaticallyAdjustKeyboardInsets>
        <View style={styles.card}>
          <Text style={styles.eyebrow}>RootNote account</Text><Text style={[styles.title, compact && styles.titleCompact]}>{title}</Text><Text style={[styles.description, compact && styles.descriptionCompact]}>{description}</Text>
          {isPreviewMode && <View style={styles.previewNotice}><Text style={styles.previewText}>Preview mode is active. Submit any valid-looking details to enter the demo workspace.</Text></View>}
          {mode === 'sign-up' && <Field control={control} name="displayName" label="Display name" placeholder="Alex Morgan" error={errors.displayName?.message} autoCapitalize="words" />}
          <Field control={control} name="email" label="Email" placeholder="you@example.com" error={errors.email?.message} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" returnKeyType={mode === 'reset' ? 'done' : 'next'} onSubmitEditing={Platform.OS === 'web' && mode === 'reset' ? submitForm : undefined} />
          {mode !== 'reset' && <Field control={control} name="password" label="Password" placeholder={mode === 'sign-up' ? 'At least 12 characters' : 'Your password'} error={errors.password?.message} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'} returnKeyType="done" onSubmitEditing={Platform.OS === 'web' ? submitForm : undefined} />}
          {serverError && <Text accessibilityRole="alert" style={styles.errorBanner}>{serverError}</Text>}
          {message && <Text accessibilityRole="alert" style={styles.successBanner}>{message}</Text>}
          <Button accessibilityLabel={mode === 'sign-in' ? 'Sign in' : mode === 'sign-up' ? 'Create account' : 'Send reset link'} variant="primary" loading={isSubmitting} onPress={handleSubmit(submit, invalid)}>{mode === 'sign-in' ? 'Sign in' : mode === 'sign-up' ? 'Create account' : 'Send reset link'}</Button>
          <View style={styles.links}>
            {mode === 'sign-in' && <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/reset-password')} style={({ pressed }) => [styles.linkTarget, pressed && styles.pressed]}><Text style={styles.link}>Forgot password?</Text></Pressable>}
            {mode === 'sign-in' ? (
              <View style={styles.switchRow}><Text style={styles.switchText}>New to RootNote?</Text><Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/sign-up')} style={({ pressed }) => [styles.linkTarget, pressed && styles.pressed]}><Text style={styles.linkStrong}>Create an account</Text></Pressable></View>
            ) : (
              <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.replace('/sign-in')} style={({ pressed }) => [styles.linkTarget, pressed && styles.pressed]}><Text style={styles.linkStrong}>Back to sign in</Text></Pressable>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({ control, name, label, error, ...props }: { control: Control<Values>; name: keyof Values; label: string; error?: string } & Omit<TextInputProps, 'value' | 'onBlur' | 'onChangeText'>) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><Controller control={control} name={name} render={({ field: { value, onBlur, onChange } }) => <TextInput value={String(value ?? '')} onBlur={onBlur} onChangeText={onChange} placeholderTextColor={colors.inkMuted} style={[styles.input, error && styles.inputError]} {...props} />} />{error && <Text style={styles.fieldError}>{error}</Text>}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, flexDirection: 'row', backgroundColor: colors.surface }, screenCompact: { flexDirection: 'column' }, brandPanel: { flex: 1, minWidth: 330, backgroundColor: colors.leafSoft, padding: spacing.xxxl, overflow: 'hidden' }, brandPanelCompact: { flex: 0, flexBasis: 82, minWidth: 0, paddingHorizontal: spacing.lg, paddingVertical: spacing.md }, brandInner: { flex: 1, maxWidth: 520, alignSelf: 'center', width: '100%' }, brandInnerCompact: { maxWidth: 430, flexDirection: 'row', alignItems: 'center', gap: spacing.md }, quote: { color: colors.forest, fontFamily: typography.display, fontSize: 35, lineHeight: 44, fontWeight: '700', marginTop: 100 }, quoteCompact: { flex: 1, fontSize: 14, lineHeight: 19, marginTop: 0 }, quoteDetail: { color: colors.inkMuted, fontSize: 16, lineHeight: 24, marginTop: spacing.lg },
  branchArt: { flex: 1, minHeight: 220, marginTop: spacing.xxl, position: 'relative' }, trunk: { position: 'absolute', width: 7, height: 190, borderRadius: 4, backgroundColor: colors.forest, bottom: -30, left: '50%' }, branch: { position: 'absolute', height: 7, width: 125, borderRadius: 4, backgroundColor: colors.forest, bottom: 80, left: '50%' }, branchOne: { transform: [{ rotate: '-31deg' }], transformOrigin: 'left center' }, branchTwo: { transform: [{ rotate: '-149deg' }], transformOrigin: 'left center', bottom: 130 }, leaf: { position: 'absolute', width: 66, height: 39, borderTopLeftRadius: 34, borderBottomRightRadius: 34, backgroundColor: colors.lime }, leafOne: { bottom: 122, left: '67%', transform: [{ rotate: '15deg' }] }, leafTwo: { bottom: 168, left: '27%', transform: [{ rotate: '-18deg' }] }, leafThree: { bottom: 190, left: '51%', transform: [{ rotate: '36deg' }] },
  formPanel: { flex: 1, backgroundColor: colors.surface }, formContent: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl }, formContentCompact: { justifyContent: 'flex-start', paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xxxl }, card: { width: '100%', maxWidth: 430, alignSelf: 'center' }, eyebrow: { color: colors.leaf, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 }, title: { color: colors.ink, fontFamily: typography.display, fontSize: 34, lineHeight: 42, fontWeight: '700', marginTop: spacing.sm }, titleCompact: { fontSize: 29, lineHeight: 36 }, description: { color: colors.inkMuted, fontSize: 15, lineHeight: 22, marginTop: spacing.sm, marginBottom: spacing.xl }, descriptionCompact: { marginBottom: spacing.lg },
  previewNotice: { backgroundColor: colors.amberSoft, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.lg }, previewText: { color: colors.amber, fontSize: 12, lineHeight: 18 }, field: { marginBottom: spacing.lg }, label: { color: colors.ink, fontSize: 13, fontWeight: '800', marginBottom: spacing.sm }, input: { minHeight: 52, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, paddingHorizontal: spacing.lg, color: colors.ink, fontSize: 15 }, inputError: { borderColor: colors.danger }, fieldError: { color: colors.danger, fontSize: 12, marginTop: 5 }, errorBanner: { color: colors.danger, backgroundColor: colors.dangerSoft, padding: spacing.md, borderRadius: radius.md, marginBottom: spacing.lg, fontSize: 13, lineHeight: 19 }, successBanner: { color: colors.forest, backgroundColor: colors.leafSoft, padding: spacing.md, borderRadius: radius.md, marginBottom: spacing.lg, fontSize: 13, lineHeight: 19 },
  links: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg }, linkTarget: { minHeight: 44, paddingHorizontal: spacing.sm, alignItems: 'center', justifyContent: 'center' }, link: { color: colors.leaf, fontSize: 13, fontWeight: '700' }, switchRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' }, switchText: { color: colors.inkMuted, fontSize: 13 }, linkStrong: { color: colors.forest, fontSize: 13, fontWeight: '800' }, pressed: { opacity: 0.6 },
});
