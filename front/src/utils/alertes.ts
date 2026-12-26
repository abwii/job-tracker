import type { Candidature } from '@/types/candidature'
import { StatutCandidature } from '@/types/candidature'

export const SEUIL_SANS_REPONSE_JOURS = 14

const STATUTS_EN_ATTENTE_DE_REPONSE = [StatutCandidature.ENVOYEE, StatutCandidature.RELANCE]

export function joursEcoulesDepuis(dateIso: string): number {
  const parties = dateIso.slice(0, 10).split('-').map(Number)
  const [annee, mois, jour] = parties as [number, number, number]
  const dateCandidature = Date.UTC(annee, mois - 1, jour)

  const maintenant = new Date()
  const aujourdHui = Date.UTC(
    maintenant.getUTCFullYear(),
    maintenant.getUTCMonth(),
    maintenant.getUTCDate(),
  )

  return Math.floor((aujourdHui - dateCandidature) / (1000 * 60 * 60 * 24))
}

export function estSansReponseDepuisLongtemps(candidature: Candidature): boolean {
  return (
    STATUTS_EN_ATTENTE_DE_REPONSE.includes(candidature.statut) &&
    joursEcoulesDepuis(candidature.date) >= SEUIL_SANS_REPONSE_JOURS
  )
}
