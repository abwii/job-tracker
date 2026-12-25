import { StatutCandidature } from '@/types/candidature'

export const STATUTS: StatutCandidature[] = Object.values(StatutCandidature)

export const LIBELLES_STATUT: Record<StatutCandidature, string> = {
  [StatutCandidature.ENVOYEE]: 'Envoyée',
  [StatutCandidature.RELANCE]: 'Relance',
  [StatutCandidature.ENTRETIEN]: 'Entretien',
  [StatutCandidature.REFUS]: 'Refus',
  [StatutCandidature.OFFRE]: 'Offre',
}
