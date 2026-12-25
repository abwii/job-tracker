import { ApiProperty } from '@nestjs/swagger';
import { Candidature } from '../entities/candidature.entity';

export class PaginationMetaDto {
  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  pageSize: number;

  @ApiProperty({ example: 42 })
  total: number;

  @ApiProperty({ example: 5 })
  totalPages: number;
}

export class CandidaturesPaginatedDto {
  @ApiProperty({ type: () => Candidature, isArray: true })
  data: Candidature[];

  @ApiProperty({ type: () => PaginationMetaDto })
  meta: PaginationMetaDto;
}
