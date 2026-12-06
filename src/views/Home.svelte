<script lang="ts">
  import { onMount } from 'svelte';
  import KzHero from '../components/kz/KzHero.svelte';
  import KzRow from '../components/kz/KzRow.svelte';
  import KzPoster from '../components/kz/KzPoster.svelte';
  import KzFrame from '../components/kz/KzFrame.svelte';
  import KzSkeleton from '../components/kz/KzSkeleton.svelte';
  import KzButton from '../components/kz/KzButton.svelte';
  import { loadHomeFeed, playContinue, type ContinueItem, type HomeFeed } from '../services/home-feed';
  import { clearOverviewCache } from '../utils/overviewCache';
  import { episodeLeftLabel, progressFraction } from '../lib/kinozal/format';
  import { releaseCardTitle } from '../utils/release-card';
  import { navigate } from '../stores/navigation';
  import { isAuthenticated } from '../stores/auth';
  import type { ReleaseCardData } from '../types/release';

  let feed = $state<HomeFeed | null>(null);
  /** Карточки крупнее на больших экранах: 150 → 172 → 200 px постер, 286 → 360 px кадр */
  let viewportW = $state(typeof window === 'undefined' ? 1440 : window.innerWidth);
  const posterW = $derived(viewportW >= 2200 ? 200 : viewportW >= 1700 ? 172 : 150);
  const frameW = $derived(viewportW >= 2200 ? 360 : viewportW >= 1700 ? 320 : 286);
  let loading = $state(true);
  let gen = 0;

  async function load(force = false) {
    const my = ++gen;
    loading = true;
    if (force) clearOverviewCache();
    try {
      const next = await loadHomeFeed();
      if (my === gen) feed = next;
    } finally {
      if (my === gen) loading = false;
    }
  }

  const empty = $derived(
    !!feed
      && !feed.slides.length
      && !feed.continue.length
      && !feed.ongoing.length
      && !feed.watching.length
      && !feed.recommendations.length,
  );

  function continueLabel(item: ContinueItem): string {
    const p = item.progress;
    if (p) return episodeLeftLabel(p.episode_position, p.position_sec, p.duration_sec);
    if (item.episode != null) return `Серия ${item.episode}`;
    return item.card.historyView?.episodeLabel ?? '';
  }

  function continueProgress(item: ContinueItem): number | null {
    const p = item.progress;
    return p ? progressFraction(p.position_sec, p.duration_sec) : null;
  }

  onMount(() => {
    const onResize = () => (viewportW = window.innerWidth);
    window.addEventListener('resize', onResize);
    void load();
    // Вошли или вышли: «Продолжить просмотр» и закладки зависят от аккаунта
    let first = true;
    const unsub = isAuthenticated.subscribe(() => {
      if (first) {
        first = false;
        return;
      }
      void load();
    });
    const onRefresh = (e: Event) => {
      const path = (e as CustomEvent<{ path?: string }>).detail?.path;
      if (path === '/' || path === '') void load(true);
    };
    window.addEventListener('anix:refresh-page', onRefresh);
    return () => {
      unsub();
      window.removeEventListener('anix:refresh-page', onRefresh);
      window.removeEventListener('resize', onResize);
    };
  });
</script>

{#snippet posterRow(title: string, items: ReleaseCardData[], href?: string)}
  {#if items.length}
    <KzRow {title} {href}>
      {#each items as item (item.id)}
        <KzPoster {item} width={posterW} />
      {/each}
    </KzRow>
  {/if}
{/snippet}

<div class="kz-home" class:kz-home--no-hero={!!feed && !feed.slides.length}>
  {#if feed?.slides.length}
    <KzHero slides={feed.slides} />
  {:else if loading && !feed}
    <div class="kz-home__hero-skel" aria-hidden="true">
      <div class="kz-home__hero-skel-copy">
        <KzSkeleton width={140} height={12} radius={6} />
        <KzSkeleton width="min(520px, 70vw)" height={64} radius={14} />
        <KzSkeleton width="min(420px, 60vw)" height={16} radius={8} />
        <div class="kz-home__skel-btns">
          <KzSkeleton width={170} height={54} radius={16} />
          <KzSkeleton width={150} height={54} radius={16} />
        </div>
      </div>
    </div>
  {/if}

  <div class="kz-home__rows">
    {#if feed}
      {#if feed.continue.length}
        <KzRow title="Продолжить просмотр" subtitle={`${feed.continue.length} ${feed.continue.length === 1 ? 'тайтл' : 'тайтлов'}`}>
          {#each feed.continue as item, i (item.card.id)}
            <KzFrame
              width={frameW}
              image={item.image}
              title={releaseCardTitle(item.card)}
              label={continueLabel(item)}
              progress={continueProgress(item)}
              emphasis={i === 0}
              onclick={() => void playContinue(item)}
            />
          {/each}
        </KzRow>
      {/if}

      {@render posterRow('Сейчас выходит', feed.ongoing, '/catalog?tab=ongoing')}
      {@render posterRow('Популярное сейчас', feed.watching, '/overview/popular')}

      {#if feed.collections.length}
        <KzRow title="Коллекции недели" href="/collections">
          {#each feed.collections as c (c.id)}
            <KzFrame
              width={frameW}
              image={c.image ?? ''}
              title={c.title}
              label={c.releaseCount ? `${c.releaseCount} релизов` : undefined}
              onclick={() => navigate(`/collection/${c.id}`)}
            />
          {/each}
        </KzRow>
      {/if}

      {@render posterRow('Анонсы', feed.announced, '/catalog?tab=announced')}
      {@render posterRow('Обсуждают', feed.discussing)}
      {@render posterRow('Рекомендации', feed.recommendations)}

      {#if empty}
        <div class="kz-home__empty">
          <p>Не получилось загрузить главную. Проверьте подключение к интернету.</p>
          <KzButton variant="glass" size="md" label="Повторить" onclick={() => void load(true)} />
        </div>
      {/if}
    {:else}
      {#each [0, 1] as r (r)}
        <div class="kz-home__row-skel" aria-hidden="true">
          <KzSkeleton width={200} height={20} radius={8} />
          <div class="kz-home__row-skel-track">
            {#each [0, 1, 2, 3, 4, 5, 6] as k (k)}
              <KzSkeleton width={150} height={225} radius={12} />
            {/each}
          </div>
        </div>
      {/each}
    {/if}
  </div>
</div>

<style>
  .kz-home {
    min-height: 100%;
    padding-bottom: 64px;
    background: var(--kz-bg);
    color: var(--kz-text);
    font-family: var(--kz-font);
  }

  /* Ряды начинаются, наезжая на низ героя */
  .kz-home__rows {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    gap: 40px;
    margin-top: -120px;
  }

  .kz-home--no-hero .kz-home__rows {
    margin-top: 0;
    padding-top: calc(var(--kz-topbar-h) + 24px);
  }

  .kz-home__hero-skel {
    position: relative;
    height: clamp(560px, 78vh, 820px);
  }

  .kz-home__hero-skel-copy {
    position: absolute;
    bottom: 170px;
    left: var(--kz-gutter);
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .kz-home__skel-btns {
    display: flex;
    gap: 12px;
  }

  .kz-home__row-skel {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 0 var(--kz-gutter);
  }

  .kz-home__row-skel-track {
    display: flex;
    gap: 16px;
    overflow: hidden;
  }

  .kz-home__empty {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
    padding: 0 var(--kz-gutter);
    color: var(--kz-text-2);
  }

  .kz-home__empty p {
    margin: 0;
  }
</style>
