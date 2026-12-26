/**
 * Jette un jeu de données réaliste dans une instance de l'API déjà démarrée,
 * en passant par ses vrais endpoints REST (POST puis PATCH) plutôt qu'en
 * écrivant directement en base : chaque candidature suit donc le même
 * chemin qu'une création manuelle (historique de statut, publication
 * Kafka si le broker est accessible).
 *
 * Nécessite l'API démarrée (`npm run start:dev` ou `node dist/main.js`).
 * Pour que le worker expose à son tour des statistiques cohérentes
 * (taux de réponse, délai moyen), Kafka et le worker doivent aussi
 * tourner — sinon seules les données côté API sont peuplées, ce qui
 * reste suffisant pour tester la liste, les filtres, les tags, le tri,
 * le Kanban, l'export et le graphique d'évolution.
 *
 * Usage : npm run seed
 * (API_BASE_URL=http://localhost:4000 npm run seed pour cibler une autre URL)
 */

const BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:3000';

type Statut = 'envoyee' | 'relance' | 'entretien' | 'refus' | 'offre';

interface Scenario {
  entreprise: string;
  poste: string;
  joursEcoules: number;
  tags: string[];
  progression: Statut[];
  notes?: string;
}

const ENTREPRISES_ET_POSTES: [string, string][] = [
  ['Decathlon', 'Développeur backend'],
  ['BlaBlaCar', 'Développeur fullstack'],
  ['Doctolib', 'Ingénieur DevOps'],
  ['Swile', 'Lead developer'],
  ['Qonto', 'Data engineer'],
  ['Alan', 'Développeur frontend'],
  ['Contentsquare', 'Ingénieur QA'],
  ['PayFit', 'Développeur backend'],
  ['Spendesk', 'SRE'],
  ['Back Market', 'Développeur fullstack'],
  ['Ankorstore', 'Développeur backend'],
  ['Deezer', 'Ingénieur data'],
  ['OVHcloud', 'Ingénieur infrastructure'],
  ['Capgemini', 'Consultant technique'],
  ['Sopra Steria', 'Développeur Java'],
  ['Thales', 'Ingénieur logiciel embarqué'],
  ['Dassault Systèmes', 'Développeur C++'],
  ['Criteo', 'Ingénieur machine learning'],
  ['ManoMano', 'Développeur frontend'],
  ['Leboncoin', 'Développeur backend'],
  ['Younited', 'Ingénieur DevOps'],
  ['Mirakl', 'Développeur fullstack'],
  ['Ledger', 'Ingénieur sécurité'],
  ['Payfit', 'Product engineer'],
];

const JEUX_DE_TAGS: string[][] = [
  ['remote'],
  ['remote', 'prioritaire'],
  ['hybride'],
  ['cdi'],
  ['startup'],
  ['grand-groupe'],
  ['remote', 'urgent'],
  [],
];

/** Chaque entrée fixe l'ancienneté (en jours) et la suite de statuts
 * traversés, du plus ancien au plus récent. La progression commence
 * toujours par le statut de création, les PATCH suivants appliquent
 * les statuts suivants. */
const PROGRESSIONS: Statut[][] = [
  ['envoyee'], // toujours en attente, récente
  ['envoyee'], // toujours en attente, ancienne (déclenche l'alerte « sans réponse »)
  ['relance'], // relancée, ancienne (déclenche aussi l'alerte)
  ['envoyee', 'entretien'],
  ['envoyee', 'entretien', 'offre'],
  ['envoyee', 'relance', 'entretien'],
  ['envoyee', 'refus'],
  ['envoyee', 'relance', 'refus'],
  ['envoyee', 'entretien', 'refus'],
];

function construireScenarios(): Scenario[] {
  return ENTREPRISES_ET_POSTES.map(([entreprise, poste], index) => {
    const progression = PROGRESSIONS[index % PROGRESSIONS.length]!;
    const estSansReponseAncienne = progression.length === 1 && index % 2 === 0;

    // Étale les candidatures sur ~10 semaines pour peupler le graphique
    // d'évolution, avec quelques candidatures volontairement anciennes
    // et toujours sans réponse pour tester l'alerte dédiée.
    const joursEcoules = estSansReponseAncienne
      ? 20 + (index % 4) * 7
      : index * 3;

    return {
      entreprise,
      poste,
      joursEcoules,
      tags: JEUX_DE_TAGS[index % JEUX_DE_TAGS.length]!,
      progression,
    };
  });
}

function dateIlYA(joursEcoules: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - joursEcoules);
  return date.toISOString().slice(0, 10);
}

async function creerCandidature(scenario: Scenario): Promise<string> {
  const reponse = await fetch(`${BASE_URL}/candidatures`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      entreprise: scenario.entreprise,
      poste: scenario.poste,
      date: dateIlYA(scenario.joursEcoules),
      statut: scenario.progression[0],
      tags: scenario.tags,
    }),
  });

  if (!reponse.ok) {
    throw new Error(
      `Échec de création pour ${scenario.entreprise} (${reponse.status}) : ${await reponse.text()}`,
    );
  }

  const candidature = (await reponse.json()) as { id: string };
  return candidature.id;
}

async function faireProgresser(id: string, statut: Statut): Promise<void> {
  const reponse = await fetch(`${BASE_URL}/candidatures/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ statut }),
  });

  if (!reponse.ok) {
    throw new Error(
      `Échec de mise à jour du statut pour ${id} (${reponse.status}) : ${await reponse.text()}`,
    );
  }
}

async function semer(): Promise<void> {
  const scenarios = construireScenarios();
  console.log(
    `Création de ${scenarios.length} candidatures sur ${BASE_URL}...`,
  );

  for (const scenario of scenarios) {
    const id = await creerCandidature(scenario);

    for (const statut of scenario.progression.slice(1)) {
      await faireProgresser(id, statut);
    }

    console.log(
      `  ✓ ${scenario.entreprise} — ${scenario.poste} (${scenario.progression.join(' → ')})`,
    );
  }

  console.log('Jeu de données créé.');
}

semer().catch((error) => {
  console.error(error);
  process.exit(1);
});
