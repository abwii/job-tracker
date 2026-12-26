import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { StatutCandidature } from '../enums/statut-candidature.enum';

export const COLONNES_TRIABLES = [
  'entreprise',
  'poste',
  'date',
  'statut',
] as const;
export type ColonneTriable = (typeof COLONNES_TRIABLES)[number];

export const ORDRES_TRI = ['ASC', 'DESC'] as const;
export type OrdreTri = (typeof ORDRES_TRI)[number];

export class QueryCandidaturesDto {
  @ApiPropertyOptional({ default: 1, minimum: 1, example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 100, example: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 10;

  @ApiPropertyOptional({
    enum: StatutCandidature,
    description: 'Filtrer les candidatures par statut',
  })
  @IsOptional()
  @IsEnum(StatutCandidature)
  statut?: StatutCandidature;

  @ApiPropertyOptional({
    example: 'acme',
    description: "Recherche libre sur l'entreprise ou le poste",
  })
  @IsOptional()
  @IsString()
  recherche?: string;

  @ApiPropertyOptional({
    example: 'remote',
    description: 'Filtrer les candidatures portant ce tag',
  })
  @IsOptional()
  @IsString()
  tag?: string;

  @ApiPropertyOptional({
    enum: COLONNES_TRIABLES,
    default: 'date',
    description: 'Colonne sur laquelle trier la liste',
  })
  @IsOptional()
  @IsIn(COLONNES_TRIABLES)
  tri?: ColonneTriable = 'date';

  @ApiPropertyOptional({
    enum: ORDRES_TRI,
    default: 'DESC',
    description: 'Ordre de tri',
  })
  @IsOptional()
  @IsIn(ORDRES_TRI)
  ordre?: OrdreTri = 'DESC';
}
