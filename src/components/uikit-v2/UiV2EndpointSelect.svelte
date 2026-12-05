<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import UiV2Select, { type UiV2SelectOption } from './UiV2Select.svelte';
  import {
    SELECTABLE_API_ENDPOINTS,
    normalizeSelectableApiEndpoint,
    DEFAULT_API_ENDPOINT,
  } from '../../constants/apiEndpoints';
  import {
    endpointFlagIconHtml,
    staticEndpointCountry,
  } from '../../utils/endpointCountry';
  import {
    endpointHostLabel,
    endpointPingStatus,
    endpointStatusDesc,
    isBlockedRfEndpoint,
    pingEndpointStates,
    resolveEndpointCountries,
    type EndpointCountryInfo,
    type EndpointPingState,
  } from '../../utils/endpointPing';

  type Props = {
    label?: string;
    appearance?: 'default' | 'row';
    /** Сохранять выбор через anixApi.client.setBaseUrl */
    persist?: boolean;
    /** Интервал обновления ping, мс */
    pingIntervalMs?: number;
    disabled?: boolean;
    class?: string;
    /** Доступное имя, если видимый label пустой */
    ariaLabel?: string;
    onChange?: (value: string) => void | Promise<void>;
  };

  let {
    label = 'API-эндпоинт',
    appearance = 'default',
    persist = true,
    pingIntervalMs = 1500,
    disabled = false,
    class: className = '',
    ariaLabel,
    onChange,
  }: Props = $props();

  let value = $state(DEFAULT_API_ENDPOINT);
  let ready = $state(false);
  let hasApi = $state(false);
  let pingState = $state<Record<string, EndpointPingState>>({});
  let geoState = $state<Record<string, EndpointCountryInfo>>({});
  let pingTimer: ReturnType<typeof setInterval> | null = null;
  let pingGen = 0;

  const allPingUrls = SELECTABLE_API_ENDPOINTS.map((o) => o.value);

  function geoFor(url: string): EndpointCountryInfo {
    return geoState[url] ?? staticEndpointCountry(url);
  }

  const options = $derived<UiV2SelectOption[]>(
    SELECTABLE_API_ENDPOINTS.map((opt) => {
      const blocked = isBlockedRfEndpoint(opt.value);
      const state = pingState[opt.value];
      const geo = geoFor(opt.value);
      const status = hasApi
        ? endpointPingStatus(state)
        : blocked
          ? 'offline'
          : 'neutral';
      return {
        value: opt.value,
        label: endpointHostLabel(opt.label),
        desc: hasApi
          ? endpointStatusDesc(opt.value, state, geo)
          : blocked
            ? endpointStatusDesc(opt.value, { ok: false, latencyMs: null }, geo)
            : endpointStatusDesc(opt.value, undefined, geo),
        icon: endpointFlagIconHtml(geo.countryCode),
        status,
        disabled: blocked && hasApi && !!state && !state.ok,
      };
    }),
  );

  function applyPingResult(url: string, state: EndpointPingState) {
    pingState = { ...pingState, [url]: state };
  }

  function applyGeoResult(url: string, geo: EndpointCountryInfo) {
    geoState = { ...geoState, [url]: geo };
  }

  async function loadGeoOnce() {
    if (!window.anixApi?.client?.endpointGeo) {
      for (const url of allPingUrls) applyGeoResult(url, staticEndpointCountry(url));
      return;
    }
    await resolveEndpointCountries(
      allPingUrls,
      async (url) => {
        const res = await window.anixApi!.client.endpointGeo(url);
        return {
          countryCode: res?.countryCode ?? null,
          countryName: res?.countryName ?? null,
        };
      },
      applyGeoResult,
    );
  }

  async function pingOnce() {
    if (!window.anixApi) return;
    const gen = ++pingGen;
    await pingEndpointStates(
      allPingUrls,
      (url) => window.anixApi!.client.pingBaseUrl(url) as Promise<EndpointPingState>,
      (url, state) => {
        if (gen === pingGen) applyPingResult(url, state);
      },
    );
  }

  async function init() {
    hasApi = typeof window !== 'undefined' && !!window.anixApi;

    if (!hasApi) {
      for (const url of allPingUrls) applyGeoResult(url, staticEndpointCountry(url));
      ready = true;
      return;
    }

    void loadGeoOnce();
    void pingOnce();

    try {
      const current = (await window.anixApi!.client.getBaseUrl()) as string;
      value = normalizeSelectableApiEndpoint(current || DEFAULT_API_ENDPOINT);
      if (current && current !== value && persist) {
        await window.anixApi.client.setBaseUrl(value);
      }
    } catch {
      value = DEFAULT_API_ENDPOINT;
    } finally {
      ready = true;
    }

    pingTimer = setInterval(() => void pingOnce(), pingIntervalMs);
  }

  async function handleChange(next: string) {
    const selected = normalizeSelectableApiEndpoint(next);
    value = selected;
    try {
      await onChange?.(selected);
    } catch {
      /* noop */
    }
    if (!persist || !window.anixApi) return;
    try {
      await window.anixApi.client.setBaseUrl(selected);
    } catch {
      /* noop */
    }
  }

  onMount(() => {
    void init();
  });

  onDestroy(() => {
    pingGen += 1;
    if (pingTimer) clearInterval(pingTimer);
  });
</script>

<div class="uiv2-endpoint-select {className}">
  {#if !ready}
    <div class="uiv2-endpoint-select__loading">Проверяем эндпоинты…</div>
  {:else if !hasApi}
    <p class="uiv2-endpoint-select__fallback">
      Live ping доступен только в приложении Electron.
    </p>
    <UiV2Select
      {label}
      {appearance}
      {ariaLabel}
      options={SELECTABLE_API_ENDPOINTS.map((opt) => {
        const geo = geoFor(opt.value);
        const blocked = isBlockedRfEndpoint(opt.value);
        return {
          value: opt.value,
          label: endpointHostLabel(opt.label),
          desc: blocked
            ? endpointStatusDesc(opt.value, { ok: false, latencyMs: null }, geo)
            : endpointStatusDesc(opt.value, undefined, geo),
          icon: endpointFlagIconHtml(geo.countryCode),
          status: (blocked ? 'offline' : 'neutral') as const,
          disabled: blocked,
        };
      })}
      bind:value
      placeholder="Выберите эндпоинт"
    />
  {:else}
    <UiV2Select
      {label}
      {appearance}
      {ariaLabel}
      {options}
      bind:value
      {disabled}
      placeholder="Выберите эндпоинт"
      onChange={handleChange}
    />
  {/if}
</div>
