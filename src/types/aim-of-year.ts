export type LifePillar =
  | "Career & Craft"
  | "Health & Energy"
  | "Learning & Mind"
  | "Wealth & Freedom"
  | "Relationships"
  | "Inner Peace";

export const LIFE_PILLARS: LifePillar[] = [
  "Career & Craft",
  "Health & Energy",
  "Learning & Mind",
  "Wealth & Freedom",
  "Relationships",
  "Inner Peace",
];

export type YearQuarter = "Q1" | "Q2" | "Q3" | "Q4" | "Full Year";

export type GoalTier = "moonshot" | "target" | "agenda";

export type GoalMomentum = "on_track" | "needs_push" | "at_risk" | "achieved";

export interface YearGoal {
  id: string;
  year: number;
  title: string;
  whyItMatters: string;
  tier: GoalTier;
  pillar: LifePillar;
  quarter: YearQuarter;
  currentValue: number;
  targetValue: number;
  unit: string;
  momentum: GoalMomentum;
  pinnedToToday: boolean;
}

export interface LifePillarScore {
  pillar: LifePillar;
  currentScore: number;
  targetScore: number;
}

export interface InOutItem {
  id: string;
  kind: "in" | "out";
  text: string;
  active: boolean;
}

export interface TimeCapsule {
  letter: string;
  isSealed: boolean;
  sealedAt: string | null;
  unlockDateLabel: string;
}

export interface YearEndHarvest {
  achievement: string;
  experience: string;
  message: string;
}

export interface YearBlueprint {
  id?: string;
  year: number;
  wordOfYear: string;
  northStarMantra: string;
  antiGoals: string[];
  pillars: LifePillarScore[];
  goals: YearGoal[];
  inOutItems: InOutItem[];
  timeCapsule: TimeCapsule;
  yearEndHarvest: YearEndHarvest;
}

export interface AimOfYearSeed {
  currentYear: number;
  todayIso: string;
  todayLabel: string;
  dayOfYear: number;
  totalDaysInYear: number;
  persistenceReady: boolean;
  blueprints: Record<number, YearBlueprint>;
}

export interface AimOfYearRepository {
  getAimOfYearSeed(
    userId: string,
    currentYear: number,
    todayIso: string,
    todayLabel: string,
    dayOfYear: number,
    totalDaysInYear: number
  ): Promise<AimOfYearSeed>;
}
