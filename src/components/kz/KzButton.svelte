<script lang="ts">
  interface Props {
    variant?: 'primary' | 'glass' | 'round';
    size?: 'lg' | 'md';
    /** SVG-разметка из components/icons */
    icon?: string;
    label?: string;
    /** Приглушённый текст после подписи («10 серия») */
    hint?: string;
    ariaLabel?: string;
    disabled?: boolean;
    type?: 'button' | 'submit';
    /** Ссылка на кнопку — якорь для меню */
    el?: HTMLButtonElement | null;
    onclick?: (e: MouseEvent) => void;
  }

  let {
    variant = 'primary',
    size = 'lg',
    icon,
    label,
    hint,
    ariaLabel,
    disabled = false,
    type = 'button',
    el = $bindable(null),
    onclick,
  }: Props = $props();
</script>

<button
  bind:this={el}
  {type}
  class="kz-btn kz-btn--{variant} kz-btn--{size}"
  {disabled}
  aria-label={ariaLabel}
  title={variant === 'round' ? ariaLabel : undefined}
  {onclick}
>
  {#if icon}<span class="kz-btn__icon" aria-hidden="true">{@html icon}</span>{/if}
  {#if label}<span class="kz-btn__label">{label}</span>{/if}
  {#if hint}<small class="kz-btn__hint">{hint}</small>{/if}
</button>

<style>
  .kz-btn {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    gap: 10px;
    border: 1px solid transparent;
    color: var(--kz-text);
    font-family: var(--kz-font);
    white-space: nowrap;
    cursor: pointer;
    transition:
      background-color var(--kz-dur-fast) var(--kz-ease),
      box-shadow var(--kz-dur) var(--kz-ease),
      transform var(--kz-dur-fast) var(--kz-ease),
      opacity var(--kz-dur-fast) var(--kz-ease);
  }

  .kz-btn--lg {
    height: 54px;
    padding: 0 26px;
    border-radius: var(--kz-radius-lg);
    font-size: 15.5px;
    font-weight: 700;
  }

  .kz-btn--md {
    height: 40px;
    padding: 0 16px;
    border-radius: var(--kz-radius-sm);
    font-size: 14px;
    font-weight: 600;
  }

  .kz-btn:active:not(:disabled) {
    transform: scale(0.97);
  }

  .kz-btn:focus-visible {
    outline: 2px solid var(--kz-accent);
    outline-offset: 3px;
  }

  .kz-btn:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .kz-btn__icon {
    display: inline-flex;
  }

  .kz-btn__icon :global(svg) {
    width: 18px;
    height: 18px;
  }

  .kz-btn__hint {
    font-size: 14px;
    font-weight: 500;
    color: var(--kz-text-2);
  }

  /* Главная: светлая плашка с тёплым свечением акцента */
  .kz-btn--primary {
    background: var(--kz-text);
    color: #0a0a0c;
    box-shadow: 0 10px 40px rgb(var(--kz-accent-rgb) / 0.18);
  }

  .kz-btn--primary:hover:not(:disabled) {
    background: #fff;
    box-shadow: 0 12px 44px rgb(var(--kz-accent-rgb) / 0.3);
  }

  .kz-btn--primary .kz-btn__hint {
    color: rgb(10 10 12 / 0.55);
  }

  .kz-btn--glass {
    border-color: rgb(255 255 255 / 0.14);
    background: rgb(255 255 255 / 0.1);
    backdrop-filter: blur(var(--kz-blur));
    color: #fff;
  }

  .kz-btn--glass:hover:not(:disabled) {
    background: rgb(255 255 255 / 0.16);
  }

  .kz-btn--round {
    padding: 0;
    border-color: rgb(255 255 255 / 0.12);
    background: rgb(255 255 255 / 0.06);
    backdrop-filter: blur(var(--kz-blur));
  }

  .kz-btn--round.kz-btn--lg {
    width: 54px;
  }

  .kz-btn--round.kz-btn--md {
    width: 40px;
  }

  .kz-btn--round:hover:not(:disabled) {
    background: rgb(255 255 255 / 0.12);
  }

  @media (prefers-reduced-motion: reduce) {
    .kz-btn {
      transition: none;
    }

    .kz-btn:active:not(:disabled) {
      transform: none;
    }
  }
</style>
