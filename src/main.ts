import '@fontsource-variable/inter-tight';
import './styles/main.scss';
import { mount } from 'svelte';
import App from './App.svelte';
import { initWebAnixApi } from './services/anix-api-web';
import { initWebGpuAvailability } from './utils/webgpu-availability.svelte';
import { initAccent } from './stores/accent';

void import('flag-icons/css/flag-icons.min.css');

initAccent();

document.addEventListener('DOMContentLoaded', () => {
  // WebGPU не блокирует первый кадр — probe в фоне (Anime4K / плеер подхватят статус).
  void initWebGpuAvailability();

  void initWebAnixApi()
    .catch(() => false)
    .finally(() => {
      mount(App, { target: document.getElementById('app')! });
    });
});
