/**
 * Schéma du payload publié sur le topic `application.status.changed`,
 * à la création d'une candidature et à chaque changement de statut.
 */
export interface StatusChangedEvent {
  correlationId: string;
  candidatureId: string;
  ancienStatut: string | null;
  nouveauStatut: string;
  horodatage: string;
}
