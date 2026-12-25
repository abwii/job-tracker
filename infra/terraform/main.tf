module "static_site" {
  source = "./modules/static-site"

  project_name        = "job-tracker"
  environment         = var.environment
  price_class         = var.price_class
  domain_aliases      = var.domain_aliases
  acm_certificate_arn = var.acm_certificate_arn

  tags = {
    ManagedBy = "terraform"
  }
}
