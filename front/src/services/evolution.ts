import { listerCandidatures } from '@/services/candidatures'
import type { Candidature } from '@/types/candidature'

const TAILLE_PAGE_MAX = 100

export interface PointEvolution {
  semaine: string
  nombre: number
  cumul: number
}

export async function obtenirToutesLesCandidatures(): Promise<Candidature[]> {
  const toutes: Candidature[] = []
  let page = 1
  let totalPages = 1

  do {
    const resultat = await listerCandidatures({ page, pageSize: TAILLE_PAGE_MAX })
    toutes.push(...resultat.data)
    totalPages = resultat.meta.totalPages
    page += 1
  } while (page <= totalPages)

  return toutes
}

function debutDeSemaine(dateIso: string): string {
  const date = new Date(`${dateIso.slice(0, 10)}T00:00:00Z`)
  const jourSemaine = (date.getUTCDay() + 6) % 7
  date.setUTCDate(date.getUTCDate() - jourSemaine)
  return date.toISOString().slice(0, 10)
}

export function calculerEvolutionParSemaine(candidatures: Candidature[]): PointEvolution[] {
  const comptesParSemaine = new Map<string, number>()

  for (const candidature of candidatures) {
    const semaine = debutDeSemaine(candidature.date)
    comptesParSemaine.set(semaine, (comptesParSemaine.get(semaine) ?? 0) + 1)
  }

  const semaines = [...comptesParSemaine.keys()].sort()
  let cumul = 0

  return semaines.map((semaine) => {
    const nombre = comptesParSemaine.get(semaine) ?? 0
    cumul += nombre
    return { semaine, nombre, cumul }
  })
}
