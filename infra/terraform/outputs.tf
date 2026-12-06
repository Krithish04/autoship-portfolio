output "public_ip" {
  description = "Elastic IP address of the AutoShip EC2 server"
  value       = module.compute.public_ip
}

output "app_url" {
  description = "Public URL for the deployed Next.js application"
  value       = var.app_domain != "" ? "https://${var.app_domain}" : "http://${module.compute.public_ip}"
}

output "github_oidc_role_arn" {
  description = "IAM Role ARN to set as GitHub Actions secret AWS_OIDC_ROLE_ARN"
  value       = module.oidc_iam.role_arn
}

output "state_bucket_name" {
  description = "S3 bucket storing remote Terraform state"
  value       = module.state_bucket.bucket_name
}
