<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import MaterialIcon from '../components/MaterialIcon.vue';
import { formatDate } from '../lib/format';
import { useGameStore } from '../stores/games';

const route = useRoute();
const router = useRouter();
const gameStore = useGameStore();
const errorMessage = ref('');
const deleting = ref(false);

const game = computed(() => gameStore.currentGame);

async function deleteGame() {
  if (!game.value) {
    return;
  }

  const confirmed = window.confirm(`Delete "${game.value.title}"? This cannot be undone.`);
  if (!confirmed) {
    return;
  }

  deleting.value = true;
  errorMessage.value = '';

  try {
    await gameStore.deleteGame(game.value.id);
    router.push('/');
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    deleting.value = false;
  }
}

onMounted(async () => {
  try {
    await gameStore.fetchGame(route.params.id);
  } catch (error) {
    errorMessage.value = error.message;
  }
});
</script>

<template>
  <section v-if="game" class="stack">
    <article class="card stack-sm">
      <p class="eyebrow">Game summary</p>
      <h2>{{ game.title }}</h2>
      <p class="muted">
        {{ formatDate(game.startedAt) }} to {{ formatDate(game.finishedAt || game.updatedAt) }}
      </p>
      <div class="button-row">
        <button class="button" type="button" @click="router.push('/')">
          <MaterialIcon name="home" :size="18" />
          <span>Back to home</span>
        </button>
        <button class="button button-danger" type="button" :disabled="deleting" @click="deleteGame">
          <MaterialIcon name="delete" :size="18" />
          <span>{{ deleting ? 'Deleting...' : 'Delete game' }}</span>
        </button>
      </div>
    </article>

    <article class="card stack-sm">
      <div class="section-heading">
        <h3>Final standings</h3>
        <span class="badge">Winner: {{ game.winner?.name }}</span>
      </div>

      <div class="stack-sm">
        <div v-for="(player, index) in game.standings" :key="player.gamePlayerId" class="list-item">
          <div>
            <strong>#{{ index + 1 }} {{ player.name }}</strong>
          </div>
          <strong>{{ player.totalScore }}</strong>
        </div>
      </div>
    </article>
  </section>

  <p v-else-if="errorMessage" class="notice error">{{ errorMessage }}</p>
  <p v-else class="muted">Loading summary...</p>
</template>
