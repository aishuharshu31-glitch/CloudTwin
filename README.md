# CLOUDTWIN: Intelligent Cloud Architecture & Resource Optimization Platform

> **Tagline:** *Simulate. Optimize. Scale.*

CloudTwin is an enterprise-grade cloud computing simulation, architectural trade-off analyzer, and FinOps platform designed for **B.Tech Computer Science Cloud Computing** coursework and engineering portfolio presentation. CloudTwin models distributed cloud systems behavior, queuing dynamics, auto-scaling, chaos failure recovery, and cloud migration strategies locally—with zero cloud billing overhead and no API keys required.

---

## 1. System Architecture

```mermaid
graph TD
    User([Cloud Architect / Student]) -->|Interacts with UI| FE[React 18 + Vite + Tailwind CSS]

    subgraph Frontend Client [Frontend Application - Port 5173]
        FE --> Dash[Dashboard Module - Persisted Telemetry]
        FE --> Arch[Architecture Designer - Decision Matrix]
        FE --> Sim[Traffic Simulation Engine - M/M/c Approximation]
        FE --> Scale[Auto-Scaling Engine - Target Tracking]
        FE --> Cost[Cost Optimizer - Configurable FinOps]
        FE --> Fail[Chaos Failure Simulator - RTO/RPO]
        FE --> Mig[Migration Advisor - AWS 6 Rs]
        FE --> Hist[Historical Audit Trail - SQLite CRUD]
    end

    FE -->|REST API Calls & Proxy| BE[FastAPI Backend Core - Port 8000]

    subgraph Backend Core [FastAPI Application Core]
        BE --> CORS[Secure Configured CORS & Logging]
        CORS --> Router[API Routers /api/*]

        Router --> SimEngine[Continuous Queuing & Saturation Engine]
        Router --> ScaleEngine[Bounded Auto-Scaling Engine: 1 to 50 Max]
        Router --> ArchEngine[Multi-Criteria Architecture Decision Matrix]
        Router --> CostEngine[Configurable FinOps Engine & Provider Protocol]
        Router --> ChaosEngine[Fault Injection & Recovery Simulator]
        Router --> MigEngine[AWS 6 Rs Assessment Engine & Scoring Breakdown]

        Router --> ORM[SQLAlchemy ORM 2.0]
    end

    ORM --> DB[(SQLite Database: cloudtwin.db)]
```

---

## 2. Audited Features & Capabilities

### 1. Unified Cloud Dashboard (Persisted Telemetry)
- **Real-Time KPIs**: Simulated Active Instances, CPU Utilization, Memory Utilization, Monthly Run Rate, Incoming Requests/sec (RPS), and Infrastructure Health Score.
- **Data Origin Indicator**: Explicitly badges telemetry as **Persisted Telemetry** (measured from real simulation runs in SQLite) or **Initial Baseline Seed**.
- **Dynamic Telemetry Charts**: Real-time Area and Line charts for CPU vs. 75% Auto-Scaling Threshold, RAM vs. 80% Buffer Ceiling, Traffic vs. P95 Queuing Latency, Cost Comparison by Tier, and Workload Resource Allocation.

### 2. Cloud Architecture Designer
- **Decision Engine**: Intake for application characteristics (daily users, peak concurrency, average RPS, budget, availability SLA from 99.9% to 99.99%, storage size, and latency sensitivity).
- **Comparative Analysis**: Evaluates **IaaS** (Virtual Machines), **PaaS** (Managed Containers), and **Serverless** (Event-Driven FaaS).
- **Service Mappings**: Side-by-side equivalent service stacks across **AWS**, **Microsoft Azure**, and **Google Cloud Platform**.

### 3. Mathematical Traffic Simulation Engine
- **Calibrated Workload Profiles**:
  - `low`: Low cluster utilization (~15-20% capacity, 0 dropped requests).
  - `normal`: Realistic daytime production cycle (~30-50% load).
  - `high`: Sustained peak workload (~70-90% load).
  - `spike`: Sudden flash crowd surge (240% factor, demonstrates queue saturation & dropped packets).
  - `custom`: User-configured parametric curve.
- **Cluster Capacity Visibility**: Displays aggregate cluster capacity (e.g. 165 RPS for 3 standard nodes) and current load percentage alongside telemetry.
- **Mathematical Consistency**: $C^1$ smooth and strictly monotonic CPU and latency functions; guaranteed non-negative recommended additional instances.

### 4. Intelligent Auto-Scaling Engine
- **Strict Hard Ceiling**: Permitted instances are strictly bounded within **[1, 50]**. No condition or spike factor can override the 50-instance ceiling. Tested with `current_instances=50` and `CPU=100%`.
- **Target Tracking & Step Scaling**: Evaluates 70% CPU target, 75% scale-up watermark, 80% RAM alert, and 30% scale-in threshold.
- **Side-by-Side Comparison**: Quantifies instance count, expected post-scaling CPU/RAM, aggregate RPS capacity, latency improvement, and monthly cost differences in both USD (\$) and INR (₹).

### 5. Multi-Cloud Cost Optimizer (Configurable FinOps)
- **Configurable Pricing Benchmarks**: Allows custom overrides for VM hourly rate, container hourly rate, invocation cost, storage cost, and network egress.
- **Provider Architecture**: Extensible provider protocol (`IllustrativePricingProvider` with extension hooks for live AWS, Azure, and GCP pricing APIs).
- **Unit Economics**: Calculates Cost per 1,000 requests and Cost per active user.
- **Multi-Currency Toggle**: Instant conversion between USD (\$) and INR (₹).
- **Downloadable Cost Report**: Exports structured JSON audit reports.

### 6. Chaos Engineering & Failure Simulator
- **Fault Scenarios**: Single Compute Node Crash, Availability Zone Outage, Flash Crowd Overload, Primary Database Failure, and Cross-AZ Network Latency.
- **Architectural Resilience Mechanics**: Demonstrates how Application Load Balancers, Multi-AZ Redundancy, and Circuit Breakers consistently modify RTO, RPO, and request drop rates.
- **Incident Timeline**: Second-by-second chronological incident response and recovery timeline.

### 7. Cloud Migration Advisor (AWS 6 Rs Framework)
- **Transparent Selection Criteria**: Evaluates all 6 strategies: **Rehost**, **Replatform**, **Refactor**, **Repurchase**, **Retire**, and **Retain**.
- **Readiness Scoring Breakdown**: Transparent point breakdown explaining how architecture style, code modifiability, team skills, database engine, and compliance contribute to the final 0–100 score.
- **5-Phase Migration Roadmap**: Structured roadmap from Discovery & Landing Zone to Cutover and FinOps governance.

### 8. Persisted SQLite Audit Trail
- Stores all historical simulations, architectural selections, scaling runs, cost models, and chaos events.
- Filterable history browser with JSON inspection modals and record deletion.

---

## 3. Mathematical Simulation Formulas

### 1. Aggregate System Capacity
$$C_{sys} = N_{instances} \times C_{inst\_rps}$$
*(Standard 2 vCPU 4GB RAM node: $C_{inst\_rps} = 55\text{ RPS}$)*

### 2. Server Load Ratio ($\rho$)
$$\rho(t) = \frac{R_{incoming}(t)}{C_{sys}}$$

### 3. Smooth Non-Linear CPU Saturation Curve ($C^1$ Continuous)
To avoid artificial jumps, CPU utilization is continuously differentiable and strictly monotonic:
$$CPU(\rho) = \begin{cases}
idle + 68.0\rho + 16.0\rho^2 & \text{if } \rho \le 1.0 \\
100.0 - \frac{4.0}{1.0 + 25.0(\rho - 1.0)} & \text{if } \rho > 1.0
\end{cases}$$
*(At $\rho = 1.0$, left limit = right limit = $96.0\%$; left derivative = right derivative = $100.0$)*

### 4. Heuristic Queuing & Saturation Latency Model
Approximates Pollaczek-Khinchine / M/M/c queuing with finite buffer queue ceiling:
$$L(\rho) = \begin{cases}
18.0 + \frac{10.0\rho}{1.0 - 0.92\rho} & \text{if } \rho \le 0.85 \\
57.0 + \frac{210.0(\rho - 0.85) + 850.0(\rho - 0.85)^2}{1.0 + 0.6(\rho - 0.85)} & \text{if } \rho > 0.85
\end{cases}$$
*(Ensures strictly monotonic response time degradation without piecewise drop)*

### 5. Dropped Requests Rate & Success Rate
Buffer overflow occurs when incoming traffic exceeds 95% aggregate cluster queue capacity:
$$\text{Dropped RPS} = \begin{cases}
0 & \text{if } \rho \le 0.95 \\
\min\left(R(t), \max\left(0, \lfloor R(t) - 0.95 C_{sys} \rfloor\right)\right) & \text{if } \rho > 0.95
\end{cases}$$

$$\text{Success Rate} = \max\left(0.0, \min\left(100.0, \frac{R(t) - \text{Dropped RPS}}{R(t)} \times 100\%\right)\right)$$

### 6. Recommended Additional Instances (Strictly Non-Negative)
$$\Delta N = \max\left(0, \lceil \frac{R_{peak}}{C_{inst\_rps}} \rceil - N_{instances}\right)$$

---

## 4. Simulation Limitations & Assumptions

1. **Simulated Telemetry**: All metrics reflect deterministic mathematical queuing models and finite buffer calculations rather than live physical server hardware.
2. **Pricing Disclaimers**: Costs are based on standard published cloud rate benchmarks ($0.096/hr for 2vCPU VMs, $0.038/hr for container slots, $0.20/million serverless calls) and represent illustrative estimations.
3. **Network Latency**: Simulated network delays assume intra-region AZ latency ($<2\text{ms}$) under normal conditions and transcontinental congestion during chaos scenarios.

---

## 5. Cloud Computing Syllabus Mapping (B.Tech Computer Science)

| Syllabus Unit / Topic | CloudTwin Module | Concepts Demonstrated |
|---|---|---|
| **Unit 1: Cloud Service Models** | Architecture Designer | IaaS, PaaS, and Serverless trade-offs, multi-cloud service equivalence (AWS, Azure, GCP). |
| **Unit 2: Virtualization & Capacity Planning** | Traffic Simulation | Resource saturation, M/M/c queuing latency hockey-stick curve, dropped connections. |
| **Unit 3: Auto-Scaling & Load Balancing** | Auto-Scaling Engine | Target tracking policies, step scaling, cool-down periods, cost deltas, and instance quotas. |
| **Unit 4: Cloud Economics & FinOps** | Cost Optimizer | Unit economics (cost/1K requests, cost/user), compute vs storage vs egress costs, USD/INR conversion. |
| **Unit 5: Fault Tolerance & Disaster Recovery** | Failure Simulator | Chaos engineering, RTO and RPO metrics, Multi-AZ failover, circuit breakers, N+1 vs 2N redundancy. |
| **Unit 6: Cloud Migration Strategies** | Migration Advisor | AWS 6 Rs framework (Rehost, Replatform, Refactor, Repurchase, Retire, Retain), cloud readiness scoring. |

---

## 6. Local Setup & Execution (Windows PowerShell)

### Prerequisites
- Python 3.13+ installed
- Node.js v20+ and npm installed

### Terminal 1: Backend (FastAPI + Uvicorn)
```powershell
cd c:\Users\acer\OneDrive\Documents\CloudTwin\backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- **Backend API**: `http://127.0.0.1:8000`
- **Swagger Documentation**: `http://127.0.0.1:8000/docs`

### Terminal 2: Frontend (React + Vite)
```powershell
cd c:\Users\acer\OneDrive\Documents\CloudTwin\frontend
cmd /c "npm install"
cmd /c "npm run dev"
```
- **Frontend Portal**: `http://localhost:5173`

---

## 7. Automated Testing & Verification

Run the comprehensive audit and regression test suite covering all 8 priorities:
```powershell
cd c:\Users\acer\OneDrive\Documents\CloudTwin\backend
python test_audit.py
```

### Test Coverage Highlights:
- Auto-scaling instance hard boundary: `current=50, CPU=100% -> recommended=50, action=maintain`.
- Simulation mathematical continuity: CPU and latency verified strictly monotonic for $\rho \in [0.0, 3.0]$.
- Strict API input validation: Rejection of invalid Enum/Literal inputs with HTTP 422.
- Dashboard telemetry: Verified retrieval of persisted simulation time series.
- Failure simulator resilience: Verifies Multi-AZ and Load Balancer outcomes on RTO and drop rates.
- Migration advisor: Selection of all 6 Rs (including Retire) and readiness breakdown points.
- SQLite database persistence: Verified CRUD (create, read, detail, delete).

To verify the frontend production bundle:
```powershell
cd c:\Users\acer\OneDrive\Documents\CloudTwin\frontend
cmd /c "npm run build"
```

---

## 8. Docker Deployment

Deploy using Docker Compose with named persistent volume and backend health check:
```bash
docker-compose up --build -d
```
- **Frontend Portal**: `http://localhost:5173`
- **Backend API**: `http://localhost:8000`
- **Swagger API**: `http://localhost:8000/docs`

---

## 9. Future Integration Roadmap

- [ ] **Live AWS Price List API Integration**: Dynamic real-time querying of Amazon Web Services On-Demand and Savings Plans rates.
- [ ] **Azure Retail Prices API Provider**: Integration with Microsoft Azure public rate card.
- [ ] **Google Cloud Billing Catalog Provider**: Live GCP SKU pricing integration.
- [ ] **Distributed Load Testing (k6 / Locust)**: Optional sidecar to run real HTTP traffic benchmarks against test clusters.

---

## 10. AWS Cloud Center and deployment status

For preparation outcomes, see [AWS_DEPLOYMENT_REPORT.md](AWS_DEPLOYMENT_REPORT.md) and [PROJECT_IMPLEMENTATION_REPORT.md](PROJECT_IMPLEMENTATION_REPORT.md).

The AWS Cloud Center reports runtime configuration and labels AWS identity, metrics, and DynamoDB connectivity as unverified unless actually checked. The current project has **not been deployed to AWS**. The current persistence implementation is still SQLAlchemy/SQLite; setting a DynamoDB table name does not switch the database adapter. No AWS resources have been created by this project work.

`amplify.yml` prepares the React/Vite frontend for Amplify monorepo builds. Configure `VITE_API_BASE_URL` to the deployed API's public `/api` URL in the Amplify app settings; the default `/api` path is for local Vite proxy development. Do not put secrets in Vite variables. Amplify hosting is not connected and no production API URL exists. The previous [AWS_PREFLIGHT_REPORT.md](AWS_PREFLIGHT_REPORT.md) is a dated snapshot that identified root as the CLI principal; the AWS CLI is unavailable in the current execution environment. Do not deploy with root. A fresh non-root read-only preflight and a specific approved resource/cost plan are required before provisioning.

Additional project documents:

- [PROJECT_AUDIT.md](PROJECT_AUDIT.md) — inspected baseline and gaps.
- [AWS_ARCHITECTURE.md](AWS_ARCHITECTURE.md) — proposed hosting design, not deployed.
- [DATABASE_MIGRATION.md](DATABASE_MIGRATION.md) — current SQLite state and DynamoDB prerequisites.
- [TEST_REPORT.md](TEST_REPORT.md) — verification results and limits.
