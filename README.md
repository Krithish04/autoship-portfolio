# AutoShip

Automated CI/CD, Infrastructure-as-Code, and monitoring platform that takes a Next.js application from `git push` on GitHub to a live, monitored AWS EC2 instance with automatic rollback and a public GitHub Pages status dashboard.

## Architecture

```mermaid
flowchart LR
  Dev["git push / PR"] --> GHA["GitHub Actions CI/CD"]
  subgraph CI["Stages 1-5 (PR & main)"]
    GHA --> Lint["1. Lint"]
    Lint --> Test["2. Test + Coverage"]
    Test --> LH["3. Lighthouse CI"]
    Test --> Trivy["4. Trivy FS + Image"]
    Trivy --> GHCR["5. Push to GHCR (main)"]
  end
  subgraph CD["Stages 6-10 (main only)"]
    GHCR --> TF["6. Terraform (OIDC)"]
    TF --> Deploy["7. Docker Compose Deploy"]
    Deploy --> Verify["8. Poll /api/health"]
    Verify -->|Fail| Rollback["9. Auto Rollback"]
    Verify -->|Always| Pages["10. GitHub Pages status.json"]
    Rollback --> Pages
  end
  subgraph AWS["AWS EC2 (Ubuntu LTS + Elastic IP)"]
    App["Next.js App (:3000)"]
    Prom["Prometheus (:9090, local)"]
    BB["Blackbox + Node + cAdvisor"]
    Graf["Grafana (:3001, IP-restricted)"]
    AM["Alertmanager (:9093, local)"]
    BB --> Prom
    Prom --> Graf
    Prom --> AM
  end
  Deploy --> App
  Pages -->|30s CORS /api/health| App
```

## Repository Structure

| Path | Purpose |
| --- | --- |
| `.gitignore` | Blocks secrets, `.env*` files, `node_modules/`, `.next/`, `portfolio-next.zip`, and Terraform state from being committed. |
| `app/` | Next.js portfolio copy with `Dockerfile`, `/api/health`, lint, and Vitest smoke tests *(Milestone 1)*. |
| `app/next.config.mjs` | Sets `output: "standalone"` so Docker copies only the minimal `server.js` bundle. |
| `app/app/api/health/route.ts` | `GET /api/health` returning `{"status":"ok","version":"<APP_VERSION>"}` with CORS headers for the status dashboard. |
| `app/Dockerfile` | Multi-stage `node:20-alpine` build (`deps`, `builder`, `runner`) running as non-root `nextjs` user on port `3000`. |
| `app/.dockerignore` | Excludes `node_modules`, `.next`, `.git`, `.env*`, and `coverage` from the Docker build context. |
| `app/vitest.config.ts` | Vitest configuration with `jsdom` environment, `@/` alias, and `v8` coverage. |
| `app/__tests__/` | Smoke tests for `/api/health` and the home page (`Home`). |
| `.github/workflows/ci-cd.yml` | GitHub Actions workflow running stages 1–5 (CI) and 7–9 (Deploy, Verify, Rollback). |
| `lighthouserc.json` | Lighthouse CI thresholds for Performance (`>= 0.75`), Accessibility (`>= 0.90`), and SEO (`>= 0.90`). |
| `docker-compose.yml` | Runs the production `app` container on port `80` (mapped to `3000`) with a `/api/health` healthcheck. |
| `scripts/deploy.sh` | Saves the previous image tag, pulls the new GHCR tag, and restarts `app` via Docker Compose. |
| `scripts/verify.sh` | Polls `/api/health` 10 times (6s apart) checking for HTTP `200` and the expected `version`. |
| `scripts/rollback.sh` | Restores the previous image tag from `.previous-tag` and re-verifies `/api/health`. |
| `infra/terraform/main.tf` | Root Terraform config wiring `network`, `compute`, `oidc_iam`, `state_bucket`, and `budget` modules. |
| `infra/terraform/variables.tf` | Input variables for region, owner CIDR, SSH key, GitHub repo, state bucket, and budget email. |
| `infra/terraform/outputs.tf` | Outputs `public_ip`, `app_url`, `github_oidc_role_arn`, and `state_bucket_name`. |
| `infra/terraform/terraform.tfvars.example` | Example variable values using placeholders (never commit `terraform.tfvars`). |
| `infra/terraform/backend.hcl.example` | Example S3 remote backend configuration. |
| `infra/terraform/modules/*` | Reusable Terraform modules (`network`, `compute`, `oidc_iam`, `state_bucket`, `budget`). |
| `monitoring/prometheus/prometheus.yml` | 15s scrape config for Prometheus, Node Exporter, cAdvisor, and Blackbox Exporter. |
| `monitoring/prometheus/alerts.yml` | Six alert rules: `SiteDown`, `SlowResponses`, `HighCPU`, `LowDisk`, `CertificateExpiring`, `ContainerRestarting`. |
| `monitoring/blackbox/blackbox.yml` | HTTP 2xx probe configuration for Blackbox Exporter. |
| `monitoring/alertmanager/alertmanager.yml` | Alertmanager routing and notification receiver (Slack webhook placeholder). |
| `monitoring/grafana/provisioning/*` | Auto-provisions the Prometheus datasource and AutoShip dashboards on startup. |
| `monitoring/grafana/dashboards/*` | JSON definitions for the App Overview and Server & Containers dashboards. |
| `scripts/generate-status.mjs` | Aggregates CI artifacts and previous GitHub Pages history into `dashboard/status.json`. |
| `dashboard/` | Plain HTML/CSS/JS status dashboard deployed to GitHub Pages with 30s live `/api/health` checks. |
| `docker-compose.yml` | Runs `app`, `prometheus`, `blackbox-exporter`, `node-exporter`, `cadvisor`, `alertmanager`, and `grafana`. |
| `infra/k8s/deployment.yaml` | *(Stretch)* k3s `Deployment` with `RollingUpdate` strategy and `/api/health` readiness/liveness probes. |
| `infra/k8s/service.yaml` | *(Stretch)* k3s `LoadBalancer` `Service` exposing port `80 -> 3000`. |
| `scripts/deploy-k3s.sh` | *(Stretch)* Applies k3s manifests, rolls out the new image tag, and runs `kubectl rollout undo` on failure. |

## GitHub Secrets & Variables

| Name | Type | Purpose |
| --- | --- | --- |
| `AWS_OIDC_ROLE_ARN` | Secret | IAM role ARN assumed by GitHub Actions via OIDC |
| `TF_STATE_BUCKET` | Secret | S3 bucket name for remote Terraform state |
| `OWNER_CIDR` | Secret | `<YOUR_PUBLIC_IP>/32` for SSH and Grafana access |
| `EC2_SSH_PUBLIC_KEY` | Secret | SSH public key provisioned on EC2 by Terraform |
| `EC2_SSH_KEY` | Secret | Matching private SSH key used by stage 7–9 |
| `EC2_USER` | Secret | SSH user (`ubuntu`) |
| `EC2_HOST` | Secret | Optional override for EC2 IP (auto-read from Terraform output if unset) |
| `BUDGET_ALERT_EMAIL` | Secret | `<ALERT_EMAIL>` for AWS Budget notifications |
| `AWS_REGION` | Variable | `<AWS_REGION>` (defaults to `us-east-1`) |
| `APP_URL` | Variable | Public HTTPS URL (`https://<APP_DOMAIN>`) for the status dashboard |

## Placeholders Reference

Replace these placeholders when configuring GitHub Secrets, Terraform variables, and monitoring config:

| Placeholder | Description | Where used |
| --- | --- | --- |
| `<AWS_ACCOUNT_ID>` | 12-digit AWS account ID | Terraform, OIDC role ARN |
| `<AWS_REGION>` | AWS region (e.g., `us-east-1`) | Terraform, GitHub Actions |
| `<GITHUB_USERNAME>` | GitHub username or org | GHCR image name, OIDC trust policy, dashboard links |
| `<APP_DOMAIN>` | Public domain or Elastic IP URL for the app | Blackbox Exporter, CORS, Lighthouse, README |
| `<YOUR_PUBLIC_IP>` | Your public IPv4 address for SSH and Grafana access | `terraform.tfvars`, `OWNER_CIDR` secret |
| `<ALERT_EMAIL>` | Email address for AWS Budget and Alertmanager notifications | `terraform.tfvars`, `BUDGET_ALERT_EMAIL` secret |
| `<SLACK_WEBHOOK_ID>` | Slack incoming webhook path for Alertmanager | `monitoring/alertmanager/alertmanager.yml` |

## Setup Steps

### Milestone 1: Local App & Container

1. Install dependencies:
   ```bash
   cd app
   npm ci
   ```
2. Run lint and formatting checks:
   ```bash
   npm run lint
   ```
3. Run unit/smoke tests with coverage (on Linux/CI, or inside Docker if Windows Application Control blocks native `.node` addons):
   ```bash
   npm test
   ```
4. Build and run the production container:
   ```bash
   docker build --build-arg APP_VERSION=local-test -t autoship-app:test ./app
   docker run --rm -p 3000:3000 autoship-app:test
   curl http://localhost:3000/api/health
   ```

### Milestone 2: CI Pipeline (Stages 1–5)

1. Push this repository to GitHub under `<GITHUB_USERNAME>/autoship-devops`.
2. In **Settings → Actions → General**, ensure **Read and write permissions** is enabled (or `packages: write` in the workflow).
3. In **Settings → Branches**, add a branch protection rule on `main` requiring status checks (`1. Lint`, `2. Test`, `3. Lighthouse CI`, `4-5. Security Scan & Build`) to pass before merging.
4. Open a pull request or push to `main` to trigger the workflow:
   - **PRs:** run stages 1–5 and build/scan the Docker image without pushing to GHCR.
   - **`main` pushes:** push the verified image to `ghcr.io/<GITHUB_USERNAME>/autoship-app:<git-sha>` and `:latest`.

### Milestone 3: Cloud Deployment, Verify & Rollback (Stages 7–9)

1. Provision an Ubuntu LTS server (manually in Milestone 3, replaced by Terraform in Milestone 4) with Docker and Docker Compose installed, and ports `80`/`443` + SSH open.
2. In GitHub **Settings → Environments**, create a `production` environment (optionally enable **Required reviewers** for manual deploy approval).
3. Add these GitHub Actions secrets:
   - `EC2_HOST` — public IP or `<APP_DOMAIN>` of the server
   - `EC2_USER` — SSH username (e.g., `ubuntu`)
   - `EC2_SSH_KEY` — private SSH key matching the server's authorized key
4. Push to `main`: stage 7 deploys to `/opt/autoship`, stage 8 polls `/api/health`, and stage 9 automatically rolls back to `.previous-tag` if verification fails.

### Milestone 4: Infrastructure as Code (Terraform + OIDC)

1. Copy the example files and fill in your values locally (never commit these files):
   ```bash
   cd infra/terraform
   cp terraform.tfvars.example terraform.tfvars
   cp backend.hcl.example backend.hcl
   ```
2. Validate formatting and syntax locally (without touching AWS):
   ```bash
   terraform fmt -check -recursive
   terraform init -backend=false
   terraform validate
   ```
3. Bootstrap once from your machine with AWS CLI credentials:
   - Create the S3 state bucket (`aws s3api create-bucket ...`) or run initial `terraform apply` with local state, then migrate to S3 with `terraform init -backend-config=backend.hcl -migrate-state`.
4. Add the Terraform outputs/inputs to GitHub Secrets & Variables:
   - Secret `AWS_OIDC_ROLE_ARN` = `github_oidc_role_arn` output
   - Secret `TF_STATE_BUCKET` = `autoship-tfstate-<AWS_ACCOUNT_ID>`
   - Secret `OWNER_CIDR` = `<YOUR_PUBLIC_IP>/32`
   - Secret `EC2_SSH_PUBLIC_KEY` = matching SSH public key
   - Secret `BUDGET_ALERT_EMAIL` = `<ALERT_EMAIL>`
   - Variable `AWS_REGION` = `<AWS_REGION>`

### Milestone 5: Monitoring & Alerting

1. Set a strong `GRAFANA_ADMIN_PASSWORD` in `/opt/autoship/.env` on the server (never commit `.env`).
2. Replace `<SLACK_WEBHOOK_ID>` in `monitoring/alertmanager/alertmanager.yml` with your Slack incoming webhook (or configure SMTP email).
3. Start the full stack on the server:
   ```bash
   docker compose --env-file .env.deploy up -d
   ```
4. Access Grafana at `http://<EC2_PUBLIC_IP>:3001` (allowed only from `<YOUR_PUBLIC_IP>/32`) and Prometheus/Alertmanager via SSH tunnel:
   ```bash
   ssh -L 9090:localhost:9090 -L 9093:localhost:9093 ubuntu@<EC2_PUBLIC_IP>
   ```

### Milestone 6: GitHub Pages Status Dashboard

1. In GitHub **Settings → Pages**, set **Source** to **GitHub Actions**.
2. In **Settings → Secrets and variables → Actions → Variables**, set `APP_URL` to `https://<APP_DOMAIN>` (HTTPS is required so the HTTPS Pages dashboard can poll `/api/health` without mixed-content blocking).
3. On every `main` push (even if a stage fails), stage 10 runs `scripts/generate-status.mjs` to write `dashboard/status.json` (keeping the last 20 history entries) and deploys `dashboard/` via `actions/deploy-pages`.

### Milestone 8 (Stretch): k3s Kubernetes Deployment

1. Install k3s on an Ubuntu EC2 instance (replaces Docker Compose for app hosting):
   ```bash
   curl -sfL https://get.k3s.io | sh -
   ```
2. Create runtime secrets in Kubernetes (never commit secrets):
   ```bash
   kubectl create secret generic autoship-secrets --from-env-file=.env
   ```
3. Deploy or update with rolling updates and `/api/health` probes:
   ```bash
   ./scripts/deploy-k3s.sh ghcr.io/<GITHUB_USERNAME>/autoship-app <git-sha>
   ```

## Destroying the Cloud Environment

To tear down all AWS resources created by Terraform and stop all charges:

```bash
cd infra/terraform
terraform init -backend-config=backend.hcl
terraform destroy
```

If you are removing the remote state bucket itself, empty its versions first in the AWS CLI or console before deleting the bucket.

## Measured Results

*(Left empty until real pipeline runs produce measurements.)*

| Metric | Value |
| --- | --- |
| Manual vs. automated deployment time | |
| Pipeline duration (push to live) | |
| Vulnerabilities blocked | |
| Lighthouse scores (Perf / A11y / BP / SEO) | |
| Recovery time after forced crash | |

## Screenshots & Demo Video

*(Add links and screenshots after live pipeline runs.)*

- GitHub Actions full pipeline run: `<!-- add screenshot -->`
- Grafana Overview & Server dashboards: `<!-- add screenshot -->`
- Alertmanager SiteDown notification: `<!-- add screenshot -->`
- GitHub Pages status dashboard: `<!-- add screenshot -->`
- Demo video: `<!-- add link -->`
