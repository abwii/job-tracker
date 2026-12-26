import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { STATUS_CHANGED_PRODUCER } from '../src/kafka/status-changed-producer.interface';

describe('Candidatures (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  const statusChangedProducer = {
    publish: jest.fn().mockResolvedValue(undefined),
  };

  const payloadValide = {
    entreprise: 'Acme Corp',
    poste: 'Développeur backend',
    date: '2026-12-01',
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(STATUS_CHANGED_PRODUCER)
      .useValue(statusChangedProducer)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    dataSource = app.get(getDataSourceToken());
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await dataSource.query('DELETE FROM statuts_historique');
    await dataSource.query('DELETE FROM candidatures');
    statusChangedProducer.publish.mockClear();
  });

  describe('POST /candidatures', () => {
    it('crée une candidature valide et publie l’événement de statut initial', async () => {
      const response = await request(app.getHttpServer())
        .post('/candidatures')
        .send(payloadValide)
        .expect(201);

      expect(response.body).toMatchObject({
        entreprise: payloadValide.entreprise,
        poste: payloadValide.poste,
        statut: 'envoyee',
      });
      expect(response.body.id).toEqual(expect.any(String));

      expect(statusChangedProducer.publish).toHaveBeenCalledWith(
        expect.objectContaining({
          candidatureId: response.body.id,
          ancienStatut: null,
          nouveauStatut: 'envoyee',
        }),
      );
    });

    it('rejette un payload avec des champs requis manquants', () => {
      return request(app.getHttpServer())
        .post('/candidatures')
        .send({})
        .expect(400);
    });

    it('rejette un lien_annonce qui n’est pas une URL', () => {
      return request(app.getHttpServer())
        .post('/candidatures')
        .send({ ...payloadValide, lien_annonce: 'ceci-nest-pas-une-url' })
        .expect(400);
    });

    it('rejette un statut hors enum', () => {
      return request(app.getHttpServer())
        .post('/candidatures')
        .send({ ...payloadValide, statut: 'inconnu' })
        .expect(400);
    });

    it('crée une candidature avec des tags et les renvoie tels quels', async () => {
      const response = await request(app.getHttpServer())
        .post('/candidatures')
        .send({ ...payloadValide, tags: ['remote', 'prioritaire'] })
        .expect(201);

      expect(response.body.tags).toEqual(['remote', 'prioritaire']);
    });

    it('crée une candidature sans tags avec une liste vide par défaut', async () => {
      const response = await request(app.getHttpServer())
        .post('/candidatures')
        .send(payloadValide)
        .expect(201);

      expect(response.body.tags).toEqual([]);
    });
  });

  describe('GET /candidatures', () => {
    it('liste les candidatures avec pagination et filtre par statut', async () => {
      await request(app.getHttpServer())
        .post('/candidatures')
        .send(payloadValide);
      await request(app.getHttpServer())
        .post('/candidatures')
        .send({ ...payloadValide, entreprise: 'Globex', statut: 'entretien' });

      const response = await request(app.getHttpServer())
        .get('/candidatures')
        .query({ statut: 'entretien' })
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].entreprise).toBe('Globex');
      expect(response.body.meta).toMatchObject({
        page: 1,
        pageSize: 10,
        total: 1,
        totalPages: 1,
      });
    });

    it('trie les candidatures par entreprise, ascendant ou descendant', async () => {
      await request(app.getHttpServer())
        .post('/candidatures')
        .send({ ...payloadValide, entreprise: 'Zorg' });
      await request(app.getHttpServer())
        .post('/candidatures')
        .send({ ...payloadValide, entreprise: 'Acme' });

      const ascendant = await request(app.getHttpServer())
        .get('/candidatures')
        .query({ tri: 'entreprise', ordre: 'ASC' })
        .expect(200);
      expect(
        ascendant.body.data.map((c: { entreprise: string }) => c.entreprise),
      ).toEqual(['Acme', 'Zorg']);

      const descendant = await request(app.getHttpServer())
        .get('/candidatures')
        .query({ tri: 'entreprise', ordre: 'DESC' })
        .expect(200);
      expect(
        descendant.body.data.map((c: { entreprise: string }) => c.entreprise),
      ).toEqual(['Zorg', 'Acme']);
    });

    it('rejette une colonne de tri inconnue', () => {
      return request(app.getHttpServer())
        .get('/candidatures')
        .query({ tri: 'id; DROP TABLE candidatures;' })
        .expect(400);
    });

    it('filtre les candidatures par tag', async () => {
      await request(app.getHttpServer())
        .post('/candidatures')
        .send({ ...payloadValide, tags: ['remote'] });
      await request(app.getHttpServer())
        .post('/candidatures')
        .send({ ...payloadValide, entreprise: 'Globex', tags: ['sur-place'] });

      const response = await request(app.getHttpServer())
        .get('/candidatures')
        .query({ tag: 'remote' })
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].entreprise).toBe(payloadValide.entreprise);
    });
  });

  describe('GET /candidatures/:id', () => {
    it('renvoie 404 pour une candidature inexistante', () => {
      return request(app.getHttpServer())
        .get('/candidatures/00000000-0000-0000-0000-000000000000')
        .expect(404);
    });
  });

  describe('PATCH /candidatures/:id et historique', () => {
    it('historise le changement de statut et publie l’événement correspondant', async () => {
      const created = await request(app.getHttpServer())
        .post('/candidatures')
        .send(payloadValide);
      const id = created.body.id as string;
      statusChangedProducer.publish.mockClear();

      await request(app.getHttpServer())
        .patch(`/candidatures/${id}`)
        .send({ statut: 'relance' })
        .expect(200);

      expect(statusChangedProducer.publish).toHaveBeenCalledWith(
        expect.objectContaining({
          candidatureId: id,
          ancienStatut: 'envoyee',
          nouveauStatut: 'relance',
        }),
      );

      const historique = await request(app.getHttpServer())
        .get(`/candidatures/${id}/historique`)
        .expect(200);

      expect(historique.body).toHaveLength(2);
      expect(historique.body[0].ancien_statut).toBeNull();
      expect(historique.body[0].nouveau_statut).toBe('envoyee');
      expect(historique.body[1].ancien_statut).toBe('envoyee');
      expect(historique.body[1].nouveau_statut).toBe('relance');
    });
  });

  describe('DELETE /candidatures/:id', () => {
    it('supprime une candidature puis renvoie 404 sur un second appel', async () => {
      const created = await request(app.getHttpServer())
        .post('/candidatures')
        .send(payloadValide);
      const id = created.body.id as string;

      await request(app.getHttpServer())
        .delete(`/candidatures/${id}`)
        .expect(204);

      await request(app.getHttpServer()).get(`/candidatures/${id}`).expect(404);
    });
  });
});
