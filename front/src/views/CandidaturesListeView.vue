<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import ModaleConfirmation from '@/components/ModaleConfirmation.vue'
import { useToasts } from '@/composables/toasts'
import { LIBELLES_STATUT, STATUTS } from '@/constants/statuts'
import { listerCandidatures, supprimerCandidature } from '@/services/candidatures'
import type { ApiError } from '@/services/http'
import type { ColonneTriable, Candidature, OrdreTri, PaginatedResult } from '@/types/candidature'
import { StatutCandidature } from '@/types/candidature'
import { SEUIL_SANS_REPONSE_JOURS, estSansReponseDepuisLongtemps, joursEcoulesDepuis } from '@/utils/alertes'
import { candidaturesVersCsv, candidaturesVersJson, telechargerFichier } from '@/utils/export'
import { formaterDate } from '@/utils/dates'

const TAILLE_PAGE = 10
const TAILLE_PAGE_EXPORT = 100
const DELAI_DEBOUNCE_MS = 300

const COLONNES: { cle: ColonneTriable; libelle: string }[] = [
  { cle: 'entreprise', libelle: 'Entreprise' },
  { cle: 'poste', libelle: 'Poste' },
  { cle: 'date', libelle: 'Date' },
  { cle: 'statut', libelle: 'Statut' },
]

const { notifierSucces, notifierErreur } = useToasts()

const recherche = ref('')
const tagFiltre = ref('')
const statutSelectionne = ref<StatutCandidature | null>(null)
const page = ref(1)
const colonneTri = ref<ColonneTriable>('date')
const ordreTri = ref<OrdreTri>('DESC')

const resultat = ref<PaginatedResult<Candidature> | null>(null)
const compteurs = ref<Partial<Record<StatutCandidature | 'total', number>>>({})
const chargementListe = ref(false)
const erreur = ref<string | null>(null)

let minuteurDebounce: ReturnType<typeof setTimeout> | undefined

const modaleSuppression = ref<InstanceType<typeof ModaleConfirmation> | null>(null)
const candidatureASupprimer = ref<Candidature | null>(null)
const suppressionEnCours = ref(false)

const nombreSansReponseAffichees = computed(
  () => resultat.value?.data.filter(estSansReponseDepuisLongtemps).length ?? 0,
)

const exportEnCours = ref(false)
const erreurExport = ref<string | null>(null)

const elementRecherche = ref<HTMLInputElement | null>(null)

function focaliserRecherche(): void {
  elementRecherche.value?.focus()
}

async function chargerListe(): Promise<void> {
  chargementListe.value = true
  erreur.value = null

  try {
    resultat.value = await listerCandidatures({
      page: page.value,
      pageSize: TAILLE_PAGE,
      statut: statutSelectionne.value ?? undefined,
      recherche: recherche.value || undefined,
      tag: tagFiltre.value || undefined,
      tri: colonneTri.value,
      ordre: ordreTri.value,
    })
  } catch (e) {
    erreur.value = (e as ApiError).message
  } finally {
    chargementListe.value = false
  }
}

async function chargerCompteurs(): Promise<void> {
  const parametresCommuns = {
    recherche: recherche.value || undefined,
    tag: tagFiltre.value || undefined,
    pageSize: 1,
  }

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

function surTagFiltre(valeur: string): void {
  tagFiltre.value = valeur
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

function trierPar(colonne: ColonneTriable): void {
  if (colonneTri.value === colonne) {
    ordreTri.value = ordreTri.value === 'ASC' ? 'DESC' : 'ASC'
  } else {
    colonneTri.value = colonne
    ordreTri.value = 'ASC'
  }
  page.value = 1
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
  modaleSuppression.value?.ouvrir()
}

async function confirmerSuppression(): Promise<void> {
  const candidature = candidatureASupprimer.value
  if (!candidature) return

  suppressionEnCours.value = true

  try {
    await supprimerCandidature(candidature.id)
    notifierSucces(`La candidature « ${candidature.entreprise} » a été supprimée.`)
    await Promise.all([chargerListe(), chargerCompteurs()])
  } catch (e) {
    notifierErreur((e as ApiError).message)
  } finally {
    suppressionEnCours.value = false
    candidatureASupprimer.value = null
  }
}

onMounted(() => {
  chargerListe()
  chargerCompteurs()

  window.addEventListener('focus-recherche', focaliserRecherche)
})

onUnmounted(() => {
  window.removeEventListener('focus-recherche', focaliserRecherche)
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

  <div class="row">
    <div class="mb-3 col-md-6">
      <label for="recherche" class="form-label">Recherche (entreprise ou poste)</label>
      <input
        id="recherche"
        ref="elementRecherche"
        type="search"
        class="form-control"
        placeholder="Ex. Acme, Développeur..."
        :value="recherche"
        @input="surRecherche(($event.target as HTMLInputElement).value)"
      />
    </div>

    <div class="mb-3 col-md-6">
      <label for="tag-filtre" class="form-label">Filtrer par tag</label>
      <input
        id="tag-filtre"
        type="search"
        class="form-control"
        placeholder="Ex. remote"
        :value="tagFiltre"
        @input="surTagFiltre(($event.target as HTMLInputElement).value)"
      />
    </div>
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

  <div v-if="erreur" class="alert alert-danger" role="alert">{{ erreur }}</div>

  <div v-else-if="chargementListe" class="text-body-secondary">Chargement…</div>

  <template v-else-if="resultat">
    <div v-if="nombreSansReponseAffichees > 0" class="alert alert-warning" role="alert">
      {{ nombreSansReponseAffichees }} candidature(s) affichée(s) sans réponse depuis plus de
      {{ SEUIL_SANS_REPONSE_JOURS }} jours.
    </div>

    <p v-if="resultat.data.length === 0" class="text-body-secondary">
      Aucune candidature ne correspond à ces critères.
    </p>

    <table v-else class="table table-hover align-middle">
      <thead>
        <tr>
          <th v-for="colonne in COLONNES" :key="colonne.cle" scope="col">
            <button type="button" class="btn btn-link p-0 text-decoration-none" @click="trierPar(colonne.cle)">
              {{ colonne.libelle }}
              <span v-if="colonneTri === colonne.cle">{{ ordreTri === 'ASC' ? '▲' : '▼' }}</span>
            </button>
          </th>
          <th scope="col">Tags</th>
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
            <span
              v-if="estSansReponseDepuisLongtemps(candidature)"
              class="badge text-bg-warning ms-1"
              :title="`Sans réponse depuis ${joursEcoulesDepuis(candidature.date)} jours`"
            >
              ⏳ {{ joursEcoulesDepuis(candidature.date) }} j
            </span>
          </td>
          <td>
            <span
              v-for="tag in candidature.tags"
              :key="tag"
              class="badge text-bg-info text-dark me-1"
            >
              {{ tag }}
            </span>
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
