import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Candidature } from './entities/candidature.entity';
import { CreateCandidatureDto } from './dto/create-candidature.dto';
import { UpdateCandidatureDto } from './dto/update-candidature.dto';
import { QueryCandidaturesDto } from './dto/query-candidatures.dto';
import { StatutCandidature } from './enums/statut-candidature.enum';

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
  ) {}

  async create(dto: CreateCandidatureDto): Promise<Candidature> {
    const candidature = this.candidatureRepository.create({
      ...dto,
      statut: dto.statut ?? StatutCandidature.ENVOYEE,
    });
    return this.candidatureRepository.save(candidature);
  }

  async findAll(
    query: QueryCandidaturesDto,
  ): Promise<PaginatedResult<Candidature>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;

    const queryBuilder = this.candidatureRepository
      .createQueryBuilder('candidature')
      .orderBy('candidature.date', 'DESC')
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
    Object.assign(candidature, dto);
    return this.candidatureRepository.save(candidature);
  }

  async remove(id: string): Promise<void> {
    const result = await this.candidatureRepository.delete(id);
    if (!result.affected) {
      throw new NotFoundException(`Candidature ${id} introuvable`);
    }
  }
}
