<script lang="ts">
  interface Props {
    width?: number | string;
    height?: number | string;
    radius?: number | string;
  }

  let { width = '100%', height = 16, radius = 12 }: Props = $props();

  const px = (v: number | string) => (typeof v === 'number' ? `${v}px` : v);
</script>

<span
  class="kz-skel"
  style="width: {px(width)}; height: {px(height)}; border-radius: {px(radius)}"
  aria-hidden="true"
></span>

<style>
  .kz-skel {
    display: block;
    flex: none;
    background: linear-gradient(
      90deg,
      var(--kz-surface-1) 0%,
      var(--kz-surface-3) 50%,
      var(--kz-surface-1) 100%
    );
    background-size: 200% 100%;
    animation: kz-skel 1.4s ease-in-out infinite;
  }

  @keyframes kz-skel {
    from {
      background-position: 100% 0;
    }

    to {
      background-position: -100% 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .kz-skel {
      animation: none;
      background: var(--kz-surface-2);
    }
  }
</style>
