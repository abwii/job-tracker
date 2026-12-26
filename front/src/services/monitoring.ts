import { http } from '@/services/http'

export interface EchantillonMetrique {
  value: number
  labels: Record<string, string | number>
}

export interface FamilleMetrique {
  name: string
  type: string
  values: EchantillonMetrique[]
}

export interface EtatApi {
  disponible: boolean
  requetesTotal: number
  requetesErreur: number
  memoireMo: number | null
  latenceEvenementielleP99Ms: number | null
}

export interface EtatWorker {
  disponible: boolean
  tauxReponse: number | null
  delaiMoyenPremiereReponseJours: number | null
  messagesConsommes: number
  messagesDupliques: number
  erreursDeserialisation: number
  lagTotal: number
}

const WORKER_BASE_URL = import.meta.env.VITE_WORKER_BASE_URL ?? 'http://localhost:9100'

function sommer(
  familles: FamilleMetrique[],
  nom: string,
  filtre?: (labels: Record<string, string | number>) => boolean,
): number {
  const valeurs = familles.find((f) => f.name === nom)?.values ?? []
  return valeurs.filter((v) => !filtre || filtre(v.labels)).reduce((total, v) => total + v.value, 0)
}

function valeurUnique(familles: FamilleMetrique[], nom: string): number | null {
  const valeur = familles.find((f) => f.name === nom)?.values[0]?.value
  return valeur === undefined || Number.isNaN(valeur) ? null : valeur
}

export async function obtenirEtatApi(): Promise<EtatApi> {
  await http.get('/health')
  const { data: familles } = await http.get<FamilleMetrique[]>('/metrics/json')

  const memoireOctets = valeurUnique(familles, 'process_resident_memory_bytes')
  const latenceP99 = valeurUnique(familles, 'nodejs_eventloop_lag_p99_seconds')

  return {
    disponible: true,
    requetesTotal: sommer(familles, 'http_requests_total'),
    requetesErreur: sommer(familles, 'http_requests_total', (labels) =>
      String(labels.status_code ?? '').startsWith('5'),
    ),
    memoireMo: memoireOctets !== null ? memoireOctets / (1024 * 1024) : null,
    latenceEvenementielleP99Ms: latenceP99 !== null ? latenceP99 * 1000 : null,
  }
}

export async function obtenirEtatWorker(): Promise<EtatWorker> {
  const reponse = await fetch(`${WORKER_BASE_URL}/status`)
  if (!reponse.ok) throw new Error('Le worker ne répond pas correctement.')

  const etat: Record<string, number | null> = await reponse.json()
  const lagTotal = Object.entries(etat)
    .filter(([cle]) => cle.startsWith('worker_kafka_consumer_lag_messages'))
    .reduce((total, [, valeur]) => total + (valeur ?? 0), 0)

  return {
    disponible: true,
    tauxReponse: etat.worker_taux_reponse ?? null,
    delaiMoyenPremiereReponseJours: etat.worker_delai_moyen_premiere_reponse_jours ?? null,
    messagesConsommes: etat.worker_messages_consommes_total ?? 0,
    messagesDupliques: etat.worker_messages_dupliques_total ?? 0,
    erreursDeserialisation: etat.worker_erreurs_deserialisation_total ?? 0,
    lagTotal,
  }
}
