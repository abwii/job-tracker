<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { obtenirEtatApi, obtenirEtatWorker } from '@/services/monitoring'

const INTERVALLE_RAFRAICHISSEMENT_MS = 10_000

const apiDisponible = ref<boolean | null>(null)
const apiRequetesTotal = ref(0)
const apiRequetesErreur = ref(0)
const apiMemoireMo = ref<number | null>(null)
const apiLatenceP99Ms = ref<number | null>(null)

const workerDisponible = ref<boolean | null>(null)
const workerTauxReponse = ref<number | null>(null)
const workerDelaiMoyenJours = ref<number | null>(null)
const workerMessagesConsommes = ref(0)
const workerMessagesDupliques = ref(0)
const workerErreursDeserialisation = ref(0)
const workerLagTotal = ref(0)

const derniereMiseAJour = ref<Date | null>(null)
let minuteur: ReturnType<typeof setInterval> | undefined

async function rafraichirApi(): Promise<void> {
  try {
    const etat = await obtenirEtatApi()
    apiDisponible.value = etat.disponible
    apiRequetesTotal.value = etat.requetesTotal
    apiRequetesErreur.value = etat.requetesErreur
    apiMemoireMo.value = etat.memoireMo
    apiLatenceP99Ms.value = etat.latenceEvenementielleP99Ms
  } catch {
    apiDisponible.value = false
  }
}

async function rafraichirWorker(): Promise<void> {
  try {
    const etat = await obtenirEtatWorker()
    workerDisponible.value = etat.disponible
    workerTauxReponse.value = etat.tauxReponse
    workerDelaiMoyenJours.value = etat.delaiMoyenPremiereReponseJours
    workerMessagesConsommes.value = etat.messagesConsommes
    workerMessagesDupliques.value = etat.messagesDupliques
    workerErreursDeserialisation.value = etat.erreursDeserialisation
    workerLagTotal.value = etat.lagTotal
  } catch {
    workerDisponible.value = false
  }
}

async function rafraichirTout(): Promise<void> {
  await Promise.all([rafraichirApi(), rafraichirWorker()])
  derniereMiseAJour.value = new Date()
}

onMounted(() => {
  rafraichirTout()
  minuteur = setInterval(rafraichirTout, INTERVALLE_RAFRAICHISSEMENT_MS)
})

onUnmounted(() => {
  if (minuteur) clearInterval(minuteur)
})
</script>

<template>
  <div class="d-flex justify-content-between align-items-baseline mb-4">
    <h1 class="h3 mb-0">Monitoring</h1>
    <p v-if="derniereMiseAJour" class="text-body-secondary small mb-0">
      Mis à jour à {{ derniereMiseAJour.toLocaleTimeString('fr-FR') }}
    </p>
  </div>

  <h2 class="h5">API</h2>
  <div class="row g-3 mb-4">
    <div class="col-sm-6 col-lg-3">
      <div class="card h-100">
        <div class="card-body">
          <h3 class="h6 text-body-secondary">État</h3>
          <span class="badge" :class="apiDisponible ? 'text-bg-success' : 'text-bg-danger'">
            {{ apiDisponible === null ? '…' : apiDisponible ? 'En ligne' : 'Hors ligne' }}
          </span>
        </div>
      </div>
    </div>
    <div class="col-sm-6 col-lg-3">
      <div class="card h-100">
        <div class="card-body">
          <h3 class="h6 text-body-secondary">Requêtes HTTP</h3>
          <p class="h4 mb-0">{{ apiRequetesTotal }}</p>
          <p class="small text-body-secondary mb-0">dont {{ apiRequetesErreur }} en erreur (5xx)</p>
        </div>
      </div>
    </div>
    <div class="col-sm-6 col-lg-3">
      <div class="card h-100">
        <div class="card-body">
          <h3 class="h6 text-body-secondary">Mémoire utilisée</h3>
          <p class="h4 mb-0">
            {{ apiMemoireMo !== null ? `${apiMemoireMo.toFixed(1)} Mo` : '—' }}
          </p>
        </div>
      </div>
    </div>
    <div class="col-sm-6 col-lg-3">
      <div class="card h-100">
        <div class="card-body">
          <h3 class="h6 text-body-secondary">Latence boucle d'événements (p99)</h3>
          <p class="h4 mb-0">
            {{ apiLatenceP99Ms !== null ? `${apiLatenceP99Ms.toFixed(1)} ms` : '—' }}
          </p>
        </div>
      </div>
    </div>
  </div>

  <h2 class="h5">Worker</h2>
  <div class="row g-3">
    <div class="col-sm-6 col-lg-3">
      <div class="card h-100">
        <div class="card-body">
          <h3 class="h6 text-body-secondary">État</h3>
          <span class="badge" :class="workerDisponible ? 'text-bg-success' : 'text-bg-danger'">
            {{ workerDisponible === null ? '…' : workerDisponible ? 'En ligne' : 'Hors ligne' }}
          </span>
        </div>
      </div>
    </div>
    <div class="col-sm-6 col-lg-3">
      <div class="card h-100">
        <div class="card-body">
          <h3 class="h6 text-body-secondary">Taux de réponse</h3>
          <p class="h4 mb-0">
            {{ workerTauxReponse !== null ? `${(workerTauxReponse * 100).toFixed(0)} %` : '—' }}
          </p>
        </div>
      </div>
    </div>
    <div class="col-sm-6 col-lg-3">
      <div class="card h-100">
        <div class="card-body">
          <h3 class="h6 text-body-secondary">Délai moyen de réponse</h3>
          <p class="h4 mb-0">
            {{ workerDelaiMoyenJours !== null ? `${workerDelaiMoyenJours.toFixed(1)} j` : '—' }}
          </p>
        </div>
      </div>
    </div>
    <div class="col-sm-6 col-lg-3">
      <div class="card h-100">
        <div class="card-body">
          <h3 class="h6 text-body-secondary">Messages Kafka</h3>
          <p class="mb-0">{{ workerMessagesConsommes }} consommés</p>
          <p class="mb-0 small text-body-secondary">
            {{ workerMessagesDupliques }} doublons · {{ workerErreursDeserialisation }} erreurs ·
            {{ workerLagTotal }} en attente
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
