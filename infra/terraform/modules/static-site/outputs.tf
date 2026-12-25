output "bucket_id" {
  description = "Nom (id) du bucket S3 hébergeant le build du front."
  value       = aws_s3_bucket.front.id
}

output "bucket_arn" {
  description = "ARN du bucket S3."
  value       = aws_s3_bucket.front.arn
}

output "distribution_id" {
  description = "Id de la distribution CloudFront, utile pour les invalidations de cache en CI/CD."
  value       = aws_cloudfront_distribution.front.id
}

output "distribution_arn" {
  description = "ARN de la distribution CloudFront."
  value       = aws_cloudfront_distribution.front.arn
}

output "distribution_domain_name" {
  description = "Nom de domaine CloudFront (ex. dxxxxxxxxxxxxx.cloudfront.net) à utiliser tant qu'aucun domaine personnalisé n'est configuré."
  value       = aws_cloudfront_distribution.front.domain_name
}
