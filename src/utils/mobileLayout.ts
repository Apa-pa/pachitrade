export type MobileNavTab = 'trade' | 'chart' | 'stats';
export type MobileFocusMode = 'chart' | 'slot';

/** スマホ版チャートのデフォルト表示ローソク足本数 */
export const MOBILE_CHART_DEFAULT_VISIBLE_BARS = 20;
/** スマホ版チャートの右側余白（バー本数） */
export const MOBILE_CHART_RIGHT_OFFSET_BARS = 2;

export interface MobileStageInput {
  focusMode: MobileFocusMode;
  navTab: MobileNavTab;
  hasPosition: boolean;
  hasPendingSettlement: boolean;
  hasSettlement: boolean;
}

export interface MobileStageState {
  effectiveFocus: MobileFocusMode;
  isSettlingOrSettled: boolean;
  showSlotMiniBar: boolean;
  showStageToggle: boolean;
}

/**
 * スマホ画面のステージ表示状態（スロットメイン／チャート拡大／ミニスロットバー／切替ボタン表示）を算出する。
 * 決着演出中および決着オーバーレイ表示中は、無条件でスロットメインへ復帰させる。
 */
export function resolveMobileStageState(
  input: MobileStageInput,
): MobileStageState {
  const isSettlingOrSettled = input.hasPendingSettlement || input.hasSettlement;

  if (isSettlingOrSettled) {
    return {
      effectiveFocus: 'slot',
      isSettlingOrSettled: true,
      showSlotMiniBar: false,
      showStageToggle: false,
    };
  }

  if (input.navTab === 'chart') {
    return {
      effectiveFocus: 'chart',
      isSettlingOrSettled: false,
      showSlotMiniBar: false,
      showStageToggle: false,
    };
  }

  return {
    effectiveFocus: input.focusMode,
    isSettlingOrSettled: false,
    showSlotMiniBar: input.focusMode === 'chart' && input.hasPosition,
    showStageToggle: true,
  };
}

/**
 * スマホ版チャートのデフォルト表示論理レンジ（直近約20本＋右側余白）を算出する
 */
export function getMobileDefaultChartLogicalRange(
  candleCount: number,
  visibleBars = MOBILE_CHART_DEFAULT_VISIBLE_BARS,
  rightOffsetBars = MOBILE_CHART_RIGHT_OFFSET_BARS,
): { from: number; to: number } | null {
  if (candleCount <= 0) return null;
  const lastIndex = candleCount - 1;
  const safeVisibleBars = Math.max(1, visibleBars);
  return {
    from: Math.max(0, lastIndex - (safeVisibleBars - 1)),
    to: lastIndex + rightOffsetBars,
  };
}
