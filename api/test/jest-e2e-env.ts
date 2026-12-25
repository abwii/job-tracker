import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

const envTestPath = path.resolve(__dirname, '..', '.env.test');

if (!fs.existsSync(envTestPath)) {
  throw new Error(
    'Fichier .env.test introuvable. Copier .env.test.example en .env.test ' +
      '(base de données dédiée aux tests, distincte de celle du développement) ' +
      "avant d'exécuter npm run test:e2e.",
  );
}

dotenv.config({ path: envTestPath });
