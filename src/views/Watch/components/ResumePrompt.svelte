<script lang="ts">
  import KzButton from '../../../components/kz/KzButton.svelte';
  import { iconPlay } from '../../../components/icons';
  import { fmtTime } from '../_utils';

  interface Props {
    position: number;
    duration: number;
    onaccept: () => void;
    ondecline: () => void;
  }

  let { position, duration, onaccept, ondecline }: Props = $props();

  const pct = $derived(duration > 0 ? Math.min(100, (position / duration) * 100) : 0);

  function focusFirstButton(el: HTMLElement) {
    el.querySelector('button')?.focus();
  }
</script>

<!-- Handlers only keep clicks from reaching the video under the card. -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<div
  class="resume-prompt"
  role="dialog"
  tabindex="-1"
  aria-label="Продолжить просмотр"
  onclick={(e) => e.stopPropagation()}
  onpointerdown={(e) => e.stopPropagation()}
>
  <div class="resume-prompt__text">
    <strong class="resume-prompt__title">Продолжить с {fmtTime(position)}?</strong>
    <span class="resume-prompt__sub">Вы остановились на {fmtTime(position)} из {fmtTime(duration)}</span>
  </div>
  <div class="resume-prompt__bar" aria-hidden="true">
    <span class="resume-prompt__bar-fill" style:width="{pct}%"></span>
  </div>
  <div class="resume-prompt__actions" use:focusFirstButton>
    <KzButton variant="primary" size="md" icon={iconPlay(16)} label={`Продолжить с ${fmtTime(position)}`} onclick={onaccept} />
    <KzButton variant="glass" size="md" label="Сначала" onclick={ondecline} />
  </div>
</div>

<style>
  .resume-prompt {
    position: absolute;
    left: 50%;
    bottom: clamp(7rem, 16vh, 10.5rem);
    z-index: 13;
    display: flex;
    flex-direction: column;
    gap: 14px;
    width: min(calc(100% - 2rem), 25rem);
    padding: 18px;
    border: 1px solid var(--kz-border);
    border-radius: var(--kz-radius-lg);
    background: rgb(18 18 22 / 80%);
    box-shadow: 0 24px 64px rgb(0 0 0 / 50%);
    color: var(--kz-text);
    font-family: var(--kz-font);
    transform: translateX(-50%);
    backdrop-filter: blur(var(--kz-blur)) saturate(1.3);
    animation: resume-prompt-in 260ms var(--kz-ease) both;
  }

  .resume-prompt__text {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .resume-prompt__title {
    font-size: 17px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }

  .resume-prompt__sub {
    color: var(--kz-text-2);
    font-size: 13px;
  }

  .resume-prompt__bar {
    height: 3px;
    overflow: hidden;
    border-radius: 3px;
    background: rgb(255 255 255 / 14%);
  }

  .resume-prompt__bar-fill {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--kz-accent);
  }

  .resume-prompt__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .resume-prompt__actions :global(.kz-btn:first-child) {
    flex: 1;
  }

  @keyframes resume-prompt-in {
    from {
      opacity: 0;
      transform: translate(-50%, 8px);
    }

    to {
      opacity: 1;
      transform: translate(-50%, 0);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .resume-prompt {
      animation-name: resume-prompt-fade;
    }

    @keyframes resume-prompt-fade {
      from {
        opacity: 0;
      }
    }
  }
</style>
