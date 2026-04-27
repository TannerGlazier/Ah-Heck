import { defineStore } from 'pinia';

import { apiRequest } from '../lib/api';

export const usePlayerStore = defineStore('players', {
  state: () => ({
    players: [],
  }),
  actions: {
    async fetchPlayers() {
      const { players } = await apiRequest('/players');
      this.players = players;
      return players;
    },
    async createPlayer(name) {
      const { player } = await apiRequest('/players', {
        method: 'POST',
        body: JSON.stringify({ name }),
      });

      const exists = this.players.some((existingPlayer) => existingPlayer.id === player.id);
      if (!exists) {
        this.players = [...this.players, player].sort((left, right) =>
          left.name.localeCompare(right.name),
        );
      }

      return player;
    },
    async fetchPlayerHistory(id) {
      return apiRequest(`/players/${id}/history`);
    },
  },
});
