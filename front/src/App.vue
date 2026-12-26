<script setup lang="ts">
import ToastContainer from '@/components/ToastContainer.vue'
import { useTheme } from '@/composables/theme'

const { theme, basculerTheme } = useTheme()
</script>

<template>
  <nav class="navbar navbar-expand-sm navbar-dark bg-dark mb-4">
    <div class="container">
      <RouterLink class="navbar-brand" :to="{ name: 'candidatures-liste' }">
        Suivi de candidatures
      </RouterLink>
      <div class="navbar-nav flex-row gap-3 align-items-center">
        <RouterLink class="nav-link" :to="{ name: 'candidatures-liste' }">
          Candidatures
        </RouterLink>
        <RouterLink class="nav-link" :to="{ name: 'candidature-creation' }">
          Nouvelle candidature
        </RouterLink>
        <RouterLink class="nav-link" :to="{ name: 'evolution' }"> Évolution </RouterLink>
        <RouterLink class="nav-link" :to="{ name: 'statistiques' }"> Statistiques </RouterLink>
        <RouterLink class="nav-link" :to="{ name: 'monitoring' }"> Monitoring </RouterLink>
        <button
          type="button"
          class="btn btn-outline-light btn-sm"
          :aria-label="theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'"
          @click="basculerTheme"
        >
          {{ theme === 'dark' ? '☀️ Clair' : '🌙 Sombre' }}
        </button>
      </div>
    </div>
  </nav>

  <main class="container pb-5">
    <RouterView />
  </main>

  <ToastContainer />
</template>
