import { useMemo, useState, type ReactElement } from "react";
import { ActivityIndicator, Alert, RefreshControl, SectionList, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { errorMessage } from "@/api/errors";
import type { HistoryItem } from "@/api/schemas";
import { Banner } from "@/components/ui/banner";
import { ScreenHeader } from "@/components/ui/screen-header";
import { ListSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state-views";
import { Text } from "@/components/ui/text";
import { groupByDay } from "@/features/history/group-by-day";
import { HistoryCard, LocalScanCard } from "@/features/history/history-cards";
import { useScanHistory } from "@/features/history/use-scan-history";
import { SyncBanner } from "@/features/sync/sync-banner";
import { formatDayLabel } from "@/lib/format";
import { useSync } from "@/offline/sync-provider";
import type { PendingScan } from "@/offline/types";
import { useTheme } from "@/theme/theme-provider";
import { contentWidth, spacing } from "@/theme/tokens";

type Row = { kind: "local"; scan: PendingScan } | { kind: "server"; item: HistoryItem };

export default function HistoryScreen() {
  const { colors } = useTheme();
  const history = useScanHistory();
  const { scans, syncNow, dismiss } = useSync();
  const [refreshing, setRefreshing] = useState(false);

  // Synced scans appear in the server list; only show what the server doesn't have.
  const local = useMemo(() => scans.filter((scan) => scan.state !== "synced"), [scans]);
  const items = useMemo(() => history.data?.pages.flatMap((page) => page.items) ?? [], [history.data]);
  const total = history.data?.pages[0]?.total ?? 0;

  const sections = useMemo(() => {
    const result: { title: string; data: Row[] }[] = [];
    if (local.length > 0) {
      result.push({ title: "On this phone", data: local.map((scan): Row => ({ kind: "local", scan })) });
    }
    for (const group of groupByDay(items, (item) => item.scannedAt, (iso) => formatDayLabel(iso))) {
      result.push({ title: group.title, data: group.data.map((item): Row => ({ kind: "server", item })) });
    }
    return result;
  }, [local, items]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([syncNow(), history.refetch()]);
    } finally {
      setRefreshing(false);
    }
  };

  const confirmDismiss = (scan: PendingScan) =>
    Alert.alert("Remove this scan?", "It was rejected by the server and won't count as a cleaning.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => void dismiss(scan.id) },
    ]);

  let empty: ReactElement | undefined;
  if (history.isPending) {
    empty = <ListSkeleton count={6} />;
  } else if (history.isError && items.length === 0 && local.length === 0) {
    empty = <ErrorState message={errorMessage(history.error)} onRetry={() => void history.refetch()} />;
  } else if (sections.length === 0) {
    empty = (
      <EmptyState
        icon="time-outline"
        title="No cleanings yet"
        message="Every room you scan shows up here, with its checklist and proof photo."
      />
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={[styles.safe, { backgroundColor: colors.background }]}>
      <SectionList
        sections={history.isPending ? [] : sections}
        keyExtractor={(row) => (row.kind === "local" ? `local-${row.scan.id}` : row.item.id)}
        renderItem={({ item: row }) =>
          row.kind === "local" ? (
            <LocalScanCard scan={row.scan} onDismiss={() => confirmDismiss(row.scan)} />
          ) : (
            <HistoryCard item={row.item} />
          )
        }
        renderSectionHeader={({ section }) => (
          <View style={[styles.sectionHeader, { backgroundColor: colors.background }]}>
            <Text variant="label" tone="muted">
              {section.title.toUpperCase()}
            </Text>
          </View>
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <ScreenHeader
              title="History"
              subtitle={total > 0 ? `${total} verified cleaning${total === 1 ? "" : "s"}` : "Your recorded cleanings"}
            />
            <SyncBanner />
            {history.isError && items.length > 0 ? (
              <Banner
                icon="warning-outline"
                tone="due"
                message={errorMessage(history.error)}
                actionLabel="Retry"
                onAction={() => void history.refetch()}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={empty}
        ListFooterComponent={
          history.isFetchingNextPage ? (
            <ActivityIndicator color={colors.primary} style={styles.footer} />
          ) : items.length > 0 && !history.hasNextPage ? (
            <Text variant="caption" tone="muted" align="center" style={styles.footer}>
              That&apos;s everything
            </Text>
          ) : undefined
        }
        onEndReached={() => {
          if (history.hasNextPage && !history.isFetchingNextPage) void history.fetchNextPage();
        }}
        onEndReachedThreshold={0.4}
        ItemSeparatorComponent={Separator}
        stickySectionHeadersEnabled
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      />
    </SafeAreaView>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { ...contentWidth, paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  header: { gap: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm },
  sectionHeader: { paddingTop: spacing.lg, paddingBottom: spacing.sm },
  separator: { height: spacing.md },
  footer: { paddingVertical: spacing.xl },
});
