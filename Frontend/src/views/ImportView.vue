<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';

import MaterialIcon from '../components/MaterialIcon.vue';
import { apiRequest } from '../lib/api';
import { usePlayerStore } from '../stores/players';

const playerStore = usePlayerStore();
const existingPlayers = ref([]);
const importedData = ref(null);
const fileName = ref('');
const errorMessage = ref('');
const successMessage = ref('');
const isImporting = ref(false);
const playerMappings = reactive({});

// Reapply mappings when existing players load
watch(existingPlayers, () => {
  if (importedData.value) {
    applyMappings();
  }
});

const importedPlayers = computed(() => importedData.value?.players || []);
const importedGameCount = computed(() => importedData.value?.games?.length || 0);
const importedPlayerCount = computed(() => importedPlayers.value.length);
const importedRoundCount = computed(() => importedData.value?.rounds?.length || 0);
const importedScoreCount = computed(() => importedData.value?.roundScores?.length || 0);

const isReadyToImport = computed(() => {
  if (!importedData.value) {
    return false;
  }

  return importedPlayers.value.every((player) => {
    const mapping = playerMappings[player.id];
    if (!mapping) {
      return false;
    }

    if (mapping.action === 'merge') {
      return Boolean(mapping.targetPlayerId);
    }

    return Boolean(mapping.newName?.trim());
  });
});

function normalizeName(name) {
  return name.trim().toLowerCase();
}

function buildDefaultMapping(player) {
  const matched = existingPlayers.value.find(
    (existing) => normalizeName(existing.name) === normalizeName(player.name),
  );

  return {
    action: matched ? 'merge' : 'create',
    targetPlayerId: matched ? matched.id : null,
    newName: player.name,
  };
}

async function loadExistingPlayers() {
  try {
    existingPlayers.value = await playerStore.fetchPlayers();
  } catch (error) {
    errorMessage.value = error.message;
  }
}

function resetImportState() {
  importedData.value = null;
  fileName.value = '';
  errorMessage.value = '';
  successMessage.value = '';
  Object.keys(playerMappings).forEach((key) => delete playerMappings[key]);
}

function applyMappings() {
  if (!importedData.value || !existingPlayers.value.length) {
    return;
  }

  importedPlayers.value.forEach((player) => {
    playerMappings[player.id] = buildDefaultMapping(player);
  });
}

function handleFileChange(event) {
  const file = event.target.files?.[0];
  if (!file) {
    return;
  }

  resetImportState();
  fileName.value = file.name;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);

      if (!parsed || typeof parsed !== 'object') {
        throw new Error('The file does not contain a valid export object.');
      }

      if (!Array.isArray(parsed.players) || !Array.isArray(parsed.games)) {
        throw new Error('The export file must include players and games arrays.');
      }

      importedData.value = parsed;
      
      // Ensure existing players are loaded before applying mappings
      if (!existingPlayers.value.length) {
        await loadExistingPlayers();
      }
      
      applyMappings();
      successMessage.value = '';
      errorMessage.value = '';
    } catch (error) {
      importedData.value = null;
      errorMessage.value = error.message || 'Unable to parse the imported JSON file.';
    }
  };

  reader.readAsText(file);
}

function setPlayerMapping(importedPlayerId, nextValue) {
  const mapping = playerMappings[importedPlayerId];
  if (!mapping) {
    return;
  }

  if (nextValue === 'new') {
    mapping.action = 'create';
    mapping.targetPlayerId = null;
    mapping.newName = importedData.value.players.find((player) => player.id === importedPlayerId)?.name || '';
    return;
  }

  mapping.action = 'merge';
  mapping.targetPlayerId = nextValue;
}

async function importData() {
  if (!importedData.value || !isReadyToImport.value) {
    return;
  }

  isImporting.value = true;
  errorMessage.value = '';
  successMessage.value = '';

  try {
    const payload = {
      players: importedData.value.players,
      games: importedData.value.games,
      gamePlayers: importedData.value.gamePlayers,
      rounds: importedData.value.rounds,
      roundScores: importedData.value.roundScores,
      playerMatches: importedPlayers.value.map((player) => {
        const mapping = playerMappings[player.id];
        return {
          importedPlayerId: player.id,
          action: mapping.action,
          targetPlayerId: mapping.action === 'merge' ? mapping.targetPlayerId : null,
          newName: mapping.action === 'create' ? mapping.newName.trim() : undefined,
        };
      }),
    };

    const response = await apiRequest('/games/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    successMessage.value = `Imported ${response.importedGames} game(s) and ${response.importedPlayers} new player(s).`;
    resetImportState();
    await loadExistingPlayers();
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    isImporting.value = false;
  }
}

onMounted(loadExistingPlayers);
</script>

<template>
  <section class="card stack">
    <div class="section-heading">
      <div>
        <p class="eyebrow">Import</p>
        <h2>Merge exported history</h2>
      </div>
    </div>

    <p class="muted">Upload a JSON export from another instance and map incoming players to saved players or add them as new.</p>

    <label class="field">
      <span>Import file</span>
      <input type="file" accept="application/json" @change="handleFileChange" />
    </label>

    <p v-if="fileName" class="muted">Selected file: {{ fileName }}</p>
    <p v-if="errorMessage" class="notice error">{{ errorMessage }}</p>
    <p v-if="successMessage" class="notice success">{{ successMessage }}</p>

    <section v-if="importedData" class="card stack">
      <div class="section-heading">
        <div>
          <h3>Import preview</h3>
        </div>
      </div>

      <div class="grid">
        <div class="field">
          <span>Imported games</span>
          <p>{{ importedGameCount }}</p>
        </div>
        <div class="field">
          <span>Imported players</span>
          <p>{{ importedPlayerCount }}</p>
        </div>
        <div class="field">
          <span>Imported rounds</span>
          <p>{{ importedRoundCount }}</p>
        </div>
        <div class="field">
          <span>Imported scores</span>
          <p>{{ importedScoreCount }}</p>
        </div>
      </div>

      <div class="stack-sm">
        <div class="section-heading">
          <div>
            <h4>Player mapping</h4>
            <p class="muted">Choose whether each incoming player joins an existing player or is created as a new one.</p>
          </div>
        </div>

        <div v-for="player in importedPlayers" :key="player.id" class="card stack-sm">
          <div class="grid">
            <div>
              <strong>{{ player.name }}</strong>
              <p class="muted">Imported player ID: {{ player.id }}</p>
            </div>
            <label class="field">
              <span>Match action</span>
              <select v-model="playerMappings[player.id].action" @change="setPlayerMapping(player.id, playerMappings[player.id].action === 'create' ? 'new' : playerMappings[player.id].targetPlayerId)">
                <option value="merge">Map to existing player</option>
                <option value="create">Create as new player</option>
              </select>
            </label>
          </div>

          <div class="grid">
            <label class="field">
              <span>Target player</span>
              <select v-model="playerMappings[player.id].targetPlayerId" :disabled="playerMappings[player.id].action !== 'merge'">
                <option value="">Select existing player</option>
                <option v-for="existing in existingPlayers" :key="existing.id" :value="existing.id">
                  {{ existing.name }}
                </option>
              </select>
            </label>

            <label class="field" v-if="playerMappings[player.id].action === 'create'">
              <span>New player name</span>
              <input v-model="playerMappings[player.id].newName" type="text" />
            </label>
          </div>
        </div>
      </div>

      <div class="button-row button-row-compact">
        <button class="button" type="button" :disabled="!isReadyToImport || isImporting" @click="importData">
          <MaterialIcon :name="isImporting ? 'autorenew' : 'upload'" :size="18" />
          <span>{{ isImporting ? 'Importing...' : 'Import data' }}</span>
        </button>
        <RouterLink class="button button-secondary" to="/games">
          <MaterialIcon name="chevronLeft" :size="18" />
          <span>Back to history</span>
        </RouterLink>
      </div>
    </section>
  </section>
</template>
