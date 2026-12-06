<script lang="ts">
  import type { Snippet } from 'svelte';
  import { navigate } from '../../stores/navigation';
  import { iconChevronRight } from '../icons';

  interface Props {
    title: string;
    subtitle?: string;
    /** Ссылка «Все» на полный список */
    href?: string;
    id?: string;
    /** Кнопки справа в заголовке */
    actions?: Snippet;
    children: Snippet;
  }

  let { title, subtitle, href, id, actions, children }: Props = $props();
</script>

<section class="kz-section" {id} aria-label={title}>
  <header class="kz-section__head">
    <h2 class="kz-section__title">{title}</h2>
    {#if subtitle}<span class="kz-section__sub">{subtitle}</span>{/if}
    {#if actions || href}
      <div class="kz-section__actions">
        {#if actions}{@render actions()}{/if}
        {#if href}
          <a
            class="kz-section__all"
            {href}
            onclick={(e) => {
              e.preventDefault();
              navigate(href);
            }}
          >
            Все<span aria-hidden="true">{@html iconChevronRight(14)}</span>
          </a>
        {/if}
      </div>
    {/if}
  </header>
  <div class="kz-section__body">
    {@render children()}
  </div>
</section>

<style>
  .kz-section {
    position: relative;
    padding: 0 var(--kz-gutter);
    scroll-margin-top: calc(var(--kz-topbar-h) + 16px);
  }

  .kz-section__head {
    display: flex;
    align-items: baseline;
    gap: 14px;
    min-height: 34px;
    margin-bottom: 16px;
  }

  .kz-section__title {
    margin: 0;
    color: var(--kz-text);
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.02em;
  }

  .kz-section__sub {
    color: var(--kz-text-3);
    font-size: 13px;
  }

  .kz-section__actions {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-left: auto;
    align-self: center;
  }

  .kz-section__all {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    color: var(--kz-text-2);
    font-size: 13px;
    font-weight: 600;
    text-decoration: none;
    transition: color var(--kz-dur-fast) var(--kz-ease);
  }

  .kz-section__all:hover {
    color: var(--kz-text);
  }
</style>
