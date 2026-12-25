import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CandidaturesService } from './candidatures.service';
import { StatutsHistoriqueService } from './statuts-historique.service';
import { Candidature } from './entities/candidature.entity';
import { StatutHistorique } from './entities/statut-historique.entity';
import { StatutCandidature } from './enums/statut-candidature.enum';
import { STATUS_CHANGED_PRODUCER } from '../../kafka/status-changed-producer.interface';

describe('CandidaturesService', () => {
  let service: CandidaturesService;
  let repository: jest.Mocked<Repository<Candidature>>;
  let statutsHistoriqueService: jest.Mocked<StatutsHistoriqueService>;
  let statusChangedProducer: { publish: jest.Mock };

  const buildQueryBuilder = (data: Candidature[], total: number) => {
    const queryBuilder: Record<string, jest.Mock> = {};
    queryBuilder.orderBy = jest.fn().mockReturnValue(queryBuilder);
    queryBuilder.skip = jest.fn().mockReturnValue(queryBuilder);
    queryBuilder.take = jest.fn().mockReturnValue(queryBuilder);
    queryBuilder.andWhere = jest.fn().mockReturnValue(queryBuilder);
    queryBuilder.getManyAndCount = jest.fn().mockResolvedValue([data, total]);
    return queryBuilder;
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CandidaturesService,
        {
          provide: getRepositoryToken(Candidature),
          useValue: {
            create: jest.fn((dto) => dto),
            save: jest.fn(),
            findOneBy: jest.fn(),
            delete: jest.fn(),
            createQueryBuilder: jest.fn(),
          },
        },
        {
          provide: StatutsHistoriqueService,
          useValue: {
            enregistrer: jest.fn(),
            findByCandidature: jest.fn(),
          },
        },
        {
          provide: STATUS_CHANGED_PRODUCER,
          useValue: { publish: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();

    service = module.get(CandidaturesService);
    repository = module.get(getRepositoryToken(Candidature));
    statutsHistoriqueService = module.get(StatutsHistoriqueService);
    statusChangedProducer = module.get(STATUS_CHANGED_PRODUCER);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it("applique le statut 'envoyee' par défaut, historise et publie l'événement initial", async () => {
      const dto = { entreprise: 'Acme', poste: 'Dev', date: '2026-12-01' };
      const saved = { id: 'id-1', ...dto, statut: StatutCandidature.ENVOYEE };
      repository.save.mockResolvedValue(saved as Candidature);

      const result = await service.create(dto as never);

      expect(repository.create).toHaveBeenCalledWith({
        ...dto,
        statut: StatutCandidature.ENVOYEE,
      });
      expect(statutsHistoriqueService.enregistrer).toHaveBeenCalledWith(
        'id-1',
        null,
        StatutCandidature.ENVOYEE,
      );
      expect(statusChangedProducer.publish).toHaveBeenCalledWith(
        expect.objectContaining({
          candidatureId: 'id-1',
          ancienStatut: null,
          nouveauStatut: StatutCandidature.ENVOYEE,
        }),
      );
      expect(result).toEqual(saved);
    });

    it('respecte le statut explicitement fourni', async () => {
      const dto = {
        entreprise: 'Acme',
        poste: 'Dev',
        date: '2026-12-01',
        statut: StatutCandidature.ENTRETIEN,
      };
      repository.save.mockResolvedValue({ id: 'id-2', ...dto } as Candidature);

      await service.create(dto as never);

      expect(statutsHistoriqueService.enregistrer).toHaveBeenCalledWith(
        'id-2',
        null,
        StatutCandidature.ENTRETIEN,
      );
    });
  });

  describe('findAll', () => {
    it('applique la pagination par défaut et calcule totalPages', async () => {
      const data = [{ id: 'id-1' } as Candidature];
      const qb = buildQueryBuilder(data, 25);
      repository.createQueryBuilder.mockReturnValue(qb as never);

      const result = await service.findAll({});

      expect(qb.skip).toHaveBeenCalledWith(0);
      expect(qb.take).toHaveBeenCalledWith(10);
      expect(qb.andWhere).not.toHaveBeenCalled();
      expect(result).toEqual({
        data,
        meta: { page: 1, pageSize: 10, total: 25, totalPages: 3 },
      });
    });

    it('filtre par statut et recherche', async () => {
      const qb = buildQueryBuilder([], 0);
      repository.createQueryBuilder.mockReturnValue(qb as never);

      const result = await service.findAll({
        statut: StatutCandidature.RELANCE,
        recherche: 'acme',
      } as never);

      expect(qb.andWhere).toHaveBeenCalledWith('candidature.statut = :statut', {
        statut: StatutCandidature.RELANCE,
      });
      expect(qb.andWhere).toHaveBeenCalledWith(
        '(candidature.entreprise ILIKE :recherche OR candidature.poste ILIKE :recherche)',
        { recherche: '%acme%' },
      );
      expect(result.meta.totalPages).toBe(0);
    });
  });

  describe('findOne', () => {
    it('retourne la candidature trouvée', async () => {
      const candidature = { id: 'id-1' } as Candidature;
      repository.findOneBy.mockResolvedValue(candidature);

      await expect(service.findOne('id-1')).resolves.toEqual(candidature);
    });

    it('lève une NotFoundException si la candidature est introuvable', async () => {
      repository.findOneBy.mockResolvedValue(null);

      await expect(service.findOne('inconnu')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it("historise et publie l'événement quand le statut change réellement", async () => {
      const existing = {
        id: 'id-1',
        statut: StatutCandidature.ENVOYEE,
      } as Candidature;
      repository.findOneBy.mockResolvedValue(existing);
      repository.save.mockImplementation(async (c) => c as Candidature);

      await service.update('id-1', { statut: StatutCandidature.RELANCE });

      expect(statutsHistoriqueService.enregistrer).toHaveBeenCalledWith(
        'id-1',
        StatutCandidature.ENVOYEE,
        StatutCandidature.RELANCE,
      );
      expect(statusChangedProducer.publish).toHaveBeenCalledWith(
        expect.objectContaining({
          candidatureId: 'id-1',
          ancienStatut: StatutCandidature.ENVOYEE,
          nouveauStatut: StatutCandidature.RELANCE,
        }),
      );
    });

    it("n'historise pas quand le statut fourni est identique à l'actuel", async () => {
      const existing = {
        id: 'id-1',
        statut: StatutCandidature.ENVOYEE,
      } as Candidature;
      repository.findOneBy.mockResolvedValue(existing);
      repository.save.mockImplementation(async (c) => c as Candidature);

      await service.update('id-1', { statut: StatutCandidature.ENVOYEE });

      expect(statutsHistoriqueService.enregistrer).not.toHaveBeenCalled();
      expect(statusChangedProducer.publish).not.toHaveBeenCalled();
    });

    it("n'historise pas quand aucun statut n'est fourni", async () => {
      const existing = {
        id: 'id-1',
        statut: StatutCandidature.ENVOYEE,
      } as Candidature;
      repository.findOneBy.mockResolvedValue(existing);
      repository.save.mockImplementation(async (c) => c as Candidature);

      await service.update('id-1', { notes: 'RH recontacté' });

      expect(statutsHistoriqueService.enregistrer).not.toHaveBeenCalled();
      expect(statusChangedProducer.publish).not.toHaveBeenCalled();
    });

    it('lève une NotFoundException si la candidature est introuvable', async () => {
      repository.findOneBy.mockResolvedValue(null);

      await expect(
        service.update('inconnu', { statut: StatutCandidature.RELANCE }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('remove', () => {
    it('supprime la candidature existante', async () => {
      repository.delete.mockResolvedValue({ affected: 1 } as never);

      await expect(service.remove('id-1')).resolves.toBeUndefined();
    });

    it('lève une NotFoundException si rien n’a été supprimé', async () => {
      repository.delete.mockResolvedValue({ affected: 0 } as never);

      await expect(service.remove('inconnu')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('findHistorique', () => {
    it("vérifie l'existence de la candidature puis retourne son historique", async () => {
      const candidature = { id: 'id-1' } as Candidature;
      const historique = [{ id: 'h-1' } as StatutHistorique];
      repository.findOneBy.mockResolvedValue(candidature);
      statutsHistoriqueService.findByCandidature.mockResolvedValue(historique);

      await expect(service.findHistorique('id-1')).resolves.toEqual(historique);
      expect(statutsHistoriqueService.findByCandidature).toHaveBeenCalledWith(
        'id-1',
      );
    });

    it('lève une NotFoundException si la candidature est introuvable', async () => {
      repository.findOneBy.mockResolvedValue(null);

      await expect(service.findHistorique('inconnu')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
