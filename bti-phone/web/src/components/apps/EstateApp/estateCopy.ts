/**
 * 物件アプリの文言（docs/archive/estate_purchase_roles.md §0-3 P2）。
 * 新しい文は画面に直書きせず、ここへ置く（docs/spec/ui_common.md §3-6）。
 */
export const ESTATE_COPY = {
  buy: 'この物件を購入する',
  buying: '購入しています',
  /** カードに出す短い案内 */
  osOnly: 'ドミニオンOS の不動産アプリで買えます',
  /** 詳細に出す案内 */
  osOnlyLong:
    'この拠点はドミニオンOS の不動産アプリで買えます。スマホから買えるのはリッチマン・ふれいるだけです。',
  fundNote: (guildName: string) => `${guildName} の資金から支払われます`,
  noGuild: 'ギルドに所属していないため購入できません',
  errors: {
    wrong_shop:
      'この物件はここでは買えません。ドミニオンOS の不動産アプリから買ってください。',
  } as Record<string, string>,
} as const;
