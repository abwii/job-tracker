output "bucket_id" {
  description = "Nom du bucket S3 hébergeant le build du front."
  value       = module.static_site.bucket_id
}

output "distribution_id" {
  description = "Id de la distribution CloudFront."
  value       = module.static_site.distribution_id
}

output "distribution_domain_name" {
  description = "Nom de domaine CloudFront de la distribution."
  value       = module.static_site.distribution_domain_name
}
