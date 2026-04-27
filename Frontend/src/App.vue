<script setup>
import { RouterLink, RouterView } from 'vue-router';

import MaterialIcon from './components/MaterialIcon.vue';
import crowLogo from './assets/raven.png';
</script>

<template>
  <div class="app-shell">
    <header class="topbar card topbar-card">
      <div class="brand-lockup">
        <div class="brand-mark" aria-hidden="true">
          <img class="crow-logo" :src="crowLogo" alt="" />
        </div>
        <div>
          <RouterLink class="brand-link" to="/">
            <h1>Ah Heck</h1>
          </RouterLink>
        </div>
      </div>
    </header>

    <main class="page-shell">
      <RouterView />
    </main>

    <nav class="bottom-nav">
      <RouterLink class="nav-link" to="/">
        <MaterialIcon name="home" :size="18" />
        <span>Home</span>
      </RouterLink>
      <RouterLink class="nav-link" to="/setup">
        <MaterialIcon name="add" :size="18" />
        <span>New Game</span>
      </RouterLink>
      <RouterLink class="nav-link" to="/games">
        <MaterialIcon name="history" :size="18" />
        <span>History</span>
      </RouterLink>
      <RouterLink class="nav-link" to="/players">
        <MaterialIcon name="group" :size="18" />
        <span>Players</span>
      </RouterLink>
    </nav>
  </div>
</template>
