<script lang="ts">
  import { onMount } from 'svelte';
  import UiV2SettingsToggle from '../../../components/uikit-v2/UiV2SettingsToggle.svelte';

  type Props = {
    /** Встроено в другую страницу — без заглушки «нечего настраивать». */
    embedded?: boolean;
  };
  let { embedded = false }: Props = $props();

  let hasElectron = $state(false);
  let minimizeToTray = $state(false);
  let adaptiveAcceleration = $state(true);
  let behaviorLoaded = $state(false);

  async function loadBehavior() {
    if (!window.electron?.getSettings) return;
    hasElectron = true;
    const settings = await window.electron.getSettings();
    minimizeToTray = settings.minimizeToTray ?? false;
    adaptiveAcceleration = settings.adaptiveAcceleration !== false;
    behaviorLoaded = true;
  }

  function saveTray(checked: boolean) {
    minimizeToTray = checked;
    window.electron?.saveSettings?.({ minimizeToTray: checked });
    window.dispatchEvent(new CustomEvent('anix:minimizeToTrayChanged', {
      detail: { minimizeToTray: checked },
    }));
  }

  function saveAccel(checked: boolean) {
    adaptiveAcceleration = checked;
    window.electron?.saveSettings?.({ adaptiveAcceleration: checked });
  }

  onMount(() => void loadBehavior());
</script>

<div class="uiv2-settings">
  {#if !hasElectron}
    {#if !embedded}<p class="uiv2-settings__status">Здесь нечего настраивать в этой сборке.</p>{/if}
  {:else if !behaviorLoaded}
    <p class="uiv2-settings__status">Загрузка…</p>
  {:else}
    <section class="uiv2-settings__block">
      <h3 class="uiv2-settings__title">Окно</h3>
      <div class="uiv2-settings__group">
        <UiV2SettingsToggle
          label="Сворачивать в трей при закрытии"
          description="Окно скрывается в системный трей вместо выхода"
          checked={minimizeToTray} onChange={saveTray}
        />
        <UiV2SettingsToggle
          label="Адаптивное ускорение"
          description="Использовать аппаратное ускорение (GPU). Может повысить производительность, но иногда вызывает артефакты. Требуется перезапуск."
          checked={adaptiveAcceleration} onChange={saveAccel}
        />
      </div>
    </section>
  {/if}
</div>
