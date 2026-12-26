<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ModaleConfirmation from '@/components/ModaleConfirmation.vue'
import { LIBELLES_STATUT, STATUTS } from '@/constants/statuts'
import {
  modifierCandidature,
  obtenirCandidature,
  obtenirHistorique,
  supprimerCandidature,
} from '@/services/candidatures'
import type { ApiError } from '@/services/http'
import type { Candidature, StatutHistorique } from '@/types/candidature'
import { StatutCandidature } from '@/types/candidature'
import { formaterDate, formaterDateHeure } from '@/utils/dates'

const route = useRoute()
const router = useRouter()
const id = route.params.id as string

const candidature = ref<Candidature | null>(null)
const historique = ref<StatutHistorique[]>([])
const chargement = ref(false)
const erreur = ref<string | null>(null)

const nouveauStatut = ref<StatutCandidature | ''>('')
const changementEnCours = ref(false)
const erreurChangement = ref<string | null>(null)

const modaleSuppression = ref<InstanceType<typeof ModaleConfirmation> | null>(null)
const suppressionEnCours = ref(false)
const erreurSuppression = ref<string | null>(null)

async function charger(): Promise<void> {
  chargement.value = true
  erreur.value = null

  try {
    const [candidatureChargee, historiqueCharge] = await Promise.all([
      obtenirCandidature(id),
      obtenirHistorique(id),
    ])
    candidature.value = candidatureChargee
    historique.value = historiqueCharge
  } catch (e) {
    erreur.value = (e as ApiError).message
  } finally {
    chargement.value = false
  }
}

async function changerStatut(): Promise<void> {
  if (!nouveauStatut.value) return

  changementEnCours.value = true
  erreurChangement.value = null

  try {
    candidature.value = await modifierCandidature(id, { statut: nouveauStatut.value })
    historique.value = await obtenirHistorique(id)
    nouveauStatut.value = ''
  } catch (e) {
    erreurChangement.value = (e as ApiError).message
  } finally {
    changementEnCours.value = false
  }
}

function demanderSuppression(): void {
  erreurSuppression.value = null
  modaleSuppression.value?.ouvrir()
}

async function confirmerSuppression(): Promise<void> {
  suppressionEnCours.value = true
  erreurSuppression.value = null

  try {
    await supprimerCandidature(id)
    router.push({ name: 'candidatures-liste', query: { supprimee: '1' } })
  } catch (e) {
    erreurSuppression.value = (e as ApiError).message
    suppressionEnCours.value = false
  }
}

onMounted(charger)
</script>

<template>
  <div v-if="erreur" class="alert alert-danger" role="alert">{{ erreur }}</div>

  <div v-else-if="chargement" class="text-body-secondary">Chargement…</div>

  <template v-else-if="candidature">
    <div class="d-flex justify-content-between align-items-start mb-3">
      <div>
        <h1 class="h3 mb-1">{{ candidature.entreprise }}</h1>
        <p class="text-body-secondary mb-0">{{ candidature.poste }}</p>
      </div>
      <div class="d-flex gap-2">
        <RouterLink
          class="btn btn-outline-secondary btn-sm"
          :to="{ name: 'candidature-edition', params: { id } }"
        >
          Modifier
        </RouterLink>
        <button
          type="button"
          class="btn btn-outline-danger btn-sm"
          :disabled="suppressionEnCours"
          @click="demanderSuppression"
        >
          Supprimer
        </button>
      </div>
    </div>

    <div v-if="erreurSuppression" class="alert alert-danger" role="alert">
      {{ erreurSuppression }}
    </div>

    <dl class="row">
      <dt class="col-sm-3">Statut</dt>
      <dd class="col-sm-9">
        <span class="badge text-bg-secondary">{{ LIBELLES_STATUT[candidature.statut] }}</span>
      </dd>

      <dt class="col-sm-3">Date de candidature</dt>
      <dd class="col-sm-9">{{ formaterDate(candidature.date) }}</dd>

      <dt class="col-sm-3">Lien de l'annonce</dt>
      <dd class="col-sm-9">
        <a
          v-if="candidature.lien_annonce"
          :href="candidature.lien_annonce"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ candidature.lien_annonce }}
        </a>
        <span v-else class="text-body-secondary">—</span>
      </dd>

      <dt class="col-sm-3">Notes</dt>
      <dd class="col-sm-9" style="white-space: pre-wrap">{{ candidature.notes || '—' }}</dd>

      <dt class="col-sm-3">Tags</dt>
      <dd class="col-sm-9">
        <span v-if="candidature.tags.length === 0" class="text-body-secondary">—</span>
        <span
          v-for="tag in candidature.tags"
          :key="tag"
          class="badge text-bg-info text-dark me-1"
        >
          {{ tag }}
        </span>
      </dd>
    </dl>

    <h2 class="h5 mt-4">Changer de statut</h2>
    <form class="row g-2 align-items-center mb-2" @submit.prevent="changerStatut">
      <div class="col-auto">
        <select v-model="nouveauStatut" class="form-select form-select-sm">
          <option value="" disabled>Choisir un statut…</option>
          <option v-for="statut in STATUTS" :key="statut" :value="statut">
            {{ LIBELLES_STATUT[statut] }}
          </option>
        </select>
      </div>
      <div class="col-auto">
        <button
          type="submit"
          class="btn btn-primary btn-sm"
          :disabled="!nouveauStatut || changementEnCours"
        >
          Enregistrer
        </button>
      </div>
    </form>
    <div v-if="erreurChangement" class="alert alert-danger" role="alert">{{ erreurChangement }}</div>

    <h2 class="h5 mt-4">Historique des statuts</h2>
    <p v-if="historique.length === 0" class="text-body-secondary">Aucun historique.</p>
    <ul v-else class="list-group">
      <li v-for="entree in historique" :key="entree.id" class="list-group-item">
        <span v-if="entree.ancien_statut">{{ LIBELLES_STATUT[entree.ancien_statut] }} → </span>
        <strong>{{ LIBELLES_STATUT[entree.nouveau_statut] }}</strong>
        <span class="text-body-secondary ms-2">{{ formaterDateHeure(entree.date_changement) }}</span>
      </li>
    </ul>
  </template>

  <ModaleConfirmation
    ref="modaleSuppression"
    titre="Supprimer la candidature"
    message="Voulez-vous vraiment supprimer cette candidature ? Cette action est irréversible."
    @confirmer="confirmerSuppression"
  />
</template>
