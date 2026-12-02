import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'

/** @type {import('@sveltejs/vite-plugin-svelte').SvelteConfig} */
export default {
  // Transpile `<script lang="ts">` so the published components are plain JavaScript.
  preprocess: vitePreprocess({ script: true }),
}
