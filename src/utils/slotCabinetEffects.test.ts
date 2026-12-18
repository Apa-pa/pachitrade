import assert from 'node:assert/strict';
import test from 'node:test';
import type { SlotRole } from '../game/slotEngine.ts';
import {
  getSlotRoleBadgeStyle,
  getSlotRoleHistoryLabel,
  LOWER_PANEL_BLACKOUT_PROBABILITY,
  resolveLowerPanelMode,
  resolveTopLampLedMode,
  rollLowerPanelBlackout,
  type LowerPanelInput,
  type TopLampLedInput,
} from './slotCabinetEffects.ts';

function createLedInput(overrides: Partial<TopLampLedInput> = {}): TopLampLedInput {
  return {
    hasPosition: false,
    progress: 0,
    sakibareActive: false,
    localPhase: 'idle',
    hasPendingWin: false,
    hasPendingLose: false,
    isWinSettled: false,
    isLoseSettled: false,
    ...overrides,
  };
}

function createLowerInput(
  overrides: Partial<LowerPanelInput> = {},
): LowerPanelInput {
  return {
    isRush: false,
    localPhase: 'idle',
    hasPendingWin: false,
    isBlackout: false,
    isWinSettled: false,
    isLoseSettled: false,
    ...overrides,
  };
}

test('resolveTopLampLedMode が待機中・保有中・先バレ・決着の全状態を正しく判定する', () => {
  // 待機中
  assert.equal(resolveTopLampLedMode(createLedInput()), 'idle');

  // ポジション保有中の進捗別
  assert.equal(
    resolveTopLampLedMode(createLedInput({ hasPosition: true, progress: 15 })),
    'idle',
  );
  assert.equal(
    resolveTopLampLedMode(createLedInput({ hasPosition: true, progress: 30 })),
    'chance',
  );
  assert.equal(
    resolveTopLampLedMode(createLedInput({ hasPosition: true, progress: 60 })),
    'big_chance',
  );
  assert.equal(
    resolveTopLampLedMode(createLedInput({ hasPosition: true, progress: 80 })),
    'gekiatsu',
  );
  assert.equal(
    resolveTopLampLedMode(createLedInput({ hasPosition: true, progress: -69.9 })),
    'idle',
  );
  assert.equal(
    resolveTopLampLedMode(createLedInput({ hasPosition: true, progress: -70 })),
    'pinch',
  );

  // 先バレ発生中は進捗よりも優先して激しくフラッシュ
  assert.equal(
    resolveTopLampLedMode(
      createLedInput({ hasPosition: true, progress: 0, sakibareActive: true }),
    ),
    'sakibare',
  );

  // 勝ち確定・負け確定の事前演出
  assert.equal(
    resolveTopLampLedMode(createLedInput({ hasPendingWin: true })),
    'gekiatsu',
  );
  assert.equal(
    resolveTopLampLedMode(createLedInput({ localPhase: 'mid_cherry' })),
    'gekiatsu',
  );
  assert.equal(
    resolveTopLampLedMode(createLedInput({ localPhase: 'reach_eye' })),
    'gekiatsu',
  );
  assert.equal(
    resolveTopLampLedMode(createLedInput({ hasPendingLose: true })),
    'pinch',
  );
  assert.equal(
    resolveTopLampLedMode(createLedInput({ localPhase: 'skull_omen' })),
    'pinch',
  );

  // 決着（7揃い / WIN確定、ドクロ揃い / LOSE確定）が最優先
  assert.equal(
    resolveTopLampLedMode(
      createLedInput({
        hasPendingWin: true,
        sakibareActive: true,
        localPhase: 'seven',
      }),
    ),
    'win',
  );
  assert.equal(
    resolveTopLampLedMode(
      createLedInput({ isWinSettled: true, sakibareActive: true }),
    ),
    'win',
  );
  assert.equal(
    resolveTopLampLedMode(
      createLedInput({ hasPendingLose: true, localPhase: 'skull' }),
    ),
    'lose',
  );
  assert.equal(
    resolveTopLampLedMode(createLedInput({ isLoseSettled: true })),
    'lose',
  );
});

test('resolveLowerPanelMode が通常・RUSH/WIN点灯・LOSE暗め・勝ち確定消灯を正しく判定する', () => {
  // 通常時
  assert.equal(resolveLowerPanelMode(createLowerInput()), 'normal');

  // RUSH中・確定前兆・WIN
  assert.equal(resolveLowerPanelMode(createLowerInput({ isRush: true })), 'rush');
  assert.equal(
    resolveLowerPanelMode(createLowerInput({ localPhase: 'mid_cherry' })),
    'rush',
  );
  assert.equal(
    resolveLowerPanelMode(createLowerInput({ localPhase: 'reach_eye' })),
    'rush',
  );
  assert.equal(
    resolveLowerPanelMode(createLowerInput({ localPhase: 'seven' })),
    'rush',
  );
  assert.equal(
    resolveLowerPanelMode(createLowerInput({ isWinSettled: true })),
    'rush',
  );

  // 勝ち確定時の稀な下パネル消灯 → 7揃いで点灯復帰
  assert.equal(
    resolveLowerPanelMode(
      createLowerInput({ hasPendingWin: true, isBlackout: true }),
    ),
    'blackout',
  );
  assert.equal(
    resolveLowerPanelMode(
      createLowerInput({
        hasPendingWin: true,
        isBlackout: true,
        localPhase: 'seven',
      }),
    ),
    'rush',
  );
  assert.equal(
    resolveLowerPanelMode(
      createLowerInput({
        hasPendingWin: true,
        isBlackout: true,
        isWinSettled: true,
      }),
    ),
    'rush',
  );

  // LOSE時
  assert.equal(
    resolveLowerPanelMode(createLowerInput({ localPhase: 'skull' })),
    'lose',
  );
  assert.equal(
    resolveLowerPanelMode(createLowerInput({ isLoseSettled: true })),
    'lose',
  );
});

test('rollLowerPanelBlackout が設定確率で抽選する', () => {
  assert.equal(rollLowerPanelBlackout(() => 0), true);
  assert.equal(
    rollLowerPanelBlackout(() => LOWER_PANEL_BLACKOUT_PROBABILITY - 0.001),
    true,
  );
  assert.equal(
    rollLowerPanelBlackout(() => LOWER_PANEL_BLACKOUT_PROBABILITY),
    false,
  );
  assert.equal(rollLowerPanelBlackout(() => 0.99), false);
});

test('getSlotRoleHistoryLabel と getSlotRoleBadgeStyle がリーチ目・ハズレを同一の「-」表示・スタイルに統一する', () => {
  // ハズレ・リーチ目・ドクロ前兆は同一の '-' と同一スタイルになる
  assert.equal(getSlotRoleHistoryLabel('MISS'), '-');
  assert.equal(getSlotRoleHistoryLabel('REACH_EYE'), '-');
  assert.equal(getSlotRoleHistoryLabel('SKULL_OMEN'), '-');

  const missStyle = getSlotRoleBadgeStyle('MISS');
  assert.equal(getSlotRoleBadgeStyle('REACH_EYE'), missStyle);
  assert.equal(getSlotRoleBadgeStyle('SKULL_OMEN'), missStyle);

  // 全12役において「リーチ目」「ハズレ」という文字が表示されないこと
  const allRoles: SlotRole[] = [
    'SEVEN',
    'MID_CHERRY',
    'REACH_EYE',
    'TRIPLE_CHERRY',
    'CHANCE_EYE',
    'WATERMELON',
    'WEAK_CHERRY',
    'BELL',
    'REPLAY',
    'MISS',
    'SKULL_OMEN',
    'SKULL',
  ];
  for (const role of allRoles) {
    const label = getSlotRoleHistoryLabel(role);
    assert.ok(!label.includes('リーチ目'));
    assert.ok(!label.includes('ハズレ'));
  }

  // 他の小役・ボーナスは従来の短縮ラベルと固有スタイルを維持すること
  assert.equal(getSlotRoleHistoryLabel('SEVEN'), 'BONUS');
  assert.equal(getSlotRoleHistoryLabel('MID_CHERRY'), '中段🍒');
  assert.equal(getSlotRoleHistoryLabel('TRIPLE_CHERRY'), '3連🍒');
  assert.equal(getSlotRoleHistoryLabel('CHANCE_EYE'), 'チャンス目');
  assert.equal(getSlotRoleHistoryLabel('WATERMELON'), 'スイカ');
  assert.equal(getSlotRoleHistoryLabel('WEAK_CHERRY'), 'チェリー');
  assert.equal(getSlotRoleHistoryLabel('BELL'), 'ベル');
  assert.equal(getSlotRoleHistoryLabel('REPLAY'), 'リプレイ');
  assert.equal(getSlotRoleHistoryLabel('SKULL'), '💀');

  for (const role of [
    'SEVEN',
    'MID_CHERRY',
    'TRIPLE_CHERRY',
    'CHANCE_EYE',
    'WATERMELON',
    'WEAK_CHERRY',
    'BELL',
    'REPLAY',
    'SKULL',
  ] as const) {
    assert.notEqual(getSlotRoleBadgeStyle(role), missStyle);
  }
});
