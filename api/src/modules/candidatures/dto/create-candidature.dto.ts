import {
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
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  entreprise: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  poste: string;

  @IsDateString()
  date: string;

  @IsOptional()
  @IsEnum(StatutCandidature)
  statut?: StatutCandidature;

  @IsOptional()
  @IsUrl()
  lien_annonce?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
