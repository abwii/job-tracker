import type { CandidaturePayload } from '../support/commands'

function nomEntrepriseUnique(suffixe: string): string {
  return `E2E ${Date.now()}-${Math.floor(Math.random() * 100000)} ${suffixe}`
}

function remplirDate(selecteur: string, valeur: string): void {
  cy.get(selecteur).invoke('val', valeur).trigger('input').trigger('change')
}

// Le changement de statut déclenche un événement Kafka traité de façon
// asynchrone par le worker : l'historique n'est à jour qu'une fois ce
// traitement terminé, d'où cette nouvelle tentative bornée plutôt qu'une
// unique lecture susceptible de précéder le traitement.
function attendreHistorique(
  apiUrl: string,
  candidatureId: string,
  longueurAttendue: number,
  tentativesRestantes = 10,
): Cypress.Chainable<Cypress.Response<{ nouveau_statut: string }[]>> {
  return cy.request(`${apiUrl}/candidatures/${candidatureId}/historique`).then((reponse) => {
    if (reponse.body.length >= longueurAttendue || tentativesRestantes <= 0) {
      return reponse
    }
    cy.wait(200)
    return attendreHistorique(apiUrl, candidatureId, longueurAttendue, tentativesRestantes - 1)
  })
}

describe('Parcours candidatures', () => {
  let candidaturesCreees: string[] = []

  afterEach(() => {
    candidaturesCreees.forEach((id) => cy.supprimerCandidatureViaApi(id))
    candidaturesCreees = []
  })

  it('permet de créer une candidature depuis le formulaire', () => {
    cy.fixture<CandidaturePayload>('candidature').then((base) => {
      const entreprise = nomEntrepriseUnique('Création')

      cy.visit('/candidatures/nouvelle')
      cy.get('#entreprise').type(entreprise)
      cy.get('#poste').type(base.poste)
      remplirDate('#date', base.date)
      cy.get('#statut').select(base.statut)
      cy.get('#lien_annonce').type(base.lien_annonce as string)
      cy.get('#notes').type(base.notes as string)
      cy.get('button[type="submit"]').click()

      cy.url()
        .should('match', /\/candidatures\/[0-9a-f-]+$/)
        .then((url) => {
          candidaturesCreees.push(url.split('/candidatures/')[1] as string)
        })

      cy.get('h1').should('contain', entreprise)
      cy.contains(base.poste).should('be.visible')
      cy.contains('Envoyée').should('be.visible')
    })
  })

  it('permet de filtrer les candidatures par statut', () => {
    cy.fixture<CandidaturePayload>('candidature').then((base) => {
      const prefixe = `FiltreStatut${Date.now()}`
      const entrepriseEnvoyee = `${prefixe} Envoyee`
      const entrepriseEntretien = `${prefixe} Entretien`

      cy.creerCandidatureViaApi({ ...base, entreprise: entrepriseEnvoyee, statut: 'envoyee' })
        .its('id')
        .then((id) => candidaturesCreees.push(id))
      cy.creerCandidatureViaApi({ ...base, entreprise: entrepriseEntretien, statut: 'entretien' })
        .its('id')
        .then((id) => candidaturesCreees.push(id))

      cy.visit('/')
      // Filtre par ce préfixe pour que l'assertion reste valable quel que
      // soit le nombre de candidatures déjà présentes (données de test).
      cy.get('#recherche').type(prefixe)
      cy.contains('td', entrepriseEnvoyee).should('be.visible')
      cy.contains('td', entrepriseEntretien).should('be.visible')

      cy.contains('button', 'Entretien').click()

      cy.contains('td', entrepriseEntretien).should('be.visible')
      cy.contains('td', entrepriseEnvoyee).should('not.exist')
    })
  })

  it("affiche le détail d'une candidature avec son historique de statut", () => {
    cy.fixture<CandidaturePayload>('candidature').then((base) => {
      const entreprise = nomEntrepriseUnique('Detail')

      cy.creerCandidatureViaApi({ ...base, entreprise, statut: 'envoyee' }).then(
        (candidature) => {
          candidaturesCreees.push(candidature.id)
          cy.modifierCandidatureViaApi(candidature.id, { statut: 'relance' })

          cy.visit(`/candidatures/${candidature.id}`)

          cy.get('h1').should('contain', entreprise)
          cy.contains(base.poste).should('be.visible')
          cy.get('dd .badge').should('contain', 'Relance')

          cy.get('.list-group-item').should('have.length', 2)
          cy.get('.list-group-item').eq(0).should('contain', 'Envoyée')
          cy.get('.list-group-item').eq(1).should('contain', 'Envoyée').and('contain', 'Relance')
        },
      )
    })
  })

  it('permet de changer le statut depuis la page de détail', () => {
    cy.fixture<CandidaturePayload>('candidature').then((base) => {
      const entreprise = nomEntrepriseUnique('ChangementStatut')

      cy.creerCandidatureViaApi({ ...base, entreprise, statut: 'envoyee' }).then(
        (candidature) => {
          candidaturesCreees.push(candidature.id)

          cy.visit(`/candidatures/${candidature.id}`)
          cy.get('.list-group-item').should('have.length', 1)

          cy.get('form.row select').select('entretien')
          cy.get('form.row button[type="submit"]').click()

          cy.get('dd .badge').should('contain', 'Entretien')
          cy.get('.list-group-item').should('have.length', 2)
          cy.get('.list-group-item')
            .eq(1)
            .should('contain', 'Envoyée')
            .and('contain', 'Entretien')
        },
      )
    })
  })

  it('permet de supprimer une candidature après confirmation', () => {
    cy.fixture<CandidaturePayload>('candidature').then((base) => {
      const entreprise = nomEntrepriseUnique('Suppression')

      cy.creerCandidatureViaApi({ ...base, entreprise }).then(() => {
        cy.visit('/')
        // Filtre par ce nom unique pour que le test reste valable quel que
        // soit le nombre de candidatures déjà présentes (données de test).
        cy.get('#recherche').type(entreprise)
        cy.contains('tr', entreprise).find('button.btn-outline-danger').click()

        cy.get('.modal').should('have.class', 'show')
        // Bootstrap keeps the modal's hide transition locked for ~300ms
        // after it finishes showing; wait it out before dismissing.
        cy.wait(400)
        cy.get('.modal.show .btn-secondary').click()
        cy.get('.modal').should('not.have.class', 'show')
        cy.contains('tr', entreprise).should('exist')

        cy.contains('tr', entreprise).find('button.btn-outline-danger').click()
        cy.get('.modal.show').should('exist')
        cy.wait(400)
        cy.get('.modal.show .btn-danger').click()

        cy.contains(`La candidature « ${entreprise} » a été supprimée.`).should('be.visible')
        cy.contains('tr', entreprise).should('not.exist')
      })
    })
  })

  it('permet de trier la liste en cliquant sur un en-tête de colonne', () => {
    cy.fixture<CandidaturePayload>('candidature').then((base) => {
      const prefixe = `TriColonne${Date.now()}`
      const premiere = `${prefixe} A`
      const seconde = `${prefixe} Z`

      cy.creerCandidatureViaApi({ ...base, entreprise: seconde })
        .its('id')
        .then((id) => candidaturesCreees.push(id))
      cy.creerCandidatureViaApi({ ...base, entreprise: premiere })
        .its('id')
        .then((id) => candidaturesCreees.push(id))

      cy.visit('/')
      cy.get('#recherche').type(prefixe)
      cy.contains('th button', 'Entreprise').click()

      cy.get('tbody tr').should('have.length', 2)
      cy.get('tbody tr').first().should('contain', premiere)

      cy.contains('th button', 'Entreprise').click()

      cy.get('tbody tr').first().should('contain', seconde)
    })
  })

  it('permet de changer le statut depuis le Kanban sans glisser-déposer', () => {
    cy.fixture<CandidaturePayload>('candidature').then((base) => {
      const entreprise = nomEntrepriseUnique('Kanban')

      cy.creerCandidatureViaApi({ ...base, entreprise, statut: 'envoyee' }).then(
        (candidature) => {
          candidaturesCreees.push(candidature.id)

          cy.visit('/kanban')
          cy.contains('.card', entreprise).find('select').select('entretien')

          cy.contains('.card', entreprise)
            .find('select')
            .should('have.value', 'entretien')

          cy.env(['apiUrl']).then(({ apiUrl }) =>
            attendreHistorique(apiUrl, candidature.id, 2).then((reponse) => {
              expect(reponse.body).to.have.length(2)
              expect(reponse.body[1].nouveau_statut).to.eq('entretien')
            }),
          )
        },
      )
    })
  })

  describe('Raccourcis clavier', () => {
    it('n ouvre le formulaire de nouvelle candidature', () => {
      cy.visit('/')
      cy.get('body').type('n')
      cy.location('pathname').should('eq', '/candidatures/nouvelle')
    })

    it('/ ramène sur la liste et place le focus sur la recherche', () => {
      cy.visit('/candidatures/nouvelle')
      cy.get('body').type('/')
      cy.location('pathname').should('eq', '/')
      cy.focused().should('have.id', 'recherche')
    })

    it('Échap ramène sur la liste des candidatures', () => {
      cy.visit('/candidatures/nouvelle')
      cy.get('body').type('{esc}')
      cy.location('pathname').should('eq', '/')
    })

    it('? ouvre l’aide des raccourcis', () => {
      cy.visit('/')
      cy.get('body').type('?')
      cy.get('.modal.show').should('contain', 'Raccourcis clavier')
    })

    it('n ne se déclenche pas pendant la saisie dans un champ de recherche', () => {
      cy.visit('/')
      cy.get('#recherche').type('n')
      cy.location('pathname').should('eq', '/')
    })
  })
})
