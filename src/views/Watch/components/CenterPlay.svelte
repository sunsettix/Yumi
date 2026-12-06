<script lang="ts">
  import { iconPlay } from '../../../components/icons';

  interface Props {
    paused: boolean;
    onplay: () => void;
  }

  let { paused, onplay }: Props = $props();
</script>

<div class="watch-page__center-play" class:watch-page__center-play--hidden={!paused}>
  <button
    type="button"
    class="watch-page__center-play-btn"
    aria-label="Воспроизвести"
    title="Воспроизвести"
    tabindex={paused ? 0 : -1}
    onclick={onplay}
  >
    {@html iconPlay(36)}
  </button>
</div>
