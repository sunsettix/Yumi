<script lang="ts">
  /**
   * «Коллекции» на странице тайтла: обложки коллекций с этим тайтлом, «Добавить к себе в коллекцию»
   * и «Значки».
   */
  import KzRow from '../../../components/kz/KzRow.svelte';
  import KzFrame from '../../../components/kz/KzFrame.svelte';
  import KzSection from '../../../components/kz/KzSection.svelte';
  import KzButton from '../../../components/kz/KzButton.svelte';
  import type { CollectionCardData } from '../../../components/CollectionCard.svelte';
  import { mapCollectionCard } from '../../../utils/collection';
  import { resolveJacksonRefs } from '../../../utils/jackson-refs';
  import { navigate } from '../../../stores/navigation';
  import { requireAuth } from '../../../stores/auth';
  import UserBadge from '../../../components/UserBadge.svelte';
  import { iconPlus } from '../../../components/icons';
  import type { ApiBadge } from '../../../types/api';
  import { badgeImage } from '../../../utils/badge-collection';
  import ReleaseBadgesSheet from './ReleaseBadgesSheet.svelte';
  import ReleaseAddToCollectionSheet from './ReleaseAddToCollectionSheet.svelte';

  interface Props {
    releaseId: number;
    release: Record<string, unknown>;
  }

  let { releaseId, release }: Props = $props();

  let badgesOpen = $state(false);
  let addOpen = $state(false);

  const isDeleted = $derived(!!release.is_deleted);
  const badgeCount = $derived(Math.max(0, Number(release.badge_count) || 0));
  const badgesPreview = $derived(
    ((release.badges_preview ?? []) as ApiBadge[])
      .filter((b) => b && Number(b.id) > 0)
      .slice(0, 3),
  );
  const collectionCount = $derived(Math.max(0, Number(release.collection_count) || 0));
  const showBadges = $derived(badgeCount > 0 && !isDeleted);

  /** Первые обложки коллекций — тот же запрос, что у страницы «Коллекции с тайтлом» */
  let covers = $state<CollectionCardData[]>([]);
  $effect(() => {
    const id = releaseId;
    const count = collectionCount;
    covers = [];
    const api = window.anixApi?.collection;
    if (!count || isDeleted || !api?.releaseCollections) return;
    let cancelled = false;
    void api.releaseCollections(id, 0, 1)
      .then((raw) => {
        if (cancelled) return;
        const data = resolveJacksonRefs(raw) as { content?: unknown[] } | null;
        covers = ((data?.content ?? []) as Record<string, unknown>[]).map(mapCollectionCard).slice(0, 12);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  });

  function formatCount(n: number): string {
    return n.toLocaleString('ru-RU');
  }

  function openAdd() {
    if (!requireAuth()) return;
    addOpen = true;
  }

  // Кнопка «+» в верхней панели мобильной версии лежит вне страницы
  $effect(() => {
    window.addEventListener('anix:release-add-to-collection', openAdd);
    return () => window.removeEventListener('anix:release-add-to-collection', openAdd);
  });
</script>

{#snippet actions()}
  <div class="links__actions">
    <KzButton variant="glass" size="md" icon={iconPlus(18)} label="Добавить в свою коллекцию" onclick={openAdd} />
    {#if !covers.length && collectionCount > 0}
      <KzButton
        variant="glass"
        size="md"
        label="Все коллекции"
        hint={formatCount(collectionCount)}
        onclick={() => navigate(`/release/${releaseId}/collections`)}
      />
    {/if}
    {#if showBadges}
      <button type="button" class="links__badges" onclick={() => (badgesOpen = true)}>
        {#if badgesPreview.length}
          <span class="links__badge-row" aria-hidden="true">
            {#each badgesPreview as badge (badge.id)}
              <UserBadge url={badgeImage(badge, 'static')} name={badge.name} size="md" showTooltip={false} />
            {/each}
          </span>
        {/if}
        <span>Значки</span>
        <span class="links__count">{formatCount(badgeCount)}</span>
      </button>
    {/if}
  </div>
{/snippet}

{#if covers.length}
  <div class="links">
    <KzRow title="Коллекции" subtitle={formatCount(collectionCount)} href={`/release/${releaseId}/collections`}>
      {#each covers as c (c.id)}
        <KzFrame
          image={c.image ?? ''}
          title={c.title}
          label={c.releaseCount ? `${c.releaseCount} релизов` : undefined}
          icon={null}
          onclick={() => navigate(`/collection/${c.id}`)}
        />
      {/each}
    </KzRow>
    <div class="links__gutter">{@render actions()}</div>
  </div>
{:else}
  <KzSection title="Коллекции">
    {@render actions()}
  </KzSection>
{/if}

{#if badgesOpen}
  <ReleaseBadgesSheet {releaseId} total={badgeCount} onClose={() => (badgesOpen = false)} />
{/if}

{#if addOpen}
  <ReleaseAddToCollectionSheet {releaseId} {release} onClose={() => (addOpen = false)} />
{/if}

<style>
  .links {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .links__gutter {
    padding: 0 var(--kz-gutter);
  }

  .links__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  .links__badges {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    height: 40px;
    padding: 0 14px 0 8px;
    border: 1px solid rgb(255 255 255 / 14%);
    border-radius: var(--kz-radius-sm);
    background: rgb(255 255 255 / 10%);
    color: var(--kz-text);
    font: 600 14px var(--kz-font);
    cursor: pointer;
    backdrop-filter: blur(var(--kz-blur));
    transition: background-color var(--kz-dur-fast) var(--kz-ease);
  }

  .links__badges:hover {
    background: rgb(255 255 255 / 16%);
  }

  .links__badges:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: 3px;
  }

  .links__badge-row {
    display: inline-flex;
    gap: 4px;
  }

  .links__count {
    color: var(--kz-text-2);
    font-weight: 500;
  }
</style>
