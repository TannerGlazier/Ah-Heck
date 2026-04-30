<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import MaterialIcon from '../components/MaterialIcon.vue';
import { formatDate } from '../lib/format';
import { useGameStore } from '../stores/games';

const route = useRoute();
const router = useRouter();
const gameStore = useGameStore();

const selectedRoundIndex = ref(0);
const roundEntries = ref({});
const errorMessage = ref('');
const successMessage = ref('');
const screenWidth = ref(window.innerWidth);
const saving = ref(false);
const savingBets = ref(false);
const undoing = ref(false);
const DRAFT_STORAGE_KEY_PREFIX = 'ah-heck-round-draft';

const game = computed(() => gameStore.currentGame);
const players = computed(() => game.value?.players || []);
const rounds = computed(() => game.value?.rounds || []);
const selectedRound = computed(() =>
  rounds.value.find((round) => round.index === selectedRoundIndex.value) || null,
);
const isDesktop = computed(() => screenWidth.value >= 960);
const totalTricksEntered = computed(() =>
  players.value.reduce((sum, player) => {
    const value = Number(roundEntries.value[player.gamePlayerId]?.tricksWon ?? 0);
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0),
);

function updateScreenWidth() {
  screenWidth.value = window.innerWidth;
}

function getRoundScore(round, player) {
  return round?.scores.find((score) => score.gamePlayerId === player.gamePlayerId) || null;
}

function getRoundTabLabel(round) {
  return String(round.cardCount);
}

function getRoundColumnLabel(round) {
  if (round.type === 'forehead') {
    return '1 forehead';
  }

  if (round.label === 'Final Round') {
    return `${round.cardCount} final`;
  }

  return `${round.cardCount} cards`;
}

function getDraftStorageKey(gameId, roundIndex) {
  return `${DRAFT_STORAGE_KEY_PREFIX}:${gameId}:${roundIndex}`;
}

function normalizeEntryValue(value) {
  if (value === '' || value === null || value === undefined) {
    return '';
  }

  const normalized = Number(value);
  return Number.isFinite(normalized) ? normalized : '';
}

function getRoundDraft(gameId, roundIndex) {
  try {
    const rawDraft = window.localStorage.getItem(getDraftStorageKey(gameId, roundIndex));

    if (!rawDraft) {
      return null;
    }

    const parsedDraft = JSON.parse(rawDraft);
    return typeof parsedDraft === 'object' && parsedDraft ? parsedDraft : null;
  } catch {
    return null;
  }
}

function saveRoundDraft(gameId, roundIndex) {
  try {
    const entries = {};

    players.value.forEach((player) => {
      const entry = roundEntries.value[player.gamePlayerId] || {};
      entries[player.gamePlayerId] = {
        bid: normalizeEntryValue(entry.bid),
        tricksWon: normalizeEntryValue(entry.tricksWon),
      };
    });

    window.localStorage.setItem(
      getDraftStorageKey(gameId, roundIndex),
      JSON.stringify({
        entries,
        savedAt: new Date().toISOString(),
      }),
    );
  } catch {
    // Ignore localStorage write issues so gameplay is never blocked.
  }
}

function clearRoundDraft(gameId, roundIndex) {
  try {
    window.localStorage.removeItem(getDraftStorageKey(gameId, roundIndex));
  } catch {
    // Ignore localStorage cleanup issues.
  }
}

function syncRoundEntries() {
  if (!selectedRound.value) {
    roundEntries.value = {};
    return;
  }

  const nextEntries = {};
  players.value.forEach((player) => {
    const existingScore = getRoundScore(selectedRound.value, player);
    nextEntries[player.gamePlayerId] = {
      bid: existingScore?.bid ?? '',
      tricksWon: existingScore?.tricksWon ?? '',
    };
  });

  if (game.value && !selectedRound.value.isCompleted) {
    const draft = getRoundDraft(game.value.id, selectedRound.value.index);
    const draftEntries = draft?.entries || {};

    players.value.forEach((player) => {
      const draftEntry = draftEntries[player.gamePlayerId];

      if (!draftEntry) {
        return;
      }

      const draftBid = normalizeEntryValue(draftEntry.bid);
      const draftTricksWon = normalizeEntryValue(draftEntry.tricksWon);

      if (draftBid !== '') {
        nextEntries[player.gamePlayerId].bid = draftBid;
      }

      if (draftTricksWon !== '') {
        nextEntries[player.gamePlayerId].tricksWon = draftTricksWon;
      }
    });
  }

  roundEntries.value = nextEntries;
}

async function loadGame() {
  try {
    errorMessage.value = '';
    await gameStore.fetchGame(route.params.id);
    selectedRoundIndex.value = game.value?.currentRoundIndex ?? 0;
  } catch (error) {
    errorMessage.value = error.message;
  }
}

function goToRound(index) {
  selectedRoundIndex.value = index;
  successMessage.value = '';
  errorMessage.value = '';
}

async function saveRound() {
  if (!selectedRound.value) {
    return;
  }

  errorMessage.value = '';
  successMessage.value = '';

  const scores = players.value.map((player) => {
    const entry = roundEntries.value[player.gamePlayerId] || {};
    return {
      gamePlayerId: player.gamePlayerId,
      bid: Number(entry.bid),
      tricksWon: Number(entry.tricksWon),
    };
  });

  if (scores.some((score) => Number.isNaN(score.bid) || Number.isNaN(score.tricksWon))) {
    errorMessage.value = 'Enter a bid and tricks won for every player.';
    return;
  }

  if (totalTricksEntered.value !== selectedRound.value.cardCount) {
    errorMessage.value = `Tricks won must add up to ${selectedRound.value.cardCount}.`;
    return;
  }

  saving.value = true;
  const roundIndexToSave = selectedRoundIndex.value;

  try {
    const previousCurrentRound = game.value?.currentRoundIndex ?? selectedRoundIndex.value;
    const updatedGame = await gameStore.saveRound(game.value.id, roundIndexToSave, scores);
    clearRoundDraft(game.value.id, roundIndexToSave);

    if (updatedGame.status === 'finished') {
      router.push(`/game/${updatedGame.id}/summary`);
      return;
    }

    if (selectedRoundIndex.value === previousCurrentRound) {
      selectedRoundIndex.value = updatedGame.currentRoundIndex;
    }

    successMessage.value = 'Round saved.';
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    saving.value = false;
  }
}

async function saveBets() {
  if (!selectedRound.value || !game.value || selectedRound.value.isCompleted) {
    return;
  }

  errorMessage.value = '';
  successMessage.value = '';

  const bids = players.value.map((player) => {
    const entry = roundEntries.value[player.gamePlayerId] || {};
    return {
      gamePlayerId: player.gamePlayerId,
      bid: Number(entry.bid),
    };
  });

  if (bids.some((bid) => Number.isNaN(bid.bid))) {
    errorMessage.value = 'Enter a bid for every player before saving bets.';
    return;
  }

  if (bids.some((bid) => bid.bid < 0 || bid.bid > selectedRound.value.cardCount)) {
    errorMessage.value = `Bids must be between 0 and ${selectedRound.value.cardCount}.`;
    return;
  }

  savingBets.value = true;

  try {
    saveRoundDraft(game.value.id, selectedRound.value.index);
    successMessage.value = 'Bets saved on this device. You can add tricks later.';
  } finally {
    savingBets.value = false;
  }
}

async function undoLastRound() {
  if (!game.value) {
    return;
  }

  undoing.value = true;
  errorMessage.value = '';
  successMessage.value = '';

  try {
    const updatedGame = await gameStore.undoLastRound(game.value.id);
    selectedRoundIndex.value = updatedGame.currentRoundIndex;
    successMessage.value = 'Last completed round removed.';
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    undoing.value = false;
  }
}

watch(
  () => [game.value?.id, selectedRoundIndex.value, game.value?.updatedAt],
  () => {
    syncRoundEntries();
  },
  { immediate: true },
);

watch(
  () => route.params.id,
  () => {
    loadGame();
  },
);

onMounted(() => {
  loadGame();
  window.addEventListener('resize', updateScreenWidth);
});

onUnmounted(() => {
  window.removeEventListener('resize', updateScreenWidth);
});
</script>

<template>
  <section v-if="game" class="stack">
    <article class="card stack-sm">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Current game</p>
          <h2>{{ game.title }}</h2>
        </div>
      </div>

      <div class="meta-grid">
        <div>
          <span class="meta-label">Rounds</span>
          <strong>{{ game.completedRoundCount }} / {{ game.totalRounds }}</strong>
        </div>
        <div>
          <span class="meta-label">Started</span>
          <strong>{{ formatDate(game.startedAt) }}</strong>
        </div>
        <div>
          <span class="meta-label">Cards</span>
          <strong>{{ game.startingCards }} start, -{{ game.stepDown }}</strong>
        </div>
      </div>
    </article>

    <article class="card stack-sm">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Round editor</p>
          <h3>{{ selectedRound?.label }}</h3>
        </div>
        <span class="badge">{{ selectedRound?.cardCount }} cards</span>
      </div>

      <div class="round-tabs">
        <button
          v-for="round in rounds"
          :key="round.id"
          class="round-tab"
          :title="round.label"
          :class="{ active: round.index === selectedRoundIndex, complete: round.isCompleted }"
          type="button"
          @click="goToRound(round.index)"
        >
          <span>{{ getRoundTabLabel(round) }}</span>
        </button>
      </div>

      <div class="stack-sm">
        <div v-for="player in players" :key="player.gamePlayerId" class="player-entry">
          <div class="section-heading">
            <div>
              <strong>{{ player.name }}</strong>
              <p class="muted">Total: {{ player.totalScore }}</p>
            </div>
          </div>

          <div v-if="roundEntries[player.gamePlayerId]" class="player-score-grid">
            <label class="field">
              <span>Bid</span>
              <input
                v-model.number="roundEntries[player.gamePlayerId].bid"
                type="number"
                min="0"
                :max="selectedRound?.cardCount || 0"
              />
            </label>

            <label class="field">
              <span>Tricks won</span>
              <input
                v-model.number="roundEntries[player.gamePlayerId].tricksWon"
                type="number"
                min="0"
                :max="selectedRound?.cardCount || 0"
              />
            </label>
          </div>
        </div>
      </div>

      <div class="section-heading">
        <p class="muted">
          Tricks entered: {{ totalTricksEntered }} / {{ selectedRound?.cardCount || 0 }}
        </p>
        <button
          class="button button-secondary"
          type="button"
          @click="goToRound(game.currentRoundIndex)"
        >
          <MaterialIcon name="playArrow" :size="18" />
          <span>Jump to current round</span>
        </button>
      </div>

      <p v-if="errorMessage" class="notice error">{{ errorMessage }}</p>
      <p v-if="successMessage" class="notice success">{{ successMessage }}</p>

      <div class="button-row">
        <button
          class="button button-secondary"
          type="button"
          :disabled="savingBets || selectedRound?.isCompleted"
          @click="saveBets"
        >
          <MaterialIcon name="save" :size="18" />
          <span>{{ savingBets ? 'Saving...' : 'Save bets' }}</span>
        </button>
        <button class="button" type="button" :disabled="saving" @click="saveRound">
          <MaterialIcon name="check" :size="18" />
          <span>{{ saving ? 'Saving...' : 'Save round' }}</span>
        </button>
        <button
          class="button button-secondary"
          type="button"
          :disabled="undoing || !game.completedRoundCount"
          @click="undoLastRound"
        >
          <MaterialIcon name="undo" :size="18" />
          <span>{{ undoing ? 'Undoing...' : 'Undo last round' }}</span>
        </button>
      </div>
    </article>

    <article class="card">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Scoreboard</p>
          <h3>Round-by-round view</h3>
        </div>
      </div>

      <div v-if="isDesktop" class="scoreboard-table-wrap">
        <table class="scoreboard-table">
          <thead>
            <tr>
              <th>Player</th>
              <th v-for="round in rounds" :key="round.id">{{ getRoundColumnLabel(round) }}</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="player in players" :key="player.gamePlayerId">
              <td>{{ player.name }}</td>
              <td v-for="round in rounds" :key="round.id">
                <div v-if="getRoundScore(round, player)" class="score-cell">
                  <span>B {{ getRoundScore(round, player).bid }}</span>
                  <span>T {{ getRoundScore(round, player).tricksWon }}</span>
                  <span v-if="getRoundScore(round, player).bonusAwarded">+10</span>
                </div>
                <span v-else class="muted">-</span>
              </td>
              <td><strong>{{ player.totalScore }}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else class="stack-sm">
        <div v-for="player in players" :key="player.gamePlayerId" class="list-item">
          <div>
            <strong>{{ player.name }}</strong>
            <p class="muted">Total score</p>
          </div>
          <strong>{{ player.totalScore }}</strong>
        </div>
      </div>
    </article>
  </section>

  <p v-else-if="errorMessage" class="notice error">{{ errorMessage }}</p>
  <p v-else class="muted">Loading game...</p>
</template>
