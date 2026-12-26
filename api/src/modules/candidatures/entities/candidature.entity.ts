import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { StatutCandidature } from '../enums/statut-candidature.enum';

@Entity({ name: 'candidatures' })
export class Candidature {
  @ApiProperty({ format: 'uuid' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'Acme Corp' })
  @Column({ type: 'varchar', length: 255 })
  entreprise: string;

  @ApiProperty({ example: 'Développeur backend' })
  @Column({ type: 'varchar', length: 255 })
  poste: string;

  @ApiProperty({ example: '2026-12-01' })
  @Column({ type: 'date' })
  date: string;

  @ApiProperty({ enum: StatutCandidature, example: StatutCandidature.ENVOYEE })
  @Column({
    type: 'enum',
    enum: StatutCandidature,
    default: StatutCandidature.ENVOYEE,
  })
  statut: StatutCandidature;

  @ApiProperty({
    example: 'https://exemple.com/offres/123',
    nullable: true,
  })
  @Column({ type: 'varchar', length: 2048, nullable: true })
  lien_annonce: string | null;

  @ApiProperty({ example: 'Candidature envoyée via LinkedIn', nullable: true })
  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @ApiProperty({ type: [String], example: ['remote', 'prioritaire'] })
  @Column({ type: 'text', array: true, default: '{}' })
  tags: string[];

  @ApiProperty()
  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @ApiProperty()
  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
