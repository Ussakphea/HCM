provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "hcm-platform"
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}
