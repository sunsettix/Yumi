<script lang="ts" module>
  export interface KzMenuItem {
    id: string;
    label: string;
    /** SVG-разметка из components/icons */
    icon?: string;
    danger?: boolean;
    /** Выбранный пункт: галочка справа */
    checked?: boolean;
    onSelect: () => void;
  }
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import { iconCheck } from '../icons';

  interface Props {
    open?: boolean;
    /** Кнопка, под которой раскрывается меню */
    anchor: HTMLElement | null;
    items: KzMenuItem[];
    /** Правый край меню по правому краю якоря (по умолчанию) или левый по левому */
    align?: 'end' | 'start';
    label?: string;
  }

  let { open = $bindable(false), anchor, items, align = 'end', label = 'Меню' }: Props = $props();

  let menuEl = $state<HTMLDivElement | null>(null);
  let top = $state(0);
  let left = $state(0);

  /** Меню живёт в body: у верхней панели backdrop-filter, иначе fixed считался бы от неё. */
  function portal(node: HTMLElement) {
    document.body.appendChild(node);
    return { destroy: () => node.remove() };
  }

  function place() {
    if (!anchor || !menuEl) return;
    const r = anchor.getBoundingClientRect();
    const w = menuEl.offsetWidth;
    top = Math.round(r.bottom + 8);
    const x = align === 'end' ? r.right - w : r.left;
    left = Math.round(Math.min(Math.max(8, x), window.innerWidth - w - 8));
  }

  function focusables(): HTMLButtonElement[] {
    return menuEl ? [...menuEl.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')] : [];
  }

  function close(returnFocus = true) {
    open = false;
    if (returnFocus) anchor?.focus();
  }

  function select(item: KzMenuItem) {
    close(false);
    item.onSelect();
  }

  function onKeydown(e: KeyboardEvent) {
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const list = focusables();
    if (!list.length) return;
    const i = list.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
    list[next]?.focus();
  }

  function onPointerDown(e: PointerEvent) {
    if (!open) return;
    const t = e.target as Node;
    if (menuEl?.contains(t) || anchor?.contains(t)) return;
    close(false);
  }

  $effect(() => {
    if (!open) return;
    void tick().then(() => {
      place();
      focusables()[0]?.focus();
    });
    const onResize = () => place();
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeydown, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeydown, true);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  });
</script>

{#if open}
  <div
    class="kz-menu"
    role="menu"
    aria-label={label}
    bind:this={menuEl}
    use:portal
    style="top: {top}px; left: {left}px; max-height: calc(100vh - {top}px - 12px)"
  >
    {#each items as item (item.id)}
      <button
        type="button"
        role="menuitem"
        class="kz-menu__item"
        class:kz-menu__item--danger={item.danger}
        class:kz-menu__item--checked={item.checked}
        aria-current={item.checked ? 'true' : undefined}
        onclick={() => select(item)}
      >
        {#if item.icon}<span class="kz-menu__icon" aria-hidden="true">{@html item.icon}</span>{/if}
        <span class="kz-menu__label">{item.label}</span>
        {#if item.checked}<span class="kz-menu__check" aria-hidden="true">{@html iconCheck(16)}</span>{/if}
      </button>
    {/each}
  </div>
{/if}

<style>
  .kz-menu {
    position: fixed;
    z-index: 2000;
    display: flex;
    flex-direction: column;
    min-width: 220px;
    max-width: min(360px, calc(100vw - 16px));
    padding: 6px;
    overflow-y: auto;
    overscroll-behavior: contain;
    border: 1px solid var(--kz-border);
    border-radius: var(--kz-radius);
    background: rgb(18 18 22 / 0.86);
    box-shadow: 0 24px 60px rgb(0 0 0 / 0.5);
    backdrop-filter: blur(var(--kz-blur)) saturate(1.4);
    font-family: var(--kz-font);
    animation: kz-menu-in 160ms var(--kz-ease);
    -webkit-app-region: no-drag;
  }

  @keyframes kz-menu-in {
    from {
      opacity: 0;
      transform: translateY(-4px) scale(0.98);
    }
  }

  .kz-menu__item {
    display: flex;
    flex: none;
    align-items: center;
    gap: 10px;
    width: 100%;
    height: 38px;
    padding: 0 12px;
    border: 0;
    border-radius: 10px;
    background: none;
    color: var(--kz-text-2);
    font: 500 14px var(--kz-font);
    text-align: left;
    cursor: pointer;
    transition:
      background-color var(--kz-dur-fast) var(--kz-ease),
      color var(--kz-dur-fast) var(--kz-ease);
  }

  .kz-menu__item:hover,
  .kz-menu__item:focus-visible {
    outline: none;
    background: var(--kz-surface-2);
    color: var(--kz-text);
  }

  .kz-menu__item--danger:hover,
  .kz-menu__item--danger:focus-visible {
    color: #ff7b6b;
  }

  .kz-menu__icon {
    display: inline-flex;
    opacity: 0.8;
  }

  .kz-menu__label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .kz-menu__item--checked {
    color: var(--kz-text);
  }

  .kz-menu__check {
    display: inline-flex;
    margin-left: auto;
    color: var(--kz-accent);
  }

  .kz-menu__icon :global(svg) {
    width: 18px;
    height: 18px;
  }

  @media (prefers-reduced-motion: reduce) {
    .kz-menu {
      animation: none;
    }
  }
</style>
