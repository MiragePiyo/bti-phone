export type GoalReward = {
  type?: "money" | "item" | "unlock";
  kind?: string;
  item?: string;
  amount?: number;
  account?: string;
  label?: string;
  model?: string;
  pool?: string;
  poolLabel?: string;
  category?: string;
  categoryUnlock?: string;
};

export type GoalEntry = {
  id: string;
  category: string;
  scope: "personal" | "shared";
  target: number;
  progress: number;
  percent: number;
  completed: boolean;
  rewarded?: boolean;
  locked: boolean;
  label: string;
  description: string;
  reward?: GoalReward | null;
  ladderId?: string | null;
  hintPage?: string | null;
  pinned?: boolean;
  pinSort?: number | null;
  myContribution?: number;
  contributors?: { name: string; amount: number }[];
  expiresAt?: number;
};

export type GoalCategory = {
  id: string;
  label: string;
  icon: string;
  color: string;
  percent: number;
  completedCount: number;
  totalCount: number;
};

export type GoalsPayload = {
  overall: { percent: number; completedCount: number; totalCount: number };
  categories: GoalCategory[];
  goals: GoalEntry[];
  recommended?: string[];
};

export function formatReward(reward?: GoalReward | null): string {
  if (!reward) return "";
  if (reward.kind === "vehicle" && reward.label) {
    return reward.poolLabel
      ? `${reward.label}（${reward.poolLabel}）`
      : reward.label;
  }
  if (reward.categoryUnlock) {
    const extra =
      reward.type === "money" && reward.amount
        ? ` + ${reward.account === "bank" ? "銀行" : "現金"} $${Number(reward.amount).toLocaleString()}`
        : "";
    return `カテゴリ解禁: ${reward.categoryUnlock}${extra}`;
  }
  if (reward.type === "money") {
    const acc = reward.account === "bank" ? "銀行" : "現金";
    return `${acc} $${Number(reward.amount ?? 0).toLocaleString()}`;
  }
  if (reward.type === "item") {
    return `${reward.label ?? reward.item ?? "アイテム"} ×${reward.amount ?? 1}`;
  }
  return reward.label ?? "";
}

export type LadderGroup = {
  ladderId: string;
  steps: GoalEntry[];
  current: GoalEntry;
  next?: GoalEntry;
  allDone: boolean;
};

export function groupLadders(goals: GoalEntry[]): {
  ladders: LadderGroup[];
  standalone: GoalEntry[];
} {
  const byLadder = new Map<string, GoalEntry[]>();
  const standalone: GoalEntry[] = [];
  for (const g of goals) {
    if (g.ladderId) {
      const list = byLadder.get(g.ladderId) ?? [];
      list.push(g);
      byLadder.set(g.ladderId, list);
    } else {
      standalone.push(g);
    }
  }

  const ladders: LadderGroup[] = [];
  for (const [ladderId, steps] of byLadder) {
    const ordered = [...steps].sort((a, b) => a.target - b.target);
    const current = ordered.find((s) => !s.completed) ?? ordered[ordered.length - 1];
    const currentIndex = ordered.findIndex((s) => s.id === current.id);
    ladders.push({
      ladderId,
      steps: ordered,
      current,
      next: ordered[currentIndex + 1],
      allDone: ordered.every((s) => s.completed),
    });
  }
  return { ladders, standalone };
}
