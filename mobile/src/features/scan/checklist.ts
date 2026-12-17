import type Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";

/** Must match CHECKLIST_ITEMS in backend/src/schemas/common.ts. */
export const CHECKLIST = [
  { key: "floors_mopped", label: "Floors mopped", icon: "water-outline" },
  { key: "surfaces_wiped", label: "Surfaces wiped", icon: "sparkles-outline" },
  { key: "bins_emptied", label: "Bins emptied", icon: "trash-outline" },
  { key: "supplies_restocked", label: "Supplies restocked", icon: "cube-outline" },
  { key: "glass_cleaned", label: "Glass & mirrors cleaned", icon: "scan-outline" },
] as const satisfies readonly { key: string; label: string; icon: ComponentProps<typeof Ionicons>["name"] }[];

export type ChecklistKey = (typeof CHECKLIST)[number]["key"];

export function checklistLabel(key: string): string {
  return CHECKLIST.find((item) => item.key === key)?.label ?? key.replaceAll("_", " ");
}
