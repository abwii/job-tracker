export interface CandidaturePayload {
  entreprise: string
  poste: string
  date: string
  statut: string
  lien_annonce?: string
  notes?: string
}

export interface Candidature extends CandidaturePayload {
  id: string
}

Cypress.Commands.add('creerCandidatureViaApi', (candidature: CandidaturePayload) => {
  return cy
    .env(['apiUrl'])
    .then(({ apiUrl }) =>
      cy.request('POST', `${apiUrl}/candidatures`, candidature).its('body'),
    ) as unknown as Cypress.Chainable<Candidature>
})

Cypress.Commands.add(
  'modifierCandidatureViaApi',
  (id: string, donnees: Partial<CandidaturePayload>) => {
    return cy
      .env(['apiUrl'])
      .then(({ apiUrl }) =>
        cy.request('PATCH', `${apiUrl}/candidatures/${id}`, donnees).its('body'),
      ) as unknown as Cypress.Chainable<Candidature>
  },
)

Cypress.Commands.add('supprimerCandidatureViaApi', (id: string) => {
  return cy.env(['apiUrl']).then(({ apiUrl }) =>
    cy.request({
      method: 'DELETE',
      url: `${apiUrl}/candidatures/${id}`,
      failOnStatusCode: false,
    }),
  ) as unknown as Cypress.Chainable<Cypress.Response<unknown>>
})

declare global {
  // Required by Cypress's own command-augmentation pattern: there is no
  // ES module equivalent for extending an existing ambient namespace.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      creerCandidatureViaApi(candidature: CandidaturePayload): Chainable<Candidature>
      modifierCandidatureViaApi(
        id: string,
        donnees: Partial<CandidaturePayload>,
      ): Chainable<Candidature>
      supprimerCandidatureViaApi(id: string): Chainable<Cypress.Response<unknown>>
    }
  }
}
