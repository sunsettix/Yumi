import './styles/main.scss';
import './styles/player-titlebar.scss';
import { mount } from 'svelte';
import PlayerApp from './PlayerApp.svelte';
import { initWebGpuAvailability } from './utils/webgpu-availability.svelte';


document.addEventListener('DOMContentLoaded', () => {
  // PC player — отдельное окно; без probe Anime4K всегда «Нет WebGPU».
  void initWebGpuAvailability();
  mount(PlayerApp, { target: document.getElementById('app')! });
});
