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
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Candidature, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'candidature_id' })
  candidature: Candidature;

  @Column({ type: 'uuid' })
  candidature_id: string;

  @Column({
    type: 'enum',
    enum: StatutCandidature,
    nullable: true,
  })
  ancien_statut: StatutCandidature | null;

  @Column({
    type: 'enum',
    enum: StatutCandidature,
  })
  nouveau_statut: StatutCandidature;

  @CreateDateColumn({ type: 'timestamptz' })
  date_changement: Date;
}
