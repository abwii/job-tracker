<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  calculerEvolutionParSemaine,
  obtenirToutesLesCandidatures,
  type PointEvolution,
} from '@/services/evolution'

const LARGEUR = 800
const HAUTEUR = 300
const MARGE = 40

const chargement = ref(true)
const erreur = ref<string | null>(null)
const points = ref<PointEvolution[]>([])

const maxCumul = computed(() => Math.max(1, ...points.value.map((p) => p.cumul)))
const maxNombre = computed(() => Math.max(1, ...points.value.map((p) => p.nombre)))

const largeurBarre = computed(() =>
  points.value.length > 0 ? (LARGEUR - 2 * MARGE) / points.value.length : 0,
)

function xPourIndex(index: number): number {
  return MARGE + index * largeurBarre.value
}

function hauteurBarre(nombre: number): number {
  return ((HAUTEUR - 2 * MARGE) * nombre) / maxNombre.value
}

function yLigneCumul(cumul: number): number {
  return HAUTEUR - MARGE - ((HAUTEUR - 2 * MARGE) * cumul) / maxCumul.value
}

const pointsLigne = computed(() =>
  points.value
    .map((p, i) => `${xPourIndex(i) + largeurBarre.value / 2},${yLigneCumul(p.cumul)}`)
    .join(' '),
)

const premiereSemaine = computed(() => points.value[0]?.semaine ?? null)
const derniereSemaine = computed(
  () => points.value[points.value.length - 1]?.semaine ?? null,
)

function formaterSemaine(semaine: string): string {
  return new Date(`${semaine}T00:00:00Z`).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
  })
}

async function charger(): Promise<void> {
  chargement.value = true
  erreur.value = null

  try {
    const candidatures = await obtenirToutesLesCandidatures()
    points.value = calculerEvolutionParSemaine(candidatures)
  } catch {
    erreur.value = "Impossible de charger l'évolution des candidatures."
  } finally {
    chargement.value = false
  }
}

onMounted(charger)
</script>

<template>
  <h1 class="h3 mb-4">Évolution des candidatures</h1>

  <div v-if="chargement" class="text-body-secondary">Chargement…</div>
  <div v-else-if="erreur" class="alert alert-danger" role="alert">{{ erreur }}</div>
  <p v-else-if="points.length === 0" class="text-body-secondary">
    Aucune candidature pour le moment.
  </p>

  <template v-else>
    <svg :viewBox="`0 0 ${LARGEUR} ${HAUTEUR}`" class="w-100" style="max-height: 400px">
      <line
        :x1="MARGE"
        :y1="HAUTEUR - MARGE"
        :x2="LARGEUR - MARGE"
        :y2="HAUTEUR - MARGE"
        stroke="currentColor"
        stroke-opacity="0.3"
      />
      <rect
        v-for="(point, index) in points"
        :key="point.semaine"
        :x="xPourIndex(index) + 2"
        :y="HAUTEUR - MARGE - hauteurBarre(point.nombre)"
        :width="Math.max(largeurBarre - 4, 1)"
        :height="hauteurBarre(point.nombre)"
        fill="currentColor"
        fill-opacity="0.35"
      >
        <title>{{ formaterSemaine(point.semaine) }} : {{ point.nombre }} candidature(s)</title>
      </rect>
      <polyline :points="pointsLigne" fill="none" stroke="currentColor" stroke-width="2" />
      <circle
        v-for="(point, index) in points"
        :key="`pt-${point.semaine}`"
        :cx="xPourIndex(index) + largeurBarre / 2"
        :cy="yLigneCumul(point.cumul)"
        r="3"
        fill="currentColor"
      >
        <title>Cumul au {{ formaterSemaine(point.semaine) }} : {{ point.cumul }}</title>
      </circle>
    </svg>

    <div class="d-flex justify-content-between small text-body-secondary mt-2">
      <span v-if="premiereSemaine">{{ formaterSemaine(premiereSemaine) }}</span>
      <span v-if="derniereSemaine">{{ formaterSemaine(derniereSemaine) }}</span>
    </div>
    <p class="small text-body-secondary mt-3">
      Barres : nouvelles candidatures par semaine · Ligne : cumul total
    </p>
  </template>
</template>
