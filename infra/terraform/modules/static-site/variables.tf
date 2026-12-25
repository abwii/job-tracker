variable "project_name" {
  description = "Nom du projet, utilisé pour préfixer les ressources et leurs tags."
  type        = string
}

variable "environment" {
  description = "Nom de l'environnement (ex. dev, prod)."
  type        = string
}

variable "price_class" {
  description = "Classe tarifaire CloudFront (contrôle les zones géographiques desservies par les edge locations)."
  type        = string
  default     = "PriceClass_100"
}

variable "domain_aliases" {
  description = "Noms de domaine personnalisés (CNAME) à associer à la distribution. Laisser vide pour n'utiliser que le domaine généré par CloudFront."
  type        = list(string)
  default     = []
}

variable "acm_certificate_arn" {
  description = "ARN d'un certificat ACM (région us-east-1) pour les domaines personnalisés. Requis si domain_aliases n'est pas vide."
  type        = string
  default     = null

  validation {
    condition     = var.acm_certificate_arn != null || length(var.domain_aliases) == 0
    error_message = "acm_certificate_arn est requis lorsque domain_aliases n'est pas vide."
  }
}

variable "tags" {
  description = "Tags communs appliqués à toutes les ressources du module."
  type        = map(string)
  default     = {}
}
