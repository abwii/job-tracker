# infra/terraform

Hébergement statique du front : bucket S3 privé servi exclusivement au
travers d'une distribution CloudFront (Origin Access Control, HTTPS
forcé, fallback SPA).

## Structure

- `modules/static-site/` : module réutilisable (bucket S3 + CloudFront
  + OAC + politique de bucket).
- `main.tf`, `variables.tf`, `outputs.tf`, `providers.tf`,
  `versions.tf` : module racine instanciant `static_site`.
- `environments/*.tfvars` : valeurs par environnement (`dev`, `prod`).
  Ces fichiers ne contiennent aucun secret ; ils sont donc versionnés
  (contrairement aux `.tfvars` habituels, exclus par défaut du
  `.gitignore` à la racine).

## Sécurité du bucket

Le bucket S3 bloque tout accès public (`aws_s3_bucket_public_access_block`)
et n'autorise la lecture qu'à la distribution CloudFront propriétaire,
via une politique de bucket conditionnée sur l'ARN de cette
distribution (`AWS:SourceArn`) et un Origin Access Control — pas
d'Origin Access Identity (OAI, obsolète) ni d'URL S3 publique.

## Fallback SPA

Le bucket étant privé, S3 répond `403` (et non `404`) pour un objet
absent. Les codes `403` et `404` sont donc tous deux réécrits par
CloudFront vers `/index.html` avec un statut `200`, pour que
`vue-router` prenne le relais sur une route profonde (ex.
`/candidatures/123`) sans erreur brute.

## Utilisation

```bash
cd infra/terraform
terraform init
terraform validate
terraform plan -var-file=environments/dev.tfvars
terraform apply -var-file=environments/dev.tfvars
```

Nécessite des identifiants AWS valides (variables d'environnement
`AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY`/`AWS_SESSION_TOKEN`, ou un
profil `~/.aws/credentials`) pour un compte de test ou de production.
`terraform validate` ne nécessite aucun identifiant ; `terraform plan`
et `terraform apply` interrogent l'API AWS et échouent sans
identifiants valides.

## Domaine personnalisé (optionnel)

Par défaut, la distribution utilise le domaine généré par CloudFront
(`*.cloudfront.net`) avec son certificat par défaut. Pour un domaine
personnalisé, renseigner `domain_aliases` et `acm_certificate_arn`
(certificat ACM requis dans la région `us-east-1`, indépendamment de
`aws_region`) dans le fichier `.tfvars` de l'environnement concerné.
