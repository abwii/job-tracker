import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCandidature1798234548409 implements MigrationInterface {
  name = 'CreateCandidature1798234548409';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."candidatures_statut_enum" AS ENUM('envoyee', 'relance', 'entretien', 'refus', 'offre')`,
    );
    await queryRunner.query(
      `CREATE TABLE "candidatures" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "entreprise" character varying(255) NOT NULL, "poste" character varying(255) NOT NULL, "date" date NOT NULL, "statut" "public"."candidatures_statut_enum" NOT NULL DEFAULT 'envoyee', "lien_annonce" character varying(2048), "notes" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_3d3816f972665a5f0b67e0fbf7d" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "candidatures"`);
    await queryRunner.query(`DROP TYPE "public"."candidatures_statut_enum"`);
  }
}
