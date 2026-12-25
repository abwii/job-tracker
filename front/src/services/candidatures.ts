import { http } from './http'
import type {
  Candidature,
  CreateCandidatureInput,
  ListerCandidaturesParams,
  PaginatedResult,
  StatutHistorique,
  UpdateCandidatureInput,
} from '@/types/candidature'

export async function listerCandidatures(
  params: ListerCandidaturesParams = {},
): Promise<PaginatedResult<Candidature>> {
  const { data } = await http.get<PaginatedResult<Candidature>>('/candidatures', { params })
  return data
}

export async function obtenirCandidature(id: string): Promise<Candidature> {
  const { data } = await http.get<Candidature>(`/candidatures/${id}`)
  return data
}

export async function obtenirHistorique(id: string): Promise<StatutHistorique[]> {
  const { data } = await http.get<StatutHistorique[]>(`/candidatures/${id}/historique`)
  return data
}

export async function creerCandidature(payload: CreateCandidatureInput): Promise<Candidature> {
  const { data } = await http.post<Candidature>('/candidatures', payload)
  return data
}

export async function modifierCandidature(
  id: string,
  payload: UpdateCandidatureInput,
): Promise<Candidature> {
  const { data } = await http.patch<Candidature>(`/candidatures/${id}`, payload)
  return data
}

export async function supprimerCandidature(id: string): Promise<void> {
  await http.delete(`/candidatures/${id}`)
}
