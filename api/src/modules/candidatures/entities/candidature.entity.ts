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
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  entreprise: string;

  @Column({ type: 'varchar', length: 255 })
  poste: string;

  @Column({ type: 'date' })
  date: string;

  @Column({
    type: 'enum',
    enum: StatutCandidature,
    default: StatutCandidature.ENVOYEE,
  })
  statut: StatutCandidature;

  @Column({ type: 'varchar', length: 2048, nullable: true })
  lien_annonce: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
