<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { LIBELLES_STATUT, STATUTS } from '@/constants/statuts'
import { listerCandidatures, modifierCandidature } from '@/services/candidatures'
import type { ApiError } from '@/services/http'
import type { Candidature } from '@/types/candidature'
import { StatutCandidature } from '@/types/candidature'
import { formaterDate } from '@/utils/dates'

const TAILLE_PAGE_MAX = 100

const candidatures = ref<Candidature[]>([])
const chargement = ref(true)
const erreur = ref<string | null>(null)
const erreurChangement = ref<string | null>(null)
const candidatureEnDeplacement = ref<string | null>(null)

const colonneSurvolee = ref<StatutCandidature | null>(null)

function candidaturesParStatut(statut: StatutCandidature): Candidature[] {
  return candidatures.value.filter((candidature) => candidature.statut === statut)
}

async function charger(): Promise<void> {
  chargement.value = true
  erreur.value = null

  try {
    const toutes: Candidature[] = []
    let page = 1
    let totalPages = 1

    do {
      const resultat = await listerCandidatures({ page, pageSize: TAILLE_PAGE_MAX })
      toutes.push(...resultat.data)
      totalPages = resultat.meta.totalPages
      page += 1
    } while (page <= totalPages)

    candidatures.value = toutes
  } catch (e) {
    erreur.value = (e as ApiError).message
  } finally {
    chargement.value = false
  }
}

async function changerStatut(candidature: Candidature, nouveauStatut: StatutCandidature): Promise<void> {
  if (candidature.statut === nouveauStatut) return

  erreurChangement.value = null

  try {
    const miseAJour = await modifierCandidature(candidature.id, { statut: nouveauStatut })
    const index = candidatures.value.findIndex((c) => c.id === candidature.id)
    if (index !== -1) candidatures.value[index] = miseAJour
  } catch (e) {
    erreurChangement.value = (e as ApiError).message
  }
}

function surDragStart(candidature: Candidature): void {
  candidatureEnDeplacement.value = candidature.id
}

function surDragEnterColonne(statut: StatutCandidature): void {
  colonneSurvolee.value = statut
}

function surDropColonne(nouveauStatut: StatutCandidature): void {
  colonneSurvolee.value = null
  const id = candidatureEnDeplacement.value
  candidatureEnDeplacement.value = null
  if (!id) return

  const candidature = candidatures.value.find((c) => c.id === id)
  if (candidature) changerStatut(candidature, nouveauStatut)
}

onMounted(charger)
</script>

<template>
  <h1 class="h3 mb-4">Kanban</h1>

  <div v-if="erreurChangement" class="alert alert-danger alert-dismissible" role="alert">
    {{ erreurChangement }}
    <button
      type="button"
      class="btn-close"
      @click="erreurChangement = null"
      aria-label="Fermer"
    ></button>
  </div>

  <div v-if="erreur" class="alert alert-danger" role="alert">{{ erreur }}</div>

  <div v-else-if="chargement" class="text-body-secondary">Chargement…</div>

  <div v-else class="d-flex gap-3 overflow-auto pb-3">
    <div
      v-for="statut in STATUTS"
      :key="statut"
      class="flex-shrink-0 p-2 rounded"
      style="width: 260px"
      :class="colonneSurvolee === statut ? 'bg-primary-subtle' : 'bg-body-secondary'"
      @dragover.prevent
      @dragenter.prevent="surDragEnterColonne(statut)"
      @drop.prevent="surDropColonne(statut)"
    >
      <h2 class="h6 d-flex justify-content-between">
        {{ LIBELLES_STATUT[statut] }}
        <span class="badge text-bg-secondary">{{ candidaturesParStatut(statut).length }}</span>
      </h2>

      <div
        v-for="candidature in candidaturesParStatut(statut)"
        :key="candidature.id"
        class="card mb-2"
        draggable="true"
        @dragstart="surDragStart(candidature)"
      >
        <div class="card-body p-2">
          <RouterLink
            class="d-block fw-semibold"
            :to="{ name: 'candidature-detail', params: { id: candidature.id } }"
          >
            {{ candidature.entreprise }}
          </RouterLink>
          <p class="mb-1 small">{{ candidature.poste }}</p>
          <p class="mb-2 small text-body-secondary">{{ formaterDate(candidature.date) }}</p>

          <label :for="`statut-${candidature.id}`" class="visually-hidden">
            Changer le statut de {{ candidature.entreprise }}
          </label>
          <select
            :id="`statut-${candidature.id}`"
            class="form-select form-select-sm"
            :value="candidature.statut"
            @change="
              changerStatut(candidature, ($event.target as HTMLSelectElement).value as StatutCandidature)
            "
          >
            <option v-for="option in STATUTS" :key="option" :value="option">
              {{ LIBELLES_STATUT[option] }}
            </option>
          </select>
        </div>
      </div>

      <p v-if="candidaturesParStatut(statut).length === 0" class="small text-body-secondary">
        Aucune candidature
      </p>
    </div>
  </div>
</template>
