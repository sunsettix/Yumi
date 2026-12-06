<script lang="ts">
  import type { Snippet } from 'svelte';
  import KzSection from '../../../components/kz/KzSection.svelte';
  import ReleaseMetaInfoIcon from './ReleaseMetaInfoIcon.svelte';
  import { openSearchPage } from '../../../search-controller';
  import type { ReleaseMetaInfoRow } from '../_metaInfo';

  interface Props {
    rows: ReleaseMetaInfoRow[];
    /** Справа: рейтинг и списки */
    children?: Snippet;
  }

  let { rows, children }: Props = $props();
</script>

<KzSection title="О тайтле">
  <div class="about">
    {#if rows.length}
      <ul class="about__facts">
        {#each rows as row, i (i)}
          <li class="about__row">
            <ReleaseMetaInfoIcon kind={row.kind} country={row.country} />
            <span class="about__text">
              {#each row.segments as seg, k (k)}
                {#if seg.query}
                  <button
                    type="button"
                    class="about__link"
                    onclick={() => openSearchPage(seg.query!, 'releases', seg.searchBy ?? 0)}
                  >{seg.text}</button>
                {:else}{seg.text}{/if}
              {/each}
            </span>
          </li>
        {/each}
      </ul>
    {/if}
    {#if children}<div class="about__side">{@render children()}</div>{/if}
  </div>
</KzSection>

<style>
  .about {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(340px, 440px);
    gap: 28px clamp(28px, 4vw, 64px);
    align-items: start;
  }

  .about__facts {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .about__row {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 32px;
    color: var(--kz-text-2);
    font-size: 14.5px;
    line-height: 1.5;
  }

  .about__text {
    min-width: 0;
  }

  .about__link {
    display: inline;
    padding: 0;
    border: 0;
    background: none;
    color: var(--kz-text);
    font: inherit;
    font-weight: 500;
    text-decoration: underline;
    text-decoration-color: rgb(255 255 255 / 20%);
    text-underline-offset: 3px;
    cursor: pointer;
    transition:
      color var(--kz-dur-fast) var(--kz-ease),
      text-decoration-color var(--kz-dur-fast) var(--kz-ease);
  }

  .about__link:hover,
  .about__link:focus-visible {
    outline: none;
    color: var(--kz-accent);
    text-decoration-color: currentColor;
  }

  /* Рейтинг ничего не нарисовал (анонс без списков) — колонка не нужна */
  .about__side:not(:has(*)) {
    display: none;
  }

  @media (max-width: 1100px) {
    .about {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
