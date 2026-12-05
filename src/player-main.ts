import '@fontsource-variable/inter-tight';
import './styles/main.scss';
import './styles/player-titlebar.scss';
import { mount } from 'svelte';
import PlayerApp from './PlayerApp.svelte';
import { initWebGpuAvailability } from './utils/webgpu-availability.svelte';
import { initAccent } from './stores/accent';

initAccent();


document.addEventListener('DOMContentLoaded', () => {
  // PC player — отдельное окно; без probe Anime4K всегда «Нет WebGPU».
  void initWebGpuAvailability();
  mount(PlayerApp, { target: document.getElementById('app')! });
});
