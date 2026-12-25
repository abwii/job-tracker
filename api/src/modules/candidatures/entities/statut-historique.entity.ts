import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Candidature } from './candidature.entity';
import { StatutCandidature } from '../enums/statut-candidature.enum';

@Entity({ name: 'statuts_historique' })
export class StatutHistorique {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Candidature, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'candidature_id' })
  candidature: Candidature;

  @ApiProperty({ format: 'uuid' })
  @Column({ type: 'uuid' })
  candidature_id: string;

  @ApiProperty({
    enum: StatutCandidature,
    nullable: true,
    description: "null pour l'entrée initiale créée avec la candidature",
  })
  @Column({
    type: 'enum',
    enum: StatutCandidature,
    nullable: true,
  })
  ancien_statut: StatutCandidature | null;

  @ApiProperty({ enum: StatutCandidature })
  @Column({
    type: 'enum',
    enum: StatutCandidature,
  })
  nouveau_statut: StatutCandidature;

  @ApiProperty()
  @CreateDateColumn({ type: 'timestamptz' })
  date_changement: Date;
}
