import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getMobileDefaultChartLogicalRange,
  resolveMobileStageState,
} from './mobileLayout.ts';

test('待機中は focusMode=chart でチャートメインとなりミニバーは出ない', () => {
  const res = resolveMobileStageState({
    focusMode: 'chart',
    navTab: 'trade',
    hasPosition: false,
    hasPendingSettlement: false,
    hasSettlement: false,
  });

  assert.deepEqual(res, {
    effectiveFocus: 'chart',
    isSettlingOrSettled: false,
    showSlotMiniBar: false,
    showStageToggle: true,
  });
});

test('保有中かつチャート拡大時はミニスロットバーを表示する', () => {
  const res = resolveMobileStageState({
    focusMode: 'chart',
    navTab: 'trade',
    hasPosition: true,
    hasPendingSettlement: false,
    hasSettlement: false,
  });

  assert.deepEqual(res, {
    effectiveFocus: 'chart',
    isSettlingOrSettled: false,
    showSlotMiniBar: true,
    showStageToggle: true,
  });
});

test('チャート拡大中に決着演出へ入ったら無条件でスロットメインへ自動復帰する', () => {
  const res = resolveMobileStageState({
    focusMode: 'chart',
    navTab: 'trade',
    hasPosition: false,
    hasPendingSettlement: true,
    hasSettlement: false,
  });

  assert.deepEqual(res, {
    effectiveFocus: 'slot',
    isSettlingOrSettled: true,
    showSlotMiniBar: false,
    showStageToggle: false,
  });
});

test('チャートタブ表示中に決着演出へ入った場合もスロットメインへ復帰する', () => {
  const res = resolveMobileStageState({
    focusMode: 'chart',
    navTab: 'chart',
    hasPosition: false,
    hasPendingSettlement: true,
    hasSettlement: false,
  });

  assert.deepEqual(res, {
    effectiveFocus: 'slot',
    isSettlingOrSettled: true,
    showSlotMiniBar: false,
    showStageToggle: false,
  });
});

test('決着結果ダイアログ表示中もスロットメインを維持する', () => {
  const res = resolveMobileStageState({
    focusMode: 'chart',
    navTab: 'trade',
    hasPosition: false,
    hasPendingSettlement: false,
    hasSettlement: true,
  });

  assert.deepEqual(res, {
    effectiveFocus: 'slot',
    isSettlingOrSettled: true,
    showSlotMiniBar: false,
    showStageToggle: false,
  });
});

test('getMobileDefaultChartLogicalRange が直近20本＋右余白2本のレンジを返す', () => {
  assert.deepEqual(getMobileDefaultChartLogicalRange(120), {
    from: 100,
    to: 121,
  });
  assert.deepEqual(getMobileDefaultChartLogicalRange(80), {
    from: 60,
    to: 81,
  });
  assert.deepEqual(getMobileDefaultChartLogicalRange(10), {
    from: 0,
    to: 11,
  });
  assert.equal(getMobileDefaultChartLogicalRange(0), null);
});
