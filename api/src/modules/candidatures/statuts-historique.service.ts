import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StatutHistorique } from './entities/statut-historique.entity';
import { StatutCandidature } from './enums/statut-candidature.enum';

@Injectable()
export class StatutsHistoriqueService {
  constructor(
    @InjectRepository(StatutHistorique)
    private readonly statutHistoriqueRepository: Repository<StatutHistorique>,
  ) {}

  async enregistrer(
    candidatureId: string,
    ancienStatut: StatutCandidature | null,
    nouveauStatut: StatutCandidature,
  ): Promise<StatutHistorique> {
    const entree = this.statutHistoriqueRepository.create({
      candidature_id: candidatureId,
      ancien_statut: ancienStatut,
      nouveau_statut: nouveauStatut,
    });
    return this.statutHistoriqueRepository.save(entree);
  }

  async findByCandidature(candidatureId: string): Promise<StatutHistorique[]> {
    return this.statutHistoriqueRepository.find({
      where: { candidature_id: candidatureId },
      order: { date_changement: 'ASC' },
    });
  }
}
