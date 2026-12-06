variable "aws_region" {
  description = "AWS region to deploy into (e.g., us-east-1)"
  type        = string
}

variable "project_name" {
  description = "Resource name prefix"
  type        = string
  default     = "autoship"
}

variable "instance_type" {
  description = "Free-tier eligible EC2 instance type"
  type        = string
  default     = "t2.micro"
}

variable "owner_cidr" {
  description = "Owner public IP CIDR allowed for SSH (22) and Grafana (3001), e.g. 203.0.113.10/32"
  type        = string
}

variable "ssh_public_key" {
  description = "SSH public key installed on the EC2 instance"
  type        = string
}

variable "github_repo" {
  description = "GitHub repository in owner/repo format for OIDC trust policy"
  type        = string
}

variable "state_bucket_name" {
  description = "Globally unique S3 bucket name for remote Terraform state"
  type        = string
}

variable "app_image" {
  description = "Container image URI in GHCR"
  type        = string
}

variable "app_domain" {
  description = "Optional public domain name for the app; falls back to Elastic IP if empty"
  type        = string
  default     = ""
}

variable "monthly_budget_usd" {
  description = "Monthly AWS cost threshold in USD for budget alerts"
  type        = string
  default     = "5"
}

variable "budget_alert_email" {
  description = "Email address to receive AWS Budget alerts"
  type        = string
}
