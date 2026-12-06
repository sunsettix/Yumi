<script lang="ts">
  import { onMount } from 'svelte';
  import { resolveCdnAssetUrl } from '../utils/posterUrl';
  import { iconArrowLeft, iconArrowRight, iconRefreshCw, iconBell, iconUser, iconSettings, iconDownload, iconFolder, iconLogOut } from './icons';
  import { checkForUpdate, type UpdateInfo } from '../services/update-checker';
  import type { AppUpdateProgress } from '../types/electron';
  import { isMac } from '../utils/platform';
  import { isAuthenticated, openLoginPrompt, requireAuth } from '../stores/auth';
  import { goBack, goForward, navigate, navigateSidebarTab, refreshCurrentPage } from '../stores/navigation';
  import { notificationUnreadCount, refreshNotificationUnreadCount } from '../stores/notifications';
  import {
    startDeviceNotificationPolling,
    startBadgeAchievementPolling,
    resetDeviceNotificationBaseline,
    loadDeviceNotificationSettings,
  } from '../stores/device-notifications';
  import { startNotificationSoundListener } from '../utils/notification-sound';
  import ConnectionBanner from './ConnectionBanner.svelte';
  import TitleBarSearchIsland from './TitleBarSearchIsland.svelte';
  import KzIconButton from './kz/KzIconButton.svelte';
  import KzMenu, { type KzMenuItem } from './kz/KzMenu.svelte';
  import { TOP_NAV, activeNavId } from '../lib/kinozal/nav';
  import { activeDownloadsCount, downloadsOverallProgress } from '../stores/downloads';
  import { logoutWithConfirm } from '../services/session';
  import AccountBanBadge from './AccountBanBadge.svelte';
  import { refreshAccountBan, resetAccountBan } from '../stores/account-ban';

  const hasWindowApi = typeof (window as any).electron?.window !== 'undefined';

  interface Props {
    /** Текущий маршрут — какой пункт меню подсветить */
    currentPath?: string;
    /** Стекло под панелью (страница прокручена) */
    solid?: boolean;
    onNotifications?: () => void;
    onSettings?: () => void;
    onProfile?: (event: MouseEvent) => void;
    onConnectionRetry?: () => void | Promise<void>;
  }

  let {
    currentPath = '/',
    solid = false,
    onNotifications,
    onSettings,
    onProfile,
    onConnectionRetry,
  }: Props = $props();

  const activeNav = $derived(activeNavId(currentPath));

  let menuOpen = $state(false);
  let avatarEl = $state<HTMLButtonElement | null>(null);

  function openSection(href: string) {
    if (href === '/bookmarks' && !requireAuth()) return;
    navigateSidebarTab(href);
  }

  const menuItems = $derived<KzMenuItem[]>(
    $isAuthenticated
      ? [
          { id: 'profile', label: 'Профиль', icon: iconUser(18), onSelect: () => onProfile?.(new MouseEvent('click')) },
          { id: 'collections', label: 'Коллекции', icon: iconFolder(18), onSelect: () => navigate('/collections') },
          { id: 'downloads', label: 'Загрузки', icon: iconDownload(18), onSelect: () => navigate('/downloads') },
          { id: 'settings', label: 'Настройки', icon: iconSettings(18), onSelect: () => onSettings?.() },
          {
            id: 'logout',
            label: 'Выйти',
            icon: iconLogOut(18),
            danger: true,
            onSelect: () => void logoutWithConfirm((window as { __anixProfile?: { login?: string } }).__anixProfile?.login),
          },
        ]
      : [
          { id: 'login', label: 'Войти', icon: iconUser(18), onSelect: () => openLoginPrompt() },
          { id: 'downloads', label: 'Загрузки', icon: iconDownload(18), onSelect: () => navigate('/downloads') },
          { id: 'settings', label: 'Настройки', icon: iconSettings(18), onSelect: () => onSettings?.() },
        ],
  );

  let updateInfo: UpdateInfo | null = $state(null);
  let updateDownloading = $state(false);
  let updatePct = $state(0);
  let updateState: 'idle' | 'downloading' | 'ready' | 'error' | 'installing' | 'install-error' = $state('idle');
  let installType: string | null = $state(null);
  let avatarUrl: string | null = $state(null);
  let hasUnreadNotifications = $state(false);
  let appVersion = $state('');
  let minimizeToTray = $state(false);
  let isMaximized = $state(false);

  function syncAvatarFromGlobalProfile() {
    const profile = (window as any).__anixProfile;
    avatarUrl = profile?.avatar ? resolveCdnAssetUrl(profile.avatar) : null;
  }

  async function loadAppVersion() {
    try {
      const versions = await window.electron?.getVersions?.();
      const v = versions?.app || (await window.electron?.getAppVersion?.());
      if (v) appVersion = String(v).replace(/^v/i, '');
    } catch {
      // ignore
    }
  }

  async function loadWindowBehavior() {
    try {
      const settings = await window.electron?.getSettings?.();
      minimizeToTray = settings?.minimizeToTray === true;
    } catch {
      // ignore
    }
  }

  async function loadWindowState() {
    try {
      isMaximized = (await window.electron?.window?.isMaximized?.()) === true;
    } catch {
      // ignore
    }
  }

  async function loadUpdateInfo() {
    const currentVersion =
      (await window.electron?.getVersions?.().then((v: any) => v?.app).catch(() => undefined))
      ?? (await window.electron?.getAppVersion?.().catch(() => undefined));
    if (!currentVersion) return;
    const info = await checkForUpdate(String(currentVersion)).catch(() => null);
    if (info) updateInfo = info;
  }

  /** Человекочитаемая подпись кнопки установки для текущего типа пакета. */
  function installLabel(): string {
    if (installType === 'appimage') return 'Установить и перезапустить';
    if (installType === 'pacman')   return 'Установить (Arch)';
    if (installType === 'flatpak')  return 'Обновить (Flatpak)';
    return 'Установить';
  }

  /** Подсказка в тултипе кнопки "готово к установке". */
  function installTooltip(): string {
    if (installType === 'appimage') return 'Файл скачан — приложение заменится и перезапустится';
    if (installType === 'pacman')   return 'Откроется окно pkexec (ввод пароля root)';
    if (installType === 'flatpak')  return 'Запустится flatpak update';
    if (isMac) return 'Откроется образ .dmg — перетащите Yumi в «Программы»';
    return 'Откроется установщик пакета';
  }

  onMount(() => {
    syncAvatarFromGlobalProfile();
    void refreshAccountBan();
    void loadAppVersion();
    void loadWindowBehavior();
    void loadWindowState();

    const stopMaximizedChanges = window.electron?.window?.onMaximizedChanged?.((value) => {
      isMaximized = value;
    });

    const onMinimizeToTrayChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ minimizeToTray?: boolean }>).detail;
      if (typeof detail?.minimizeToTray === 'boolean') minimizeToTray = detail.minimizeToTray;
    };
    window.addEventListener('anix:minimizeToTrayChanged', onMinimizeToTrayChanged);

    // Получаем тип установки для правильных подписей кнопки
    window.electron?.getLinuxInstallType?.().then((t) => {
      if (t) installType = t;
    }).catch(() => {});

    // Check for app updates
    void loadUpdateInfo();

    // App update progress listener
    const onProgress = (ev: Event) => {
      const data = (ev as CustomEvent<AppUpdateProgress>).detail;
      // Синхронизируем тип установки из прогресс-события (если ещё не получен)
      if (data.installType && !installType) installType = data.installType;
      if (data.state === 'downloading') {
        updatePct = data.total > 0 ? Math.round((data.received / data.total) * 100) : data.percent || 0;
        updateState = 'downloading';
      } else if (data.state === 'ready') {
        updateState = 'ready';
        updatePct = 100;
        // Не устанавливаем автоматически — пользователь должен явно нажать кнопку.
      } else if (data.state === 'error') {
        updateState = 'error';
        updateDownloading = false;
      } else if (data.state === 'installing') {
        // Ждём ввода пароля пользователем — показываем индикатор
        updateState = 'installing';
      } else if (data.state === 'install-error') {
        // Пользователь отменил или установка упала — возвращаемся в ready
        updateState = 'ready';
        updateDownloading = false;
      }
    };
    window.addEventListener('app-update-progress', onProgress);
    const onProfileUpdated = () => {
      syncAvatarFromGlobalProfile();
      void refreshAccountBan(true);
    };
    window.addEventListener('anix:profileUpdated', onProfileUpdated);

    const unsubUnread = notificationUnreadCount.subscribe((n) => {
      hasUnreadNotifications = n > 0;
    });
    const unsubAuth = isAuthenticated.subscribe((ok) => {
      if (ok) {
        void refreshNotificationUnreadCount();
      } else {
        notificationUnreadCount.set(0);
        resetDeviceNotificationBaseline();
        avatarUrl = null;
        resetAccountBan();
      }
    });
    void refreshNotificationUnreadCount();
    void loadDeviceNotificationSettings();
    const unreadPoll = setInterval(() => {
      void refreshNotificationUnreadCount();
    }, 60_000);

    // Уведомления устройства: опрашиваем новые и показываем тост/баннер.
    // Poll — запасной канал, если FCM topic ещё не подписан; при активном FCM тосты идут пушем.
    const stopDevicePolling = startDeviceNotificationPolling(45_000);
    // Значки: на Android только FCM; на ПК дополнительно смотрим каталог badges.
    const stopBadgePolling = startBadgeAchievementPolling(60_000);
    const stopSound = startNotificationSoundListener();

    return () => {
      window.removeEventListener('app-update-progress', onProgress);
      window.removeEventListener('anix:profileUpdated', onProfileUpdated);
      window.removeEventListener('anix:minimizeToTrayChanged', onMinimizeToTrayChanged);
      stopMaximizedChanges?.();
      unsubUnread();
      unsubAuth();
      clearInterval(unreadPoll);
      stopDevicePolling();
      stopBadgePolling();
      stopSound();
    };
  });

  function handleStartUpdate() {
    if (updateState === 'ready') {
      // Download done — now install
      (window.electron as any)?.installUpdate?.();
      return;
    }
    if (updateDownloading || !updateInfo) return;
    updateDownloading = true;
    updateState = 'downloading';
    updatePct = 0;
    (window.electron as any)?.startUpdateDownload?.().catch(() => {
      updateDownloading = false;
      updateState = 'error';
    });
  }

  let isRefreshing = $state(false);

  function handleRefresh() {
    if (isRefreshing) return;
    isRefreshing = true;
    refreshCurrentPage();
    window.setTimeout(() => { isRefreshing = false; }, 700);
  }

  function handleRefreshShortcut(event: KeyboardEvent) {
    if (event.key !== 'F5' || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    void handleRefresh();
  }

  onMount(() => {
    window.addEventListener('keydown', handleRefreshShortcut, true);
    return () => window.removeEventListener('keydown', handleRefreshShortcut, true);
  });

  function handleBack() { goBack(); }
  function handleForward() { goForward(); }
  function handleMinimize() { (window as any).electron?.window?.minimize(); }
  function handleMaximize() { (window as any).electron?.window?.maximize(); }
  function handleClose() { (window as any).electron?.window?.close(); }

</script>

<header
  class="kz-topbar"
  class:kz-topbar--solid={solid}
  class:kz-topbar--with-controls={hasWindowApi}
>
  <div class="kz-topbar__left">
    <a
      class="kz-topbar__brand"
      href="/"
      title={appVersion ? `Yumi v${appVersion}` : 'Yumi'}
      aria-label="Yumi — на главную"
      onclick={(e) => {
        e.preventDefault();
        openSection('/');
      }}
    >
      <img src="logo/yumi-mark.svg" alt="" class="kz-topbar__mark" width="28" height="28" />
      <span class="kz-topbar__word">Yumi<i aria-hidden="true"></i></span>
    </a>
    <div class="kz-topbar__hist">
      <button type="button" class="kz-topbar__hist-btn" aria-label="Назад" title="Назад" onclick={handleBack}>
        {@html iconArrowLeft(16)}
      </button>
      <button type="button" class="kz-topbar__hist-btn" aria-label="Вперёд" title="Вперёд" onclick={handleForward}>
        {@html iconArrowRight(16)}
      </button>
    </div>
  </div>

  <nav class="kz-topbar__nav" aria-label="Разделы">
    {#each TOP_NAV as item (item.id)}
      <a
        class="kz-topbar__link"
        class:kz-topbar__link--on={activeNav === item.id}
        href={item.href}
        aria-current={activeNav === item.id ? 'page' : undefined}
        onclick={(e) => {
          e.preventDefault();
          openSection(item.href);
        }}
      >{item.label}</a>
    {/each}
  </nav>

  <div class="kz-topbar__right">
    <div class="kz-topbar__search">
      <TitleBarSearchIsland />
    </div>

    <ConnectionBanner onRetry={onConnectionRetry} />

    {#if updateInfo}
      {#if updateState === 'downloading' || updateState === 'installing'}
        <span
          class="kz-topbar__update kz-topbar__update--busy"
          role="status"
          aria-label={updateState === 'installing' ? 'Установка обновления…' : `Загрузка обновления ${updatePct}%`}
          title={updateState === 'installing' ? 'Введите пароль в диалоге авторизации' : undefined}
        >
          <i class="kz-topbar__update-fill" style="width: {updateState === 'installing' ? 100 : updatePct}%"></i>
          {@html iconDownload(14)}
          <span>{updateState === 'installing' ? 'Установка…' : `${updatePct}%`}</span>
        </span>
      {:else if updateState === 'ready'}
        <button
          type="button"
          class="kz-topbar__update kz-topbar__update--ready"
          title={installTooltip()}
          onclick={handleStartUpdate}
        >
          {@html iconDownload(14)}
          <span>{installLabel()}</span>
        </button>
      {:else}
        <KzIconButton
          icon={iconRefreshCw(20)}
          label={updateState === 'error'
            ? 'Ошибка загрузки обновления. Нажмите, чтобы повторить'
            : `Доступна версия ${updateInfo.version}. Нажмите, чтобы скачать`}
          dot
          onclick={handleStartUpdate}
        />
      {/if}
    {/if}

    {#if $activeDownloadsCount > 0}
      <button
        type="button"
        class="kz-topbar__dl"
        style="--kz-dl-p: {$downloadsOverallProgress}"
        aria-label="Загрузки: {$activeDownloadsCount}, {$downloadsOverallProgress}%"
        title="Загрузки: {$activeDownloadsCount} · {$downloadsOverallProgress}%"
        onclick={() => navigate('/downloads')}
      >
        <span class="kz-topbar__dl-ring" aria-hidden="true"></span>
        <span class="kz-topbar__dl-icon" aria-hidden="true">{@html iconDownload(18)}</span>
      </button>
    {/if}

    {#if $isAuthenticated}
      <KzIconButton
        icon={iconBell(20)}
        label={hasUnreadNotifications ? 'Уведомления (есть новые)' : 'Уведомления'}
        dot={hasUnreadNotifications}
        onclick={onNotifications}
      />
    {/if}

    <button
      type="button"
      class="kz-topbar__avatar"
      bind:this={avatarEl}
      aria-label="Меню профиля"
      aria-haspopup="menu"
      aria-expanded={menuOpen}
      onclick={() => (menuOpen = !menuOpen)}
    >
      <span
        class="kz-topbar__avatar-face"
        class:kz-topbar__avatar-face--image={!!avatarUrl}
        style={avatarUrl ? `background-image: url(${avatarUrl})` : ''}
      >
        {#if !avatarUrl}{@html iconUser(18)}{/if}
      </span>
      <AccountBanBadge size={14} />
    </button>
    <KzMenu bind:open={menuOpen} anchor={avatarEl} items={menuItems} label="Меню профиля" />
  </div>

  {#if hasWindowApi}
    <div class="titlebar__controls kz-topbar__controls">
      <button
        type="button"
        class="titlebar__btn titlebar__btn--min"
        aria-label="Свернуть"
        title="Свернуть"
        onclick={handleMinimize}
      ></button>
      <button
        type="button"
        class="titlebar__btn titlebar__btn--max"
        class:titlebar__btn--max-restore={isMaximized}
        aria-label={isMaximized ? 'Восстановить' : 'Развернуть'}
        title={isMaximized ? 'Восстановить' : 'Развернуть'}
        onclick={handleMaximize}
      ></button>
      <button
        type="button"
        class="titlebar__btn titlebar__btn--close"
        aria-label={minimizeToTray ? 'Свернуть в трей' : 'Закрыть'}
        title={minimizeToTray ? 'Свернуть в трей' : 'Закрыть'}
        onclick={handleClose}
      ></button>
    </div>
  {/if}
</header>

<style>
  .kz-topbar {
    position: absolute;
    top: 0;
    right: 0;
    left: 0;
    z-index: 60;
    display: flex;
    align-items: center;
    gap: clamp(16px, 3vw, 44px);
    height: var(--kz-topbar-h);
    padding: 0 var(--kz-gutter);
    color: var(--kz-text);
    font-family: var(--kz-font);
    -webkit-app-region: drag;
    transition:
      background-color var(--kz-dur) var(--kz-ease),
      box-shadow var(--kz-dur) var(--kz-ease);
  }

  /* Над героем: мягкая тень сверху, чтобы меню читалось на светлом кадре */
  .kz-topbar::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    background: linear-gradient(180deg, rgb(6 6 8 / 0.6), transparent);
    pointer-events: none;
    transition: opacity var(--kz-dur) var(--kz-ease);
  }

  .kz-topbar--solid {
    background: rgb(6 6 8 / 0.72);
    box-shadow: inset 0 -1px 0 var(--kz-border);
    backdrop-filter: blur(var(--kz-blur)) saturate(1.3);
  }

  .kz-topbar--solid::before {
    opacity: 0;
  }

  .kz-topbar--with-controls {
    padding-right: calc(138px + 16px);
  }

  .kz-topbar__left {
    display: flex;
    flex: none;
    align-items: center;
    gap: 14px;
  }

  .kz-topbar__brand {
    display: flex;
    align-items: center;
    gap: 10px;
    color: var(--kz-text);
    text-decoration: none;
    -webkit-app-region: no-drag;
  }

  .kz-topbar__brand:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: 4px;
    border-radius: 8px;
  }

  .kz-topbar__mark {
    display: block;
    width: 28px;
    height: 28px;
    border-radius: 8px;
  }

  .kz-topbar__word {
    display: inline-flex;
    align-items: baseline;
    font-size: 22px;
    font-weight: 900;
    letter-spacing: -0.04em;
  }

  .kz-topbar__word i {
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-left: 3px;
    border-radius: 50%;
    background: var(--kz-accent);
    box-shadow: 0 0 12px var(--kz-accent);
  }

  .kz-topbar__hist {
    display: flex;
    gap: 2px;
    -webkit-app-region: no-drag;
  }

  .kz-topbar__hist-btn {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--kz-text-3);
    cursor: pointer;
    transition:
      background-color var(--kz-dur-fast) var(--kz-ease),
      color var(--kz-dur-fast) var(--kz-ease);
  }

  .kz-topbar__hist-btn:hover {
    background: var(--kz-surface-2);
    color: var(--kz-text);
  }

  .kz-topbar__hist-btn:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: 1px;
  }

  .kz-topbar__nav {
    display: flex;
    flex: none;
    gap: clamp(16px, 2.4vw, 30px);
    font-size: 14.5px;
    font-weight: 500;
  }

  .kz-topbar__link {
    position: relative;
    padding: 8px 0;
    color: var(--kz-text-2);
    text-decoration: none;
    white-space: nowrap;
    -webkit-app-region: no-drag;
    transition: color var(--kz-dur-fast) var(--kz-ease);
  }

  .kz-topbar__link:hover {
    color: var(--kz-text);
  }

  .kz-topbar__link--on {
    color: #fff;
  }

  .kz-topbar__link--on::after {
    content: '';
    position: absolute;
    bottom: -2px;
    left: 50%;
    width: 4px;
    height: 4px;
    margin-left: -2px;
    border-radius: 50%;
    background: var(--kz-accent);
  }

  .kz-topbar__link:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: 2px;
    border-radius: 6px;
  }

  .kz-topbar__right {
    display: flex;
    flex: none;
    align-items: center;
    gap: 12px;
    margin-left: auto;
  }

  .kz-topbar__right > :global(*) {
    -webkit-app-region: no-drag;
  }

  /* Поиск: стеклянное поле, при фокусе шире */
  .kz-topbar :global(.titlebar-island) {
    width: 260px;
    max-width: none;
    transition: width var(--kz-dur) var(--kz-ease);
  }

  .kz-topbar :global(.titlebar-island--focused) {
    width: 340px;
  }

  .kz-topbar :global(.titlebar-island__field) {
    height: 40px;
    padding: 0 10px 0 14px;
    border: 1px solid rgb(255 255 255 / 0.1);
    border-radius: var(--kz-radius-sm);
    background: rgb(255 255 255 / 0.08);
    color: var(--kz-text-2);
    backdrop-filter: blur(var(--kz-blur));
  }

  .kz-topbar :global(.titlebar-island__input) {
    font-size: 14px;
    color: var(--kz-text);
  }

  .kz-topbar :global(.titlebar-island__input::placeholder) {
    color: var(--kz-text-3);
  }

  .kz-topbar :global(.titlebar-island__kbd) {
    padding: 3px 6px;
    border: 0;
    border-radius: 6px;
    background: rgb(255 255 255 / 0.08);
    color: var(--kz-text-2);
    font: 500 11px var(--kz-font);
  }

  .kz-topbar__update {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 12px;
    overflow: hidden;
    border: 1px solid rgb(var(--kz-accent-rgb) / 0.35);
    border-radius: 999px;
    background: rgb(var(--kz-accent-rgb) / 0.08);
    color: var(--kz-text);
    font: 600 12.5px var(--kz-font);
    white-space: nowrap;
  }

  .kz-topbar__update > :global(*) {
    position: relative;
  }

  .kz-topbar__update-fill {
    position: absolute !important;
    inset: 0 auto 0 0;
    background: rgb(var(--kz-accent-rgb) / 0.22);
    transition: width var(--kz-dur) var(--kz-ease);
  }

  .kz-topbar__update--ready {
    background: var(--kz-accent);
    color: #0a0a0c;
    cursor: pointer;
  }

  .kz-topbar__dl {
    position: relative;
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border: 0;
    border-radius: var(--kz-radius-sm);
    background: rgb(255 255 255 / 0.06);
    color: var(--kz-text);
    cursor: pointer;
  }

  .kz-topbar__dl:hover {
    background: rgb(255 255 255 / 0.12);
  }

  .kz-topbar__dl-ring {
    position: absolute;
    inset: 5px;
    border-radius: 50%;
    background: conic-gradient(var(--kz-accent) calc(var(--kz-dl-p) * 1%), rgb(255 255 255 / 0.14) 0);
    mask: radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px));
  }

  .kz-topbar__dl-icon {
    position: relative;
    display: inline-flex;
  }

  .kz-topbar__avatar {
    position: relative;
    display: grid;
    flex: none;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border: 0;
    border-radius: var(--kz-radius-sm);
    background: none;
    cursor: pointer;
  }

  .kz-topbar__avatar-face {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: var(--kz-radius-sm);
    background: var(--kz-surface-2) center 20% / cover no-repeat;
    color: var(--kz-text-2);
    outline: 2px solid rgb(255 255 255 / 0.12);
    outline-offset: -2px;
    transition: outline-color var(--kz-dur-fast) var(--kz-ease);
  }

  .kz-topbar__avatar:hover .kz-topbar__avatar-face,
  .kz-topbar__avatar[aria-expanded='true'] .kz-topbar__avatar-face {
    outline-color: rgb(255 255 255 / 0.4);
  }

  .kz-topbar__avatar:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: 2px;
  }

  .kz-topbar__controls {
    position: absolute;
    top: 0;
    right: 0;
    height: 40px;
  }

  @media (max-width: 1280px) {
    .kz-topbar :global(.titlebar-island) {
      width: 200px;
    }

    .kz-topbar :global(.titlebar-island--focused) {
      width: 250px;
    }
  }

  @media (max-width: 1180px) {
    .kz-topbar__word {
      display: none;
    }

    .kz-topbar :global(.titlebar-island) {
      width: 40px;
    }

    .kz-topbar :global(.titlebar-island:not(.titlebar-island--focused) .titlebar-island__kbd) {
      display: none;
    }

    /* Свёрнутый поиск — только значок */
    .kz-topbar :global(.titlebar-island:not(.titlebar-island--focused) .titlebar-island__field) {
      justify-content: center;
      padding: 0;
    }

    .kz-topbar :global(.titlebar-island:not(.titlebar-island--focused) .titlebar-island__input) {
      flex: 0 0 0;
      width: 0;
    }

    .kz-topbar :global(.titlebar-island:not(.titlebar-island--focused) .titlebar-island__input::placeholder) {
      color: transparent;
    }

    .kz-topbar :global(.titlebar-island--focused) {
      width: 220px;
    }
  }

  @media (max-width: 1020px) {
    .kz-topbar__hist {
      display: none;
    }

    .kz-topbar :global(.titlebar-island--focused) {
      width: 180px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .kz-topbar,
    .kz-topbar::before,
    .kz-topbar :global(.titlebar-island) {
      transition: none;
    }
  }
</style>
