import '@fontsource-variable/fredoka';
import './render2d/ui/fredokaTr.css';
import './style.css';
import { SoundManager } from './audio/soundManager.ts';
import { LEVELS } from './data/levels/index.ts';
import { GameLoop } from './platform/browserLoop.ts';
import { GameSession } from './platform/gameSession.ts';
import { InputManager } from './platform/input.ts';
import { initDeviceClass, isTouchDevice } from './platform/deviceClass.ts';
import { readSafeArea } from './platform/safeArea.ts';
import { ContentStore } from './platform/contentStorage.ts';
import { hasSeenEnemyIntro, loadSettings, markUpgradeToastSeen } from './platform/storage.ts';
import { KenneyAssetStore } from './render/kenneyAssets.ts';
import { RenderWorld } from './render/renderWorld.ts';
import { collectHudRects } from './ui/hudRects.ts';
import { createDebugPanelIfEnabled } from './ui/debugWiring.ts';
import { ContentDirector } from './ui/content/contentDirector.ts';
import { mountCodexEntryPoints } from './ui/content/entryPoints.ts';
import { GameOverlays } from './ui/gameOverlays.ts';
import { LoadingScreen } from './ui/loadingScreen.ts';
import { RadialMenu } from './ui/radialMenu.ts';
import { registerServiceWorker } from './platform/serviceWorker.ts';
import { UpdatePrompt } from './ui/updatePrompt.ts';

function describeBootError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (/webgl|context/i.test(raw)) {
    return 'Your browser could not start WebGL. Try enabling hardware acceleration or another browser, then reload.';
  }
  return 'Some game assets could not be loaded. Check your connection and reload the page.';
}

async function bootstrap(loadingScreen: LoadingScreen): Promise<void> {
  initDeviceClass();
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const uiRoot = document.getElementById('ui-root') as HTMLDivElement | null;
  if (!canvas || !uiRoot) {
    throw new Error('Missing #game-canvas or #ui-root');
  }

  const assets = await KenneyAssetStore.preload((loaded, total, label) => {
    loadingScreen.setProgress(loaded, total, label);
  });

  const initialSettings = loadSettings();
  const soundManager = new SoundManager(initialSettings);
  const renderWorld = new RenderWorld(canvas, assets);
  const session = new GameSession(renderWorld, soundManager);

  // Onboarding / first-sighting cards / codex (own localStorage keys; veterans are migrated silently).
  const contentStore = new ContentStore();
  contentStore.migrate(LEVELS, session.progress, hasSeenEnemyIntro);
  // The tour's own coach card replaces the "tap a tower to upgrade" toast.
  if (contentStore.getOnboardingStatus() === 'pending') markUpgradeToastSeen();
  let content: ContentDirector | null = null;

  const overlays = new GameOverlays(uiRoot, {
    initialSettings,
    onReplayTutorial: () => content?.replayTutorial(),
    onStartWave: () => {
      soundManager.unlock();
      session.simWorld.startNextWave();
      session.syncUi();
    },
    onToggleAutoWave: () => session.toggleAutoWave(),
    onToggleRoutes: () => session.toggleRoutesPinned(),
    onSetSpeed: (sp) => session.setSpeed(sp),
    onTogglePause: () => session.toggleUserPause(),
    onOpenSettings: () => session.openSettingsModal('hud'),
    onOpenMenu: () => session.openPauseMenu(),
    onRotateCamera: (dir) => renderWorld.cameraController.rotate90(dir),
    onSelectBuildType: (type) => session.toggleBuildType(type),
    onActivateAbility: (id) => session.activateAbility(id),
    onUpgradeTower: (id) => session.upgradeTower(id),
    onSellTower: (id) => session.sellTower(id),
    onSetTargeting: (id, mode) => session.setTowerTargeting(id, mode),
    onCloseTowerPanel: () => session.selectTower(null),
    onPlayFromMenu: (idx) => {
      soundManager.unlock();
      session.startLevel(idx);
    },
    onOpenLevelSelectFromMenu: () => {
      soundManager.unlock();
      session.showMenuView('levelSelect', false);
    },
    onOpenSettingsFromMenu: () => {
      soundManager.unlock();
      session.openSettingsModal('menu');
    },
    onSelectLevel: (idx) => session.selectIsland(idx),
    onBackFromLevelSelect: () => {
      soundManager.unlock();
      session.showMenuView('menu', false);
    },
    onResumeFromPause: () => session.closePauseMenu(),
    onRestartLevel: () => session.restartLevel(),
    onOpenSettingsFromPause: () => session.openSettingsModal('pause'),
    onOpenLevelSelectFromPause: () => session.showMenuView('levelSelect', true),
    onMainMenuFromPause: () => session.showMenuView('menu', true),
    onNextLevel: () => session.startLevel(Math.min(LEVELS.length - 1, session.currentLevelIndex + 1)),
    onEndlessMode: () => session.enterEndlessMode(),
    onSettingsChange: (next) => session.updateSettings(next),
    onSettingsClose: () => session.closeSettingsModal(),
    onOpenWorkshop: (from) => {
      soundManager.unlock();
      session.openWorkshop(from);
    },
    onOpenWorkshopFromRun: () => session.openWorkshopFromRun(),
    onWorkshopBuy: (id) => session.buyWorkshopUpgrade(id),
    onWorkshopRefundAll: () => session.refundWorkshop(),
    onWorkshopBack: () => session.closeWorkshop(),
    onBriefingStart: (idx, config) => {
      soundManager.unlock();
      session.startLevel(idx, config);
    },
    onResetProgress: () => {
      if (!session.resetProgress()) return false;
      content?.onProgressReset();
      return true;
    },
    saveCode: {
      getCode: () => session.exportSaveCode(),
      load: (code) => {
        const res = session.importSaveCode(code);
        if (res.ok) content?.onProgressImported(LEVELS, session.progress);
        return res;
      },
    },
    onOpenLogbook: () => session.openLogbook(),
    onOpenDaily: () => session.openDaily(),
    onStartDaily: (daily) => {
      soundManager.unlock();
      session.startDaily(daily);
    },
    onBriefingToggle: (on) => (on ? soundManager.playUiConfirm() : soundManager.playUiBack()),
  });

  content = new ContentDirector(uiRoot, contentStore, {
    onBlockingChange: () => session.syncLoopAndInput(),
    startTutorialIsland: () => session.startLevel(0),
  });
  content.attachEntryHandle(mountCodexEntryPoints(uiRoot, () => content?.openCodex()));

  const debugPanel = createDebugPanelIfEnabled(uiRoot, {
    getSimWorld: () => session.simWorld,
    renderWorld,
    floatingTextPool: overlays.floatingTextPool,
    pendingDebugSpawns: session.pendingDebugSpawns,
    syncUi: session.syncUi,
    getQualityLabel: () => session.qualityLabel(),
  });

  const inputManager = new InputManager(canvas, {
    onPanScreenDelta: (dx, dy) => renderWorld.cameraController.panByScreenDelta(dx, dy),
    onZoomDelta: (delta, ndcX, ndcY) => renderWorld.cameraController.zoomByDelta(delta, ndcX, ndcY),
    onRotateCamera: (dir) => renderWorld.cameraController.rotate90(dir),
    onPointerMoveNdc: (ndcX, ndcY, cx, cy) => session.onPointerMove(ndcX, ndcY, cx, cy),
    onPointerLeave: () => session.onPointerLeave(),
    onPrimaryTapNdc: (ndcX, ndcY, shiftKey) => session.onPrimaryTap(ndcX, ndcY, shiftKey),
    onSecondaryAction: (source) => session.onSecondaryAction(source),
    onHotkeyTower: (index) => session.onHotkeyTower(index),
    onHotkeyAbility: (id) => session.activateAbility(id),
    onToggleAutoWave: () => session.toggleAutoWave(),
    onToggleRoutes: () => session.toggleRoutesPinned(),
    onTowerActionHotkey: (action) => session.onTowerActionHotkey(action),
    onTogglePause: () => session.toggleUserPause(),
    onKeyPanState: (x, z) => renderWorld.cameraController.setKeyPan(x, z),
    onDragStart: () => session.onUserPanStart(),
    onGestureStart: () => renderWorld.cameraController.cancelFling(),
    onFling: (vx, vy) => renderWorld.cameraController.fling(vx, vy),
    onLongPressNdc: (ndcX, ndcY) => session.onLongPress(ndcX, ndcY),
    onDoubleTapNdc: (ndcX, ndcY) => session.onDoubleTap(ndcX, ndcY),
    onRecenter: () => renderWorld.cameraController.recenter(),
  });

  const radial = new RadialMenu(uiRoot, session, renderWorld);

  const loop = new GameLoop({
    onFixedTick: (dt) => session.fixedTick(dt),
    onRender: (frameDt, alpha, elapsedVisualTime) => {
      session.renderFrame(frameDt, alpha, elapsedVisualTime);
      if (session.viewMode === 'playing') debugPanel?.update(frameDt);
    },
  });

  session.attachRuntime({
    overlays,
    inputManager,
    loop,
    setDebugVisible: (v) => debugPanel?.setVisible(v),
    radial,
    content,
  });

  const onResize = (): void => {
    renderWorld.cameraController.setSafeInsets(readSafeArea());
    renderWorld.cameraController.setHudRects(collectHudRects());
    renderWorld.resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
  };
  // iOS reports the new size a beat after `orientationchange`; the visual viewport also moves
  // when the browser toolbar collapses.
  const onOrientation = (): void => {
    onResize();
    window.setTimeout(onResize, 180);
    window.setTimeout(onResize, 500);
  };
  renderWorld.cameraController.setSafeInsets(readSafeArea());
  // Menu screens (Workshop, island briefing) close with Escape; gameplay Escape is InputManager's.
  const onMenuKey = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' && !e.repeat && session.onMenuEscape()) e.preventDefault();
  };
  window.addEventListener('keydown', onMenuKey);
  const onFirstGesture = (): void => soundManager.unlock();
  window.addEventListener('pointerdown', onFirstGesture, { once: true });
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onOrientation);
  window.visualViewport?.addEventListener('resize', onResize);

  // Background handling: stop rendering + sim while hidden (battery, no unattended waves).
  const onVisibility = (): void => {
    if (document.hidden) {
      session.enterBackground();
      loop.stop();
    } else {
      loop.start();
      session.returnFromBackground();
    }
  };
  document.addEventListener('visibilitychange', onVisibility);
  // Touch devices: a pulled-down notification shade / incoming call blurs the window without hiding it.
  const onBlur = (): void => {
    if (isTouchDevice()) session.pauseIfRunning();
  };
  window.addEventListener('blur', onBlur);

  session.showMenuView('menu', true);
  loadingScreen.hide();
  loop.start();

  // Offline cache + "new version ready" prompt (production builds only).
  let pendingUpdate: (() => void) | null = null;
  const updatePrompt = new UpdatePrompt(uiRoot, () => pendingUpdate?.());
  registerServiceWorker({
    onUpdateReady: (handle) => {
      pendingUpdate = handle.apply;
      updatePrompt.show();
    },
  });

  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onMenuKey);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onOrientation);
      window.visualViewport?.removeEventListener('resize', onResize);
      radial.dispose();
      content?.dispose();
      session.dispose();
      soundManager.dispose();
      loop.stop();
      inputManager.dispose();
      overlays.dispose();
      updatePrompt.dispose();
      debugPanel?.dispose();
      renderWorld.dispose();
    });
  }
}

const bootUiRoot = document.getElementById('ui-root');
const bootLoadingScreen = new LoadingScreen(bootUiRoot ?? document.body);
bootstrap(bootLoadingScreen).catch((err: unknown) => {
  console.error('[Skyhold] bootstrap failed:', err);
  bootLoadingScreen.showError(describeBootError(err));
});
