terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # Remote state stored in the S3 bucket created by module.state_bucket.
  # Initialize with: terraform init -backend-config=backend.hcl
  backend "s3" {}
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project   = var.project_name
      ManagedBy = "terraform"
    }
  }
}

module "network" {
  source = "./modules/network"

  project_name = var.project_name
  owner_cidr   = var.owner_cidr
}

module "compute" {
  source = "./modules/compute"

  project_name      = var.project_name
  instance_type     = var.instance_type
  ssh_public_key    = var.ssh_public_key
  security_group_id = module.network.security_group_id
  app_image         = var.app_image
}

module "oidc_iam" {
  source = "./modules/oidc_iam"

  project_name = var.project_name
  github_repo  = var.github_repo
  state_bucket = var.state_bucket_name
}

module "state_bucket" {
  source = "./modules/state_bucket"

  bucket_name = var.state_bucket_name
}

module "budget" {
  source = "./modules/budget"

  project_name      = var.project_name
  monthly_limit_usd = var.monthly_budget_usd
  alert_email       = var.budget_alert_email
}
