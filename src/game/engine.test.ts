import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applySettlementToStats,
  calculateProgress,
  createPosition,
  determineEffectStage,
  evaluatePositionTick,
  getCompletionRate,
  getNarrowChanceState,
  getNarrowMinWidth,
  getNarrowOptions,
  getUnsettledCount,
  isWinningStreak,
  NARROW_INTERVAL_MS,
  narrowPosition,
  recordEntryToStats,
  skipNarrowChance,
} from './engine.ts';
import { normalizeStats } from './storage.ts';
import type { GameStats } from './types.ts';

const baseStats: GameStats = {
  wins: 0,
  losses: 0,
  streak: 0,
  maxStreak: 0,
  totalPnl: 0,
  comebackWins: 0,
  totalEntries: 0,
  settledTrades: 0,
};

test('LONG と SHORT の進捗率と損益計算が正しい', () => {
  const longPos = createPosition('LONG', 90000, 100, false);
  const longUp = calculateProgress(longPos, 90060);
  assert.equal(longUp.rawPnl, 60);
  assert.equal(longUp.clampedProgress, 60);

  const shortPos = createPosition('SHORT', 90000, 100, false);
  const shortDown = calculateProgress(shortPos, 89920);
  assert.equal(shortDown.rawPnl, 80);
  assert.equal(shortDown.clampedProgress, 80);

  const shortUp = calculateProgress(shortPos, 90150);
  assert.equal(shortUp.rawPnl, -150);
  assert.equal(shortUp.clampedProgress, -100);
});

test('演出ステージの閾値（+30 / +60 / +80 / -70）が正しく判定される', () => {
  assert.equal(determineEffectStage(0), 'neutral');
  assert.equal(determineEffectStage(29.9), 'neutral');
  assert.equal(determineEffectStage(30), 'blue_aura');
  assert.equal(determineEffectStage(59.9), 'blue_aura');
  assert.equal(determineEffectStage(60), 'chance');
  assert.equal(determineEffectStage(79.9), 'chance');
  assert.equal(determineEffectStage(80), 'gekiatsu');
  assert.equal(determineEffectStage(-69.9), 'neutral');
  assert.equal(determineEffectStage(-70), 'pinch');
  assert.equal(determineEffectStage(-99), 'pinch');
});

test('通常WIN と 逆転大当たり（-80%以下からの+100%到達）を区別できる', () => {
  // 通常WIN
  let pos1 = createPosition('LONG', 90000, 50, false);
  const eval1a = evaluatePositionTick(pos1, 89970, baseStats); // -60%
  assert.equal(eval1a.settlement, null);
  pos1 = eval1a.updatedPosition;
  const eval1b = evaluatePositionTick(pos1, 90050, baseStats); // +100%
  assert.equal(eval1b.settlement?.outcome, 'WIN');
  assert.equal(eval1b.settlement?.wasComeback, false);

  // 逆転大当たり（一度 -80% 以下へ下落してから利確）
  let pos2 = createPosition('LONG', 90000, 50, false);
  const eval2a = evaluatePositionTick(pos2, 89960, baseStats); // -80%
  assert.equal(eval2a.settlement, null);
  assert.equal(eval2a.updatedPosition.minProgressReached, -80);
  pos2 = eval2a.updatedPosition;
  const eval2b = evaluatePositionTick(pos2, 90050, baseStats); // +100%
  assert.equal(eval2b.settlement?.outcome, 'COMEBACK_WIN');
  assert.equal(eval2b.settlement?.wasComeback, true);
  assert.equal(eval2b.settlement?.pnl, 50);
});

test('LOSE 判定と連勝数の戦績更新が正しい', () => {
  const pos = createPosition('SHORT', 90000, 50, false);
  const loseEval = evaluatePositionTick(pos, 90055, baseStats);
  assert.equal(loseEval.settlement?.outcome, 'LOSE');
  assert.equal(loseEval.settlement?.pnl, -50);

  let stats = applySettlementToStats(baseStats, 'WIN', 50);
  assert.equal(stats.streak, 1);
  assert.equal(isWinningStreak(stats), false);

  stats = applySettlementToStats(stats, 'COMEBACK_WIN', 50);
  assert.equal(stats.streak, 2);
  assert.equal(stats.comebackWins, 1);
  assert.equal(stats.totalPnl, 100);
  assert.equal(isWinningStreak(stats), true);

  stats = applySettlementToStats(stats, 'LOSE', 50);
  assert.equal(stats.streak, 0);
  assert.equal(stats.maxStreak, 2);
  assert.equal(stats.totalPnl, 50);
  assert.equal(isWinningStreak(stats), false);
});

test('recordEntryToStats と applySettlementToStats で取引成立率・未決着数が正しく計算される', () => {
  assert.equal(getCompletionRate(baseStats), 0);
  assert.equal(getUnsettledCount(baseStats), 0);

  let stats = { ...baseStats };
  // 20回エントリーして19回決着（15勝・4敗・1途中離脱）を再現
  for (let i = 0; i < 20; i++) {
    stats = recordEntryToStats(stats);
  }
  for (let i = 0; i < 15; i++) {
    stats = applySettlementToStats(stats, 'WIN', 50);
  }
  for (let i = 0; i < 4; i++) {
    stats = applySettlementToStats(stats, 'LOSE', 50);
  }

  assert.equal(stats.totalEntries, 20);
  assert.equal(stats.settledTrades, 19);
  assert.equal(getUnsettledCount(stats), 1);
  assert.equal(getCompletionRate(stats), 95);

  // 決着数が開始数を上回る異常データでも成立率は100%にクランプ、未決着は0以上
  assert.equal(
    getCompletionRate({ totalEntries: 3, settledTrades: 5 }),
    100,
  );
  assert.equal(getUnsettledCount({ totalEntries: 3, settledTrades: 5 }), 0);
});

test('normalizeStats が旧バージョンデータ（totalEntries / settledTrades 欠損）や不整合データを安全に補正する', () => {
  const migrated = normalizeStats({
    wins: 8,
    losses: 4,
    streak: 2,
    maxStreak: 5,
    totalPnl: 200,
    comebackWins: 1,
  });
  assert.equal(migrated.settledTrades, 12);
  assert.equal(migrated.totalEntries, 12);
  assert.equal(getCompletionRate(migrated), 100);

  // settledTrades > totalEntries の不整合データは totalEntries を引き上げる
  const clamped = normalizeStats({
    wins: 3,
    losses: 2,
    totalEntries: 2,
    settledTrades: 5,
  });
  assert.equal(clamped.settledTrades, 5);
  assert.equal(clamped.totalEntries, 5);
});

test('pricePath 内で一瞬だけ TP / SL にタッチした場合も取りこぼさず決着する', () => {
  // LONG: 最新価格は +40% だが、間引かれた途中価格で +100% にタッチ → WIN
  const longPos = createPosition('LONG', 90000, 30, false);
  const winEval = evaluatePositionTick(longPos, 90012, baseStats, [
    90005, 90031, 90012,
  ]);
  assert.equal(winEval.settlement?.outcome, 'WIN');
  assert.equal(winEval.settlement?.exitPrice, 90030);

  // SHORT: 途中価格で SL にタッチ → LOSE
  const shortPos = createPosition('SHORT', 90000, 30, false);
  const loseEval = evaluatePositionTick(shortPos, 89995, baseStats, [
    90010, 90030, 89995,
  ]);
  assert.equal(loseEval.settlement?.outcome, 'LOSE');
  assert.equal(loseEval.settlement?.exitPrice, 90030);
});

test('pricePath 内で TP と SL の両方にタッチした場合は先に到達した側で決着する', () => {
  const pos = createPosition('LONG', 90000, 30, false);
  const slFirst = evaluatePositionTick(pos, 90000, baseStats, [
    89970, 90030, 90000,
  ]);
  assert.equal(slFirst.settlement?.outcome, 'LOSE');

  const tpFirst = evaluatePositionTick(pos, 90000, baseStats, [
    90030, 89970, 90000,
  ]);
  assert.equal(tpFirst.settlement?.outcome, 'WIN');
});

test('pricePath 内の一時的な -80% 到達も逆転大当たり判定・最小進捗率に反映される', () => {
  let pos = createPosition('LONG', 90000, 30, false);
  const midEval = evaluatePositionTick(pos, 90000, baseStats, [
    89990, 89975, 90000,
  ]);
  assert.equal(midEval.settlement, null);
  assert.ok(midEval.updatedPosition.minProgressReached <= -80);
  assert.equal(midEval.snapshot.rawPnl, 0);

  pos = midEval.updatedPosition;
  const winEval = evaluatePositionTick(pos, 90030, baseStats);
  assert.equal(winEval.settlement?.outcome, 'COMEBACK_WIN');
});

test('getNarrowChanceState が90秒ごと・10秒間受付および見送り済み状態を正しく判定する', () => {
  const enteredAt = 1_000_000;
  const pos = createPosition('LONG', 90000, 30, false, enteredAt);

  // 0秒時点: 非アクティブ・残り90秒
  const s0 = getNarrowChanceState(pos, enteredAt);
  assert.equal(s0.isActive, false);
  assert.equal(s0.chanceIndex, 0);
  assert.equal(s0.nextChanceSec, 90);

  // 89.9秒時点: 非アクティブ・残り1秒
  const s89 = getNarrowChanceState(pos, enteredAt + NARROW_INTERVAL_MS - 100);
  assert.equal(s89.isActive, false);
  assert.equal(s89.nextChanceSec, 1);

  // 90秒時点: アクティブ（1回目・残り10秒）
  const s90 = getNarrowChanceState(pos, enteredAt + NARROW_INTERVAL_MS);
  assert.equal(s90.isActive, true);
  assert.equal(s90.chanceIndex, 1);
  assert.equal(s90.remainingWindowSec, 10);

  // 99.5秒時点: アクティブ（残り1秒）
  const s99 = getNarrowChanceState(pos, enteredAt + NARROW_INTERVAL_MS + 9500);
  assert.equal(s99.isActive, true);
  assert.equal(s99.remainingWindowSec, 1);

  // 100秒時点: 受付終了・次回まで80秒
  const s100 = getNarrowChanceState(pos, enteredAt + NARROW_INTERVAL_MS + 10_000);
  assert.equal(s100.isActive, false);
  assert.equal(s100.nextChanceSec, 80);

  // 180秒時点: アクティブ（2回目）
  const s180 = getNarrowChanceState(pos, enteredAt + NARROW_INTERVAL_MS * 2);
  assert.equal(s180.isActive, true);
  assert.equal(s180.chanceIndex, 2);

  // 1回目を見送り済みなら95秒時点でも非アクティブ・2回目まで残り85秒
  const skipped = skipNarrowChance(pos, 1);
  const s95Skipped = getNarrowChanceState(
    skipped,
    enteredAt + NARROW_INTERVAL_MS + 5000,
  );
  assert.equal(s95Skipped.isActive, false);
  assert.equal(s95Skipped.nextChanceSec, 85);
});

test('getNarrowOptions と narrowPosition が狭める方向・現在値制限・下限・対称TP/SLを正しく制御する', () => {
  assert.equal(getNarrowMinWidth(30), 6);
  assert.equal(getNarrowMinWidth(100), 20);

  const pos = createPosition('LONG', 90000, 30, false, 1_000_000);

  // 建値と同値なら ×0.7(21), ×0.5(15) ともに有効
  const optsAtEntry = getNarrowOptions(pos, 90000);
  assert.equal(optsAtEntry[0].nextWidth, 21);
  assert.equal(optsAtEntry[0].enabled, true);
  assert.equal(optsAtEntry[1].nextWidth, 15);
  assert.equal(optsAtEntry[1].enabled, true);

  // 含み益/損が ±16 のとき ×0.5(15) は現在値超過で不可、×0.7(21) は有効
  const optsAt16 = getNarrowOptions(pos, 90016);
  assert.equal(optsAt16[0].enabled, true);
  assert.equal(optsAt16[1].enabled, false);
  assert.equal(optsAt16[1].disabledReason, '現在値超過');
  assert.equal(narrowPosition(pos, 0.5, 90016, 1), null);

  // 広げる方向や範囲外倍率は拒否
  assert.equal(narrowPosition(pos, 1.0, 90000, 1), null);
  assert.equal(narrowPosition(pos, 1.5, 90000, 1), null);
  assert.equal(narrowPosition(pos, 0, 90000, 1), null);

  // ×0.7 縮小後は左右対称の TP=90021 / SL=89979、initialWidth=30 維持
  const narrowed = narrowPosition(pos, 0.7, 90005, 1);
  assert.ok(narrowed);
  assert.equal(narrowed.initialWidth, 30);
  assert.equal(narrowed.targetWidth, 21);
  assert.equal(narrowed.tpPrice, 90021);
  assert.equal(narrowed.slPrice, 89979);
  assert.equal(narrowed.narrowCount, 1);
  assert.equal(narrowed.lastChanceIndex, 1);

  // 下限チェック: 初期幅30で現在幅8のとき下限6未満になる ×0.7(5)・×0.5(4) は不可
  const nearMinPos = { ...pos, targetWidth: 8 };
  const optsNearMin = getNarrowOptions(nearMinPos, 90000);
  assert.equal(optsNearMin[0].enabled, false);
  assert.equal(optsNearMin[0].disabledReason, '下限到達');
  assert.equal(optsNearMin[1].enabled, false);
  assert.equal(optsNearMin[1].disabledReason, '下限到達');
  assert.equal(narrowPosition(nearMinPos, 0.7, 90000, 2), null);
});

test('縮小後も逆転大当たり権利が保持され、決着損益は現在のtargetWidth・initialWidthが記録される', () => {
  let pos = createPosition('LONG', 90000, 30, false, 1_000_000);
  // 一度 -80% 以下（89976 = -24 = -80%）へ到達して逆転権利獲得
  const pinchEval = evaluatePositionTick(pos, 89976, baseStats);
  assert.equal(pinchEval.settlement, null);
  pos = pinchEval.updatedPosition;
  assert.ok(pos.minProgressReached <= -80);

  // その後 90005 まで戻った状態で ×0.7 (幅21) に縮小
  const narrowed = narrowPosition(pos, 0.7, 90005, 1);
  assert.ok(narrowed);
  assert.ok(narrowed.minProgressReached <= -80);

  // 狭まった TP (90021) 到達で逆転大当たり、損益 +21、initialWidth=30
  const winEval = evaluatePositionTick(narrowed, 90021, baseStats);
  assert.equal(winEval.settlement?.outcome, 'COMEBACK_WIN');
  assert.equal(winEval.settlement?.pnl, 21);
  assert.equal(winEval.settlement?.targetWidth, 21);
  assert.equal(winEval.settlement?.initialWidth, 30);
});
