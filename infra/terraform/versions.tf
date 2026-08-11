terraform {
  required_version = ">= 1.7.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  # Bootstrap note: this backend block can't be active on the very first `terraform init`
  # because the state bucket it points to doesn't exist yet. Sequence:
  #   1. Comment out the backend block below, `terraform apply` with local state to create
  #      the bucket in s3.tf (aws_s3_bucket.terraform_state).
  #   2. Uncomment this block, run `terraform init -migrate-state` to move state into S3.
  backend "s3" {
    bucket         = "hcm-platform-terraform-state"
    key            = "core/terraform.tfstate"
    region         = "ap-southeast-1"
    dynamodb_table = "hcm-platform-terraform-locks"
    encrypt        = true
  }
}
