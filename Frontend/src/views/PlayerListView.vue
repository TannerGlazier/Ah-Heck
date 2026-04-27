<script setup>
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';

import MaterialIcon from '../components/MaterialIcon.vue';
import { usePlayerStore } from '../stores/players';

const playerStore = usePlayerStore();
const errorMessage = ref('');

const players = computed(() => playerStore.players);

onMounted(async () => {
  try {
    await playerStore.fetchPlayers();
  } catch (error) {
    errorMessage.value = error.message;
  }
});
</script>

<template>
  <section class="card stack">
    <div class="section-heading">
      <div>
        <p class="eyebrow">Players</p>
        <h2>Player history</h2>
      </div>
    </div>

    <p v-if="errorMessage" class="notice error">{{ errorMessage }}</p>

    <div v-if="players.length" class="stack-sm">
      <RouterLink v-for="player in players" :key="player.id" class="list-item" :to="`/players/${player.id}`">
        <strong>{{ player.name }}</strong>
        <span class="link-with-icon">
          <span>View history</span>
          <MaterialIcon name="chevronRight" :size="18" />
        </span>
      </RouterLink>
    </div>
    <p v-else class="muted">No saved players yet.</p>
  </section>
</template>
