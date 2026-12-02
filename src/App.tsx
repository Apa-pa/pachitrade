import { useCallback, useEffect, useState } from 'react';
import { ConnectionBanner } from './components/ConnectionBanner.tsx';
import { ControlPanel } from './components/ControlPanel.tsx';
import { EffectSelector } from './components/EffectSelector.tsx';
import { HeaderBar } from './components/HeaderBar.tsx';
import { MobileTradeView } from './components/MobileTradeView.tsx';
import { PachiOverlay } from './components/PachiOverlay.tsx';
import { PriceChart } from './components/PriceChart.tsx';
import { SlotReelPanel } from './components/SlotReelPanel.tsx';
import { StatsModal } from './components/StatsModal.tsx';
import { WorkspaceGrid, type PanelRenderMeta } from './components/WorkspaceGrid.tsx';
import { isWinningStreak } from './game/engine.ts';
import { usePachiTradeGame } from './game/usePachiTradeGame.ts';
import {
  getDefaultLayout,
  loadWorkspaceLayout,
  loadWorkspaceLocked,
  saveWorkspaceLayout,
  saveWorkspaceLocked,
  type PanelId,
  type PanelLayoutItem,
} from './layout/workspaceLayout.ts';

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

/** 画面幅がスマホサイズ（768px未満）かどうかを判定するフック */
function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return false;
    }
    return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia(MOBILE_MEDIA_QUERY);
    const handleChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mql.matches);
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  return isMobile;
}

export function App() {
  const {
    mode,
    status,
    statusMessage,
    meta,
    initialCandles,
    candlesRevision,
    latestCandle,
    currentPrice,
    prevPrice,
    targetWidth,
    setTargetWidth,
    position,
    progress,
    progressDelta,
    currentPnl,
    effectPattern,
    effectStage,
    sakibareActive,
    pendingWinSettlement,
    midCherryActive,
    sevenAligned,
    pendingLoseSettlement,
    skullAligned,
    settlement,
    stats,
    tradeHistory,
    statsProfile,
    muted,
    narrowChance,
    narrowOptions,
    narrowCutin,
    narrowNotice,
    enterPosition,
    narrowWidth,
    skipNarrowChance,
    notifyMidCherryHit,
    notifySevenAligned,
    completePendingWin,
    notifySkullAligned,
    completePendingLose,
    changeEffectPattern,
    dismissSettlement,
    switchMode,
    retryConnection,
    toggleMute,
    resetStats,
    updatePlayerName,
    updateMaxHistoryCount,
  } = usePachiTradeGame();

  const isMobile = useIsMobile();
  const [statsModalOpen, setStatsModalOpen] = useState(false);

  const [layoutItems, setLayoutItems] = useState<PanelLayoutItem[]>(() =>
    loadWorkspaceLayout(effectPattern),
  );
  const [layoutLocked, setLayoutLocked] = useState<boolean>(() =>
    loadWorkspaceLocked(),
  );

  // 演出パターン切り替え時に、該当パターン用に保存された配置を同期ロードしてチラつきを防ぐ
  const handleSelectPattern = useCallback(
    (next: Parameters<typeof changeEffectPattern>[0]) => {
      setLayoutItems(loadWorkspaceLayout(next));
      changeEffectPattern(next);
    },
    [changeEffectPattern],
  );

  useEffect(() => {
    setLayoutItems(loadWorkspaceLayout(effectPattern));
  }, [effectPattern]);

  const handleCommitLayout = useCallback(
    (next: PanelLayoutItem[]) => {
      setLayoutItems(next);
      saveWorkspaceLayout(effectPattern, next);
    },
    [effectPattern],
  );

  const handleToggleLock = useCallback(() => {
    setLayoutLocked((prev) => {
      const next = !prev;
      saveWorkspaceLocked(next);
      return next;
    });
  }, []);

  const handleResetLayout = useCallback(() => {
    const defaults = getDefaultLayout(effectPattern);
    setLayoutItems(defaults);
    saveWorkspaceLayout(effectPattern, defaults);
  }, [effectPattern]);

  const isRush = isWinningStreak(stats);

  const renderPanel = useCallback(
    (id: PanelId): PanelRenderMeta => {
      switch (id) {
        case 'chart':
          return {
            title: '📈 相場チャート',
            accentClass: 'border-cyan-500/30',
            content: (
              <PriceChart
                initialCandles={initialCandles}
                candlesRevision={candlesRevision}
                latestCandle={latestCandle}
                currentPrice={currentPrice}
                prevPrice={prevPrice}
                meta={meta}
                position={position}
              />
            ),
          };
        case 'slot':
          return {
            title: '🎰 出目リール',
            accentClass: pendingWinSettlement
              ? 'border-yellow-300/90'
              : pendingLoseSettlement
                ? 'border-purple-400/90'
                : 'border-slate-700/80',
            content: (
              <SlotReelPanel
                position={position}
                progress={progress}
                progressDelta={progressDelta}
                pendingWinSettlement={pendingWinSettlement}
                pendingLoseSettlement={pendingLoseSettlement}
                settlement={settlement}
                sakibareActive={sakibareActive}
                isRush={isRush}
                onMidCherryActiveChange={notifyMidCherryHit}
                onSevenAligned={notifySevenAligned}
                onCompletePendingWin={completePendingWin}
                onSkullAligned={notifySkullAligned}
                onCompletePendingLose={completePendingLose}
              />
            ),
          };
        case 'order':
          return {
            title: '🎛️ 注文窓・進捗メーター',
            accentClass: 'border-slate-700/80',
            content: (
              <ControlPanel
                meta={meta}
                currentPrice={currentPrice}
                targetWidth={targetWidth}
                position={position}
                progress={progress}
                currentPnl={currentPnl}
                effectStage={effectStage}
                hasSettlement={settlement !== null}
                isCelebratingWin={pendingWinSettlement !== null}
                isMidCherryPhase={midCherryActive}
                isSevenAligned={sevenAligned}
                isCelebratingLose={pendingLoseSettlement !== null}
                isSkullAligned={skullAligned}
                narrowChance={narrowChance}
                narrowOptions={narrowOptions}
                narrowNotice={narrowNotice}
                onChangeTargetWidth={setTargetWidth}
                onEnter={enterPosition}
                onNarrowWidth={narrowWidth}
                onSkipNarrowChance={skipNarrowChance}
              />
            ),
          };
      }
    },
    [
      initialCandles,
      candlesRevision,
      latestCandle,
      currentPrice,
      prevPrice,
      meta,
      position,
      progress,
      progressDelta,
      pendingWinSettlement,
      midCherryActive,
      sevenAligned,
      pendingLoseSettlement,
      skullAligned,
      settlement,
      sakibareActive,
      isRush,
      notifyMidCherryHit,
      notifySevenAligned,
      completePendingWin,
      notifySkullAligned,
      completePendingLose,
      targetWidth,
      currentPnl,
      effectStage,
      narrowChance,
      narrowOptions,
      narrowNotice,
      setTargetWidth,
      enterPosition,
      narrowWidth,
      skipNarrowChance,
    ],
  );

  const isShaking =
    effectPattern === 'neon' && !settlement && effectStage === 'gekiatsu';
  const isLoseFade = settlement?.outcome === 'LOSE';

  return (
    <div
      className={`relative bg-[#06080f] text-slate-100 ${
        isMobile ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
      }`}
    >
      {/* サイバー・パチスロ背景の微妙なラジアルグロウ */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(6,182,212,0.12),transparent_42%),radial-gradient(circle_at_85%_85%,rgba(217,70,239,0.1),transparent_42%)]"
      />

      {/* メイン筐体コンテナ（ネオン演出+80%でシェイク、LOSE決着でモノクロフェード） */}
      <div
        className={`relative z-10 flex flex-col transition-all duration-500 ${
          isMobile ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
        } ${isShaking ? 'animate-pachi-shake' : ''} ${
          isLoseFade ? 'grayscale brightness-75' : ''
        }`}
      >
        {isMobile ? (
          <MobileTradeView
            mode={mode}
            status={status}
            statusMessage={statusMessage}
            meta={meta}
            initialCandles={initialCandles}
            candlesRevision={candlesRevision}
            latestCandle={latestCandle}
            currentPrice={currentPrice}
            prevPrice={prevPrice}
            targetWidth={targetWidth}
            onChangeTargetWidth={setTargetWidth}
            position={position}
            progress={progress}
            progressDelta={progressDelta}
            effectPattern={effectPattern}
            effectStage={effectStage}
            pendingWinSettlement={pendingWinSettlement}
            midCherryActive={midCherryActive}
            sevenAligned={sevenAligned}
            pendingLoseSettlement={pendingLoseSettlement}
            skullAligned={skullAligned}
            settlement={settlement}
            sakibareActive={sakibareActive}
            stats={stats}
            muted={muted}
            narrowChance={narrowChance}
            narrowOptions={narrowOptions}
            narrowNotice={narrowNotice}
            onEnter={enterPosition}
            onNarrowWidth={narrowWidth}
            onSkipNarrowChance={skipNarrowChance}
            onMidCherryActiveChange={notifyMidCherryHit}
            onSevenAligned={notifySevenAligned}
            onCompletePendingWin={completePendingWin}
            onSkullAligned={notifySkullAligned}
            onCompletePendingLose={completePendingLose}
            onSelectPattern={handleSelectPattern}
            onSwitchMode={switchMode}
            onRetryConnection={retryConnection}
            onToggleMute={toggleMute}
            onOpenStats={() => setStatsModalOpen(true)}
          />
        ) : (
          <>
            <HeaderBar
              mode={mode}
              status={status}
              meta={meta}
              stats={stats}
              muted={muted}
              hasPosition={position !== null}
              onSwitchMode={switchMode}
              onToggleMute={toggleMute}
              onResetStats={resetStats}
              onOpenStats={() => setStatsModalOpen(true)}
            />

            <ConnectionBanner
              mode={mode}
              status={status}
              message={statusMessage}
              onSwitchToDemo={() => switchMode('demo')}
              onRetry={retryConnection}
            />

            <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-2 px-3 py-2 sm:px-5">
              <EffectSelector
                selectedPattern={effectPattern}
                locked={layoutLocked}
                onSelectPattern={handleSelectPattern}
                onToggleLock={handleToggleLock}
                onResetLayout={handleResetLayout}
              />

              <WorkspaceGrid
                items={
                  effectPattern === 'neon'
                    ? layoutItems.filter((item) => item.id !== 'slot')
                    : layoutItems
                }
                locked={layoutLocked}
                onChangeItems={setLayoutItems}
                onCommitItems={handleCommitLayout}
                renderPanel={renderPanel}
              />
            </main>

            <footer className="border-t border-slate-800/70 bg-[#05070d]/90 px-4 py-1.5 text-center text-[11px] text-slate-400">
              ※本アプリはエンターテインメントおよびトレード練習用のシミュレーションツールです。投資助言を目的としたものではありません。
            </footer>
          </>
        )}
      </div>

      {/* PC・モバイル共通 SNS共有対応 戦績モーダル */}
      <StatsModal
        open={statsModalOpen}
        onClose={() => setStatsModalOpen(false)}
        stats={stats}
        tradeHistory={tradeHistory}
        profile={statsProfile}
        unit={meta.unit}
        onChangePlayerName={updatePlayerName}
        onChangeMaxHistoryCount={updateMaxHistoryCount}
        onResetStats={resetStats}
      />

      {/* 画面外枠ネオン・先バレフラッシュ・BONUS確定・決着オーバーレイ */}
      <PachiOverlay
        effectPattern={effectPattern}
        effectStage={effectStage}
        midCherryActive={midCherryActive}
        sevenAligned={sevenAligned}
        skullAligned={skullAligned}
        pendingWinOutcome={pendingWinSettlement?.outcome ?? null}
        sakibareActive={sakibareActive}
        narrowCutin={narrowCutin}
        settlement={settlement}
        meta={meta}
        onDismissSettlement={dismissSettlement}
      />
    </div>
  );
}

export default App;
