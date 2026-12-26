<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { obtenirStatistiquesMetier } from '@/services/statistiques'

const INTERVALLE_RAFRAICHISSEMENT_MS = 10_000

const tauxReponse = ref<number | null>(null)
const delaiMoyenJours = ref<number | null>(null)
const erreur = ref<string | null>(null)

let minuteur: ReturnType<typeof setInterval> | undefined

async function rafraichir(): Promise<void> {
  try {
    const stats = await obtenirStatistiquesMetier()
    tauxReponse.value = stats.tauxReponse
    delaiMoyenJours.value = stats.delaiMoyenPremiereReponseJours
    erreur.value = null
  } catch {
    erreur.value = 'Impossible de récupérer les statistiques pour le moment.'
  }
}

onMounted(() => {
  rafraichir()
  minuteur = setInterval(rafraichir, INTERVALLE_RAFRAICHISSEMENT_MS)
})

onUnmounted(() => {
  if (minuteur) clearInterval(minuteur)
})
</script>

<template>
  <h1 class="h3 mb-4">Statistiques</h1>

  <div v-if="erreur" class="alert alert-danger" role="alert">{{ erreur }}</div>

  <div class="row g-3">
    <div class="col-sm-6 col-lg-4">
      <div class="card h-100 text-center">
        <div class="card-body">
          <h2 class="h6 text-body-secondary">Taux de réponse</h2>
          <p class="display-6 mb-0">
            {{ tauxReponse !== null ? `${(tauxReponse * 100).toFixed(0)} %` : '—' }}
          </p>
          <p v-if="tauxReponse === null" class="small text-body-secondary mb-0">
            Pas encore de données
          </p>
        </div>
      </div>
    </div>
    <div class="col-sm-6 col-lg-4">
      <div class="card h-100 text-center">
        <div class="card-body">
          <h2 class="h6 text-body-secondary">Délai moyen de première réponse</h2>
          <p class="display-6 mb-0">
            {{ delaiMoyenJours !== null ? `${delaiMoyenJours.toFixed(1)} j` : '—' }}
          </p>
          <p v-if="delaiMoyenJours === null" class="small text-body-secondary mb-0">
            Pas encore de données
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
