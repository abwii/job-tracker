<script setup lang="ts">
import { ref } from 'vue'
import AideRaccourcisModal from '@/components/AideRaccourcisModal.vue'
import { useRaccourcisClavier } from '@/composables/raccourcisClavier'

const modaleAide = ref<InstanceType<typeof AideRaccourcisModal> | null>(null)

useRaccourcisClavier(() => modaleAide.value?.ouvrir())
</script>

<template>
  <nav class="navbar navbar-expand-sm navbar-dark bg-dark mb-4">
    <div class="container">
      <RouterLink class="navbar-brand" :to="{ name: 'candidatures-liste' }">
        Suivi de candidatures
      </RouterLink>
      <div class="navbar-nav flex-row gap-3">
        <RouterLink class="nav-link" :to="{ name: 'candidatures-liste' }">
          Candidatures
        </RouterLink>
        <RouterLink class="nav-link" :to="{ name: 'candidature-creation' }">
          Nouvelle candidature
        </RouterLink>
        <button type="button" class="btn btn-link nav-link" @click="modaleAide?.ouvrir()">
          Raccourcis (?)
        </button>
      </div>
    </div>
  </nav>

  <main class="container pb-5">
    <RouterView />
  </main>

  <AideRaccourcisModal ref="modaleAide" />
</template>
