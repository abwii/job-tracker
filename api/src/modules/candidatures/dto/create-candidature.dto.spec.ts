import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateCandidatureDto } from './create-candidature.dto';

async function validerPayload(payload: Record<string, unknown>) {
  const dto = plainToInstance(CreateCandidatureDto, payload);
  return validate(dto);
}

describe('CreateCandidatureDto (validation)', () => {
  const payloadValide = {
    entreprise: 'Acme Corp',
    poste: 'Développeur backend',
    date: '2026-12-01',
  };

  it("n'émet aucune erreur pour un payload valide minimal", async () => {
    const errors = await validerPayload(payloadValide);
    expect(errors).toHaveLength(0);
  });

  it("n'émet aucune erreur pour un payload valide complet", async () => {
    const errors = await validerPayload({
      ...payloadValide,
      statut: 'entretien',
      lien_annonce: 'https://exemple.com/offres/123',
      notes: 'Candidature envoyée via LinkedIn',
      tags: ['remote', 'prioritaire'],
    });
    expect(errors).toHaveLength(0);
  });

  it('rejette un tag qui n’est pas une chaîne', async () => {
    const errors = await validerPayload({ ...payloadValide, tags: ['ok', 42] });
    const erreur = errors.find((e) => e.property === 'tags');

    expect(erreur).toBeDefined();
    expect(erreur?.constraints).toHaveProperty('isString');
  });

  it('rejette plus de 20 tags', async () => {
    const errors = await validerPayload({
      ...payloadValide,
      tags: Array.from({ length: 21 }, (_, i) => `tag-${i}`),
    });
    const erreur = errors.find((e) => e.property === 'tags');

    expect(erreur).toBeDefined();
    expect(erreur?.constraints).toHaveProperty('arrayMaxSize');
  });

  it('signale les champs requis manquants', async () => {
    const errors = await validerPayload({});
    const proprietes = errors.map((e) => e.property);

    expect(proprietes).toEqual(
      expect.arrayContaining(['entreprise', 'poste', 'date']),
    );
  });

  it('rejette un lien_annonce qui n’est pas une URL', async () => {
    const errors = await validerPayload({
      ...payloadValide,
      lien_annonce: 'ceci-nest-pas-une-url',
    });
    const erreur = errors.find((e) => e.property === 'lien_annonce');

    expect(erreur).toBeDefined();
    expect(erreur?.constraints).toHaveProperty('isUrl');
  });

  it('rejette un statut hors enum', async () => {
    const errors = await validerPayload({
      ...payloadValide,
      statut: 'inconnu',
    });
    const erreur = errors.find((e) => e.property === 'statut');

    expect(erreur).toBeDefined();
    expect(erreur?.constraints).toHaveProperty('isEnum');
  });

  it('rejette une entreprise vide', async () => {
    const errors = await validerPayload({ ...payloadValide, entreprise: '' });
    const erreur = errors.find((e) => e.property === 'entreprise');

    expect(erreur).toBeDefined();
    expect(erreur?.constraints).toHaveProperty('isNotEmpty');
  });

  it('rejette une date qui n’est pas au format ISO 8601', async () => {
    const errors = await validerPayload({
      ...payloadValide,
      date: '01-12-2026',
    });
    const erreur = errors.find((e) => e.property === 'date');

    expect(erreur).toBeDefined();
    expect(erreur?.constraints).toHaveProperty('isDateString');
  });
});
