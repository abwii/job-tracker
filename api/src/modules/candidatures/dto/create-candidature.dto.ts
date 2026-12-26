import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';
import { StatutCandidature } from '../enums/statut-candidature.enum';

export class CreateCandidatureDto {
  @ApiProperty({ example: 'Acme Corp', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  entreprise: string;

  @ApiProperty({ example: 'Développeur backend', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  poste: string;

  @ApiProperty({
    example: '2026-12-01',
    description: 'Date de candidature, au format ISO 8601',
  })
  @IsDateString()
  date: string;

  @ApiPropertyOptional({
    enum: StatutCandidature,
    default: StatutCandidature.ENVOYEE,
    description: "Statut initial de la candidature (par défaut 'envoyee')",
  })
  @IsOptional()
  @IsEnum(StatutCandidature)
  statut?: StatutCandidature;

  @ApiPropertyOptional({ example: 'https://exemple.com/offres/123' })
  @IsOptional()
  @IsUrl()
  lien_annonce?: string;

  @ApiPropertyOptional({ example: 'Candidature envoyée via LinkedIn' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ type: [String], example: ['remote', 'prioritaire'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  tags?: string[];
}
