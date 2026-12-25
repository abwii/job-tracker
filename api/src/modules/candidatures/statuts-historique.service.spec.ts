import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StatutsHistoriqueService } from './statuts-historique.service';
import { StatutHistorique } from './entities/statut-historique.entity';
import { StatutCandidature } from './enums/statut-candidature.enum';

describe('StatutsHistoriqueService', () => {
  let service: StatutsHistoriqueService;
  let repository: jest.Mocked<Repository<StatutHistorique>>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StatutsHistoriqueService,
        {
          provide: getRepositoryToken(StatutHistorique),
          useValue: {
            create: jest.fn((entity) => entity),
            save: jest.fn(),
            find: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get(StatutsHistoriqueService);
    repository = module.get(getRepositoryToken(StatutHistorique));
  });

  it('crée et sauvegarde une entrée avec ancien_statut à null pour la création initiale', async () => {
    repository.save.mockResolvedValue({ id: 'h-1' } as StatutHistorique);

    await service.enregistrer('cand-1', null, StatutCandidature.ENVOYEE);

    expect(repository.create).toHaveBeenCalledWith({
      candidature_id: 'cand-1',
      ancien_statut: null,
      nouveau_statut: StatutCandidature.ENVOYEE,
    });
    expect(repository.save).toHaveBeenCalled();
  });

  it('crée une entrée avec un ancien statut pour un changement réel', async () => {
    repository.save.mockResolvedValue({ id: 'h-2' } as StatutHistorique);

    await service.enregistrer(
      'cand-1',
      StatutCandidature.ENVOYEE,
      StatutCandidature.ENTRETIEN,
    );

    expect(repository.create).toHaveBeenCalledWith({
      candidature_id: 'cand-1',
      ancien_statut: StatutCandidature.ENVOYEE,
      nouveau_statut: StatutCandidature.ENTRETIEN,
    });
  });

  it('retourne l’historique d’une candidature trié chronologiquement', async () => {
    const historique = [{ id: 'h-1' } as StatutHistorique];
    repository.find.mockResolvedValue(historique);

    const result = await service.findByCandidature('cand-1');

    expect(repository.find).toHaveBeenCalledWith({
      where: { candidature_id: 'cand-1' },
      order: { date_changement: 'ASC' },
    });
    expect(result).toEqual(historique);
  });
});
