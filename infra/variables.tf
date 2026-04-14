variable "location" {
  description = "Azure region"
  type        = string
  default     = "japaneast"
}

variable "jwt_secret" {
  description = "Secret key for JWT signing"
  type        = string
  sensitive   = true
}
