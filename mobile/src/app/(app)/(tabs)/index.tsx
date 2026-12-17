import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, SectionList, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { errorMessage } from "@/api/errors";
import { useCurrentUser } from "@/auth/auth-provider";
import { Banner } from "@/components/ui/banner";
import { ChipGroup, type ChipOption } from "@/components/ui/chip";
import { ScreenHeader } from "@/components/ui/screen-header";
import { SearchField } from "@/components/ui/search-field";
import { ListSkeleton, Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state-views";
import { Text } from "@/components/ui/text";
import { ProgressCard, type ProgressCounts } from "@/features/rooms/progress-card";
import { RoomCard } from "@/features/rooms/room-card";
import { compareRooms, displayStatus, matchesStatusFilter, type StatusFilter } from "@/features/rooms/room-status";
import { useMyRooms } from "@/features/rooms/use-my-rooms";
import { SyncBanner } from "@/features/sync/sync-banner";
import { formatLongDate, formatRelative, greeting } from "@/lib/format";
import { useSync } from "@/offline/sync-provider";
import { useTheme } from "@/theme/theme-provider";
import { contentWidth, radius, spacing } from "@/theme/tokens";

type FloorFilter = "all" | `${number}`;

export default function RoomsScreen() {
  const user = useCurrentUser();
  const { colors } = useTheme();
  const { scans } = useSync();
  const rooms = useMyRooms();

  const [search, setSearch] = useState("");
  const [floor, setFloor] = useState<FloorFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [refreshing, setRefreshing] = useState(false);

  const items = useMemo(
    () =>
      (rooms.data?.items ?? [])
        .map((room) => ({ ...room, displayStatus: displayStatus(room, scans) }))
        .sort((a, b) => compareRooms({ ...a, status: a.displayStatus }, { ...b, status: b.displayStatus })),
    [rooms.data, scans],
  );

  const counts = useMemo<ProgressCounts>(
    () => ({
      total: items.length,
      done: items.filter((item) => item.displayStatus === "done").length,
      pending: items.filter((item) => item.displayStatus === "pending").length,
      due: items.filter((item) => item.displayStatus === "due").length,
      overdue: items.filter((item) => item.displayStatus === "overdue" || item.displayStatus === "missed").length,
    }),
    [items],
  );

  const floors = useMemo(() => [...new Set(items.map((item) => item.room.floor))].sort((a, b) => a - b), [items]);

  const floorOptions: ChipOption<FloorFilter>[] = [
    { value: "all", label: "All floors" },
    ...floors.map((value): ChipOption<FloorFilter> => ({ value: `${value}`, label: `Floor ${value}` })),
  ];
  const statusOptions: ChipOption<StatusFilter>[] = [
    { value: "all", label: "All", count: counts.total },
    { value: "due", label: "To do", count: items.filter((i) => matchesStatusFilter(i.displayStatus, "due")).length },
    { value: "overdue", label: "Overdue", count: counts.overdue },
    { value: "done", label: "Done", count: counts.done },
  ];

  const query = search.trim().toLowerCase();
  const visible = items.filter(
    (item) =>
      (floor === "all" || `${item.room.floor}` === floor) &&
      matchesStatusFilter(item.displayStatus, status) &&
      (query === "" || item.room.name.toLowerCase().includes(query)),
  );

  const refresh = async () => {
    setRefreshing(true);
    try {
      await rooms.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const firstName = user.name.split(" ")[0] ?? user.name;
  const filtersActive = query !== "" || floor !== "all" || status !== "all";
  const resetFilters = () => {
    setSearch("");
    setFloor("all");
    setStatus("all");
  };

  const header = (
    <View style={styles.header}>
      <ScreenHeader
        eyebrow={formatLongDate(new Date())}
        title={`${greeting()}, ${firstName}`}
        right={
          <Pressable
            onPress={() => router.push("/scan")}
            accessibilityRole="button"
            accessibilityLabel="Scan a room QR code"
            style={({ pressed }) => [styles.scanButton, { backgroundColor: pressed ? colors.primaryPressed : colors.primary }]}
          >
            <Ionicons name="qr-code" size={22} color={colors.onPrimary} />
          </Pressable>
        }
      />
      <SyncBanner />
      {rooms.isError && rooms.data !== undefined ? (
        <Banner
          icon="warning-outline"
          tone="due"
          message={`Showing rooms from ${formatRelative(new Date(rooms.dataUpdatedAt).toISOString())}. ${errorMessage(rooms.error)}`}
          actionLabel="Retry"
          onAction={() => void rooms.refetch()}
        />
      ) : null}
      {rooms.data === undefined ? <Skeleton height={148} rounded={radius.md} /> : <ProgressCard counts={counts} />}
    </View>
  );

  // Search and filters stay pinned to the top while the room list scrolls under them.
  const filterBar =
    items.length > 0 ? (
      <View style={[styles.filters, { backgroundColor: colors.background }]}>
        <SearchField value={search} onChangeText={setSearch} placeholder="Search rooms" />
        {floors.length > 1 ? (
          <ChipGroup options={floorOptions} value={floor} onChange={setFloor} accessibilityLabel="Filter by floor" />
        ) : null}
        <ChipGroup options={statusOptions} value={status} onChange={setStatus} accessibilityLabel="Filter by status" />
      </View>
    ) : null;

  let empty;
  if (rooms.isPending) {
    empty = <ListSkeleton count={5} />;
  } else if (rooms.isError && rooms.data === undefined) {
    empty = <ErrorState message={errorMessage(rooms.error)} onRetry={() => void rooms.refetch()} />;
  } else if (items.length === 0) {
    empty = (
      <EmptyState
        icon="calendar-clear-outline"
        title="No rooms today"
        message="You have no cleanings scheduled for today. Pull down to refresh if your admin just assigned you."
      />
    );
  } else {
    empty = (
      <EmptyState
        icon="search-outline"
        title="No matching rooms"
        message="Try a different search or filter."
        actionLabel="Clear filters"
        onAction={resetFilters}
      />
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={[styles.safe, { backgroundColor: colors.background }]}>
      <SectionList
        sections={[{ key: "rooms", data: visible }]}
        keyExtractor={(item) => item.scheduleId}
        renderItem={({ item, index }) => <RoomCard room={item} status={item.displayStatus} index={index} />}
        renderSectionHeader={() => filterBar}
        stickySectionHeadersEnabled
        ListHeaderComponent={header}
        renderSectionFooter={() =>
          visible.length === 0 ? (
            empty
          ) : filtersActive ? (
            <Pressable onPress={resetFilters} accessibilityRole="button" style={styles.footer}>
              <Ionicons name="close-circle-outline" size={18} color={colors.textMuted} />
              <Text variant="caption" tone="muted">
                Showing {visible.length} of {items.length}. Clear filters
              </Text>
            </Pressable>
          ) : null
        }
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Separator}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      />
    </SafeAreaView>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { ...contentWidth, padding: spacing.lg, paddingBottom: spacing.xxl, flexGrow: 1 },
  header: { gap: spacing.lg, marginBottom: spacing.lg },
  filters: { gap: spacing.md, paddingTop: spacing.xs, paddingBottom: spacing.md },
  scanButton: { width: 52, height: 52, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  separator: { height: spacing.md },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    minHeight: 48,
    paddingVertical: spacing.lg,
  },
});
