# Infrastructure — Terraform

Scope is deliberately limited to what Phase 0 needs: state backend, networking, container
registries, application storage, and the database. **No ECS services, load balancer, or task
definitions yet** — those get added in Phase 1 once `apps/api`, `apps/core-hr`, and `apps/ess`
actually have Dockerfiles to run. Writing ECS scaffolding against images that don't exist yet is
exactly the kind of premature build-out this project is trying to avoid.

## What's here

| File | Provisions |
|---|---|
| `versions.tf` | Terraform + provider versions, S3 backend config (see bootstrap below) |
| `providers.tf` | AWS provider, default resource tags |
| `variables.tf` | Region, environment, VPC CIDR, DB sizing |
| `network.tf` | VPC, public/private subnets across 2 AZs, IGW, RDS security group |
| `ecr.tf` | One image repo per deployable app (`api`, `core-hr`, `ess`) |
| `s3.tf` | Terraform state bucket + lock table, and the app storage bucket (payslips, receipts, documents) |
| `rds.tf` | Postgres 16 instance, credentials generated and stored in Secrets Manager (never in tfvars) |
| `outputs.tf` | IDs/URLs the CI/CD pipeline and Phase 1 Terraform will need |

## Prerequisites (not available in this sandbox)

This code was written without a Terraform CLI or AWS credentials available in this environment —
it has **not** been run. Before applying:

1. Install Terraform ≥ 1.7 and the AWS CLI.
2. Configure AWS credentials for an account/role with permission to create the resources above
   (`aws configure` or an SSO profile).
3. Confirm the target region (`ap-southeast-1` by default) matches your AWS account setup.

## Bootstrap sequence (first run only)

The S3 backend in `versions.tf` points at a bucket this same config creates — a standard
chicken-and-egg in Terraform. Resolve it once:

```bash
# 1. Comment out the `backend "s3" { ... }` block in versions.tf
terraform init
terraform apply -target=aws_s3_bucket.terraform_state -target=aws_dynamodb_table.terraform_locks

# 2. Uncomment the backend block
terraform init -migrate-state
```

From then on, `terraform init` picks up the S3 backend normally.

## Environments

`dev`, `staging`, `prod` share this same config, selected via `-var environment=<name>` (or a
`<name>.tfvars` file) and a Terraform workspace per environment:

```bash
terraform workspace new dev
terraform plan -var-file=dev.tfvars
```

`prod` gets stricter defaults automatically (7-day backup retention, deletion protection,
final snapshot on destroy) — see the ternaries in `rds.tf`.

## Applying this for real

Nothing here should be applied without you present and watching the plan — `terraform apply`
creates billable, real AWS resources (RDS in particular has an ongoing cost even at
`db.t4g.micro`). Run `terraform plan` first, review it, then `apply`.
