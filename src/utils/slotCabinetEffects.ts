import type { SlotRole } from '../game/slotEngine.ts';
import type { SlotLocalPhase } from '../game/slotSequencer.ts';

/** 上部ランプ左右LEDの発光モード */
export type TopLampLedMode =
  | 'idle'
  | 'sakibare'
  | 'chance'
  | 'big_chance'
  | 'gekiatsu'
  | 'pinch'
  | 'win'
  | 'lose';

/** 下パネルの表示演出モード */
export type LowerPanelMode = 'normal' | 'rush' | 'lose' | 'blackout';

/** 勝ち確定時に下パネルが消灯（激熱演出）する確率 */
export const LOWER_PANEL_BLACKOUT_PROBABILITY = 0.2;

export interface TopLampLedInput {
  hasPosition: boolean;
  progress: number;
  sakibareActive: boolean;
  localPhase: SlotLocalPhase;
  hasPendingWin: boolean;
  hasPendingLose: boolean;
  isWinSettled: boolean;
  isLoseSettled: boolean;
}

export interface LowerPanelInput {
  isRush: boolean;
  localPhase: SlotLocalPhase;
  hasPendingWin: boolean;
  isBlackout: boolean;
  isWinSettled: boolean;
  isLoseSettled: boolean;
}

/**
 * 現在のトレード・スロット演出状態から上部ランプ左右LEDの発光パターンを判定する
 */
export function resolveTopLampLedMode(input: TopLampLedInput): TopLampLedMode {
  const {
    hasPosition,
    progress,
    sakibareActive,
    localPhase,
    hasPendingWin,
    hasPendingLose,
    isWinSettled,
    isLoseSettled,
  } = input;

  if (isWinSettled || localPhase === 'seven') {
    return 'win';
  }
  if (isLoseSettled || localPhase === 'skull') {
    return 'lose';
  }
  if (sakibareActive) {
    return 'sakibare';
  }
  if (
    hasPendingWin ||
    localPhase === 'mid_cherry' ||
    localPhase === 'reach_eye'
  ) {
    return 'gekiatsu';
  }
  if (hasPendingLose || localPhase === 'skull_omen') {
    return 'pinch';
  }
  if (!hasPosition) {
    return 'idle';
  }
  if (progress >= 80) {
    return 'gekiatsu';
  }
  if (progress >= 60) {
    return 'big_chance';
  }
  if (progress >= 30) {
    return 'chance';
  }
  if (progress <= -70) {
    return 'pinch';
  }
  return 'idle';
}

/**
 * 現在の状態から下パネルの表示演出モード（通常 / 点灯 / 暗め / 激熱消灯）を判定する
 */
export function resolveLowerPanelMode(input: LowerPanelInput): LowerPanelMode {
  const {
    isRush,
    localPhase,
    hasPendingWin,
    isBlackout,
    isWinSettled,
    isLoseSettled,
  } = input;

  if (
    isBlackout &&
    hasPendingWin &&
    localPhase !== 'seven' &&
    !isWinSettled &&
    !isLoseSettled
  ) {
    return 'blackout';
  }
  if (isWinSettled || localPhase === 'seven') {
    return 'rush';
  }
  if (isLoseSettled || localPhase === 'skull') {
    return 'lose';
  }
  if (isRush || localPhase === 'mid_cherry' || localPhase === 'reach_eye') {
    return 'rush';
  }
  return 'normal';
}

/**
 * 勝ち確定時の稀な下パネル消灯演出を抽選する
 */
export function rollLowerPanelBlackout(rng: () => number = Math.random): boolean {
  return rng() < LOWER_PANEL_BLACKOUT_PROBABILITY;
}

/**
 * 出目履歴および役割バッジの Tailwind クラスを返す
 * リーチ目はハズレ等と同一スタイルにして文字・色でのネタバレを防ぐ
 */
export function getSlotRoleBadgeStyle(role: SlotRole): string {
  switch (role) {
    case 'SEVEN':
      return 'border-yellow-300/80 bg-amber-500/25 text-yellow-200';
    case 'MID_CHERRY':
      return 'border-pink-400/80 bg-fuchsia-500/25 text-pink-200';
    case 'TRIPLE_CHERRY':
      return 'border-rose-400/70 bg-rose-500/20 text-rose-200';
    case 'CHANCE_EYE':
      return 'border-purple-400/70 bg-purple-500/20 text-purple-200';
    case 'WATERMELON':
      return 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200';
    case 'WEAK_CHERRY':
      return 'border-rose-400/60 bg-rose-500/15 text-rose-200';
    case 'BELL':
      return 'border-amber-400/70 bg-amber-500/20 text-amber-200';
    case 'REPLAY':
      return 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200';
    case 'SKULL':
      return 'border-purple-500/70 bg-purple-950/80 text-purple-200';
    default:
      return 'border-slate-800 bg-slate-900/80 text-slate-500';
  }
}

/**
 * 出目履歴バーに表示する短縮ラベルを返す
 * ハズレ・リーチ目・ドクロ前兆は同一の '-' 表示にする
 */
export function getSlotRoleHistoryLabel(role: SlotRole): string {
  switch (role) {
    case 'SEVEN':
      return 'BONUS';
    case 'MID_CHERRY':
      return '中段🍒';
    case 'TRIPLE_CHERRY':
      return '3連🍒';
    case 'CHANCE_EYE':
      return 'チャンス目';
    case 'WATERMELON':
      return 'スイカ';
    case 'WEAK_CHERRY':
      return 'チェリー';
    case 'BELL':
      return 'ベル';
    case 'REPLAY':
      return 'リプレイ';
    case 'SKULL':
      return '💀';
    default:
      return '-';
  }
}
