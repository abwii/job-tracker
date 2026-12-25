variable "aws_region" {
  description = "Région AWS dans laquelle déployer les ressources."
  type        = string
  default     = "eu-west-3"
}

variable "environment" {
  description = "Nom de l'environnement (ex. dev, prod). Détermine le nom du bucket et le tag Environment."
  type        = string
}

variable "price_class" {
  description = "Classe tarifaire CloudFront."
  type        = string
  default     = "PriceClass_100"
}

variable "domain_aliases" {
  description = "Noms de domaine personnalisés pour la distribution CloudFront."
  type        = list(string)
  default     = []
}

variable "acm_certificate_arn" {
  description = "ARN d'un certificat ACM (région us-east-1) pour les domaines personnalisés définis dans domain_aliases."
  type        = string
  default     = null
}
