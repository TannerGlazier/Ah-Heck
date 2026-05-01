import { createRouter, createWebHistory } from 'vue-router';

import GameHistoryView from '../views/GameHistoryView.vue';
import GameSetupView from '../views/GameSetupView.vue';
import GameSummaryView from '../views/GameSummaryView.vue';
import GameView from '../views/GameView.vue';
import HomeView from '../views/HomeView.vue';
import PlayerHistoryView from '../views/PlayerHistoryView.vue';
import PlayerListView from '../views/PlayerListView.vue';
import ImportView from '../views/ImportView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/setup',
      name: 'setup',
      component: GameSetupView,
    },
    {
      path: '/game/:id',
      name: 'game',
      component: GameView,
    },
    {
      path: '/game/:id/summary',
      name: 'game-summary',
      component: GameSummaryView,
    },
    {
      path: '/games',
      name: 'history',
      component: GameHistoryView,
    },
    {
      path: '/players',
      name: 'players',
      component: PlayerListView,
    },
    {
      path: '/players/:id',
      name: 'player-history',
      component: PlayerHistoryView,
    },
    {
      path: '/import',
      name: 'import',
      component: ImportView,
    },
  ],
  scrollBehavior() {
    return { top: 0 };
  },
});

export default router;
