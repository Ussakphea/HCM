variable "aws_region" {
  description = "AWS region — ap-southeast-1 (Singapore) is the nearest region to Cambodia"
  type        = string
  default     = "ap-southeast-1"
}

variable "environment" {
  description = "Deployment environment: dev, staging, or prod"
  type        = string
  default     = "dev"

  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "environment must be one of: dev, staging, prod."
  }
}

variable "vpc_cidr" {
  description = "CIDR block for the platform VPC"
  type        = string
  default     = "10.20.0.0/16"
}

variable "az_count" {
  description = "Number of availability zones to spread subnets across"
  type        = number
  default     = 2
}

variable "db_instance_class" {
  description = "RDS instance class — small on purpose for a solo/dev-stage build"
  type        = string
  default     = "db.t4g.micro"
}

variable "db_name" {
  description = "Primary Postgres database name"
  type        = string
  default     = "hcm"
}

variable "db_username" {
  description = "Master username for RDS — password is generated and stored in Secrets Manager, never in tfvars"
  type        = string
  default     = "hcm_admin"
}
