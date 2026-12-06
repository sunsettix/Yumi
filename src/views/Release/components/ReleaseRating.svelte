<script lang="ts">
  import { onMount } from 'svelte';
  import { requireAuth } from '../../../stores/auth';
  import { handleBanCode, handleBanError } from '../../../stores/ban-alert';
  import { resolveCdnAssetUrl } from '../../../utils/posterUrl';
  import { iconStar } from '../../../components/icons';
  import { notifyVotesChanged } from '../../../utils/favorites-events';

  interface Props {
    releaseId: number;
    grade: number | null;
    hasRating: boolean;
    voteCount: number;
    vote1: number;
    vote2: number;
    vote3: number;
    vote4: number;
    vote5: number;
    yourVote: number;
    watchingCount: number;
    planCount: number;
    completedCount: number;
    holdOnCount: number;
    droppedCount: number;
    /** false для анонсов — нельзя ставить оценку */
    canVote?: boolean;
    /** Анонс: как в Anixart — без рейтинга, только «N пользователей планируют…» и списки */
    isAnnounce?: boolean;
    onRefresh: () => void | Promise<void>;
  }

  let {
    releaseId,
    grade,
    hasRating,
    voteCount,
    vote1,
    vote2,
    vote3,
    vote4,
    vote5,
    yourVote,
    watchingCount,
    planCount,
    completedCount,
    holdOnCount,
    droppedCount,
    canVote = true,
    isAnnounce = false,
    onRefresh,
  }: Props = $props();

  let profileAvatar = $state('');
  let picking = $state(false);
  let hoverStar = $state(0);
  let busy = $state(false);

  const totalList = $derived(watchingCount + planCount + completedCount + holdOnCount + droppedCount);
  const lp = (n: number) => totalList > 0 ? (n / totalList) * 100 : 0;
  /** Цвета статусов — как у кнопки статуса в герое */
  const LIST_ROWS = $derived([
    { id: 'watching', label: 'Смотрю', count: watchingCount, color: '#6fa873' },
    { id: 'planned', label: 'В планах', count: planCount, color: '#a76fac' },
    { id: 'completed', label: 'Просмотрено', count: completedCount, color: '#6974ac' },
    { id: 'on_hold', label: 'Отложено', count: holdOnCount, color: '#d29742' },
    { id: 'dropped', label: 'Брошено', count: droppedCount, color: '#c24e4d' },
  ]);
  /** Как в Anixart: у анонса «Смотрю» и «Просмотрено» не считаются */
  const announceTotal = $derived(planCount + holdOnCount + droppedCount);
  const ap = (n: number) => announceTotal > 0 ? (n / announceTotal) * 100 : 0;
  const announceLists = $derived(
    [
      { id: 'planned', label: 'В планах', count: planCount, color: '#a76fac' },
      { id: 'on_hold', label: 'Отложено', count: holdOnCount, color: '#d29742' },
      { id: 'dropped', label: 'Брошено', count: droppedCount, color: '#c24e4d' },
    ].filter((l) => l.count > 0),
  );

  function pluralRu(n: number, one: string, few: string, many: string): string {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }

  const announcePlanText = $derived(
    `${planCount.toLocaleString('ru-RU')} ${pluralRu(planCount, 'пользователь', 'пользователя', 'пользователей')} `
      + (planCount % 10 === 1 && planCount % 100 !== 11 ? 'планирует' : 'планируют'),
  );
  const ratingText = $derived(
    grade != null && hasRating ? grade.toFixed(2).replace(/\.?0+$/, '') : '—',
  );
  const hasYourVote = $derived(yourVote > 0);
  const showPicker = $derived(canVote && (!hasYourVote || picking));
  const displayStars = $derived(showPicker ? (hoverStar || 0) : yourVote);

  $effect(() => {
    yourVote;
    picking = false;
    hoverStar = 0;
  });

  onMount(async () => {
    try {
      const data = await window.anixApi?.profile?.self?.() as { profile?: { avatar?: string } } | null | undefined;
      profileAvatar = resolveCdnAssetUrl(data?.profile?.avatar?.trim() ?? '');
    } catch { /* ignore */ }
  });

  async function submitVote(stars: number) {
    if (!canVote) return;
    if (!requireAuth()) return;
    if (!window.anixApi || busy || stars < 1 || stars > 5) return;
    busy = true;
    try {
      const res = (await window.anixApi.release.vote(releaseId, stars)) as { code?: number } | undefined;
      const code = Number(res?.code ?? 0);
      if (code !== 0 && handleBanCode(code, 'votes')) return;
      notifyVotesChanged({ releaseId });
      picking = false;
      hoverStar = 0;
      await onRefresh();
    } catch (err) { handleBanError(err, 'votes'); }
    finally {
      busy = false;
    }
  }

  async function startChangeVote() {
    if (!canVote) return;
    if (!requireAuth()) return;
    if (!window.anixApi || busy || !hasYourVote) return;
    busy = true;
    try {
      const delRes = (await window.anixApi.release.deleteVote(releaseId)) as { code?: number } | undefined;
      const delCode = Number(delRes?.code ?? 0);
      if (delCode !== 0 && handleBanCode(delCode, 'votes')) return;
      notifyVotesChanged({ releaseId });
      picking = true;
      hoverStar = 0;
      await onRefresh();
    } catch (err) { handleBanError(err, 'votes'); }
    finally {
      busy = false;
    }
  }
</script>

{#snippet listBar(rows: { id: string; label: string; count: number; color: string }[], pct: (n: number) => number)}
  <div class="rate__bar" role="img" aria-label={rows.map((r) => `${r.label}: ${r.count.toLocaleString('ru-RU')}`).join(', ')}>
    {#each rows as r (r.id)}
      {#if r.count > 0}<i style:width="{pct(r.count)}%" style:background={r.color}></i>{/if}
    {/each}
  </div>
  <ul class="rate__legend">
    {#each rows as r (r.id)}
      {#if r.count > 0}
        <li><span class="rate__dot" style:background={r.color}></span>{r.label}<b>{r.count.toLocaleString('ru-RU')}</b></li>
      {/if}
    {/each}
  </ul>
{/snippet}

{#if isAnnounce}
  {#if announceTotal > 0}
    <div class="rate">
      <div class="rate__plan">
        <span class="rate__plan-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="12" x2="12" y2="8" />
            <line x1="12" y1="12" x2="15" y2="14" />
          </svg>
        </span>
        <div>
          <div class="rate__plan-count">{announcePlanText}</div>
          <div class="rate__plan-sub">смотреть этот релиз</div>
        </div>
      </div>
      {@render listBar(announceLists, ap)}
    </div>
  {/if}
{:else}
  <div class="rate">
    <div class="rate__top">
      <div class="rate__score">
        <span class="rate__value">{ratingText}</span>
        <span class="rate__stars" aria-hidden="true">
          {#each [1, 2, 3, 4, 5] as star (star)}
            <span class:rate__star--on={grade != null && hasRating && star <= Math.round(grade)}>{@html iconStar(14, true)}</span>
          {/each}
        </span>
        <span class="rate__votes">{voteCount > 0 ? `${voteCount.toLocaleString('ru-RU')} голосов` : 'Нет голосов'}</span>
      </div>
      <div class="rate__bars" aria-label="Распределение оценок">
        {#each [5, 4, 3, 2, 1] as star (star)}
          {@const v = star === 5 ? vote5 : star === 4 ? vote4 : star === 3 ? vote3 : star === 2 ? vote2 : vote1}
          {@const pct = voteCount > 0 ? (v / voteCount) * 100 : 0}
          <div class="rate__bar-row" title="{star}: {v.toLocaleString('ru-RU')}">
            <span class="rate__bar-label">{star}</span>
            <span class="rate__track"><i style:width="{pct}%"></i></span>
          </div>
        {/each}
      </div>
    </div>

    <div class="rate__mine" class:rate__mine--busy={busy}>
      <span
        class="rate__avatar"
        style:background-image={profileAvatar ? `url(${profileAvatar})` : undefined}
        aria-hidden="true"
      ></span>
      <div class="rate__mine-body">
        <span class="rate__mine-title">Ваша оценка</span>
        {#if !canVote}
          <span class="rate__hint">Оценка недоступна</span>
        {:else if showPicker}
          <div
            class="rate__pick"
            role="group"
            aria-label="Поставить оценку"
            onmouseleave={() => { hoverStar = 0; }}
          >
            {#each [1, 2, 3, 4, 5] as star (star)}
              <button
                type="button"
                class="rate__pick-star"
                class:rate__pick-star--on={star <= displayStars}
                disabled={busy}
                aria-label="{star} из 5"
                onmouseenter={() => { hoverStar = star; }}
                onfocus={() => { hoverStar = star; }}
                onblur={() => { hoverStar = 0; }}
                onclick={() => submitVote(star)}
              >{@html iconStar(26, star <= displayStars)}</button>
            {/each}
          </div>
        {:else}
          <div class="rate__mine-row">
            <span class="rate__mine-stars" aria-label="Вы поставили {yourVote} из 5">
              {#each [1, 2, 3, 4, 5] as star (star)}
                <span class:rate__star--on={star <= yourVote}>{@html iconStar(18, star <= yourVote)}</span>
              {/each}
            </span>
            <button type="button" class="rate__change" disabled={busy} onclick={startChangeVote}>Изменить</button>
          </div>
        {/if}
      </div>
    </div>

    {#if totalList > 0}
      <div class="rate__lists">{@render listBar(LIST_ROWS, lp)}</div>
    {/if}
  </div>
{/if}

<style>
  .rate {
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: 22px;
    border: 1px solid var(--kz-border);
    border-radius: var(--kz-radius-lg);
    background: var(--kz-surface-1);
    color: var(--kz-text);
    font-family: var(--kz-font);
  }

  .rate__top {
    display: flex;
    align-items: center;
    gap: 24px;
  }

  .rate__score {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 4px;
    min-width: 96px;
  }

  .rate__value {
    font-size: 48px;
    font-weight: 800;
    line-height: 1;
    letter-spacing: -0.04em;
    font-variant-numeric: tabular-nums;
  }

  .rate__stars,
  .rate__mine-stars {
    display: inline-flex;
    gap: 2px;
    color: rgb(255 255 255 / 18%);
  }

  .rate__star--on {
    color: var(--kz-accent);
  }

  .rate__stars span,
  .rate__mine-stars span {
    display: inline-flex;
  }

  .rate__votes {
    color: var(--kz-text-3);
    font-size: 12.5px;
  }

  .rate__bars {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  .rate__bar-row {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .rate__bar-label {
    width: 10px;
    color: var(--kz-text-3);
    font-size: 12px;
    font-weight: 600;
    text-align: right;
  }

  .rate__track {
    flex: 1;
    height: 6px;
    overflow: hidden;
    border-radius: 6px;
    background: rgb(255 255 255 / 8%);
  }

  .rate__track i {
    display: block;
    height: 100%;
    border-radius: 6px;
    background: var(--kz-accent);
  }

  .rate__mine {
    display: flex;
    align-items: center;
    gap: 14px;
    padding-top: 16px;
    border-top: 1px solid var(--kz-border);
    transition: opacity var(--kz-dur-fast) var(--kz-ease);
  }

  .rate__mine--busy {
    opacity: 0.6;
  }

  .rate__avatar {
    flex: none;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: var(--kz-surface-3) center / cover no-repeat;
  }

  .rate__mine-body {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .rate__mine-title {
    color: var(--kz-text-2);
    font-size: 13px;
    font-weight: 600;
  }

  .rate__hint {
    color: var(--kz-text-3);
    font-size: 13px;
  }

  .rate__pick {
    display: flex;
    gap: 2px;
  }

  .rate__pick-star {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 0;
    border-radius: 8px;
    background: none;
    color: rgb(255 255 255 / 22%);
    cursor: pointer;
    transition:
      color var(--kz-dur-fast) var(--kz-ease),
      transform var(--kz-dur-fast) var(--kz-ease);
  }

  .rate__pick-star--on {
    color: var(--kz-accent);
  }

  .rate__pick-star:hover:not(:disabled) {
    transform: scale(1.08);
  }

  .rate__pick-star:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: 1px;
  }

  .rate__mine-row {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .rate__change {
    padding: 0;
    border: 0;
    background: none;
    color: var(--kz-text-2);
    font: 600 13px var(--kz-font);
    cursor: pointer;
  }

  .rate__change:hover:not(:disabled) {
    color: var(--kz-accent);
  }

  .rate__lists {
    padding-top: 16px;
    border-top: 1px solid var(--kz-border);
  }

  .rate__bar {
    display: flex;
    gap: 2px;
    height: 8px;
    overflow: hidden;
    border-radius: 8px;
    background: rgb(255 255 255 / 8%);
  }

  .rate__bar i {
    display: block;
    height: 100%;
  }

  .rate__legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 12px 0 0;
    padding: 0;
    list-style: none;
  }

  .rate__legend li {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 28px;
    padding: 0 10px;
    border-radius: 999px;
    background: var(--kz-surface-2);
    color: var(--kz-text-2);
    font-size: 12.5px;
  }

  .rate__legend b {
    color: var(--kz-text);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .rate__dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }

  .rate__plan {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .rate__plan-icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: rgb(var(--kz-accent-rgb) / 14%);
    color: var(--kz-accent);
  }

  .rate__plan-count {
    font-size: 17px;
    font-weight: 700;
  }

  .rate__plan-sub {
    color: var(--kz-text-3);
    font-size: 13px;
  }

  @media (prefers-reduced-motion: reduce) {
    .rate__pick-star:hover:not(:disabled) {
      transform: none;
    }
  }
</style>
