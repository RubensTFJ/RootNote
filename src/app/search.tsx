import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import { Icon } from '@/components/ui/icon';
import { StatusPill } from '@/components/ui/primitives';
import { colors, radius, spacing } from '@/constants/theme';
import { useWorkspace } from '@/lib/workspace-context';

export default function SearchRoute() {
  const router = useRouter();
  const { search } = useWorkspace();
  const [query, setQuery] = useState('');
  const results = useMemo(() => search(query), [query, search]);
  return (
    <AppShell>
      <View style={styles.screen}>
        <PageHeader eyebrow="Across every branch" title="Search" description="Find task titles and comment text across everything you can access." />
        <View style={styles.searchBox}><Icon name="search" size={22} color={colors.inkMuted} /><TextInput autoFocus accessibilityLabel="Search tasks and comments" value={query} onChangeText={setQuery} placeholder="Search tasks and comments…" placeholderTextColor={colors.inkMuted} style={styles.input} />{query ? <Pressable accessibilityLabel="Clear search" onPress={() => setQuery('')}><Icon name="close" size={19} color={colors.inkMuted} /></Pressable> : null}</View>
        <ScrollView style={styles.results} contentContainerStyle={styles.resultsContent} keyboardShouldPersistTaps="handled">
          {!query ? <Empty icon="search" title="Search all your work" copy="Try a task name, a decision, or a phrase from a comment." /> : null}
          {query && !results.length ? <Empty icon="alert" title="No matching tasks" copy={`Nothing accessible matched “${query}”.`} /> : null}
          {results.map((result) => (
            <Pressable key={result.task.id} onPress={() => router.push(`/task/${result.task.id}`)} style={({ pressed }) => [styles.result, pressed && styles.pressed]}>
              <View style={styles.resultIcon}><Icon name={result.task.completed ? 'check' : 'folder'} size={19} color={colors.leaf} /></View>
              <View style={styles.resultCopy}><View style={styles.resultTitleLine}><Text style={[styles.resultTitle, result.task.completed && styles.complete]}>{result.task.title}</Text><StatusPill tone={result.scope === 'Personal' ? 'green' : 'amber'}>{result.scope}</StatusPill></View><Text numberOfLines={1} style={styles.path}>{result.path.join('  /  ')}</Text>{result.snippet && <Text numberOfLines={2} style={styles.snippet}>“…{result.snippet}”</Text>}</View>
              <Icon name="chevronRight" size={19} color={colors.inkMuted} />
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </AppShell>
  );
}

function Empty({ icon, title, copy }: { icon: 'search' | 'alert'; title: string; copy: string }) {
  return <View style={styles.empty}><View style={styles.emptyIcon}><Icon name={icon} size={25} color={colors.leaf} /></View><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.emptyCopy}>{copy}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas }, searchBox: { marginHorizontal: spacing.xxl, minHeight: 58, maxWidth: 820, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.lineStrong, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg }, input: { flex: 1, minHeight: 52, color: colors.ink, fontSize: 16 },
  results: { flex: 1, marginTop: spacing.xl }, resultsContent: { paddingHorizontal: spacing.xxl, paddingBottom: spacing.xxxl, gap: spacing.sm, maxWidth: 980 },
  result: { minHeight: 94, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.lg }, resultIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.leafSoft, alignItems: 'center', justifyContent: 'center' }, resultCopy: { flex: 1, minWidth: 0 }, resultTitleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, resultTitle: { color: colors.syntaxFunction, fontSize: 16, fontWeight: '800', flexShrink: 1 }, complete: { color: colors.syntaxFunction, opacity: 0.72 }, path: { color: colors.syntaxFunction, opacity: 0.65, fontSize: 12, marginTop: 5 }, snippet: { color: colors.syntaxComment, fontSize: 13, lineHeight: 19, marginTop: spacing.sm }, pressed: { opacity: 0.7 },
  empty: { alignItems: 'center', paddingVertical: 72 }, emptyIcon: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.leafSoft, alignItems: 'center', justifyContent: 'center' }, emptyTitle: { color: colors.ink, fontSize: 18, fontWeight: '800', marginTop: spacing.lg }, emptyCopy: { color: colors.inkMuted, fontSize: 14, marginTop: 5, textAlign: 'center' },
});
