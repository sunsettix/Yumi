<script lang="ts">
  import { onMount, tick } from 'svelte';
  import KzRow from '../../../components/kz/KzRow.svelte';
  import KzFrame from '../../../components/kz/KzFrame.svelte';
  import KzSection from '../../../components/kz/KzSection.svelte';
  import { iconX } from '../../../components/icons';
  import {
    formatVideoDate,
    normalizeStreamingPlatforms,
    normalizeVideo,
    normalizeVideoBlocks,
    videoAuthor,
    videoEmbedUrl,
    type ReleaseVideoBlockData,
    type ReleaseVideoItem,
    type ReleaseStreamingPlatform,
  } from '../_videoUtils';
  import { requestOpenExternal } from '../../../utils/external-link';

  interface Props {
    releaseId: number;
    releaseTitle: string;
  }

  let { releaseId }: Props = $props();

  let loading = $state(true);
  let blocks = $state<ReleaseVideoBlockData[]>([]);
  let streamingPlatforms = $state<ReleaseStreamingPlatform[]>([]);
  /** Категория, раскрытая целиком (все видео, а не первые из блока) */
  let fullCategoryId = $state<number | null>(null);
  let categoryVideos = $state<ReleaseVideoItem[]>([]);
  let categoryLoading = $state(false);
  let playing = $state<{ video: ReleaseVideoItem; categoryId: number } | null>(null);
  let playerEl = $state<HTMLElement | null>(null);

  const hasContent = $derived(blocks.length > 0 || streamingPlatforms.length > 0);
  const embedSrc = $derived(playing ? videoEmbedUrl(playing.video) : '');

  /** Блок в списке короче полной категории: API отдаёт первые видео */
  const BLOCK_PREVIEW = 3;

  async function loadVideos() {
    if (!window.anixApi) return;
    loading = true;
    try {
      const data = await window.anixApi.release.getVideos(releaseId) as Record<string, unknown>;
      blocks = normalizeVideoBlocks(data.blocks);
      streamingPlatforms = normalizeStreamingPlatforms(data.streaming_platforms);
    } catch {
      blocks = [];
      streamingPlatforms = [];
    } finally {
      loading = false;
    }
  }

  async function openFullCategory(categoryId: number, seed: ReleaseVideoItem[]) {
    fullCategoryId = categoryId;
    categoryVideos = seed;
    if (!window.anixApi) return;
    categoryLoading = true;
    try {
      for (const page of [0, 1]) {
        const data = await window.anixApi.release.getVideoInCategory(releaseId, categoryId, page) as Record<string, unknown>;
        const content = Array.isArray(data.content) ? data.content : [];
        if (!content.length) break;
        const mapped = content.map((v) => normalizeVideo(v as Record<string, unknown>));
        if (fullCategoryId !== categoryId) return;
        categoryVideos = page === 0 ? mapped : [...categoryVideos, ...mapped];
        if (content.length < 25) break;
      }
    } catch {
      /* остаются первые видео блока */
    } finally {
      categoryLoading = false;
    }
  }

  function videosOf(block: ReleaseVideoBlockData): ReleaseVideoItem[] {
    return fullCategoryId === block.category.id ? categoryVideos : block.videos;
  }

  function videoLabel(video: ReleaseVideoItem): string {
    const parts = [video.hosting?.name || videoAuthor(video)];
    if (video.timestamp) parts.push(formatVideoDate(video.timestamp));
    return parts.filter(Boolean).join(' · ');
  }

  async function playVideo(video: ReleaseVideoItem, categoryId: number) {
    playing = { video, categoryId };
    await tick();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    playerEl?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
  }

  function openPlatform(url: string) {
    requestOpenExternal(url);
  }

  onMount(() => {
    void loadVideos();
  });
</script>

{#if !loading && hasContent}
  <div class="vid">
    {#if streamingPlatforms.length > 0}
      <KzSection title="Смотреть официально">
        <div class="vid__platforms">
          {#each streamingPlatforms as platform (platform.id)}
            <button type="button" class="vid__platform" onclick={() => openPlatform(platform.url)}>
              {#if platform.icon}<img src={platform.icon} alt="" loading="lazy" decoding="async" />{/if}
              <span>{platform.name}</span>
            </button>
          {/each}
        </div>
      </KzSection>
    {/if}

    {#each blocks as block (block.category.id)}
      {#if playing && playing.categoryId === block.category.id && embedSrc}
        <div class="vid__player" bind:this={playerEl}>
          <div class="vid__frame">
            <iframe
              src={embedSrc}
              title={playing.video.title || 'Видео'}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowfullscreen
            ></iframe>
          </div>
          <div class="vid__player-bar">
            <span class="vid__player-title">{playing.video.title}</span>
            <button type="button" class="vid__close" aria-label="Закрыть видео" onclick={() => (playing = null)}>
              {@html iconX(18)}
            </button>
          </div>
        </div>
      {/if}

      <KzRow title={block.category.name}>
        {#each videosOf(block) as video (video.id)}
          <KzFrame
            plain
            image={video.image}
            title={video.title || block.category.name}
            label={videoLabel(video)}
            emphasis={playing?.video.id === video.id}
            onclick={() => void playVideo(video, block.category.id)}
          />
        {/each}
        {#if fullCategoryId !== block.category.id && block.videos.length >= BLOCK_PREVIEW}
          <button
            type="button"
            class="vid__more"
            onclick={() => void openFullCategory(block.category.id, block.videos)}
          >Все видео</button>
        {:else if fullCategoryId === block.category.id && categoryLoading}
          <span class="vid__more vid__more--busy" aria-live="polite">Загрузка…</span>
        {/if}
      </KzRow>
    {/each}
  </div>
{/if}

<style>
  .vid {
    display: flex;
    flex-direction: column;
    gap: 32px;
  }

  .vid__platforms {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .vid__platform {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 38px;
    padding: 0 14px 0 8px;
    border: 1px solid var(--kz-border);
    border-radius: 999px;
    background: var(--kz-surface-2);
    color: var(--kz-text);
    font: 600 13.5px var(--kz-font);
    cursor: pointer;
    transition: background-color var(--kz-dur-fast) var(--kz-ease);
  }

  .vid__platform:hover {
    background: var(--kz-surface-3);
  }

  .vid__platform:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: 2px;
  }

  .vid__platform img {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    object-fit: cover;
  }

  .vid__player {
    width: min(960px, calc(100% - 2 * var(--kz-gutter)));
    margin: 0 var(--kz-gutter);
    scroll-margin: calc(var(--kz-topbar-h) + 16px) 0 24px;
  }

  .vid__frame {
    position: relative;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: var(--kz-radius-lg);
    background: #000;
    box-shadow: 0 30px 80px rgb(0 0 0 / 50%);
  }

  .vid__frame iframe {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
  }

  .vid__player-bar {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 12px;
  }

  .vid__player-title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-size: 15px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .vid__close {
    display: grid;
    flex: none;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 1px solid var(--kz-border);
    border-radius: 50%;
    background: var(--kz-surface-2);
    color: var(--kz-text);
    cursor: pointer;
  }

  .vid__close:hover {
    background: var(--kz-surface-3);
  }

  .vid__more {
    display: grid;
    flex: none;
    place-items: center;
    width: 180px;
    aspect-ratio: 16 / 9;
    align-self: flex-start;
    border: 1px dashed rgb(255 255 255 / 18%);
    border-radius: var(--kz-radius);
    background: var(--kz-surface-1);
    color: var(--kz-text-2);
    font: 600 14px var(--kz-font);
    cursor: pointer;
    transition:
      background-color var(--kz-dur-fast) var(--kz-ease),
      color var(--kz-dur-fast) var(--kz-ease);
  }

  .vid__more:hover {
    background: var(--kz-surface-2);
    color: var(--kz-text);
  }

  .vid__more--busy {
    cursor: default;
  }
</style>
