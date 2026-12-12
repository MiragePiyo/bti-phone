export interface CityStatePoint {
  security: number;
  economy: number;
  underworld: number;
  /** 'YYYY-MM-DD HH:mm:ss' */
  at: string;
}

export interface CityStateBreakdownRow {
  statId: string;
  /** 通報された（表沙汰になった）件数 */
  public: number;
  /** 隠密で完遂された件数。治安度・経済は動かさず裏社会だけを動かす */
  stealth: number;
}

export interface CityEventRow {
  id: number;
  stat_id: string;
  citizenid: string | null;
  amount: number;
  is_public: number;
  claimed_by: string | null;
  created_at: string;
}

export interface CityStateResponse {
  /** bti-lib が停止している等で読めなかった場合 false */
  available: boolean;
  security: number;
  economy: number;
  underworld: number;
  updatedAt: string | null;
  /** 平滑化前の目標値。今の値がどちらへ向かっているか */
  target: {
    security: number | null;
    economy: number | null;
    underworld: number | null;
  };
  /** 投稿・報道による補正（1周期かぎり） */
  textDelta: number;
  /** 集計に使った窓（秒） */
  windowSec: number;
  breakdown: CityStateBreakdownRow[];
  history: CityStatePoint[];
  events: CityEventRow[];
}

/**
 * statId の表示名。
 * ここに無い statId はそのまま出す（新しい Track が増えても表示は壊れない）。
 */
export const STAT_LABELS: Record<string, string> = {
  "aipolice.event": "警察の出動",
  "aigangs.event": "ギャングの抗争",
  "aiems.revive": "救急の蘇生",
  "aitow.dispatch": "レッカー要請",
  "lsheist.sell": "盗難車の売却",
  "lsheist.sell_perfect": "盗難車の完全売却",
  "icejob.serve": "アイス屋の接客",
  "icejob.perfect": "アイス屋の完璧な接客",
  "mining.trade": "仮想通貨の売買",
  "vehicleshop.buy": "車両の購入",
  "vehicleshop.showcase_buy": "展示車の購入",
  "garages.transfer": "ガレージ間の転送",
  "customs.tune": "車両の改造",
  "arena.entry": "闘技場への入場",
  "mansion.vault_practice": "金庫破りの練習",
  "mansion.staff_hire": "スタッフの雇用",
};

export function statLabel(statId: string): string {
  return STAT_LABELS[statId] ?? statId;
}

export function statIcon(statId: string): string {
  if (statId.startsWith("aipolice")) return "shield-checkmark";
  if (statId.startsWith("aigangs")) return "skull";
  if (statId.startsWith("aiems")) return "medkit";
  if (statId.startsWith("aitow")) return "construct";
  if (statId.startsWith("lsheist")) return "car-sport";
  if (statId.startsWith("icejob")) return "ice-cream";
  if (statId.startsWith("mining")) return "logo-bitcoin";
  if (
    statId.startsWith("vehicleshop") ||
    statId.startsWith("garages") ||
    statId.startsWith("customs")
  )
    return "car";
  if (statId.startsWith("arena")) return "flame";
  if (statId.startsWith("mansion")) return "business";
  return "radio-outline";
}

export function statColor(statId: string): { iconColor: string; bgClass: string } {
  if (statId.startsWith("aipolice") || statId.startsWith("aiems")) {
    return { iconColor: "text-blue-500", bgClass: "bg-blue-500/10 text-blue-500" };
  }
  if (
    statId.startsWith("aigangs") ||
    statId.startsWith("lsheist") ||
    statId.startsWith("mansion.vault")
  ) {
    return { iconColor: "text-purple-500", bgClass: "bg-purple-500/10 text-purple-500" };
  }
  if (
    statId.startsWith("mining") ||
    statId.startsWith("vehicleshop") ||
    statId.startsWith("icejob")
  ) {
    return { iconColor: "text-emerald-500", bgClass: "bg-emerald-500/10 text-emerald-500" };
  }
  return { iconColor: "text-amber-500", bgClass: "bg-amber-500/10 text-amber-500" };
}

