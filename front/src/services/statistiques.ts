const WORKER_BASE_URL = import.meta.env.VITE_WORKER_BASE_URL ?? 'http://localhost:9100'

export interface StatistiquesMetier {
  tauxReponse: number | null
  delaiMoyenPremiereReponseJours: number | null
}

function extraireValeurGauge(corpsPrometheus: string, nomMetrique: string): number | null {
  const correspondance = corpsPrometheus.match(new RegExp(`^${nomMetrique} (.+)$`, 'm'))
  if (!correspondance) return null

  const valeur = Number(correspondance[1])
  return Number.isNaN(valeur) ? null : valeur
}

export async function obtenirStatistiquesMetier(): Promise<StatistiquesMetier> {
  const reponse = await fetch(`${WORKER_BASE_URL}/metrics`)
  if (!reponse.ok) throw new Error('Les statistiques ne sont pas disponibles.')

  const corps = await reponse.text()

  return {
    tauxReponse: extraireValeurGauge(corps, 'worker_taux_reponse'),
    delaiMoyenPremiereReponseJours: extraireValeurGauge(
      corps,
      'worker_delai_moyen_premiere_reponse_jours',
    ),
  }
}
