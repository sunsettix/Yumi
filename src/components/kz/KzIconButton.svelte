<script lang="ts">
  interface Props {
    /** SVG-разметка из components/icons */
    icon: string;
    /** Подпись для экранного диктора и подсказка при наведении */
    label: string;
    /** Точка акцента (непрочитанное) */
    dot?: boolean;
    active?: boolean;
    disabled?: boolean;
    onclick?: (e: MouseEvent) => void;
  }

  let { icon, label, dot = false, active = false, disabled = false, onclick }: Props = $props();
</script>

<button
  type="button"
  class="kz-icon-btn"
  class:kz-icon-btn--active={active}
  aria-label={label}
  aria-pressed={active || undefined}
  title={label}
  {disabled}
  {onclick}
>
  <span class="kz-icon-btn__icon" aria-hidden="true">{@html icon}</span>
  {#if dot}<span class="kz-icon-btn__dot" aria-hidden="true"></span>{/if}
</button>

<style>
  .kz-icon-btn {
    position: relative;
    display: grid;
    flex: none;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border: 0;
    border-radius: var(--kz-radius-sm);
    background: rgb(255 255 255 / 0.06);
    color: var(--kz-text-2);
    cursor: pointer;
    transition:
      background-color var(--kz-dur-fast) var(--kz-ease),
      color var(--kz-dur-fast) var(--kz-ease);
  }

  .kz-icon-btn:hover:not(:disabled),
  .kz-icon-btn--active {
    background: rgb(255 255 255 / 0.12);
    color: var(--kz-text);
  }

  .kz-icon-btn:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: 2px;
  }

  .kz-icon-btn:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .kz-icon-btn__icon {
    display: inline-flex;
  }

  .kz-icon-btn__icon :global(svg) {
    width: 20px;
    height: 20px;
  }

  .kz-icon-btn__dot {
    position: absolute;
    top: 8px;
    right: 9px;
    width: 8px;
    height: 8px;
    border: 2px solid #1a1814;
    border-radius: 50%;
    background: var(--kz-accent);
  }
</style>
