<script setup>
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';

import MaterialIcon from '../components/MaterialIcon.vue';
import { formatDate } from '../lib/format';
import { useGameStore } from '../stores/games';
import { usePlayerStore } from '../stores/players';

const gameStore = useGameStore();
const playerStore = usePlayerStore();
const errorMessage = ref('');

const recentGames = computed(() => gameStore.games.slice(0, 3));
const activeGame = computed(() => gameStore.activeGame);
const players = computed(() => playerStore.players);

async function loadHome() {
  try {
    errorMessage.value = '';
    await Promise.all([gameStore.fetchActiveGame(), gameStore.fetchGames(), playerStore.fetchPlayers()]);
  } catch (error) {
    errorMessage.value = error.message;
  }
}

onMounted(loadHome);
</script>

<template>
  <section class="hero card">
    <div class="button-row">
      <RouterLink class="button" to="/setup">
        <MaterialIcon name="add" :size="18" />
        <span>Start a new game</span>
      </RouterLink>
      <RouterLink
        v-if="activeGame"
        class="button button-secondary"
        :to="`/game/${activeGame.id}`"
      >
        <MaterialIcon name="playArrow" :size="18" />
        <span>Resume active game</span>
      </RouterLink>
    </div>
  </section>

  <p v-if="errorMessage" class="notice error">{{ errorMessage }}</p>

  <section class="grid">
    <article class="card">
      <div class="section-heading">
        <h3>Active game</h3>
        <RouterLink v-if="activeGame" class="link-with-icon" :to="`/game/${activeGame.id}`">
          <span>Open</span>
          <MaterialIcon name="chevronRight" :size="18" />
        </RouterLink>
      </div>
      <div v-if="activeGame" class="stack-sm muted">
        <p>{{ activeGame.title }}</p>
        <p>
          {{ activeGame.completedRoundCount }} / {{ activeGame.totalRounds }} rounds complete
        </p>
      </div>
      <p v-else class="muted">No active game yet.</p>
    </article>

    <article class="card">
      <div class="section-heading">
        <h3>Saved players</h3>
        <RouterLink class="link-with-icon" to="/players">
          <span>View all</span>
          <MaterialIcon name="chevronRight" :size="18" />
        </RouterLink>
      </div>
      <div v-if="players.length" class="saved-player-grid">
        <div
          v-for="player in players.slice(0, 8)"
          :key="player.id"
          class="saved-player-card"
        >
          <span class="saved-player-icon">
            <MaterialIcon name="group" :size="16" />
          </span>
          <span class="saved-player-name">{{ player.name }}</span>
        </div>
      </div>
      <p v-else class="muted">Add players while setting up your first game.</p>
    </article>
  </section>

  <section class="card">
    <div class="section-heading">
      <h3>Recent games</h3>
      <RouterLink class="link-with-icon" to="/games">
        <span>Full history</span>
        <MaterialIcon name="history" :size="18" />
      </RouterLink>
    </div>

    <div v-if="recentGames.length" class="stack">
      <RouterLink
        v-for="game in recentGames"
        :key="game.id"
        class="list-item"
        :to="game.status === 'finished' ? `/game/${game.id}/summary` : `/game/${game.id}`"
      >
        <div>
          <strong>{{ game.title }}</strong>
          <p class="muted">{{ formatDate(game.startedAt) }}</p>
        </div>
        <span class="badge">{{ game.winner?.name || game.status }}</span>
      </RouterLink>
    </div>
    <p v-else class="muted">Game history will show up here once you finish a game.</p>
  </section>
</template>
