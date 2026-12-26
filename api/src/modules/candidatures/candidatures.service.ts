import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { Candidature } from './entities/candidature.entity';
import { CreateCandidatureDto } from './dto/create-candidature.dto';
import { UpdateCandidatureDto } from './dto/update-candidature.dto';
import { QueryCandidaturesDto } from './dto/query-candidatures.dto';
import { StatutCandidature } from './enums/statut-candidature.enum';
import { StatutHistorique } from './entities/statut-historique.entity';
import { StatutsHistoriqueService } from './statuts-historique.service';
import {
  STATUS_CHANGED_PRODUCER,
  StatusChangedProducer,
} from '../../kafka/status-changed-producer.interface';

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

@Injectable()
export class CandidaturesService {
  constructor(
    @InjectRepository(Candidature)
    private readonly candidatureRepository: Repository<Candidature>,
    private readonly statutsHistoriqueService: StatutsHistoriqueService,
    @Inject(STATUS_CHANGED_PRODUCER)
    private readonly statusChangedProducer: StatusChangedProducer,
  ) {}

  async create(dto: CreateCandidatureDto): Promise<Candidature> {
    const statutInitial = dto.statut ?? StatutCandidature.ENVOYEE;
    const candidature = this.candidatureRepository.create({
      ...dto,
      statut: statutInitial,
    });
    const saved = await this.candidatureRepository.save(candidature);
    await this.statutsHistoriqueService.enregistrer(
      saved.id,
      null,
      statutInitial,
    );
    await this.publishStatusChanged(saved.id, null, statutInitial);
    return saved;
  }

  async findAll(
    query: QueryCandidaturesDto,
  ): Promise<PaginatedResult<Candidature>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const tri = query.tri ?? 'date';
    const ordre = query.ordre ?? 'DESC';

    const queryBuilder = this.candidatureRepository
      .createQueryBuilder('candidature')
      .orderBy(`candidature.${tri}`, ordre)
      .skip((page - 1) * pageSize)
      .take(pageSize);

    if (query.statut) {
      queryBuilder.andWhere('candidature.statut = :statut', {
        statut: query.statut,
      });
    }

    if (query.recherche) {
      queryBuilder.andWhere(
        '(candidature.entreprise ILIKE :recherche OR candidature.poste ILIKE :recherche)',
        { recherche: `%${query.recherche}%` },
      );
    }

    if (query.tag) {
      queryBuilder.andWhere(':tag = ANY(candidature.tags)', {
        tag: query.tag,
      });
    }

    const [data, total] = await queryBuilder.getManyAndCount();

    return {
      data,
      meta: {
        page,
        pageSize,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / pageSize),
      },
    };
  }

  async findOne(id: string): Promise<Candidature> {
    const candidature = await this.candidatureRepository.findOneBy({ id });
    if (!candidature) {
      throw new NotFoundException(`Candidature ${id} introuvable`);
    }
    return candidature;
  }

  async update(id: string, dto: UpdateCandidatureDto): Promise<Candidature> {
    const candidature = await this.findOne(id);
    const ancienStatut = candidature.statut;

    Object.assign(candidature, dto);
    const saved = await this.candidatureRepository.save(candidature);

    if (dto.statut && dto.statut !== ancienStatut) {
      await this.statutsHistoriqueService.enregistrer(
        id,
        ancienStatut,
        dto.statut,
      );
      await this.publishStatusChanged(id, ancienStatut, dto.statut);
    }

    return saved;
  }

  async remove(id: string): Promise<void> {
    const result = await this.candidatureRepository.delete(id);
    if (!result.affected) {
      throw new NotFoundException(`Candidature ${id} introuvable`);
    }
  }

  async findHistorique(id: string): Promise<StatutHistorique[]> {
    await this.findOne(id);
    return this.statutsHistoriqueService.findByCandidature(id);
  }

  private async publishStatusChanged(
    candidatureId: string,
    ancienStatut: StatutCandidature | null,
    nouveauStatut: StatutCandidature,
  ): Promise<void> {
    await this.statusChangedProducer.publish({
      correlationId: randomUUID(),
      candidatureId,
      ancienStatut,
      nouveauStatut,
      horodatage: new Date().toISOString(),
    });
  }
}
