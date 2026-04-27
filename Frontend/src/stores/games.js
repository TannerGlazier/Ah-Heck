import { defineStore } from 'pinia';

import { apiRequest } from '../lib/api';

export const useGameStore = defineStore('games', {
  state: () => ({
    games: [],
    activeGame: null,
    currentGame: null,
  }),
  actions: {
    async fetchGames() {
      const { games } = await apiRequest('/games');
      this.games = games;
      return games;
    },
    async fetchActiveGame() {
      const { game } = await apiRequest('/games/active');
      this.activeGame = game;
      return game;
    },
    async fetchGame(id) {
      const { game } = await apiRequest(`/games/${id}`);
      this.currentGame = game;
      if (game?.status === 'active') {
        this.activeGame = game;
      }
      return game;
    },
    async createGame(payload) {
      const { game } = await apiRequest('/games', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      this.currentGame = game;
      this.activeGame = game.status === 'active' ? game : null;
      return game;
    },
    async saveRound(gameId, roundIndex, scores) {
      const { game } = await apiRequest(`/games/${gameId}/rounds/${roundIndex}`, {
        method: 'PUT',
        body: JSON.stringify({ scores }),
      });
      this.currentGame = game;
      this.activeGame = game.status === 'active' ? game : null;
      return game;
    },
    async undoLastRound(gameId) {
      const { game } = await apiRequest(`/games/${gameId}/undo-last-round`, {
        method: 'POST',
      });
      this.currentGame = game;
      this.activeGame = game;
      return game;
    },
    async deleteGame(gameId) {
      await apiRequest(`/games/${gameId}`, {
        method: 'DELETE',
      });

      this.games = this.games.filter((game) => game.id !== gameId);

      if (this.currentGame?.id === gameId) {
        this.currentGame = null;
      }

      if (this.activeGame?.id === gameId) {
        this.activeGame = null;
      }
    },
  },
});
