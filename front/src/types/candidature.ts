export enum StatutCandidature {
  ENVOYEE = 'envoyee',
  RELANCE = 'relance',
  ENTRETIEN = 'entretien',
  REFUS = 'refus',
  OFFRE = 'offre',
}

export interface Candidature {
  id: string
  entreprise: string
  poste: string
  date: string
  statut: StatutCandidature
  lien_annonce: string | null
  notes: string | null
  tags: string[]
  created_at: string
  updated_at: string
}

export interface StatutHistorique {
  id: string
  candidature_id: string
  ancien_statut: StatutCandidature | null
  nouveau_statut: StatutCandidature
  date_changement: string
}

export interface CreateCandidatureInput {
  entreprise: string
  poste: string
  date: string
  statut?: StatutCandidature
  lien_annonce?: string
  notes?: string
  tags?: string[]
}

export type UpdateCandidatureInput = Partial<CreateCandidatureInput>

export interface PaginationMeta {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface PaginatedResult<T> {
  data: T[]
  meta: PaginationMeta
}

export type ColonneTriable = 'entreprise' | 'poste' | 'date' | 'statut'
export type OrdreTri = 'ASC' | 'DESC'

export interface ListerCandidaturesParams {
  page?: number
  pageSize?: number
  statut?: StatutCandidature
  recherche?: string
  tag?: string
  tri?: ColonneTriable
  ordre?: OrdreTri
}
