<script lang="ts">
  interface Props {
    label: string;
    selected?: boolean;
    /** Число после подписи («24») */
    count?: number | string;
    /** SVG-разметка из components/icons */
    icon?: string;
    /** CSS-цвет точки перед подписью */
    dot?: string;
    disabled?: boolean;
    title?: string;
    /** Ссылка на кнопку — якорь для меню */
    el?: HTMLButtonElement | null;
    onclick?: (e: MouseEvent) => void;
  }

  let {
    label,
    selected = false,
    count,
    icon,
    dot,
    disabled = false,
    title,
    el = $bindable(null),
    onclick,
  }: Props = $props();
</script>

<button
  bind:this={el}
  type="button"
  class="kz-chip"
  class:kz-chip--selected={selected}
  aria-pressed={selected}
  {disabled}
  {title}
  {onclick}
>
  {#if dot}<span class="kz-chip__dot" style:background={dot} aria-hidden="true"></span>{/if}
  {#if icon}<span class="kz-chip__icon" aria-hidden="true">{@html icon}</span>{/if}
  <span class="kz-chip__label">{label}</span>
  {#if count != null && count !== ''}<span class="kz-chip__count">{count}</span>{/if}
</button>

<style>
  .kz-chip {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 8px;
    max-width: 280px;
    height: 34px;
    padding: 0 14px;
    border: 1px solid transparent;
    border-radius: 999px;
    background: var(--kz-surface-2);
    color: var(--kz-text-2);
    font-family: var(--kz-font);
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition:
      background-color var(--kz-dur-fast) var(--kz-ease),
      border-color var(--kz-dur-fast) var(--kz-ease),
      color var(--kz-dur-fast) var(--kz-ease);
  }

  .kz-chip:hover:not(:disabled) {
    background: var(--kz-surface-3);
    color: var(--kz-text);
  }

  .kz-chip:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: 2px;
  }

  .kz-chip:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .kz-chip--selected,
  .kz-chip--selected:hover:not(:disabled) {
    border-color: rgb(var(--kz-accent-rgb) / 55%);
    background: rgb(var(--kz-accent-rgb) / 16%);
    color: var(--kz-accent);
  }

  .kz-chip__dot {
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }

  .kz-chip__icon {
    display: inline-flex;
    flex: none;
  }

  .kz-chip__label {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .kz-chip__count {
    flex: none;
    color: var(--kz-text-3);
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }

  .kz-chip--selected .kz-chip__count {
    color: rgb(var(--kz-accent-rgb) / 75%);
  }
</style>
