<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()
</script>

<template>
  <h1 class="h3 mb-3">Détail de la candidature</h1>
  <p class="text-body-secondary">
    Informations et historique de statut à implémenter pour la candidature
    <code>{{ route.params.id }}</code>.
  </p>
</template>
