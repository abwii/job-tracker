import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Candidature } from './entities/candidature.entity';
import { StatutHistorique } from './entities/statut-historique.entity';
import { CandidaturesController } from './candidatures.controller';
import { CandidaturesService } from './candidatures.service';
import { StatutsHistoriqueService } from './statuts-historique.service';

@Module({
  imports: [TypeOrmModule.forFeature([Candidature, StatutHistorique])],
  controllers: [CandidaturesController],
  providers: [CandidaturesService, StatutsHistoriqueService],
  exports: [CandidaturesService, StatutsHistoriqueService],
})
export class CandidaturesModule {}
