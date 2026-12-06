<script lang="ts">
  import { toasts } from '../stores/toast';
  import { iconCheck, iconInfo, iconX } from './icons';

  const ICONS = { ok: iconCheck(14), err: iconX(14), info: iconInfo(14) } as const;
</script>

<div class="kz-toasts" role="status" aria-live="polite">
  {#each $toasts as t (t.id)}
    <div class="kz-toast kz-toast--{t.type}" class:kz-toast--leaving={t.leaving}>
      <span class="kz-toast__icon" aria-hidden="true">{@html ICONS[t.type]}</span>
      <span class="kz-toast__text">{t.message}</span>
    </div>
  {/each}
</div>

<style>
  .kz-toasts {
    position: fixed;
    bottom: 28px;
    left: 50%;
    z-index: 10001;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    transform: translateX(-50%);
    pointer-events: none;
  }

  .kz-toast {
    display: flex;
    align-items: center;
    gap: 10px;
    max-width: min(560px, calc(100vw - 48px));
    padding: 10px 18px 10px 10px;
    border: 1px solid var(--kz-border);
    border-radius: 14px;
    background: rgb(16 16 20 / 82%);
    box-shadow: 0 12px 40px rgb(0 0 0 / 45%);
    color: var(--kz-text);
    font-family: var(--kz-font);
    font-size: 14px;
    font-weight: 500;
    line-height: 1.35;
    backdrop-filter: blur(var(--kz-blur));
    animation: kz-toast-in 220ms var(--kz-ease) both;
  }

  .kz-toast--leaving {
    animation: kz-toast-out 180ms var(--kz-ease) both;
  }

  .kz-toast__icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: rgb(255 255 255 / 8%);
    color: var(--kz-text-2);
  }

  .kz-toast--ok .kz-toast__icon {
    background: rgb(var(--kz-accent-rgb) / 18%);
    color: var(--kz-accent);
  }

  .kz-toast--err .kz-toast__icon {
    background: rgb(255 107 91 / 18%);
    color: #ff6b5b;
  }

  .kz-toast__text {
    overflow-wrap: anywhere;
  }

  @keyframes kz-toast-in {
    from {
      opacity: 0;
      transform: translateY(10px);
    }

    to {
      opacity: 1;
      transform: none;
    }
  }

  @keyframes kz-toast-out {
    from {
      opacity: 1;
      transform: none;
    }

    to {
      opacity: 0;
      transform: translateY(-6px);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .kz-toast {
      animation-name: kz-fade-in;
    }

    .kz-toast--leaving {
      animation-name: kz-fade-out;
    }

    @keyframes kz-fade-in {
      from {
        opacity: 0;
      }
    }

    @keyframes kz-fade-out {
      to {
        opacity: 0;
      }
    }
  }
</style>
