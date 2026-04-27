<script setup>
import { computed } from 'vue';

const props = defineProps({
  name: {
    type: String,
    required: true,
  },
  size: {
    type: Number,
    default: 20,
  },
});

const icons = {
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  arrowDownward: 'M4 12l1.41-1.41L11 16.17V4h2v12.17l5.59-5.58L20 12l-8 8-8-8z',
  arrowUpward: 'M4 12l1.41 1.41L11 7.83V20h2V7.83l5.59 5.58L20 12l-8-8-8 8z',
  check: 'M9 16.17L4.83 12 3.41 13.41 9 19l12-12-1.41-1.41z',
  chevronRight: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
  close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  delete: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6zm13-15h-3.5l-1-1h-5l-1 1H5v2h14z',
  download: 'M5 20h14v-2H5zm7-18v12l4-4h-3V2zm0 12-4-4H8l4 4z',
  group: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3m-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3m0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5C15 14.17 10.33 13 8 13m8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5',
  history: 'M13 3a9 9 0 1 0 8.95 10h-2.02A7 7 0 1 1 13 5v4l5-5-5-5zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8z',
  home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  personAdd: 'M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4m-8 0V9H4V7h3V4h2v3h3v2H9v3zm8 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4',
  playArrow: 'M8 5v14l11-7z',
  undo: 'M12.5 8c-2.65 0-5.05 1.02-6.84 2.66L2 7v10h10l-4.48-4.48c1.3-1.26 3.05-2.02 4.98-2.02 2.27 0 4.29 1.06 5.6 2.71l1.46-1.46C17.88 9.67 15.35 8 12.5 8',
};

const path = computed(() => icons[props.name] ?? icons.add);
</script>

<template>
  <svg
    class="material-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path :d="path" />
  </svg>
</template>
