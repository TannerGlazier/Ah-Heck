<script setup>
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import MaterialIcon from '../components/MaterialIcon.vue';
import { formatDate } from '../lib/format';
import { usePlayerStore } from '../stores/players';

const route = useRoute();
const router = useRouter();
const playerStore = usePlayerStore();
const payload = ref(null);
const errorMessage = ref('');
const deleting = ref(false);

async function deletePlayer() {
  if (!payload.value) {
    return;
  }

  const confirmed = window.confirm(
    `Are you sure you want to remove ${payload.value.player.name}? This will delete the player and all related history data from the database.`,
  );

  if (!confirmed) {
    return;
  }

  deleting.value = true;
  errorMessage.value = '';

  try {
    await playerStore.deletePlayer(route.params.id);
    router.push({ name: 'players' });
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    deleting.value = false;
  }
}

onMounted(async () => {
  try {
    payload.value = await playerStore.fetchPlayerHistory(route.params.id);
  } catch (error) {
    errorMessage.value = error.message;
  }
});
</script>

<template>
  <section v-if="payload" class="stack">
    <article class="card stack-sm">
      <div class="stack-sm">
        <p class="eyebrow">Player profile</p>
        <div class="flex justify-between items-center gap-sm">
          <h2>{{ payload.player.name }}</h2>
          <button
            class="button button-danger button-small"
            type="button"
            :disabled="deleting"
            @click="deletePlayer"
          >
            <MaterialIcon name="delete" :size="18" />
            Remove player
          </button>
        </div>
      </div>
    </article>

    <article class="grid">
      <div class="card stat-card">
        <span class="stat-icon"><MaterialIcon name="history" :size="20" /></span>
        <span class="meta-label">Games played</span>
        <strong>{{ payload.stats.gamesPlayed }}</strong>
      </div>
      <div class="card stat-card">
        <span class="stat-icon"><MaterialIcon name="playArrow" :size="20" /></span>
        <span class="meta-label">Games won</span>
        <strong>{{ payload.stats.gamesWon }}</strong>
      </div>
      <div class="card stat-card">
        <span class="stat-icon"><MaterialIcon name="check" :size="20" /></span>
        <span class="meta-label">Total points</span>
        <strong>{{ payload.stats.totalPoints }}</strong>
      </div>
      <div class="card stat-card">
        <span class="stat-icon"><MaterialIcon name="group" :size="20" /></span>
        <span class="meta-label">Correct bids</span>
        <strong>{{ payload.stats.correctBids }}</strong>
      </div>
    </article>

    <article class="card stack-sm">
      <h3>Game history</h3>
      <div v-if="payload.games.length" class="stack-sm">
        <div v-for="game in payload.games" :key="game.id" class="list-item">
          <div>
            <strong>{{ game.title }}</strong>
            <p class="muted">{{ formatDate(game.startedAt) }} - Place {{ game.place }}</p>
          </div>
          <strong>{{ game.totalScore }}</strong>
        </div>
      </div>
      <p v-else class="muted">This player has not finished a game yet.</p>
    </article>
  </section>

  <p v-else-if="errorMessage" class="notice error">{{ errorMessage }}</p>
  <p v-else class="muted">Loading player history...</p>
</template>
