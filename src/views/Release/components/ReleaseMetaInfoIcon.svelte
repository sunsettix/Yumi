<script lang="ts">
  import {
    iconFilm,
    iconGlobe,
    iconTv,
    iconPalette,
    iconBookOpen,
    iconTags,
  } from '../../../components/icons';
  import { countryToFlagCode } from '../../../utils/countryFlags';
  import type { ReleaseMetaIconKind } from '../_metaInfo';

  interface Props {
    kind: ReleaseMetaIconKind;
    country?: string;
  }

  let { kind, country }: Props = $props();

  const flagCode = $derived(kind === 'country' ? countryToFlagCode(country) : null);
  const META_ICON_SIZE = 16;
</script>

<span class="kz-meta-icon" aria-hidden="true">
  {#if flagCode}
    <span class="fi fi-{flagCode} kz-meta-icon__flag"></span>
  {:else if kind === 'country'}
    {@html iconGlobe(META_ICON_SIZE)}
  {:else if kind === 'episodes'}
    {@html iconFilm(META_ICON_SIZE)}
  {:else if kind === 'category'}
    {@html iconTv(META_ICON_SIZE)}
  {:else if kind === 'credits'}
    {@html iconPalette(META_ICON_SIZE)}
  {:else if kind === 'source'}
    {@html iconBookOpen(META_ICON_SIZE)}
  {:else if kind === 'genres'}
    {@html iconTags(META_ICON_SIZE)}
  {/if}
</span>

<style>
  .kz-meta-icon {
    display: inline-grid;
    flex: none;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 10px;
    background: var(--kz-surface-2);
    color: var(--kz-text-3);
  }

  .kz-meta-icon__flag {
    width: 18px;
    height: 13px;
    border-radius: 2px;
    background-size: cover;
  }
</style>
