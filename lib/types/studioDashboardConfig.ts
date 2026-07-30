import {
  BarChart3,
  BrainCircuit,
  CalendarDays,
  Gift,
  Link2,
  ListChecks,
} from "lucide-react";
import type { StudioOverviewTab, StudioTab } from "../../util/studio/dashboardTypes";

export type StudioTabConfig = {
  id: StudioTab;
  label: string;
  icon: typeof BarChart3;
};

export type StudioOverviewTabConfig = {
  id: StudioOverviewTab;
  label: string;
  icon: typeof BarChart3;
};

export const TABS: StudioTabConfig[] = [
  { id: "overview", label: "Overview", icon: BarChart3 },
  { id: "links", label: "Linkler", icon: Link2 },
  { id: "giveaway", label: "Giveaway", icon: Gift },
  { id: "quiz", label: "Quiz", icon: ListChecks },
];

export const OVERVIEW_TABS: StudioOverviewTabConfig[] = [
  { id: "charts", label: "Charts", icon: BarChart3 },
  { id: "daily", label: "Daily detail", icon: CalendarDays },
  { id: "ai", label: "AI insights", icon: BrainCircuit },
];
