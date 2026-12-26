import { LIBELLES_STATUT } from '@/constants/statuts'
import type { Candidature } from '@/types/candidature'
import { formaterDate } from '@/utils/dates'

const ENTETES_CSV = ['Entreprise', 'Poste', 'Date', 'Statut', "Lien de l'annonce", 'Notes']

function echapperChampCsv(valeur: string): string {
  if (/[",\n]/.test(valeur)) {
    return `"${valeur.replace(/"/g, '""')}"`
  }
  return valeur
}

function candidatureVersLigneCsv(candidature: Candidature): string {
  const champs = [
    candidature.entreprise,
    candidature.poste,
    formaterDate(candidature.date),
    LIBELLES_STATUT[candidature.statut],
    candidature.lien_annonce ?? '',
    candidature.notes ?? '',
  ]
  return champs.map(echapperChampCsv).join(',')
}

export function candidaturesVersCsv(candidatures: Candidature[]): string {
  return [ENTETES_CSV.join(','), ...candidatures.map(candidatureVersLigneCsv)].join('\n')
}

export function candidaturesVersJson(candidatures: Candidature[]): string {
  return JSON.stringify(candidatures, null, 2)
}

export function telechargerFichier(contenu: string, nomFichier: string, typeMime: string): void {
  const blob = new Blob([contenu], { type: typeMime })
  const url = URL.createObjectURL(blob)
  const lien = document.createElement('a')
  lien.href = url
  lien.download = nomFichier
  lien.click()
  URL.revokeObjectURL(url)
}
