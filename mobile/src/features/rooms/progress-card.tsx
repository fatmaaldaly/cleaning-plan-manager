import { StyleSheet, View } from "react-native";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { useTheme } from "@/theme/theme-provider";
import { fonts, radius, spacing, type StatusTone } from "@/theme/tokens";

export interface ProgressCounts {
  total: number;
  done: number;
  pending: number;
  due: number;
  overdue: number;
}

/** Today's progress: a bar plus the counts that need attention. */
export function ProgressCard({ counts }: { counts: ProgressCounts }) {
  const { colors } = useTheme();
  const finished = counts.done + counts.pending;
  const percent = counts.total === 0 ? 0 : Math.round((finished / counts.total) * 100);
  const doneShare = counts.total === 0 ? 0 : counts.done / counts.total;
  const pendingShare = counts.total === 0 ? 0 : counts.pending / counts.total;

  return (
    <Card style={styles.card} accessibilityLabel={`${finished} of ${counts.total} cleanings recorded today`}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <Text variant="caption" tone="muted">
            Today&apos;s progress
          </Text>
          <Text variant="title">
            {finished}
            <Text variant="heading" tone="muted">
              {" "}
              / {counts.total} cleanings
            </Text>
          </Text>
        </View>
        <Text variant="display" tone="primary">
          {percent}%
        </Text>
      </View>

      <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
        <View style={{ flex: doneShare, backgroundColor: colors.status.done.fg }} />
        <View style={{ flex: pendingShare, backgroundColor: colors.status.pending.fg }} />
        <View style={{ flex: Math.max(1 - doneShare - pendingShare, 0) }} />
      </View>

      <View style={styles.stats}>
        <Stat tone="done" label="Done" value={counts.done} />
        <Stat tone="due" label="Due" value={counts.due} />
        <Stat tone="overdue" label="Overdue" value={counts.overdue} />
        {counts.pending > 0 ? <Stat tone="pending" label="To sync" value={counts.pending} /> : null}
      </View>
    </Card>
  );
}

function Stat({ tone, label, value }: { tone: StatusTone; label: string; value: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.stat}>
      <View style={[styles.dot, { backgroundColor: colors.status[tone].fg }]} />
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text variant="caption" style={styles.statValue}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  top: { flexDirection: "row", alignItems: "flex-end", gap: spacing.md },
  flex: { flex: 1, gap: spacing.xs },
  track: { height: 8, borderRadius: radius.pill, overflow: "hidden", flexDirection: "row" },
  stats: { flexDirection: "row", flexWrap: "wrap", columnGap: spacing.lg, rowGap: spacing.xs },
  stat: { flexDirection: "row", alignItems: "center", gap: spacing.xs + 2 },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  statValue: { fontFamily: fonts.display },
});
