import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTagsToCandidature1798256857769 implements MigrationInterface {
  name = 'AddTagsToCandidature1798256857769';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "candidatures" ADD "tags" text array NOT NULL DEFAULT '{}'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "candidatures" DROP COLUMN "tags"`);
  }
}
