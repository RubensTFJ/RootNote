import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ExpoLinking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import { Icon } from '@/components/ui/icon';
import { Avatar, Button } from '@/components/ui/primitives';
import { colors, radius, spacing } from '@/constants/theme';
import { queryClient } from '@/lib/query/client';
import { supabase } from '@/lib/supabase/client';
import { useWorkspace } from '@/lib/workspace-context';

export default function SettingsRoute() {
  const router = useRouter();
  const { profiles, updateProfile, userEmail, isPreview } = useWorkspace();
  const [name, setName] = useState(profiles.me.displayName);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const signOut = async () => {
    if (!isPreview) await supabase.auth.signOut({ scope: 'local' });
    queryClient.clear();
    const keys = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(keys.filter((key) => key.startsWith('rootnote:') || key.startsWith('raminote:')));
    router.replace('/sign-in');
  };

  const saveProfile = async () => {
    setSaving(true); setError(null);
    try { await updateProfile(name.trim()); setSaved(true); }
    catch { setError('Your profile could not be updated. Try again.'); }
    finally { setSaving(false); }
  };

  const resetPassword = async () => {
    setError(null);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(userEmail, { redirectTo: ExpoLinking.createURL('/reset-password') });
    setError(resetError ? 'The reset link could not be sent.' : 'A password reset link was sent to your email.');
  };

  return (
    <AppShell>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <PageHeader eyebrow="Your account" title="Settings" description="Profile, security, and account controls." />
        <View style={styles.columns}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Profile</Text><Text style={styles.cardCopy}>Your name appears beside notes and shared work.</Text>
            <View style={styles.profileRow}><Avatar profile={profiles.me} size={52} /><View style={styles.fieldGrow}><Text style={styles.label}>Display name</Text><TextInput value={name} onChangeText={(value) => { setName(value); setSaved(false); }} maxLength={50} style={styles.input} /></View></View>
            <Text style={styles.label}>Email</Text><View style={styles.readonly}><Icon name="mail" size={17} color={colors.inkMuted} /><Text style={styles.readonlyText}>{userEmail}</Text></View>
            {error && <Text accessibilityRole="alert" style={styles.profileMessage}>{error}</Text>}
            <View style={styles.actions}><Button variant="primary" loading={saving} disabled={!name.trim() || name.trim() === profiles.me.displayName} onPress={saveProfile}>{saved ? 'Saved' : 'Save changes'}</Button></View>
          </View>
          <View style={styles.stack}>
            <View style={styles.card}><Text style={styles.cardTitle}>Security</Text><SettingRow icon="lock" title="Reset password" detail="Send a secure reset link to your email." action="Send link" onPress={resetPassword} /><View style={styles.divider} /><SettingRow icon="logOut" title="Sign out" detail="Clear this device’s session and cached content." action="Sign out" onPress={signOut} /></View>
            <View style={styles.card}><Text style={styles.cardTitle}>Privacy & support</Text><SettingRow icon="info" title="Privacy policy" detail="How RootNote handles account and task data." action="View" onPress={() => Linking.openURL('https://rootnote.example/privacy')} /><View style={styles.divider} /><SettingRow icon="trash" title="Delete account" detail="Permanently remove your owned tree and account." action="Delete" danger onPress={() => setDeleteOpen(true)} /></View>
          </View>
        </View>
      </ScrollView>
      <DeleteAccountDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} />
    </AppShell>
  );
}

function SettingRow({ icon, title, detail, action, danger, onPress }: { icon: 'lock' | 'logOut' | 'info' | 'trash'; title: string; detail: string; action: string; danger?: boolean; onPress?: () => void }) {
  return <View style={styles.settingRow}><View style={[styles.settingIcon, danger && styles.settingIconDanger]}><Icon name={icon} size={18} color={danger ? colors.danger : colors.leaf} /></View><View style={styles.settingCopy}><Text style={styles.settingTitle}>{title}</Text><Text style={styles.settingDetail}>{detail}</Text></View><Button compact variant={danger ? 'danger' : 'secondary'} onPress={onPress}>{action}</Button></View>;
}

function DeleteAccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { isPreview } = useWorkspace();
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const remove = async () => {
    setLoading(true); setError(null);
    if (!isPreview) {
      const { error: requestError } = await supabase.functions.invoke('delete-account', { body: { confirmation: 'DELETE MY ACCOUNT' } });
      if (requestError) { setError('Account deletion could not be completed. Reauthenticate and try again.'); setLoading(false); return; }
    }
    queryClient.clear(); setLoading(false); onClose(); router.replace('/sign-up');
  };
  return <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}><Pressable style={styles.overlay} onPress={onClose}><Pressable onPress={(event) => event.stopPropagation()} style={styles.dialog}><View style={styles.dangerIcon}><Icon name="alert" size={23} color={colors.danger} /></View><Text style={styles.dialogTitle}>Delete your RootNote account?</Text><Text style={styles.dialogCopy}>Your personal tree, owned shares, notes, memberships, and invitations are permanently removed. Tasks you created inside someone else’s tree remain, labeled as created by a deleted user.</Text><Text style={styles.confirmLabel}>Type DELETE MY ACCOUNT to continue</Text><TextInput autoCapitalize="characters" value={confirmation} onChangeText={setConfirmation} style={styles.input} />{error && <Text style={styles.error}>{error}</Text>}<View style={styles.dialogActions}><Button variant="ghost" onPress={onClose}>Cancel</Button><Button variant="danger" loading={loading} disabled={confirmation !== 'DELETE MY ACCOUNT'} onPress={remove}>Delete account</Button></View></Pressable></Pressable></Modal>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas }, content: { paddingBottom: spacing.xxxl }, columns: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xl, paddingHorizontal: spacing.xxl, maxWidth: 1120 }, card: { flex: 1, minWidth: 320, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.surface, padding: spacing.xl }, stack: { flex: 1, minWidth: 340, gap: spacing.xl }, cardTitle: { color: colors.ink, fontSize: 18, fontWeight: '800' }, cardCopy: { color: colors.inkMuted, fontSize: 13, lineHeight: 19, marginTop: 4, marginBottom: spacing.xl }, profileRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginBottom: spacing.lg }, fieldGrow: { flex: 1 }, label: { color: colors.ink, fontSize: 12, fontWeight: '800', marginBottom: 7 }, input: { minHeight: 46, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.md, paddingHorizontal: spacing.md, color: colors.ink, fontSize: 14 }, readonly: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, paddingHorizontal: spacing.md }, readonlyText: { color: colors.inkMuted, fontSize: 14 }, profileMessage: { color: colors.inkMuted, fontSize: 12, lineHeight: 18, marginTop: spacing.md }, actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: spacing.xl },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md }, settingIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.leafSoft, alignItems: 'center', justifyContent: 'center' }, settingIconDanger: { backgroundColor: colors.dangerSoft }, settingCopy: { flex: 1 }, settingTitle: { color: colors.ink, fontSize: 14, fontWeight: '800' }, settingDetail: { color: colors.inkMuted, fontSize: 12, lineHeight: 17, marginTop: 2 }, divider: { height: 1, backgroundColor: colors.line },
  overlay: { flex: 1, backgroundColor: 'rgba(11,24,18,0.5)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg }, dialog: { width: '100%', maxWidth: 520, backgroundColor: colors.surface, borderRadius: 22, padding: spacing.xl }, dangerIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center' }, dialogTitle: { color: colors.ink, fontSize: 22, fontWeight: '800', marginTop: spacing.lg }, dialogCopy: { color: colors.inkMuted, fontSize: 13, lineHeight: 20, marginTop: spacing.sm }, confirmLabel: { color: colors.ink, fontSize: 12, fontWeight: '800', marginTop: spacing.xl, marginBottom: spacing.sm }, dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.xl }, error: { color: colors.danger, fontSize: 12, marginTop: spacing.sm },
});
