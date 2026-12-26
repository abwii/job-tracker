<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ModaleConfirmation from '@/components/ModaleConfirmation.vue'
import { LIBELLES_STATUT, STATUTS } from '@/constants/statuts'
import { listerCandidatures, supprimerCandidature } from '@/services/candidatures'
import type { ApiError } from '@/services/http'
import type { Candidature, PaginatedResult } from '@/types/candidature'
import { StatutCandidature } from '@/types/candidature'
import { candidaturesVersCsv, candidaturesVersJson, telechargerFichier } from '@/utils/export'
import { formaterDate } from '@/utils/dates'

const TAILLE_PAGE = 10
const TAILLE_PAGE_EXPORT = 100
const DELAI_DEBOUNCE_MS = 300

const route = useRoute()
const router = useRouter()

const recherche = ref('')
const statutSelectionne = ref<StatutCandidature | null>(null)
const page = ref(1)

const resultat = ref<PaginatedResult<Candidature> | null>(null)
const compteurs = ref<Partial<Record<StatutCandidature | 'total', number>>>({})
const chargementListe = ref(false)
const erreur = ref<string | null>(null)

let minuteurDebounce: ReturnType<typeof setTimeout> | undefined

const modaleSuppression = ref<InstanceType<typeof ModaleConfirmation> | null>(null)
const candidatureASupprimer = ref<Candidature | null>(null)
const suppressionEnCours = ref(false)
const messageSucces = ref<string | null>(null)
const erreurSuppression = ref<string | null>(null)

const exportEnCours = ref(false)
const erreurExport = ref<string | null>(null)

async function chargerListe(): Promise<void> {
  chargementListe.value = true
  erreur.value = null

  try {
    resultat.value = await listerCandidatures({
      page: page.value,
      pageSize: TAILLE_PAGE,
      statut: statutSelectionne.value ?? undefined,
      recherche: recherche.value || undefined,
    })
  } catch (e) {
    erreur.value = (e as ApiError).message
  } finally {
    chargementListe.value = false
  }
}

async function chargerCompteurs(): Promise<void> {
  const parametresCommuns = { recherche: recherche.value || undefined, pageSize: 1 }

  try {
    const [total, ...parStatut] = await Promise.all([
      listerCandidatures(parametresCommuns),
      ...STATUTS.map((statut) => listerCandidatures({ ...parametresCommuns, statut })),
    ])

    const nouveauxCompteurs: Partial<Record<StatutCandidature | 'total', number>> = {
      total: total.meta.total,
    }
    STATUTS.forEach((statut, index) => {
      nouveauxCompteurs[statut] = parStatut[index]!.meta.total
    })
    compteurs.value = nouveauxCompteurs
  } catch {
    // Les compteurs sont une aide secondaire : une erreur ici n'empêche pas
    // la liste elle-même de s'afficher. Ils restent affichés comme « … ».
  }
}

function surRecherche(valeur: string): void {
  recherche.value = valeur
  page.value = 1

  if (minuteurDebounce) clearTimeout(minuteurDebounce)
  minuteurDebounce = setTimeout(() => {
    chargerListe()
    chargerCompteurs()
  }, DELAI_DEBOUNCE_MS)
}

function selectionnerStatut(statut: StatutCandidature | null): void {
  statutSelectionne.value = statut
  page.value = 1
  chargerListe()
}

function changerPage(nouvellePage: number): void {
  page.value = nouvellePage
  chargerListe()
}

async function obtenirToutesLesCandidaturesFiltrees(): Promise<Candidature[]> {
  const toutes: Candidature[] = []
  let pageCourante = 1
  let totalPages = 1

  do {
    const resultatPage = await listerCandidatures({
      page: pageCourante,
      pageSize: TAILLE_PAGE_EXPORT,
      statut: statutSelectionne.value ?? undefined,
      recherche: recherche.value || undefined,
    })
    toutes.push(...resultatPage.data)
    totalPages = resultatPage.meta.totalPages
    pageCourante += 1
  } while (pageCourante <= totalPages)

  return toutes
}

async function exporter(format: 'csv' | 'json'): Promise<void> {
  exportEnCours.value = true
  erreurExport.value = null

  try {
    const candidatures = await obtenirToutesLesCandidaturesFiltrees()
    const horodatage = new Date().toISOString().slice(0, 10)

    if (format === 'csv') {
      telechargerFichier(
        candidaturesVersCsv(candidatures),
        `candidatures-${horodatage}.csv`,
        'text/csv;charset=utf-8',
      )
    } else {
      telechargerFichier(
        candidaturesVersJson(candidatures),
        `candidatures-${horodatage}.json`,
        'application/json',
      )
    }
  } catch (e) {
    erreurExport.value = (e as ApiError).message
  } finally {
    exportEnCours.value = false
  }
}

function demanderSuppression(candidature: Candidature): void {
  candidatureASupprimer.value = candidature
  erreurSuppression.value = null
  modaleSuppression.value?.ouvrir()
}

async function confirmerSuppression(): Promise<void> {
  const candidature = candidatureASupprimer.value
  if (!candidature) return

  suppressionEnCours.value = true
  erreurSuppression.value = null
  messageSucces.value = null

  try {
    await supprimerCandidature(candidature.id)
    messageSucces.value = `La candidature « ${candidature.entreprise} » a été supprimée.`
    await Promise.all([chargerListe(), chargerCompteurs()])
  } catch (e) {
    erreurSuppression.value = (e as ApiError).message
  } finally {
    suppressionEnCours.value = false
    candidatureASupprimer.value = null
  }
}

onMounted(() => {
  if (route.query.supprimee) {
    messageSucces.value = 'La candidature a été supprimée.'
    router.replace({ query: {} })
  }

  chargerListe()
  chargerCompteurs()
})

onUnmounted(() => {
  if (minuteurDebounce) clearTimeout(minuteurDebounce)
})
</script>

<template>
  <div class="d-flex justify-content-between align-items-start mb-3">
    <h1 class="h3 mb-0">Candidatures</h1>
    <div class="d-flex gap-2">
      <button
        type="button"
        class="btn btn-outline-secondary btn-sm"
        :disabled="exportEnCours"
        @click="exporter('csv')"
      >
        Exporter en CSV
      </button>
      <button
        type="button"
        class="btn btn-outline-secondary btn-sm"
        :disabled="exportEnCours"
        @click="exporter('json')"
      >
        Exporter en JSON
      </button>
    </div>
  </div>

  <div v-if="erreurExport" class="alert alert-danger alert-dismissible" role="alert">
    {{ erreurExport }}
    <button type="button" class="btn-close" @click="erreurExport = null" aria-label="Fermer"></button>
  </div>

  <div class="mb-3 col-md-6">
    <label for="recherche" class="form-label">Recherche (entreprise ou poste)</label>
    <input
      id="recherche"
      type="search"
      class="form-control"
      placeholder="Ex. Acme, Développeur..."
      :value="recherche"
      @input="surRecherche(($event.target as HTMLInputElement).value)"
    />
  </div>

  <div class="d-flex flex-wrap gap-2 mb-4" role="group" aria-label="Filtrer par statut">
    <button
      type="button"
      class="btn btn-sm"
      :class="statutSelectionne === null ? 'btn-primary' : 'btn-outline-primary'"
      @click="selectionnerStatut(null)"
    >
      Toutes
      <span class="badge text-bg-light ms-1">{{ compteurs.total ?? '…' }}</span>
    </button>
    <button
      v-for="statut in STATUTS"
      :key="statut"
      type="button"
      class="btn btn-sm"
      :class="statutSelectionne === statut ? 'btn-primary' : 'btn-outline-primary'"
      @click="selectionnerStatut(statut)"
    >
      {{ LIBELLES_STATUT[statut] }}
      <span class="badge text-bg-light ms-1">{{ compteurs[statut] ?? '…' }}</span>
    </button>
  </div>

  <div v-if="messageSucces" class="alert alert-success alert-dismissible" role="alert">
    {{ messageSucces }}
    <button type="button" class="btn-close" @click="messageSucces = null" aria-label="Fermer"></button>
  </div>
  <div v-if="erreurSuppression" class="alert alert-danger alert-dismissible" role="alert">
    {{ erreurSuppression }}
    <button
      type="button"
      class="btn-close"
      @click="erreurSuppression = null"
      aria-label="Fermer"
    ></button>
  </div>

  <div v-if="erreur" class="alert alert-danger" role="alert">{{ erreur }}</div>

  <div v-else-if="chargementListe" class="text-body-secondary">Chargement…</div>

  <template v-else-if="resultat">
    <p v-if="resultat.data.length === 0" class="text-body-secondary">
      Aucune candidature ne correspond à ces critères.
    </p>

    <table v-else class="table table-hover align-middle">
      <thead>
        <tr>
          <th scope="col">Entreprise</th>
          <th scope="col">Poste</th>
          <th scope="col">Date</th>
          <th scope="col">Statut</th>
          <th scope="col"></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="candidature in resultat.data" :key="candidature.id">
          <td>
            <RouterLink :to="{ name: 'candidature-detail', params: { id: candidature.id } }">
              {{ candidature.entreprise }}
            </RouterLink>
          </td>
          <td>{{ candidature.poste }}</td>
          <td>{{ formaterDate(candidature.date) }}</td>
          <td>
            <span class="badge text-bg-secondary">{{ LIBELLES_STATUT[candidature.statut] }}</span>
          </td>
          <td class="text-end">
            <button
              type="button"
              class="btn btn-outline-danger btn-sm"
              :disabled="suppressionEnCours"
              @click="demanderSuppression(candidature)"
            >
              Supprimer
            </button>
          </td>
        </tr>
      </tbody>
    </table>

    <nav v-if="resultat.meta.totalPages > 1" aria-label="Pagination des candidatures">
      <ul class="pagination">
        <li class="page-item" :class="{ disabled: resultat.meta.page <= 1 }">
          <button class="page-link" type="button" @click="changerPage(resultat.meta.page - 1)">
            Précédent
          </button>
        </li>
        <li
          v-for="p in resultat.meta.totalPages"
          :key="p"
          class="page-item"
          :class="{ active: p === resultat.meta.page }"
        >
          <button class="page-link" type="button" @click="changerPage(p)">{{ p }}</button>
        </li>
        <li
          class="page-item"
          :class="{ disabled: resultat.meta.page >= resultat.meta.totalPages }"
        >
          <button class="page-link" type="button" @click="changerPage(resultat.meta.page + 1)">
            Suivant
          </button>
        </li>
      </ul>
    </nav>
  </template>

  <ModaleConfirmation
    ref="modaleSuppression"
    titre="Supprimer la candidature"
    :message="`Voulez-vous vraiment supprimer la candidature « ${candidatureASupprimer?.entreprise ?? ''} » ? Cette action est irréversible.`"
    @confirmer="confirmerSuppression"
  />
</template>
