<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { get } from 'svelte/store';
  import { navigate } from '../../stores/navigation';
  import { requireAuth, isAuthenticated } from '../../stores/auth';
  import { openWatchModal } from '../../stores/modals';
  import { buildPosterUrl, buildScreenshotUrl, toPosterDisplayUrl } from '../../utils/posterUrl';
  import { setDiscordContext, refreshDiscordPresence } from '../../services/discord-presence';
  import { loadContinueTarget, type ContinueTarget } from '../../services/watch-continue';
  import type { ListStatusId } from './_types';
  import type { ReleaseMetaInfoRow } from './_metaInfo';
  import {
    buildCategorySegments,
    buildCreditsSegments,
    buildGenreSegments,
    buildSourceSegments,
    plainMetaSegments,
  } from './_metaInfo';
  import {
    getAgeRateText, getSeasonName, stripHtmlToText, sanitizeRichHtml,
    numToStatusId, ratingHue, mapCardData,
  } from './_utils';
  import { isReleaseAnnounce, formatReleaseEpisodes } from '../../utils/release-card';
  import ReleaseEpisodes from './components/ReleaseEpisodes.svelte';
  import ReleaseHero from './components/ReleaseHero.svelte';
  import { releaseBackdropSource, releaseKicker, watchCta } from '../../lib/kinozal/release';
  import { heroMeta } from '../../lib/kinozal/hero';
  import { peekReleasePreview } from '../../stores/release-preview';
  import { useReleaseEpisodes } from './_useReleaseEpisodes.svelte';
  import { ReleaseAirCalendar, ReleaseVideos, ReleaseRating, ReleaseFriends, ReleaseCollectionLinks, ReleaseComments } from './components';
  import ReleaseAbout from './components/ReleaseAbout.svelte';
  import KzRow from '../../components/kz/KzRow.svelte';
  import KzFrame from '../../components/kz/KzFrame.svelte';
  import KzPoster from '../../components/kz/KzPoster.svelte';
  import { iconMaximize2 } from '../../components/icons';
  import { openImageLightboxGallery } from '../../utils/image-lightbox';
  import { notifyFavoritesChanged } from '../../utils/favorites-events';
  import { applyReleaseListStatus } from '../../utils/release-list-status';
  import UiV2ContentRetryOverlay from '../../components/uikit-v2/UiV2ContentRetryOverlay.svelte';
  import { headlineFromLoadError } from '../../utils/content-load-error';
  import ReleaseEpisodeNotifyModal from '../../components/ReleaseEpisodeNotifyModal.svelte';
  import {
    parseNotificationPrefs,
    parseReleaseTypeIds,
    parseVoiceoverCatalog,
    type VoiceoverTypeOption,
  } from '../../utils/notification-preferences';

  interface Props { id: number; }
  let { id }: Props = $props();

  /** Название и постер с карточки, по которой открыли тайтл (страница пересоздаётся на каждый id) */
  // svelte-ignore state_referenced_locally
  const preview = peekReleasePreview(id);
  const previewThumb = preview?.poster ? toPosterDisplayUrl(preview.poster, 'cardVertical') : undefined;


  // ── State ──────────────────────────────────────────────────────────────────
  let loadState   = $state<'loading' | 'error' | 'ready'>('loading');
  let errorMsg    = $state('');
  let release     = $state<Record<string, unknown> | null>(null);
  let isFavorite  = $state(false);
  let favoritesCount = $state(0);
  let currentStatus  = $state<ListStatusId | null>(null);
  let notifyCount = $state(0);
  let notifyOpen = $state(false);
  let notifyBusy = $state(false);
  let notifySelected = $state<number[]>([]);
  let notifyCatalog = $state<VoiceoverTypeOption[]>([]);
  /** Колокольчик только в режиме «По выбранным релизам». */
  let showNotifyBell = $state(false);

  // ── Derived: poster ────────────────────────────────────────────────────────
  const posterUrl = $derived.by(() => {
    if (!release) return '';
    const r = release;
    const raw =
      typeof r.poster === 'string' ? r.poster as string :
      (r.poster as any)?.original?.url ?? (r.poster as any)?.medium?.url ?? (r.poster as any)?.small?.url;
    return buildPosterUrl(raw ?? (typeof r.image === 'string' ? r.image as string : '')) || '';
  });
  /** Anixart 11+: анимированный постер (видео) */
  const posterAnimation = $derived(
    typeof release?.poster_animation === 'string' ? release.poster_animation as string : '',
  );

  // ── Derived: title / description ──────────────────────────────────────────
  const titleRu       = $derived((release?.title_ru       ?? '') as string);
  const titleOriginal = $derived((release?.title_original ?? '') as string);
  const titleAlt        = $derived((release?.title_alt ?? '') as string);
  const title         = $derived(titleRu || titleOriginal || 'Без названия');
  const desc          = $derived((release?.description ?? '') as string);
  const descClean     = $derived(desc ? stripHtmlToText(desc) : '');
  const descHtml      = $derived(desc ? sanitizeRichHtml(desc) : '');
  const noteHtml      = $derived.by(() => {
    if (release?.is_view_blocked) return '';
    return release?.note ? sanitizeRichHtml(release.note as string) : '';
  });

  // ── Derived: rating ───────────────────────────────────────────────────────
  const gradeRaw   = $derived(release?.grade ?? release?.rating);
  const grade      = $derived(typeof gradeRaw === 'number' && !Number.isNaN(gradeRaw) ? gradeRaw : null);
  const voteCount  = $derived(typeof release?.vote_count === 'number' ? release.vote_count as number : 0);
  const hasRating  = $derived(voteCount > 0 || (grade != null && grade > 0));
  const ratingHueVal   = $derived(grade != null && grade > 0 ? ratingHue(grade) : 0);
  const ratingBg       = $derived(grade != null && grade > 0 ? `hsl(${ratingHueVal}, 95%, 52%)` : 'rgba(255,255,255,0.12)');
  const ratingTextColor = $derived(grade != null && grade > 0 && ratingHueVal >= 28 ? '#0b0b0b' : '#f5f5f5');

  // ── Derived: vote counts ──────────────────────────────────────────────────
  const vote1 = $derived((release?.vote_1_count ?? 0) as number);
  const vote2 = $derived((release?.vote_2_count ?? 0) as number);
  const vote3 = $derived((release?.vote_3_count ?? 0) as number);
  const vote4 = $derived((release?.vote_4_count ?? 0) as number);
  const vote5 = $derived((release?.vote_5_count ?? 0) as number);
  const yourVote = $derived(Math.max(0, Number(release?.your_vote ?? 0) || 0));
  const watchingCount  = $derived((release?.watching_count  ?? 0) as number);
  const planCount      = $derived((release?.plan_count      ?? 0) as number);
  const completedCount = $derived((release?.completed_count ?? 0) as number);
  const holdOnCount    = $derived((release?.hold_on_count   ?? 0) as number);
  const droppedCount   = $derived((release?.dropped_count   ?? 0) as number);

  // ── Derived: meta ─────────────────────────────────────────────────────────
  const year         = $derived(release?.year != null ? String(release.year) : '');
  const country      = $derived((release?.country ?? '') as string);
  const episodesReleased = $derived(release?.episodes_released as number | null | undefined);
  const episodesTotal    = $derived(release?.episodes_total    as number | null | undefined);
  const statusName   = $derived((release?.status   as { name?: string } | undefined)?.name ?? '');
  const statusId     = $derived((release?.status as { id?: number } | undefined)?.id);
  const isAnnounce   = $derived(isReleaseAnnounce(statusName, statusId));
  const canVote      = $derived(!isAnnounce && release?.rating_available !== false);
  const studio       = $derived((release?.studio   ?? '') as string);
  const source       = $derived((release?.source   ?? '') as string);
  const genres       = $derived((release?.genres   ?? '') as string);
  const categoryName = $derived((release?.category as { name?: string } | undefined)?.name ?? '');
  const author       = $derived((release?.author   ?? '') as string);
  const director     = $derived((release?.director ?? '') as string);
  const isAdult      = $derived(!!(release?.is_adult));
  const ageRatingRaw = $derived(release?.age_rating as number | string | undefined);
  const ageRateText  = $derived(isAdult ? '18+' : getAgeRateText(ageRatingRaw));
  const duration     = $derived(release?.duration   as number | null | undefined);
  const season       = $derived(release?.season     as number | null | undefined);
  const seasonName   = $derived(getSeasonName(season));
  const releaseDate  = $derived((release?.release_date ?? '') as string);
  const airedOnDate  = $derived(release?.aired_on_date as number | null | undefined);
  const broadcast    = $derived(typeof release?.broadcast === 'number' ? release.broadcast as number : null);
  const isViewBlocked = $derived(!!(release?.is_view_blocked));
  const hasEpisodesReleased = $derived(typeof episodesReleased === 'number' && episodesReleased > 0);
  const releaseId    = $derived(release?.id as number | undefined);
  const notifyEnabled = $derived(notifyCount > 0);

  async function refreshNotifyBellVisibility() {
    if (!get(isAuthenticated) || !window.anixApi?.notification?.preference?.my) {
      showNotifyBell = false;
      return;
    }
    try {
      const data = await window.anixApi.notification.preference.my();
      const prefs = parseNotificationPrefs(data);
      showNotifyBell =
        prefs.is_episode_notifications_enabled &&
        prefs.is_release_type_notifications_enabled;
    } catch {
      showNotifyBell = false;
    }
  }

  const airedText = $derived.by(() => {
    if (airedOnDate && airedOnDate > 0) {
      const d = new Date(airedOnDate * 1000);
      const months = ['янв.','февр.','мар.','апр.','мая','июн.','июл.','авг.','сен.','окт.','нояб.','дек.'];
      return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()} г.`;
    }
    return releaseDate;
  });

  // ── Derived: hero ─────────────────────────────────────────────────────────
  const episodesCtl = useReleaseEpisodes(() => id, () => continueTarget, () => title);
  const heroKicker = $derived(release ? releaseKicker(release) : null);
  const heroBackdrop = $derived.by(() => {
    const src = release ? releaseBackdropSource(release) : null;
    if (!src) return null;
    const url = src.kind === 'shot' ? buildScreenshotUrl(src.path) : buildPosterUrl(src.path);
    return url ? { src: url, kind: src.kind } : null;
  });
  const heroMetaVal = $derived.by(() => {
    if (!release) return null;
    const m = heroMeta(release);
    // Серии онгоинга уже в метке; у фильма считать нечего
    const total = episodesTotal ?? episodesReleased ?? 0;
    m.episodes = heroKicker?.includes(' эп') || total <= 1 ? null : `${total} эп`;
    m.age = ageRateText || m.age;
    return m;
  });
  const episodesReady = $derived(episodesCtl.status === 'ready' && !!episodesCtl.next);
  const heroCta = $derived.by(() => {
    const st = episodesCtl.status;
    const canPlay = st === 'ready'
      ? !!episodesCtl.next
      : st === 'empty' ? false : isViewBlocked || hasEpisodesReleased;
    return watchCta({
      canPlay,
      episodeNumber: st === 'ready' ? episodesCtl.next?.number ?? null : null,
      airedText,
    });
  });
  const showAirCalendar = $derived(statusId === 2 || statusId === 3 || /^выходит$/i.test(statusName));

  const metaInfoRows = $derived.by((): ReleaseMetaInfoRow[] => {
    const rows: ReleaseMetaInfoRow[] = [];
    const parts: string[] = [];
    if (country) parts.push(country);
    if (seasonName && year) parts.push(`${seasonName} ${year} г.`);
    else if (year) parts.push(`${year} г.`);
    if (parts.length) {
      rows.push({
        kind: 'country',
        segments: plainMetaSegments(parts.join(', ')),
        country: country || undefined,
      });
    }

    let epText = formatReleaseEpisodes(episodesReleased, episodesTotal);
    if (duration && duration > 0) epText += epText ? ` по ~${duration} мин.` : `~${duration} мин.`;
    if (epText) rows.push({ kind: 'episodes', segments: plainMetaSegments(epText) });

    const catSegments = buildCategorySegments(
      categoryName,
      statusName,
      // Календарь выхода уже есть в герое — здесь просто статус
      false,
    );
    if (catSegments.length) rows.push({ kind: 'category', segments: catSegments });

    const creditSegments = buildCreditsSegments(studio, author, director);
    if (creditSegments.length) rows.push({ kind: 'credits', segments: creditSegments });

    if (source) rows.push({ kind: 'source', segments: buildSourceSegments(source) });
    if (genres) rows.push({ kind: 'genres', segments: buildGenreSegments(genres) });
    return rows;
  });

  // ── Derived: lists / related / screenshots ────────────────────────────────

  const screenshots   = $derived.by(() => {
    if (!release) return [] as string[];
    const si = release.screenshot_images as string[] | undefined;
    if (si) return si.map((u) => buildScreenshotUrl(u));
    return ((release.screenshots as string[] | undefined) ?? [])
      .map((u) => buildScreenshotUrl(u));
  });

  const related          = $derived(release?.related as { id?: number; name_ru?: string; release_count?: number } | null | undefined);
  const relatedReleases  = $derived((release?.related_releases  ?? []) as Record<string, unknown>[]);
  const recommended      = $derived((release?.recommended_releases ?? []) as Record<string, unknown>[]);
  const comments         = $derived((release?.comments ?? []) as Record<string, unknown>[]);
  const commentCount     = $derived(
    typeof release?.comment_count === 'number' ? release.comment_count
      : typeof release?.comments_count === 'number' ? release.comments_count
      : comments.length,
  );
  // В цепочке связанных есть и сам тайтл — в ряду он не нужен
  const relatedCards     = $derived(relatedReleases.map(r => mapCardData(r)).filter((c) => c.id !== id));
  const recommendedCards = $derived(recommended.map(r => mapCardData(r)));

  // ── Actions ───────────────────────────────────────────────────────────────
  async function toggleFavorite() {
    if (!requireAuth()) return;
    if (!window.anixApi || !releaseId) return;
    try {
      if (isFavorite) await window.anixApi.release.removeFavorite(releaseId);
      else            await window.anixApi.release.addFavorite(releaseId);
      isFavorite     = !isFavorite;
      favoritesCount = Math.max(0, favoritesCount + (isFavorite ? 1 : -1));
      notifyFavoritesChanged({ releaseId, favorited: isFavorite });
    } catch { /* ignore */ }
  }

  function handleWatch() {
    if (!releaseId) return;
    if (episodesReady) {
      void episodesCtl.play();
      return;
    }
    // Серии ещё грузятся или не загрузились — окно серий сделает то же самое
    openWatchModal(releaseId, title, continueTarget);
  }

  /** Что пользователь смотрел последним; обновляется, когда закрылся плеер. */
  let continueTarget = $state<ContinueTarget | null>(null);
  $effect(() => {
    const target = id;
    if (!target) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      void loadContinueTarget(target).then((next) => {
        if (!cancelled) continueTarget = next;
      });
    };
    const onPlayerClosed = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 800);
    };
    continueTarget = null;
    refresh();
    window.addEventListener('player:windowClosed', onPlayerClosed);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener('player:windowClosed', onPlayerClosed);
    };
  });

  async function setStatus(value: string) {
    if (!requireAuth()) return;
    if (!window.anixApi || !releaseId) return;
    const prev = currentStatus;
    const next = (value || null) as ListStatusId | null;
    if (prev === next) return;
    try {
      await applyReleaseListStatus(releaseId, next, prev);
      currentStatus = next;
    } catch {
      /* keep previous status on failure */
    }
  }

  async function openNotifyModal() {
    if (!window.anixApi?.notification?.preference || !requireAuth()) return;
    notifyOpen = true;
    notifyBusy = true;
    try {
      const [typesRaw, selectedRaw] = await Promise.all([
        window.anixApi.type?.all?.(),
        window.anixApi.notification.preference.releaseTypes(id),
      ]);
      notifyCatalog = parseVoiceoverCatalog(typesRaw);
      notifySelected = parseReleaseTypeIds(selectedRaw);
      const list = (selectedRaw as { profile_release_type_notification_preferences?: unknown })
        ?.profile_release_type_notification_preferences;
      if (Array.isArray(list)) {
        const map = new Map(notifyCatalog.map((t) => [t.id, t]));
        for (const entry of list) {
          if (!entry || typeof entry !== 'object') continue;
          const type = (entry as { type?: { id?: number; name?: string } }).type;
          if (type?.id != null) {
            map.set(Number(type.id), {
              id: Number(type.id),
              name: type.name || `Озвучка ${type.id}`,
            });
          }
        }
        notifyCatalog = Array.from(map.values());
      }
    } catch (err) {
      errorMsg = String(err);
    } finally {
      notifyBusy = false;
    }
  }

  async function saveNotifyTypes(typeIds: number[]) {
    if (!window.anixApi?.notification?.preference || notifyBusy) return;
    notifyBusy = true;
    try {
      await window.anixApi.notification.preference.editReleaseTypes(id, typeIds);
      notifySelected = typeIds;
      notifyCount = typeIds.length;
      if (release) {
        release = {
          ...release,
          profile_release_type_notification_preference_count: typeIds.length,
        };
      }
      if (typeIds.length === 0) notifyOpen = false;
    } catch (err) {
      errorMsg = String(err);
    } finally {
      notifyBusy = false;
    }
  }

  async function syncListStateFromApi() {
    if (!window.anixApi || !id) return;
    try {
      const data = await window.anixApi.release.info(id, true) as Record<string, unknown>;
      const raw = (data?.release ?? data) as Record<string, unknown> | undefined;
      if (!raw || typeof raw !== 'object') return;
      isFavorite = !!(raw.is_favorite);
      if (typeof raw.favorites_count === 'number') favoritesCount = raw.favorites_count;
      currentStatus = numToStatusId(raw.profile_list_status as number | null | undefined);
    } catch { /* ignore */ }
  }

  async function refreshReleaseData() {
    if (!window.anixApi) return;
    try {
      const data = await window.anixApi.release.info(id, true) as any;
      let raw = data?.release ?? data;
      if (raw && typeof raw === 'object') {
        release = { ...release, ...raw } as Record<string, unknown>;
        isFavorite = !!(raw.is_favorite);
        if (typeof raw.favorites_count === 'number') favoritesCount = raw.favorites_count;
        currentStatus = numToStatusId(raw.profile_list_status as number | null | undefined);
        if (typeof raw.profile_release_type_notification_preference_count === 'number') {
          notifyCount = raw.profile_release_type_notification_preference_count;
        }
      }
    } catch { /* ignore */ }
  }

  function onBookmarksChanged(e: Event) {
    const detail = (e as CustomEvent<{ releaseId?: number }>).detail;
    if (detail?.releaseId != null && detail.releaseId !== id) return;
    void syncListStateFromApi();
  }

  async function loadRelease() {
    if (!window.anixApi) {
      errorMsg  = 'API недоступно (только в Electron).';
      loadState = 'error';
      return;
    }
    if (loadState !== 'error') loadState = 'loading';
    try {
      const data = await window.anixApi.release.info(id, true) as any;
      let raw  = data?.release ?? data;
      if (!raw || (raw.id == null && !raw.title_ru && !raw.title_original)) {
        errorMsg  = 'Релиз не найден.';
        loadState = 'error';
        return;
      }
      release        = raw as Record<string, unknown>;
      isFavorite     = !!(raw.is_favorite);
      favoritesCount = (raw.favorites_count ?? 0) as number;
      currentStatus  = numToStatusId(raw.profile_list_status as number | null | undefined);
      notifyCount    = typeof raw.profile_release_type_notification_preference_count === 'number'
        ? raw.profile_release_type_notification_preference_count
        : 0;
      loadState      = 'ready';
      void refreshNotifyBellVisibility();

      const posterVal = buildPosterUrl(
        typeof raw.poster === 'string' ? raw.poster :
        (raw.poster as any)?.original?.url ?? (raw.poster as any)?.medium?.url ?? (typeof raw.image === 'string' ? raw.image : '')
      );
      setDiscordContext({
        releaseTitle: (raw.title_ru || raw.title_original || '') as string,
        releasePoster: posterVal || undefined,
      });
      refreshDiscordPresence();
    } catch (err) {
      errorMsg  = headlineFromLoadError(err);
      loadState = 'error';
    }
  }

  // ── Load ──────────────────────────────────────────────────────────────────
  onMount(() => {
    window.addEventListener('anix:bookmarksChanged', onBookmarksChanged);
    void loadRelease();
  });

  onDestroy(() => {
    window.removeEventListener('anix:bookmarksChanged', onBookmarksChanged);
  });
</script>

{#snippet airDateSnippet()}
  <ReleaseAirCalendar
    releaseId={id}
    {broadcast}
    {airedOnDate}
    {episodesReleased}
    {episodesTotal}
    {statusId}
    fallback={statusName || 'Выходит'}
  />
{/snippet}

<div class="kz-release">
  {#if loadState === 'loading'}
    <ReleaseHero
      pending
      title={preview?.title ?? ''}
      titleOriginal=""
      titleAlt=""
      releaseId={id}
      posterUrl={preview?.poster ?? ''}
      posterPlaceholder={previewThumb}
      backdrop={null}
      kicker={null}
      meta={null}
      descHtml=""
      descClean=""
      noteHtml=""
      isViewBlocked={false}
      cta={{ label: 'Смотреть', disabled: true }}
      onWatch={() => {}}
      dubbers={[]}
      dubberId={null}
      onPickDubber={() => {}}
      status={null}
      onSetStatus={() => {}}
      isFavorite={false}
      favoritesCount={0}
      onToggleFavorite={() => {}}
      showNotify={false}
      notifyEnabled={false}
      onOpenNotify={() => {}}
    />

  {:else if loadState === 'error'}
    <UiV2ContentRetryOverlay message={errorMsg} onRetry={() => void loadRelease()} />

  {:else if release}
      <ReleaseHero
        {title}
        {titleOriginal}
        {titleAlt}
        releaseId={id}
        {posterUrl}
        {posterAnimation}
        backdrop={heroBackdrop}
        kicker={heroKicker}
        meta={heroMetaVal}
        {descHtml}
        {descClean}
        {noteHtml}
        {isViewBlocked}
        cta={heroCta}
        onWatch={handleWatch}
        dubbers={episodesCtl.dubbers}
        dubberId={episodesCtl.dubberId}
        onPickDubber={(dubId) => episodesCtl.selectDubber(dubId)}
        status={currentStatus}
        onSetStatus={(next) => void setStatus(next ?? '')}
        {isFavorite}
        {favoritesCount}
        onToggleFavorite={toggleFavorite}
        showNotify={showNotifyBell}
        {notifyEnabled}
        onOpenNotify={() => { void openNotifyModal(); }}
        {requireAuth}
        airDate={showAirCalendar ? airDateSnippet : undefined}
        posterPlaceholder={previewThumb}
      />

    <div class="kz-release__body">
      <ReleaseEpisodes ctl={episodesCtl} onOpenAll={() => releaseId && openWatchModal(releaseId, title)} />

      <ReleaseAbout rows={metaInfoRows}>
        <ReleaseRating
          releaseId={id}
          {grade} {hasRating} {voteCount}
          {vote1} {vote2} {vote3} {vote4} {vote5}
          {yourVote}
          {watchingCount} {planCount} {completedCount} {holdOnCount} {droppedCount}
          {canVote}
          {isAnnounce}
          onRefresh={refreshReleaseData}
        />
      </ReleaseAbout>

      {#if screenshots.length > 0}
        <KzRow title="Кадры" subtitle={String(screenshots.length)}>
          {#each screenshots as shot, i (shot)}
            <KzFrame
              image={shot}
              title=""
              ariaLabel={`Кадр ${i + 1} из ${screenshots.length}`}
              icon={iconMaximize2(20)}
              onclick={(e) => openImageLightboxGallery(screenshots, i, e.currentTarget as HTMLElement)}
            />
          {/each}
        </KzRow>
      {/if}

      <ReleaseVideos releaseId={id} releaseTitle={title} />

      {#if relatedCards.length > 0}
        <KzRow title="Связанные" href={related?.id ? `/release/${related.id}/related?from=${id}` : undefined}>
          {#each relatedCards as card (card.id)}
            <KzPoster item={card} width={160} />
          {/each}
        </KzRow>
      {/if}

      {#if recommendedCards.length > 0}
        <KzRow title="Похожие">
          {#each recommendedCards as card (card.id)}
            <KzPoster item={card} width={160} />
          {/each}
        </KzRow>
      {/if}

      <ReleaseCollectionLinks releaseId={id} {release} />

      <ReleaseFriends releaseId={id} />

      <!-- Внутри — общий блок комментариев (как в коллекциях и ленте); его перерисовка — этап 2 -->
      <div class="kz-release__comments">
        <ReleaseComments releaseId={id} {comments} totalCount={commentCount} commentsRoot={release} />
      </div>
    </div>
  {/if}
</div>

<ReleaseEpisodeNotifyModal
  open={notifyOpen}
  releaseId={id}
  catalog={notifyCatalog}
  selectedIds={notifySelected}
  busy={notifyBusy}
  onClose={() => { notifyOpen = false; }}
  onSave={(ids) => saveNotifyTypes(ids)}
/>

<style>
  .kz-release {
    min-height: 100%;
    padding-bottom: 72px;
    background: var(--kz-bg);
    color: var(--kz-text);
    font-family: var(--kz-font);
  }

  .kz-release__body {
    display: flex;
    flex-direction: column;
    gap: 48px;
    margin-top: 8px;
  }

  .kz-release__comments {
    padding: 0 var(--kz-gutter);
  }

  .kz-release__comments :global(#comments) {
    scroll-margin-top: calc(var(--kz-topbar-h) + 16px);
  }
</style>
