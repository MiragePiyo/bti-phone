/** ジャマー画面の難易度。制限時間・減り幅・回復量はここだけを変える。 */
export const JAMMER_DIFFICULTY = {
  /** 1問あたりの制限時間（ミリ秒） */
  questionTimeMs: 4000,
  /** 誤答・時間切れで減る量（0〜100） */
  penalty: 20,
  /** 正解で戻る量（0〜100。上限は 100） */
  recover: 10,
  /** 開始時の耐力 */
  startGauge: 100,
  /** 心拍の間隔（ミリ秒）。仕様は 1 秒 */
  heartbeatMs: 1000,
} as const;
