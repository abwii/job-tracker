<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const modeEdition = computed(() => typeof route.params.id === 'string')
</script>

<template>
  <h1 class="h3 mb-3">
    {{ modeEdition ? 'Modifier la candidature' : 'Nouvelle candidature' }}
  </h1>
  <p class="text-body-secondary">Formulaire de création/édition à implémenter.</p>
</template>
