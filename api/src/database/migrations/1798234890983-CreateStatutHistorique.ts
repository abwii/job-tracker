import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateStatutHistorique1798234890983 implements MigrationInterface {
  name = 'CreateStatutHistorique1798234890983';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."statuts_historique_ancien_statut_enum" AS ENUM('envoyee', 'relance', 'entretien', 'refus', 'offre')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."statuts_historique_nouveau_statut_enum" AS ENUM('envoyee', 'relance', 'entretien', 'refus', 'offre')`,
    );
    await queryRunner.query(
      `CREATE TABLE "statuts_historique" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "candidature_id" uuid NOT NULL, "ancien_statut" "public"."statuts_historique_ancien_statut_enum", "nouveau_statut" "public"."statuts_historique_nouveau_statut_enum" NOT NULL, "date_changement" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_8da2802ce36ce20fb18a602b4a2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "statuts_historique" ADD CONSTRAINT "FK_62496c8f47429a5e9861b09ee41" FOREIGN KEY ("candidature_id") REFERENCES "candidatures"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "statuts_historique" DROP CONSTRAINT "FK_62496c8f47429a5e9861b09ee41"`,
    );
    await queryRunner.query(`DROP TABLE "statuts_historique"`);
    await queryRunner.query(
      `DROP TYPE "public"."statuts_historique_nouveau_statut_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."statuts_historique_ancien_statut_enum"`,
    );
  }
}
