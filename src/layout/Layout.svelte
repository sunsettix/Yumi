<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { get } from 'svelte/store';
  import type { Snippet } from 'svelte';
  import { navigate, goBack, goForward, navigateSidebarTab } from '../stores/navigation';
  import { toggleNotificationsModal, openNotificationsModal, openSettingsModal, settingsModalOpen, settingsBossFightLock } from '../stores/modals';
  import { isAuthenticated, requireAuth, openLoginPrompt, applyAccountSessionChange } from '../stores/auth';
  import { notificationUnreadCount } from '../stores/notifications';
  import { showToast } from '../stores/toast';
  import { ensureProfileId } from '../utils/profile';
  import { bindSearchHotkeys, openSearch } from '../search-controller';
  import { loadSelfProfileGlobal } from '../utils/profile';
  import { downloads } from '../stores/downloads';

  import TitleBar from '../components/TitleBar.svelte';
  import LobbyNowWatching from '../components/LobbyNowWatching.svelte';
  import SidebarSchedulePanel from '../components/SidebarSchedulePanel.svelte';
  import SidebarProfilePanel from '../components/SidebarProfilePanel.svelte';
  import CommentsPanel from '../components/CommentsPanel.svelte';
  import SettingsModal from '../components/SettingsModal.svelte';
  import SidebarPanelResizeHandle from '../components/SidebarPanelResizeHandle.svelte';
  import SidebarPins from '../components/SidebarPins.svelte';
  import SidebarNavigation, { type SidebarDrag } from '../components/SidebarNavigation.svelte';
  import SidebarNavRail from '../components/SidebarNavRail.svelte';
  import Page from '../components/Page.svelte';
  import UiV2Tooltip from '../components/uikit-v2/UiV2Tooltip.svelte';
  import UiV2MediaLightbox from '../components/uikit-v2/UiV2MediaLightbox.svelte';
  import { feedMediaLightbox } from '../utils/feed-media-lightbox';
  import { requestOpenExternal } from '../utils/external-link';
  import { initSidebarPins } from '../stores/sidebar-pins';
  import {
    profilePanelOpen,
    profilePanelUserId,
    resetProfilePanelHistory,
    toggleProfilePanel,
  } from '../stores/profile-panel';
  import {
    commentsPanelOpen,
    commentsPanelTarget,
    closeCommentsPanel,
  } from '../stores/comments-panel';
  import {
    getCommentsPanelWidthPx,
    getProfilePanelWidthPx,
    getSettingsPanelWidthPx,
    getSchedulePanelWidthPx,
    setCommentsPanelWidthPx,
    setProfilePanelWidthPx,
    setSettingsPanelWidthPx,
    setSchedulePanelWidthPx,
    getSidebarNavChromeSide,
    getSidebarNavEntriesForSide,
    getSidebarPinsPlacement,
    type SidebarNavRailEntry,
  } from '../prefs';
  import { SIDEBAR_NAV_ITEMS, type SidebarPinsPlacement } from '../constants/sidebar-nav';
  import { isMac } from '../utils/platform';

  interface Props {
    children?: Snippet;
    currentPath?: string;
    onConnectionRetry?: () => void | Promise<void>;
  }

  let { children, currentPath = '/', onConnectionRetry }: Props = $props();

  let leftNavEntries = $state<SidebarNavRailEntry[]>(getSidebarNavEntriesForSide('left'));
  let rightNavEntries = $state<SidebarNavRailEntry[]>(getSidebarNavEntriesForSide('right'));
  let pinsPlacement = $state<SidebarPinsPlacement>(getSidebarPinsPlacement());
  let navChromeSide = $state<'left' | 'right'>(getSidebarNavChromeSide());
  let draggingNavigation = $state<SidebarDrag | null>(null);
  const showLeftSidebar = $derived(leftNavEntries.length > 0 || pinsPlacement === 'left');
  const showRightSidebar = $derived(rightNavEntries.length > 0 || pinsPlacement === 'right');

  function syncSidebarNavPrefs() {
    leftNavEntries = getSidebarNavEntriesForSide('left');
    rightNavEntries = getSidebarNavEntriesForSide('right');
    navChromeSide = getSidebarNavChromeSide();
  }

  function syncPinsPlacement() {
    pinsPlacement = getSidebarPinsPlacement();
  }

  onMount(() => {
    const cleanupDl = downloads.init();
    const cleanupPins = initSidebarPins();
    syncSidebarNavPrefs();
    syncPinsPlacement();
    window.addEventListener('anix:sidebarNavPrefsChanged', syncSidebarNavPrefs);
    window.addEventListener('anix:sidebarPinsPrefsChanged', syncPinsPlacement);
    return () => {
      cleanupDl?.();
      cleanupPins();
      window.removeEventListener('anix:sidebarNavPrefsChanged', syncSidebarNavPrefs);
      window.removeEventListener('anix:sidebarPinsPrefsChanged', syncPinsPlacement);
    };
  });

  const SCHEDULE_ANIM_MS = 340;

  /** Панель в DOM (для outro-анимации) */
  let scheduleVisible = $state(false);
  /** Визуально открыта (CSS-класс --open) */
  let scheduleActive = $state(false);
  let scheduleCloseTimer: ReturnType<typeof setTimeout> | null = null;

  let profileVisible = $state(false);
  let profileActive = $state(false);
  let profileCloseTimer: ReturnType<typeof setTimeout> | null = null;
  let panelUserId = $state<number | null>(null);
  let settingsVisible = $state(false);
  let settingsActive = $state(false);
  let settingsCloseTimer: ReturnType<typeof setTimeout> | null = null;
  /** После анимации закрытия профиля открыть расписание */
  let openScheduleAfterProfileClose = $state(false);
  /** После анимации закрытия расписания открыть профиль */
  let openProfileAfterScheduleClose = $state<number | null>(null);
  let openSettingsAfterProfileClose = $state(false);
  let openSettingsAfterScheduleClose = $state(false);
  let openScheduleAfterSettingsClose = $state(false);
  let openProfileAfterSettingsClose = $state<number | null>(null);

  let schedulePanelWidthPx = $state(getSchedulePanelWidthPx());
  let profilePanelWidthPx = $state(getProfilePanelWidthPx());
  let settingsPanelWidthPx = $state(getSettingsPanelWidthPx());
  let commentsPanelWidthPx = $state(getCommentsPanelWidthPx());

  /** Комментарии: панель в DOM (outro) и визуально открытая (CSS --open). */
  let commentsVisible = $state(false);
  let commentsActive = $state(false);
  let commentsCloseTimer: ReturnType<typeof setTimeout> | null = null;
  const commentsTarget = $derived($commentsPanelTarget);

  function clearScheduleCloseTimer() {
    if (scheduleCloseTimer != null) {
      clearTimeout(scheduleCloseTimer);
      scheduleCloseTimer = null;
    }
  }

  function clearProfileCloseTimer() {
    if (profileCloseTimer != null) {
      clearTimeout(profileCloseTimer);
      profileCloseTimer = null;
    }
  }

  function clearSettingsCloseTimer() {
    if (settingsCloseTimer != null) {
      clearTimeout(settingsCloseTimer);
      settingsCloseTimer = null;
    }
  }

  function clearCommentsCloseTimer() {
    if (commentsCloseTimer != null) {
      clearTimeout(commentsCloseTimer);
      commentsCloseTimer = null;
    }
  }

  function finishScheduleClose() {
    if (!scheduleActive) scheduleVisible = false;
    clearScheduleCloseTimer();
    if (openSettingsAfterScheduleClose) {
      openSettingsAfterScheduleClose = false;
      actuallyOpenSettings();
      return;
    }
    const pendingId = openProfileAfterScheduleClose;
    if (pendingId != null) {
      openProfileAfterScheduleClose = null;
      actuallyOpenProfile(pendingId);
    }
  }

  function finishProfileClose() {
    if (!profileActive) {
      profileVisible = false;
      panelUserId = null;
      profilePanelUserId.set(null);
      resetProfilePanelHistory();
    }
    clearProfileCloseTimer();
    if (openSettingsAfterProfileClose) {
      openSettingsAfterProfileClose = false;
      actuallyOpenSettings();
      return;
    }
    if (openScheduleAfterProfileClose) {
      openScheduleAfterProfileClose = false;
      actuallyOpenSchedule();
    }
  }

  function finishSettingsClose() {
    if (!settingsActive) settingsVisible = false;
    clearSettingsCloseTimer();
    if (openScheduleAfterSettingsClose) {
      openScheduleAfterSettingsClose = false;
      actuallyOpenSchedule();
      return;
    }
    const pendingId = openProfileAfterSettingsClose;
    if (pendingId != null) {
      openProfileAfterSettingsClose = null;
      actuallyOpenProfile(pendingId);
    }
  }

  function finishCommentsClose() {
    if (!commentsActive) commentsVisible = false;
    clearCommentsCloseTimer();
  }

  function actuallyOpenComments() {
    if (!commentsTarget) return;
    clearCommentsCloseTimer();
    if (commentsVisible && commentsActive) return;
    commentsVisible = true;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        commentsActive = true;
      });
    });
  }

  function openComments() {
    if (!commentsTarget || commentsActive) return;
    // Комментарии живут в той же правой колонке, что расписание/профиль/настройки:
    // остальные панели убираем сразу, без обратной анимации.
    if (settingsVisible) closeSettings(true);
    if (profileVisible) closeProfile(true);
    if (scheduleVisible) closeSchedule(true);
    actuallyOpenComments();
  }

  function closeComments(immediate = false) {
    if (!commentsVisible) return;
    commentsActive = false;
    // Панель открывает и другая панель (только что), поэтому стор держим в согласии:
    // иначе эффект `$commentsPanelOpen` тут же откроет её снова.
    if (get(commentsPanelOpen)) commentsPanelOpen.set(false);
    clearCommentsCloseTimer();
    if (immediate) {
      commentsVisible = false;
      return;
    }
    commentsCloseTimer = setTimeout(finishCommentsClose, SCHEDULE_ANIM_MS + 50);
  }

  function actuallyOpenSchedule() {
    if (scheduleVisible && scheduleActive) return;
    clearScheduleCloseTimer();
    scheduleVisible = true;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        scheduleActive = true;
      });
    });
  }

  /** Команды из меню трея. Аккаунты меняются тем же путём, что в панели профиля. */
  async function runTrayAction(action: string, profileId?: number) {
    if (action === 'search') return openSearch();
    if (action === 'schedule') return openSchedule();
    if (action === 'login') return openLoginPrompt();
    if (action === 'history') {
      if (requireAuth()) navigate('/bookmarks?tab=history');
      return;
    }
    if (action === 'notifications') {
      if (requireAuth()) openNotificationsModal();
      return;
    }
    if (action === 'switchAccount') {
      const id = Number(profileId);
      if (!(id > 0)) return;
      try {
        const res = await window.anixApi?.auth?.switchAccount?.(id);
        if (!res?.success) throw new Error('switch failed');
        if (!res.alreadyActive) await applyAccountSessionChange();
      } catch {
        showToast('Не удалось переключить аккаунт', 'err');
      }
      return;
    }
    if (action === 'logout') {
      if (!confirm('Выйти из аккаунта и убрать его из списка быстрой смены?')) return;
      try {
        await window.anixApi?.auth?.logout?.();
        await applyAccountSessionChange();
      } catch {
        showToast('Не удалось выйти', 'err');
      }
    }
  }

  function openSchedule() {
    openSettingsAfterProfileClose = false;
    openSettingsAfterScheduleClose = false;
    openProfileAfterSettingsClose = null;
    closeComments(true);
    if (settingsVisible) {
      openScheduleAfterSettingsClose = true;
      closeSettings(false);
      return;
    }
    if (profileVisible) {
      // Сначала анимация закрытия профиля, потом расписание
      openScheduleAfterProfileClose = true;
      openProfileAfterScheduleClose = null;
      closeProfile(false);
      return;
    }
    actuallyOpenSchedule();
  }

  function closeSchedule(immediate = false) {
    if (!scheduleVisible) return;
    scheduleActive = false;
    clearScheduleCloseTimer();
    if (immediate) {
      scheduleVisible = false;
      const pendingId = openProfileAfterScheduleClose;
      if (pendingId != null) {
        openProfileAfterScheduleClose = null;
        actuallyOpenProfile(pendingId);
      }
      return;
    }
    scheduleCloseTimer = setTimeout(finishScheduleClose, SCHEDULE_ANIM_MS + 50);
  }

  function actuallyOpenProfile(userId: number) {
    clearProfileCloseTimer();
    panelUserId = userId;
    profilePanelUserId.set(userId);
    profilePanelOpen.set(true);
    if (profileVisible && profileActive) return;
    profileVisible = true;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        profileActive = true;
      });
    });
  }

  function openProfile(userId: number) {
    openScheduleAfterProfileClose = false;
    openSettingsAfterProfileClose = false;
    openSettingsAfterScheduleClose = false;
    openScheduleAfterSettingsClose = false;
    closeComments(true);
    if (settingsVisible) {
      openProfileAfterSettingsClose = userId;
      closeSettings(false);
      return;
    }
    if (scheduleVisible) {
      // Сначала анимация закрытия расписания, потом профиль
      openProfileAfterScheduleClose = userId;
      closeSchedule(false);
      return;
    }
    actuallyOpenProfile(userId);
  }

  function closeProfile(immediate = false) {
    if (!profileVisible) {
      if (immediate) openScheduleAfterProfileClose = false;
      return;
    }
    profileActive = false;
    profilePanelOpen.set(false);
    clearProfileCloseTimer();
    if (immediate) {
      profileVisible = false;
      panelUserId = null;
      profilePanelUserId.set(null);
      resetProfilePanelHistory();
      if (openScheduleAfterProfileClose) {
        openScheduleAfterProfileClose = false;
        actuallyOpenSchedule();
      }
      return;
    }
    profileCloseTimer = setTimeout(finishProfileClose, SCHEDULE_ANIM_MS + 50);
  }

  function actuallyOpenSettings() {
    clearSettingsCloseTimer();
    settingsModalOpen.set(true);
    if (settingsVisible && settingsActive) return;
    settingsVisible = true;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        settingsActive = true;
      });
    });
  }

  function openSettings() {
    openScheduleAfterProfileClose = false;
    openProfileAfterScheduleClose = null;
    openScheduleAfterSettingsClose = false;
    openProfileAfterSettingsClose = null;
    closeComments(true);
    if (settingsVisible && settingsActive) return;
    if (profileVisible) {
      openSettingsAfterProfileClose = true;
      openSettingsAfterScheduleClose = false;
      closeProfile(false);
      return;
    }
    if (scheduleVisible) {
      openSettingsAfterScheduleClose = true;
      openSettingsAfterProfileClose = false;
      closeSchedule(false);
      return;
    }
    actuallyOpenSettings();
  }

  function closeSettings(immediate = false) {
    if ($settingsBossFightLock) return;
    if (!settingsVisible) return;
    if (!settingsActive && !immediate) return;
    settingsActive = false;
    settingsModalOpen.set(false);
    clearSettingsCloseTimer();
    if (immediate) {
      settingsVisible = false;
      const pendingSchedule = openScheduleAfterSettingsClose;
      const pendingProfile = openProfileAfterSettingsClose;
      openScheduleAfterSettingsClose = false;
      openProfileAfterSettingsClose = null;
      if (pendingSchedule) actuallyOpenSchedule();
      else if (pendingProfile != null) actuallyOpenProfile(pendingProfile);
      return;
    }
    settingsCloseTimer = setTimeout(finishSettingsClose, SCHEDULE_ANIM_MS + 50);
  }

  function toggleSchedule() {
    if (scheduleVisible && scheduleActive) closeSchedule();
    else openSchedule();
  }

  function onScheduleTransitionEnd(e: TransitionEvent) {
    if (e.target !== e.currentTarget) return;
    if (e.propertyName !== 'width') return;
    if (!scheduleActive) finishScheduleClose();
  }

  function onProfileTransitionEnd(e: TransitionEvent) {
    if (e.target !== e.currentTarget) return;
    if (e.propertyName !== 'width') return;
    if (!profileActive) finishProfileClose();
  }

  function onSettingsTransitionEnd(e: TransitionEvent) {
    if (e.target !== e.currentTarget) return;
    if (e.propertyName !== 'width') return;
    if (!settingsActive) finishSettingsClose();
  }

  const isChatPage = $derived(/^\/announcement\/[^/]+\/chat$/.test(currentPath ?? ''));
  const isFeedPage = $derived((currentPath ?? '') === '/feed');
  const pageExtraClass = $derived(
    [isChatPage ? 'page--chat' : '', isFeedPage ? 'page--feed' : '']
      .filter(Boolean)
      .join(' ') || undefined,
  );
  const mediaPreviewOpen = $derived($feedMediaLightbox != null);

  $effect(() => {
    if (currentPath === '/schedule') {
      openSchedule();
      navigate('/overview');
    }
  });

  $effect(() => {
    if ($settingsModalOpen) openSettings();
    else if (settingsVisible && settingsActive) closeSettings();
  });

  // Панель комментариев открывается стором (страница тайтла, «Показать всё», прямой адрес).
  $effect(() => {
    if ($commentsPanelOpen && commentsTarget) openComments();
    else if (commentsVisible && commentsActive) closeComments();
  });

  onMount(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Профиль закрывается только крестиком или расписанием — Esc только для расписания
      if (e.key === 'Escape' && mediaPreviewOpen) return;
      if (e.key === 'Escape' && settingsVisible && settingsActive) {
        if ($settingsBossFightLock) {
          e.preventDefault();
          return;
        }
        closeSettings();
      }
      if (e.key === 'Escape' && scheduleVisible && scheduleActive) closeSchedule();
      if (e.key === 'Escape' && commentsVisible && commentsActive) closeCommentsPanel();
    };
    window.addEventListener('keydown', onKeyDown);

    const onProfilePanelOpen = (e: Event) => {
      const id = Number((e as CustomEvent<{ userId?: number }>).detail?.userId ?? 0);
      if (id > 0) openProfile(id);
    };
    const onProfilePanelClose = () => closeProfile();
    window.addEventListener('anix:profilePanelOpen', onProfilePanelOpen);
    window.addEventListener('anix:profilePanelClose', onProfilePanelClose);

    // macOS: «Настройки…» из меню приложения — только открывает, повторное нажатие не закрывает
    const onMenuOpenSettings = () => {
      if (!$settingsModalOpen) openSettingsModal();
    };
    window.addEventListener('app:openSettings', onMenuOpenSettings);

    // Меню «Переход» на macOS и меню трея: разделы те же, что в боковой панели, плюс команды трея
    const onMenuNavigate = (e: Event) => {
      const detail = (e as CustomEvent<{ action?: string; id?: string; profileId?: number }>).detail;
      if (detail?.action === 'back') return goBack();
      if (detail?.action === 'forward') return goForward();
      if (detail?.action) return void runTrayAction(detail.action, detail.profileId);
      const item = SIDEBAR_NAV_ITEMS.find((i) => i.id === detail?.id);
      if (!item) return;
      if (item.href === '/bookmarks' && !requireAuth()) return;
      navigateSidebarTab(item.href);
    };
    window.addEventListener('app:menuNavigate', onMenuNavigate);
    if (isMac) {
      window.electron?.setAppMenuNav?.(SIDEBAR_NAV_ITEMS.map(({ id, label }) => ({ id, label })));
    }
    window.dispatchEvent(new CustomEvent('app:menuReady'));

    // Трей: история просмотров, аккаунты и непрочитанные — меню пересобирает main-процесс
    const syncTray = (history: boolean) => window.electron?.syncTray?.({ history });
    syncTray(true);
    const stopTrayUnread = notificationUnreadCount.subscribe((n) => {
      window.electron?.syncTray?.({ unreadNotifications: n });
    });
    const onTrayAuthChanged = () => syncTray(true);
    const onTrayBookmarksChanged = (e: Event) => {
      const kind = (e as CustomEvent<{ kind?: string }>).detail?.kind;
      if (kind === 'history') syncTray(true);
    };
    window.addEventListener('anix:authChanged', onTrayAuthChanged);
    window.addEventListener('anix:bookmarksChanged', onTrayBookmarksChanged);

    bindSearchHotkeys();

    function loadSelfProfile() {
      if (!window.anixApi) return;
      void loadSelfProfileGlobal();
    }

    loadSelfProfile();
    const onAuthChanged = () => loadSelfProfile();
    window.addEventListener('anix:authChanged', onAuthChanged);

    return () => {
      stopTrayUnread();
      window.removeEventListener('anix:authChanged', onTrayAuthChanged);
      window.removeEventListener('anix:bookmarksChanged', onTrayBookmarksChanged);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('app:openSettings', onMenuOpenSettings);
      window.removeEventListener('app:menuNavigate', onMenuNavigate);
      window.removeEventListener('anix:profilePanelOpen', onProfilePanelOpen);
      window.removeEventListener('anix:profilePanelClose', onProfilePanelClose);
      window.removeEventListener('anix:authChanged', onAuthChanged);
    };
  });

  async function onProfileClick(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (!requireAuth()) return;
    const selfId = Number((window as { __anixProfile?: { id?: number } }).__anixProfile?.id ?? 0)
      || Number(await ensureProfileId() ?? 0);
    if (selfId) toggleProfilePanel(selfId);
  }
</script>

{#snippet sidebarChrome(_side: 'left' | 'right')}
  <div class="sidebar__bottom"></div>
{/snippet}

<div class="layout">
  <TitleBar
    onSchedule={toggleSchedule}
    scheduleOpen={scheduleActive}
    onNotifications={() => {
      if (!requireAuth()) return;
      toggleNotificationsModal();
    }}
    onSettings={() => openSettingsModal()}
    settingsOpen={settingsActive}
    onProfile={onProfileClick}
    {onConnectionRetry}
  />

  <LobbyNowWatching />

  <div class="layout__body">
    {#if showLeftSidebar || draggingNavigation}
      <div class="sidebar-column">
        <SidebarNavigation side="left" bind:dragging={draggingNavigation}>
          <SidebarNavRail
            entries={leftNavEntries}
            {currentPath}
            side="left"
            onNavigate={closeSchedule}
          />
          {#if pinsPlacement === 'left'}
            <SidebarPins currentPath={currentPath} side="left" />
          {/if}
          {#if navChromeSide === 'left'}
            {@render sidebarChrome('left')}
          {/if}
        </SidebarNavigation>
      </div>
    {/if}

    <main class="layout__main">
      <div class="content-panel" class:content-panel--with-right={showRightSidebar}
        class:content-panel--without-left={!showLeftSidebar && !draggingNavigation}>
        <div class="content-panel__body">
          <Page scrollId="content" extraClass={pageExtraClass} noPadding={isFeedPage}>
            {@render children?.()}
          </Page>
        </div>
      </div>
    </main>

    {#if showRightSidebar || draggingNavigation}
      <div class="sidebar-column sidebar-column--right">
        <SidebarNavigation side="right" bind:dragging={draggingNavigation}>
          <SidebarNavRail
            entries={rightNavEntries}
            {currentPath}
            side="right"
            onNavigate={closeSchedule}
          />
          {#if pinsPlacement === 'right'}
            <SidebarPins currentPath={currentPath} side="right" />
          {:else if navChromeSide !== 'right'}
            <div class="sidebar__spacer" aria-hidden="true"></div>
          {/if}
          {#if navChromeSide === 'right'}
            {@render sidebarChrome('right')}
          {/if}
        </SidebarNavigation>
      </div>
    {/if}
  </div>

  {#if scheduleVisible || (profileVisible && panelUserId) || settingsVisible || (commentsVisible && commentsTarget)}
    <button
      type="button"
      class="schedule-panel-backdrop"
      class:schedule-panel-backdrop--open={scheduleActive || profileActive || settingsActive || commentsActive}
      class:schedule-panel-backdrop--locked={$settingsBossFightLock && settingsActive}
      aria-label="Закрыть панель"
      onclick={() => {
        if ($settingsBossFightLock && settingsActive) return;
        if (scheduleActive) closeSchedule();
        else if (profileActive) closeProfile();
        else if (settingsActive) closeSettings();
        else if (commentsActive) closeCommentsPanel();
      }}
    ></button>
  {/if}

  {#if scheduleVisible}
    <aside
      class="schedule-panel-wrap"
      class:schedule-panel-wrap--open={scheduleActive}
      aria-label="Расписание"
      aria-hidden={!scheduleActive}
      ontransitionend={onScheduleTransitionEnd}
    >
      <div class="schedule-panel-shell" style={`width: ${schedulePanelWidthPx}px`}>
        <div class="schedule-panel-shell__body">
          <SidebarSchedulePanel onClose={() => closeSchedule()} />
        </div>
        <SidebarPanelResizeHandle
          widthPx={schedulePanelWidthPx}
          label="Ширина расписания"
          onWidthChange={(w) => {
            schedulePanelWidthPx = w;
          }}
          onWidthCommit={(w) => {
            schedulePanelWidthPx = setSchedulePanelWidthPx(w);
          }}
        />
      </div>
    </aside>
  {:else if profileVisible && panelUserId}
    <aside
      class="schedule-panel-wrap schedule-panel-wrap--profile"
      class:schedule-panel-wrap--open={profileActive}
      aria-label="Профиль"
      aria-hidden={!profileActive}
      ontransitionend={onProfileTransitionEnd}
    >
      <div class="schedule-panel-shell schedule-panel-shell--profile" style={`width: ${profilePanelWidthPx}px`}>
        <div class="schedule-panel-shell__body">
          <SidebarProfilePanel userId={panelUserId} onClose={() => closeProfile()} />
        </div>
        <SidebarPanelResizeHandle
          widthPx={profilePanelWidthPx}
          label="Ширина профиля"
          onWidthChange={(w) => {
            profilePanelWidthPx = w;
          }}
          onWidthCommit={(w) => {
            profilePanelWidthPx = setProfilePanelWidthPx(w);
          }}
        />
      </div>
    </aside>
  {:else if settingsVisible}
    <aside
      class="schedule-panel-wrap schedule-panel-wrap--profile"
      class:schedule-panel-wrap--open={settingsActive}
      aria-label="Настройки"
      aria-hidden={!settingsActive}
      ontransitionend={onSettingsTransitionEnd}
    >
      <div class="schedule-panel-shell schedule-panel-shell--profile" style={`width: ${settingsPanelWidthPx}px`}>
        <div class="schedule-panel-shell__body">
          <SettingsModal onClose={() => closeSettings()} />
        </div>
        <SidebarPanelResizeHandle
          widthPx={settingsPanelWidthPx}
          label="Ширина настроек"
          onWidthChange={(w) => {
            settingsPanelWidthPx = w;
          }}
          onWidthCommit={(w) => {
            settingsPanelWidthPx = setSettingsPanelWidthPx(w);
          }}
        />
      </div>
    </aside>
  {:else if commentsVisible && commentsTarget}
    <aside
      class="schedule-panel-wrap schedule-panel-wrap--comments"
      class:schedule-panel-wrap--open={commentsActive}
      aria-label="Комментарии"
      aria-hidden={!commentsActive}
    >
      <div class="schedule-panel-shell schedule-panel-shell--comments" style={`width: ${commentsPanelWidthPx}px`}>
        <div class="schedule-panel-shell__body">
          {#key `${commentsTarget.kind}-${commentsTarget.id}-${commentsTarget.replyId ?? 0}`}
            <CommentsPanel target={commentsTarget} />
          {/key}
        </div>
        <SidebarPanelResizeHandle
          widthPx={commentsPanelWidthPx}
          label="Ширина комментариев"
          onWidthChange={(w) => {
            commentsPanelWidthPx = w;
          }}
          onWidthCommit={(w) => {
            commentsPanelWidthPx = setCommentsPanelWidthPx(w);
          }}
        />
      </div>
    </aside>
  {/if}

  <UiV2MediaLightbox />
</div>
