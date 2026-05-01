<script setup>
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';

import MaterialIcon from '../components/MaterialIcon.vue';
import { getApiUrl } from '../lib/api';
import { formatDate } from '../lib/format';
import { useGameStore } from '../stores/games';

const gameStore = useGameStore();
const errorMessage = ref('');
const deletingGameId = ref('');

const games = computed(() => gameStore.games);

async function deleteGame(game) {
  const confirmed = window.confirm(`Delete "${game.title}"? This cannot be undone.`);
  if (!confirmed) {
    return;
  }

  deletingGameId.value = game.id;
  errorMessage.value = '';

  try {
    await gameStore.deleteGame(game.id);
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    deletingGameId.value = '';
  }
}

onMounted(async () => {
  try {
    await gameStore.fetchGames();
  } catch (error) {
    errorMessage.value = error.message;
  }
});
</script>

<template>
  <section class="card stack">
    <div class="section-heading">
      <div>
        <p class="eyebrow">History</p>
        <h2>Games</h2>
      </div>
      <div class="button-row button-row-compact">
        <a class="button button-secondary" :href="getApiUrl('/games/export')">
          <MaterialIcon name="download" :size="18" />
          <span>Export history</span>
        </a>
        <RouterLink class="button button-secondary" to="/import">
          <MaterialIcon name="upload" :size="18" />
          <span>Import history</span>
        </RouterLink>
        <RouterLink class="button button-secondary" to="/setup">
          <MaterialIcon name="add" :size="18" />
          <span>Start another</span>
        </RouterLink>
      </div>
    </div>

    <p v-if="errorMessage" class="notice error">{{ errorMessage }}</p>

    <div v-if="games.length" class="stack-sm">
      <div v-for="game in games" :key="game.id" class="list-item">
        <RouterLink
          class="list-item-main"
          :to="game.status === 'finished' ? `/game/${game.id}/summary` : `/game/${game.id}`"
        >
          <strong>{{ game.title }}</strong>
          <p class="muted">
            {{ formatDate(game.startedAt) }} - {{ game.completedRoundCount }}/{{ game.totalRounds }} rounds
          </p>
        </RouterLink>
        <div class="list-item-actions">
          <span class="badge">{{ game.winner?.name || game.status }}</span>
          <button
            class="button button-danger button-small"
            type="button"
            :disabled="deletingGameId === game.id"
            @click="deleteGame(game)"
          >
            <MaterialIcon name="delete" :size="16" />
            <span>{{ deletingGameId === game.id ? 'Deleting...' : 'Delete' }}</span>
          </button>
        </div>
      </div>
    </div>

    <p v-else class="muted">No games have been saved yet.</p>
  </section>
</template>
