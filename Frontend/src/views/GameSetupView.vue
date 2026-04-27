<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import MaterialIcon from '../components/MaterialIcon.vue';
import { useGameStore } from '../stores/games';
import { usePlayerStore } from '../stores/players';

const router = useRouter();
const gameStore = useGameStore();
const playerStore = usePlayerStore();

const form = ref({
  title: '',
  startingCards: 10,
  stepDown: 1,
  includeForeheadRound: false,
});
const selectedPlayerId = ref('');
const newPlayerName = ref('');
const selectedPlayers = ref([]);
const draggingIndex = ref(null);
const errorMessage = ref('');
const saving = ref(false);

const availablePlayers = computed(() =>
  playerStore.players.filter(
    (player) => !selectedPlayers.value.some((selectedPlayer) => selectedPlayer.playerId === player.id),
  ),
);

function addExistingPlayer() {
  const player = playerStore.players.find((item) => item.id === selectedPlayerId.value);
  if (!player) {
    return;
  }

  selectedPlayers.value.push({
    playerId: player.id,
    name: player.name,
  });
  selectedPlayerId.value = '';
}

async function createAndAddPlayer() {
  if (!newPlayerName.value.trim()) {
    return;
  }

  try {
    errorMessage.value = '';
    const player = await playerStore.createPlayer(newPlayerName.value.trim());
    const alreadySelected = selectedPlayers.value.some(
      (selectedPlayer) => selectedPlayer.playerId === player.id,
    );
    if (!alreadySelected) {
      selectedPlayers.value.push({
        playerId: player.id,
        name: player.name,
      });
    }
    newPlayerName.value = '';
  } catch (error) {
    errorMessage.value = error.message;
  }
}

function removePlayer(index) {
  selectedPlayers.value.splice(index, 1);
}

function movePlayer(oldIndex, newIndex) {
  if (newIndex < 0 || newIndex >= selectedPlayers.value.length || oldIndex === newIndex) {
    return;
  }

  const [movedPlayer] = selectedPlayers.value.splice(oldIndex, 1);
  selectedPlayers.value.splice(newIndex, 0, movedPlayer);
}

function handleDragStart(index) {
  draggingIndex.value = index;
}

function handleDrop(index) {
  if (draggingIndex.value === null) {
    return;
  }

  movePlayer(draggingIndex.value, index);
  draggingIndex.value = null;
}

async function createGame() {
  if (selectedPlayers.value.length < 2) {
    errorMessage.value = 'Add at least two players before starting the game.';
    return;
  }

  saving.value = true;
  errorMessage.value = '';

  try {
    const game = await gameStore.createGame({
      ...form.value,
      players: selectedPlayers.value.map((player, seat) => ({
        playerId: player.playerId,
        seat,
      })),
    });

    router.push(`/game/${game.id}`);
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    saving.value = false;
  }
}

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
        <h2>Set up the game</h2>
      </div>
    </div>

    <label class="field">
      <span>Game title</span>
      <input v-model="form.title" type="text" placeholder="Give this game session a name..." />
    </label>

    <div class="grid">
      <label class="field">
        <span>Starting cards</span>
        <input v-model.number="form.startingCards" type="number" min="1" max="52" />
      </label>

      <label class="field">
        <span>Round step down</span>
        <input v-model.number="form.stepDown" type="number" min="1" max="12" />
      </label>
    </div>

    <label class="toggle">
      <input v-model="form.includeForeheadRound" type="checkbox" />
      <span>Include forehead round before the final round</span>
    </label>
  </section>

  <section class="card stack">
    <div class="section-heading">
      <div>
        <h3>Add and order players</h3>
      </div>
    </div>

    <div class="grid">
      <div class="stack-sm">
        <label class="field">
          <span>Add from saved players</span>
          <select v-model="selectedPlayerId">
            <option value="">Choose a player</option>
            <option v-for="player in availablePlayers" :key="player.id" :value="player.id">
              {{ player.name }}
            </option>
          </select>
        </label>
        <button class="button button-secondary" type="button" @click="addExistingPlayer">
          <MaterialIcon name="add" :size="18" />
          <span>Add player</span>
        </button>
      </div>

      <div class="stack-sm">
        <label class="field">
          <span>Create a new player</span>
          <input v-model="newPlayerName" type="text" placeholder="Player name" />
        </label>
        <button class="button button-secondary" type="button" @click="createAndAddPlayer">
          <MaterialIcon name="personAdd" :size="18" />
          <span>Create and add</span>
        </button>
      </div>
    </div>

    <div class="stack-sm">
      <p class="muted">Drag to reorder players. Seat 1 is the first player shown in the game.</p>

      <div v-if="selectedPlayers.length" class="stack-sm">
        <div
          v-for="(player, index) in selectedPlayers"
          :key="player.playerId"
          class="list-item list-item-draggable"
          draggable="true"
          @dragstart="handleDragStart(index)"
          @dragover.prevent
          @drop="handleDrop(index)"
        >
          <div>
            <strong>{{ index + 1 }}. {{ player.name }}</strong>
          </div>
          <div class="button-row">
            <button class="icon-button" type="button" @click="movePlayer(index, index - 1)">
              <MaterialIcon name="arrowUpward" :size="18" />
            </button>
            <button class="icon-button" type="button" @click="movePlayer(index, index + 1)">
              <MaterialIcon name="arrowDownward" :size="18" />
            </button>
            <button class="icon-button danger" type="button" @click="removePlayer(index)">
              <MaterialIcon name="close" :size="18" />
            </button>
          </div>
        </div>
      </div>

      <p v-else class="muted">Add players to start building the seating order.</p>
    </div>

    <p v-if="errorMessage" class="notice error">{{ errorMessage }}</p>

    <button class="button" type="button" :disabled="saving" @click="createGame">
      <MaterialIcon :name="saving ? 'check' : 'playArrow'" :size="18" />
      <span>{{ saving ? 'Starting game...' : 'Start game' }}</span>
    </button>
  </section>
</template>
