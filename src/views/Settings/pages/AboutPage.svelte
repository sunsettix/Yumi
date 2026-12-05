<script lang="ts">
  import { onMount } from 'svelte';
  import UiV2Button from '../../../components/uikit-v2/UiV2Button.svelte';
  import { requestOpenExternal } from '../../../utils/external-link';

  const GITHUB_URL = 'https://github.com/sunsettix/yumi';
  const ORIGINAL_URL = 'https://github.com/Maks1mio/anixapp';

  let version = $state('—');

  onMount(async () => {
    try {
      if (typeof window.electron?.getVersions === 'function') {
        const v = await window.electron.getVersions();
        if (v?.app) version = `v${v.app}`;
      } else if (typeof (window.electron as { getAppVersion?: () => Promise<string> })?.getAppVersion === 'function') {
        const v = await (window.electron as { getAppVersion: () => Promise<string> }).getAppVersion();
        if (v) version = `v${v}`;
      } else if (__ANIXAPP_VERSION__) {
        version = `v${__ANIXAPP_VERSION__}`;
      }
    } catch {}
  });
</script>

<div class="uiv2-settings uiv2-settings--about">
  <div class="uiv2-settings__logo">
    <img
      src="./logo/512x512.png"
      alt=""
      class="uiv2-settings__logo-img"
      onerror={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
    />
  </div>
  <div class="uiv2-settings__about-id">
    <h2 class="uiv2-settings__name">Yumi</h2>
    <p class="uiv2-settings__version">{version}</p>
  </div>
  <p class="uiv2-settings__lead">
    Бесплатный клиент Anixart для ПК — без рекламы и подписок.
    Основано на
    <a
      href={ORIGINAL_URL}
      class="uiv2-settings__link"
      onclick={(e) => { e.preventDefault(); requestOpenExternal(ORIGINAL_URL); }}
    >AnixApp</a>
    от Maks1mio · PolyForm Noncommercial 1.0.0.
  </p>
  <UiV2Button
    label="Исходный код на GitHub"
    variant="chrome"
    onclick={() => requestOpenExternal(GITHUB_URL)}
  />
</div>
