<script lang="ts">
  import { onMount } from 'svelte';
  import KzButton from './KzButton.svelte';
  import { navigate } from '../../stores/navigation';
  import { requireAuth } from '../../stores/auth';
  import { openWatchModal } from '../../stores/modals';
  import { showToast } from '../../stores/toast';
  import { requestOpenExternal } from '../../utils/external-link';
  import { heroAutoplay, slideDurationMs, type HeroSlide } from '../../lib/kinozal/hero';
  import { forgetHeroDetails, loadHeroDetails, type HeroDetails } from '../../services/home-feed';
  import { iconCheck, iconInfo, iconPlay, iconPlus, iconStar } from '../icons';

  interface Props {
    slides: HeroSlide[];
  }

  let { slides }: Props = $props();

  let index = $state(0);
  const active = $derived(slides[Math.min(index, slides.length - 1)] ?? null);

  // ── Автопрокрутка: пауза, когда окно скрыто, герой ушёл из вида, наведена мышь или просили меньше движения
  let rootEl = $state<HTMLElement | null>(null);
  let hovered = $state(false);
  let hidden = $state(false);
  let inView = $state(true);
  let reducedMotion = $state(false);
  const autoplay = $derived(heroAutoplay({ reducedMotion, hidden, hovered, inView }));

  /** Длительность видео активного слайда (сек), когда метаданные загрузились */
  let videoSec = $state<number | null>(null);
  /** Слайды, у которых видео не загрузилось — показываем картинку */
  let brokenVideo = $state<Record<string, true>>({});
  const durationMs = $derived(slideDurationMs(active?.video && !brokenVideo[active.key] ? videoSec : null));

  /** 0..1 — заполнение полосы таймера */
  let progress = $state(0);

  function goTo(i: number) {
    if (!slides.length) return;
    index = ((i % slides.length) + slides.length) % slides.length;
    progress = 0;
    videoSec = null;
  }

  $effect(() => {
    // Каждый новый слайд — новый отсчёт: без этого после первой смены цикл вставал,
    // если длительность у слайдов одинаковая (баннеры без видео).
    void index;
    if (!autoplay || slides.length < 2) return;
    const total = durationMs;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      progress = Math.min(1, progress + (now - last) / total);
      last = now;
      if (progress >= 1) {
        goTo(index + 1);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  });

  // ── Видео активного слайда: играет только когда герой виден и движение разрешено
  let videoEl = $state<HTMLVideoElement | null>(null);
  const videoWanted = $derived(!reducedMotion && !hidden && inView);

  $effect(() => {
    const v = videoEl;
    if (!v) return;
    if (videoWanted) void v.play().catch(() => {});
    else v.pause();
  });

  // ── Подробности релиза текущего слайда
  let details = $state<HeroDetails | null>(null);
  let detailsKey = $state('');
  let bookmarkBusy = $state(false);

  $effect(() => {
    const slide = active;
    details = null;
    detailsKey = slide?.key ?? '';
    if (!slide?.releaseId) return;
    const key = slide.key;
    void loadHeroDetails(slide.releaseId).then((d) => {
      if (detailsKey === key) details = d;
    });
  });

  const kicker = $derived(details?.ongoing && details.meta.episodes ? `Новая серия · ${details.meta.episodes}` : 'Рекомендуем');
  const watchHint = $derived(details?.continueTarget?.label.split(' · ')[0] ?? undefined);

  function watch() {
    const slide = active;
    if (!slide?.releaseId) return;
    const target = details?.continueTarget;
    openWatchModal(
      slide.releaseId,
      slide.title || 'Просмотр',
      target ? { sourceId: target.sourceId, episode: target.episode, dubberId: target.dubberId } : null,
    );
  }

  async function bookmark() {
    const slide = active;
    if (!slide?.releaseId || bookmarkBusy || details?.inList) return;
    if (!requireAuth()) return;
    bookmarkBusy = true;
    try {
      // Статус мог измениться на странице тайтла, пока подробности лежали в кэше:
      // не переносить «Смотрю» или «Просмотрено» в «В планах».
      forgetHeroDetails(slide.releaseId);
      const fresh = await loadHeroDetails(slide.releaseId);
      if (fresh?.inList) {
        if (detailsKey === slide.key) details = fresh;
        showToast('Тайтл уже в ваших списках');
        return;
      }
      await window.anixApi?.release?.setListStatus?.(slide.releaseId, 2);
      forgetHeroDetails(slide.releaseId);
      if (details && detailsKey === slide.key) details = { ...details, inList: true };
      showToast('Добавлено в «В планах»');
    } catch {
      showToast('Не удалось добавить в закладки', 'err');
    } finally {
      bookmarkBusy = false;
    }
  }

  function openLink() {
    const link = active?.link;
    if (!link) return;
    if (link.kind === 'release') navigate(`/release/${link.target}`);
    else if (link.kind === 'collection') navigate(`/collection/${link.target}`);
    else requestOpenExternal(link.target);
  }

  const linkLabel = $derived(
    active?.link?.kind === 'collection' ? 'Открыть коллекцию' : active?.link?.kind === 'external' ? 'Открыть ссылку' : 'Подробнее о тайтле',
  );

  /** Миниатюры: текущий слайд и следующие за ним */
  const thumbs = $derived(
    slides.length < 2
      ? []
      : Array.from({ length: Math.min(4, slides.length) }, (_, k) => {
          const i = (index + k) % slides.length;
          return { i, slide: slides[i] };
        }),
  );

  onMount(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = mq.matches;
    const onMq = () => (reducedMotion = mq.matches);
    mq.addEventListener('change', onMq);

    hidden = document.hidden;
    const onVisibility = () => (hidden = document.hidden);
    document.addEventListener('visibilitychange', onVisibility);

    const io = new IntersectionObserver(([entry]) => (inView = entry.isIntersecting), { threshold: 0.25 });
    if (rootEl) io.observe(rootEl);

    return () => {
      mq.removeEventListener('change', onMq);
      document.removeEventListener('visibilitychange', onVisibility);
      io.disconnect();
    };
  });
</script>

{#if active}
  <section
    class="kz-hero"
    bind:this={rootEl}
    aria-roledescription="карусель"
    aria-label="Рекомендации"
    onpointerenter={() => (hovered = true)}
    onpointerleave={() => (hovered = false)}
  >
    <div class="kz-hero__bg" aria-hidden="true">
      {#each slides as slide (slide.key)}
        <div class="kz-hero__layer" class:kz-hero__layer--on={slide.key === active.key}>
          <img class="kz-hero__media" src={slide.image} alt="" decoding="async" />
          {#if slide.key === active.key && slide.video && !brokenVideo[slide.key] && !reducedMotion}
            <video
              class="kz-hero__media kz-hero__media--video"
              bind:this={videoEl}
              src={slide.video}
              poster={slide.image}
              muted
              loop
              playsinline
              preload="metadata"
              onloadedmetadata={(e) => (videoSec = (e.currentTarget as HTMLVideoElement).duration)}
              onerror={() => (brokenVideo = { ...brokenVideo, [slide.key]: true })}
            ></video>
          {/if}
        </div>
      {/each}
    </div>

    {#key active.key}
      <div class="kz-hero__copy">
        <div class="kz-hero__kicker"><span class="kz-hero__live" aria-hidden="true"></span>{kicker}</div>
        <h1 class="kz-hero__title">{active.title}</h1>
        {#if details}
          <div class="kz-hero__meta">
            {#if details.meta.rating}
              <span class="kz-hero__rate">{@html iconStar(16)}{details.meta.rating}</span>
            {/if}
            {#if details.meta.year}<span class="kz-hero__sep" aria-hidden="true"></span><span>{details.meta.year}</span>{/if}
            {#if details.meta.genres}<span class="kz-hero__sep" aria-hidden="true"></span><span>{details.meta.genres}</span>{/if}
            {#if details.meta.age}<span class="kz-hero__age">{details.meta.age}</span>{/if}
          </div>
        {/if}
        {#if active.description}<p class="kz-hero__desc">{active.description}</p>{/if}
        <div class="kz-hero__btns">
          {#if active.releaseId}
            <KzButton variant="primary" icon={iconPlay(18)} label="Смотреть" hint={watchHint} onclick={watch} />
            <KzButton
              variant="glass"
              icon={details?.inList ? iconCheck(18) : iconPlus(18)}
              label={details?.inList ? 'В списке' : 'В закладки'}
              disabled={bookmarkBusy || !!details?.inList}
              onclick={() => void bookmark()}
            />
          {/if}
          {#if active.link}
            <KzButton variant="round" icon={iconInfo(20)} ariaLabel={linkLabel} onclick={openLink} />
          {/if}
        </div>
      </div>
    {/key}

    {#if thumbs.length}
      <div class="kz-hero__thumbs" role="tablist" aria-label="Слайды">
        {#each thumbs as t, k (t.slide.key)}
          <button
            type="button"
            class="kz-hero__thumb"
            class:kz-hero__thumb--on={k === 0}
            role="tab"
            aria-selected={k === 0}
            aria-label={t.slide.title}
            onclick={() => goTo(t.i)}
          >
            <span class="kz-hero__thumb-img" style="background-image: url({t.slide.image})">
              {#if k === 0 && slides.length > 1}
                <span class="kz-hero__thumb-bar" style="width: {Math.round(progress * 100)}%"></span>
              {/if}
            </span>
            <span class="kz-hero__thumb-label">{t.slide.title}</span>
          </button>
        {/each}
      </div>
    {/if}
  </section>
{/if}

<style>
  .kz-hero {
    position: relative;
    height: clamp(560px, 78vh, 820px);
    overflow: hidden;
    isolation: isolate;
    background: var(--kz-bg);
    color: var(--kz-text);
    font-family: var(--kz-font);
  }

  .kz-hero__bg {
    position: absolute;
    inset: 0;
    z-index: -1;
  }

  /* Градиенты как в макете A: слева под текст, снизу под ряды, сверху под меню */
  .kz-hero__bg::after {
    content: '';
    position: absolute;
    inset: 0;
    background:
      linear-gradient(90deg, var(--kz-bg) 0%, rgb(6 6 8 / 0.92) 22%, rgb(6 6 8 / 0.45) 50%, rgb(6 6 8 / 0) 75%),
      linear-gradient(0deg, var(--kz-bg) 2%, rgb(6 6 8 / 0.6) 22%, rgb(6 6 8 / 0) 50%),
      linear-gradient(180deg, rgb(6 6 8 / 0.75) 0%, rgb(6 6 8 / 0) 18%);
  }

  .kz-hero__layer {
    position: absolute;
    inset: 0;
    opacity: 0;
    transition: opacity 600ms var(--kz-ease);
  }

  .kz-hero__layer--on {
    opacity: 1;
  }

  .kz-hero__media {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 70% 25%;
  }

  /* Видео рисуется отдельным GPU-слоем и выходит на пиксель за свою рамку, не слушаясь обрезки.
     Нижний край поднят внутрь сплошной части нижнего градиента — там эта полоска закрыта. */
  .kz-hero__media--video {
    height: calc(100% - 4px);
  }

  .kz-hero__copy {
    position: absolute;
    bottom: 170px;
    left: var(--kz-gutter);
    width: min(560px, 48vw);
    animation: kz-hero-copy 600ms var(--kz-ease) both;
  }

  @keyframes kz-hero-copy {
    from {
      opacity: 0;
      transform: translateY(12px);
    }
  }

  .kz-hero__kicker {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 20px;
    color: var(--kz-accent);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.22em;
    text-transform: uppercase;
  }

  .kz-hero__live {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--kz-accent);
    box-shadow: 0 0 0 4px rgb(var(--kz-accent-rgb) / 0.2);
  }

  .kz-hero__title {
    display: -webkit-box;
    margin: 0 0 20px;
    overflow: hidden;
    font-size: clamp(40px, 5.2vw, 72px);
    font-weight: 800;
    line-height: 0.95;
    letter-spacing: -0.045em;
    text-wrap: balance;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }

  .kz-hero__meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 14px;
    margin-bottom: 18px;
    color: rgb(244 241 234 / 0.78);
    font-size: 14.5px;
  }

  .kz-hero__rate {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #fff;
    font-weight: 700;
  }

  .kz-hero__rate :global(svg) {
    color: var(--kz-accent);
  }

  .kz-hero__sep {
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: rgb(244 241 234 / 0.35);
  }

  .kz-hero__age {
    padding: 1px 6px;
    border: 1px solid rgb(244 241 234 / 0.35);
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
  }

  .kz-hero__desc {
    display: -webkit-box;
    max-width: 470px;
    margin: 0 0 28px;
    overflow: hidden;
    color: var(--kz-text-2);
    font-size: 15.5px;
    line-height: 1.6;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }

  .kz-hero__btns {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }

  .kz-hero__thumbs {
    position: absolute;
    right: var(--kz-gutter);
    bottom: 170px;
    display: flex;
    gap: 14px;
  }

  .kz-hero__thumb {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 168px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--kz-text);
    text-align: left;
    cursor: pointer;
  }

  .kz-hero__thumb-img {
    position: relative;
    display: block;
    height: 94px;
    overflow: hidden;
    border: 1px solid rgb(255 255 255 / 0.08);
    border-radius: var(--kz-radius-sm);
    background: var(--kz-surface-1) center / cover no-repeat;
    transition:
      transform var(--kz-dur) var(--kz-ease),
      opacity var(--kz-dur) var(--kz-ease);
  }

  .kz-hero__thumb-img::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(0deg, rgb(0 0 0 / 0.6), transparent 60%);
  }

  .kz-hero__thumb:not(.kz-hero__thumb--on) .kz-hero__thumb-img {
    opacity: 0.8;
  }

  .kz-hero__thumb:hover .kz-hero__thumb-img {
    opacity: 1;
    transform: translateY(-2px);
  }

  .kz-hero__thumb--on .kz-hero__thumb-img {
    outline: 2px solid var(--kz-text);
    outline-offset: 3px;
  }

  .kz-hero__thumb:focus-visible {
    outline: none;
  }

  .kz-hero__thumb:focus-visible .kz-hero__thumb-img {
    outline: 2px solid var(--kz-accent);
    outline-offset: 3px;
  }

  .kz-hero__thumb-bar {
    position: absolute;
    bottom: 0;
    left: 0;
    z-index: 2;
    height: 3px;
    background: var(--kz-accent);
  }

  .kz-hero__thumb-label {
    overflow: hidden;
    color: rgb(244 241 234 / 0.86);
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  @media (max-width: 1240px) {
    .kz-hero__thumbs .kz-hero__thumb:nth-child(n + 3) {
      display: none;
    }
  }

  @media (max-width: 1060px) {
    .kz-hero__thumbs {
      display: none;
    }

    .kz-hero__copy {
      width: min(560px, 80vw);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .kz-hero__layer,
    .kz-hero__thumb-img {
      transition: none;
    }

    .kz-hero__copy {
      animation: none;
    }
  }
</style>
