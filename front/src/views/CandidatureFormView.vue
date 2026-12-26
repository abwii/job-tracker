<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useToasts } from '@/composables/toasts'
import { LIBELLES_STATUT, STATUTS } from '@/constants/statuts'
import { creerCandidature, modifierCandidature, obtenirCandidature } from '@/services/candidatures'
import type { ApiError } from '@/services/http'
import { StatutCandidature } from '@/types/candidature'

const route = useRoute()
const router = useRouter()
const { notifierSucces, notifierErreur } = useToasts()

const id = computed(() => (typeof route.params.id === 'string' ? route.params.id : null))
const modeEdition = computed(() => id.value !== null)

const formulaire = reactive({
  entreprise: '',
  poste: '',
  date: '',
  statut: StatutCandidature.ENVOYEE,
  lien_annonce: '',
  notes: '',
  tagsTexte: '',
})

function tagsDepuisTexte(texte: string): string[] {
  return texte
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0)
}

const erreursChamps = reactive<Record<string, string>>({})
const erreurChargement = ref<string | null>(null)
const chargement = ref(false)
const envoiEnCours = ref(false)

function estUneUrlValide(valeur: string): boolean {
  try {
    new URL(valeur)
    return true
  } catch {
    return false
  }
}

function valider(): boolean {
  Object.keys(erreursChamps).forEach((cle) => delete erreursChamps[cle])

  if (!formulaire.entreprise.trim()) {
    erreursChamps.entreprise = "L'entreprise est requise."
  } else if (formulaire.entreprise.length > 255) {
    erreursChamps.entreprise = '255 caractères maximum.'
  }

  if (!formulaire.poste.trim()) {
    erreursChamps.poste = 'Le poste est requis.'
  } else if (formulaire.poste.length > 255) {
    erreursChamps.poste = '255 caractères maximum.'
  }

  if (!formulaire.date) {
    erreursChamps.date = 'La date est requise.'
  }

  if (formulaire.lien_annonce && !estUneUrlValide(formulaire.lien_annonce)) {
    erreursChamps.lien_annonce = 'Doit être une URL valide (ex. https://exemple.com).'
  }

  return Object.keys(erreursChamps).length === 0
}

async function chargerCandidatureExistante(): Promise<void> {
  if (!id.value) return

  chargement.value = true
  erreurChargement.value = null

  try {
    const candidature = await obtenirCandidature(id.value)
    formulaire.entreprise = candidature.entreprise
    formulaire.poste = candidature.poste
    formulaire.date = candidature.date.slice(0, 10)
    formulaire.statut = candidature.statut
    formulaire.lien_annonce = candidature.lien_annonce ?? ''
    formulaire.notes = candidature.notes ?? ''
    formulaire.tagsTexte = candidature.tags.join(', ')
  } catch (e) {
    erreurChargement.value = (e as ApiError).message
  } finally {
    chargement.value = false
  }
}

async function soumettre(): Promise<void> {
  if (!valider()) return

  envoiEnCours.value = true

  try {
    const payload = {
      entreprise: formulaire.entreprise.trim(),
      poste: formulaire.poste.trim(),
      date: formulaire.date,
      statut: formulaire.statut,
      lien_annonce: formulaire.lien_annonce.trim() || undefined,
      notes: formulaire.notes.trim() || undefined,
      tags: tagsDepuisTexte(formulaire.tagsTexte),
    }

    const candidature = modeEdition.value
      ? await modifierCandidature(id.value as string, payload)
      : await creerCandidature(payload)

    notifierSucces(modeEdition.value ? 'Candidature modifiée.' : 'Candidature créée.')
    router.push({ name: 'candidature-detail', params: { id: candidature.id } })
  } catch (e) {
    notifierErreur((e as ApiError).message)
  } finally {
    envoiEnCours.value = false
  }
}

onMounted(chargerCandidatureExistante)
</script>

<template>
  <h1 class="h3 mb-3">{{ modeEdition ? 'Modifier la candidature' : 'Nouvelle candidature' }}</h1>

  <div v-if="erreurChargement" class="alert alert-danger" role="alert">{{ erreurChargement }}</div>

  <div v-else-if="chargement" class="text-body-secondary">Chargement…</div>

  <form v-else novalidate @submit.prevent="soumettre">
    <div class="mb-3">
      <label for="entreprise" class="form-label">Entreprise</label>
      <input
        id="entreprise"
        v-model="formulaire.entreprise"
        type="text"
        class="form-control"
        :class="{ 'is-invalid': erreursChamps.entreprise }"
      />
      <div v-if="erreursChamps.entreprise" class="invalid-feedback">
        {{ erreursChamps.entreprise }}
      </div>
    </div>

    <div class="mb-3">
      <label for="poste" class="form-label">Poste</label>
      <input
        id="poste"
        v-model="formulaire.poste"
        type="text"
        class="form-control"
        :class="{ 'is-invalid': erreursChamps.poste }"
      />
      <div v-if="erreursChamps.poste" class="invalid-feedback">{{ erreursChamps.poste }}</div>
    </div>

    <div class="row">
      <div class="mb-3 col-sm-6">
        <label for="date" class="form-label">Date de candidature</label>
        <input
          id="date"
          v-model="formulaire.date"
          type="date"
          class="form-control"
          :class="{ 'is-invalid': erreursChamps.date }"
        />
        <div v-if="erreursChamps.date" class="invalid-feedback">{{ erreursChamps.date }}</div>
      </div>

      <div class="mb-3 col-sm-6">
        <label for="statut" class="form-label">Statut</label>
        <select id="statut" v-model="formulaire.statut" class="form-select">
          <option v-for="statut in STATUTS" :key="statut" :value="statut">
            {{ LIBELLES_STATUT[statut] }}
          </option>
        </select>
      </div>
    </div>

    <div class="mb-3">
      <label for="lien_annonce" class="form-label">Lien de l'annonce (optionnel)</label>
      <input
        id="lien_annonce"
        v-model="formulaire.lien_annonce"
        type="url"
        class="form-control"
        placeholder="https://..."
        :class="{ 'is-invalid': erreursChamps.lien_annonce }"
      />
      <div v-if="erreursChamps.lien_annonce" class="invalid-feedback">
        {{ erreursChamps.lien_annonce }}
      </div>
    </div>

    <div class="mb-3">
      <label for="notes" class="form-label">Notes (optionnel)</label>
      <textarea id="notes" v-model="formulaire.notes" class="form-control" rows="3"></textarea>
    </div>

    <div class="mb-3">
      <label for="tags" class="form-label">Tags (optionnel, séparés par des virgules)</label>
      <input
        id="tags"
        v-model="formulaire.tagsTexte"
        type="text"
        class="form-control"
        placeholder="Ex. remote, prioritaire"
      />
    </div>

    <button type="submit" class="btn btn-primary" :disabled="envoiEnCours">
      {{ modeEdition ? 'Enregistrer' : 'Créer' }}
    </button>
  </form>
</template>
