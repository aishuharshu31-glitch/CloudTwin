"""Cloud Architecture Designer and Recommender.

Evaluates application workload requirements and generates a multi-dimensional
comparison across IaaS, PaaS, and Serverless cloud paradigms.
"""
from typing import Dict, Any, List
from ..models.schemas import ArchitectureRequest, ArchitectureResponse, ArchitectureDetail


INR_PER_USD = 86.5


def recommend_architecture(req: ArchitectureRequest) -> ArchitectureResponse:
    """Evaluates parameters and generates an architectural trade-off analysis."""
    # Determine sizing estimates based on RPS and concurrency
    needed_rps = max(req.avg_rps, req.peak_concurrency * 0.15)

    # Instance/container sizing estimates
    if needed_rps < 80:
        iaas_instances = 2
        iaas_instance_type = "t3.medium (2 vCPU, 4GB RAM)"
        iaas_base_cost = 78.0
        paas_units = "2 Containers (1 vCPU, 2GB RAM)"
        paas_base_cost = 95.0
    elif needed_rps < 400:
        iaas_instances = 4
        iaas_instance_type = "c6i.large (2 vCPU, 4GB RAM)"
        iaas_base_cost = 240.0
        paas_units = "4 Managed Containers (2 vCPU, 4GB RAM)"
        paas_base_cost = 310.0
    else:
        iaas_instances = max(6, int(needed_rps / 70))
        iaas_instance_type = "c6i.xlarge (4 vCPU, 8GB RAM)"
        iaas_base_cost = iaas_instances * 125.0
        paas_units = f"{iaas_instances} Auto-Scaling Enterprise Containers"
        paas_base_cost = iaas_instances * 155.0

    # Storage costs
    storage_cost = req.storage_gb * 0.10

    # Serverless estimation:
    # Monthly requests = avg_rps * 86400 * 30
    monthly_reqs = req.avg_rps * 86400 * 30
    # Lambda execution: $0.20 per 1M reqs + GB-sec ($0.0000166667 per GB-s)
    # Assume 256MB memory, 180ms execution
    gb_seconds = (monthly_reqs * 0.18 * 0.25)
    serverless_compute = (monthly_reqs / 1_000_000 * 0.20) + (gb_seconds * 0.0000166667)
    # API Gateway: $1.00 per 1M HTTP calls
    serverless_gateway = (monthly_reqs / 1_000_000) * 1.00
    serverless_db = 25.0 + (req.storage_gb * 0.25)
    serverless_total_cost = round(serverless_compute + serverless_gateway + serverless_db, 2)

    iaas_total_cost = round(iaas_base_cost + storage_cost + 45.0, 2)  # + Load Balancer
    paas_total_cost = round(paas_base_cost + storage_cost + 35.0, 2)  # + Managed DB

    # Fit scoring algorithm
    iaas_score = 70
    paas_score = 75
    serverless_score = 70

    # Rules evaluation
    if req.app_type in ["batch_processing", "ml_inference"]:
        if req.latency_sensitivity == "high" or needed_rps > 1000:
            iaas_score += 20
        else:
            paas_score += 10
    elif req.app_type == "web_api":
        if needed_rps < 250:
            serverless_score += 25
            paas_score += 15
        else:
            paas_score += 20
            iaas_score += 10
    elif req.app_type == "microservices":
        paas_score += 25
        serverless_score += 15

    # Budget weighting
    if iaas_total_cost > req.monthly_budget_usd:
        iaas_score -= 25
    if paas_total_cost > req.monthly_budget_usd:
        paas_score -= 25
    if serverless_total_cost > req.monthly_budget_usd:
        serverless_score -= 25

    # Latency sensitivity
    if req.latency_sensitivity == "high":
        # Serverless cold starts penalty
        serverless_score -= 15
        iaas_score += 15

    # Determine recommended model
    scores = {"IaaS": iaas_score, "PaaS": paas_score, "Serverless": serverless_score}
    recommended = max(scores, key=scores.get)

    if recommended == "Serverless":
        reason = (
            f"Given the average workload of {req.avg_rps} RPS and budget constraints (${req.monthly_budget_usd}), "
            "Serverless provides the most cost-effective pay-per-use model with zero idle capacity waste, "
            "automatic high-availability scaling, and minimal operational maintenance overhead."
        )
    elif recommended == "PaaS":
        reason = (
            f"For {req.app_name} with {req.peak_concurrency} peak concurrent users and microservice/API patterns, "
            "PaaS delivers the optimal balance of managed container orchestration, rapid CI/CD deployment, "
            "and built-in multi-AZ fault tolerance without the burden of OS kernel patch management."
        )
    else:
        reason = (
            f"The high throughput demand ({req.avg_rps} RPS), strict latency requirements, and custom compute constraints "
            "make IaaS the superior architecture, granting full operating system tuning, kernel-level optimizations, "
            "and predictable reserved instance pricing."
        )

    options: Dict[str, ArchitectureDetail] = {
        "IaaS": ArchitectureDetail(
            model="IaaS (Infrastructure as a Service)",
            tier_name=f"{iaas_instances}x Virtual Machines with Application Load Balancer",
            compute_specs=f"{iaas_instances} nodes ({iaas_instance_type})",
            memory_specs=f"{iaas_instances * 4} GB Aggregate RAM",
            storage_specs=f"{req.storage_gb} GB General Purpose NVMe SSD (gp3)",
            scalability_score=7,
            maintenance_overhead="High (OS patching, kernel security, manual AMI updates)",
            estimated_monthly_cost_usd=iaas_total_cost,
            estimated_monthly_cost_inr=round(iaas_total_cost * INR_PER_USD, 2),
            advantages=[
                "Complete root-level control over OS, kernel parameters, and runtime environments.",
                "High predictability for consistent sustained workloads with Reserved Instances or Savings Plans.",
                "Zero cold starts; optimal network socket reuse and low latency tail performance.",
                "Ability to run custom background daemons, stateful sockets, and legacy libraries.",
            ],
            disadvantages=[
                "High operational overhead for patching, OS hardening, backup schedules, and AMI rotation.",
                "Slower scaling response time (minutes to spin up new VM instances versus seconds for containers).",
                "Charges for idle capacity even when traffic dips to near-zero.",
            ],
            fit_score=min(98, max(45, iaas_score)),
        ),
        "PaaS": ArchitectureDetail(
            model="PaaS (Platform as a Service)",
            tier_name=paas_units,
            compute_specs=f"Managed Container Cluster ({paas_units})",
            memory_specs="Dynamic Elastic RAM Pool (4GB - 32GB)",
            storage_specs=f"{req.storage_gb} GB Managed Persistent Volume & Object Storage",
            scalability_score=9,
            maintenance_overhead="Low (Fully managed OS runtime, automatic TLS and rolling updates)",
            estimated_monthly_cost_usd=paas_total_cost,
            estimated_monthly_cost_inr=round(paas_total_cost * INR_PER_USD, 2),
            advantages=[
                "Zero OS management: cloud provider automatically patches underlying Linux kernels and hypervisors.",
                "Fast container horizontal scaling within 10-30 seconds based on CPU and request queue depth.",
                "Integrated CI/CD pipelines, automated blue-green deployments, and canary health checks.",
                "Native multi-AZ high availability without manual clustering setup.",
            ],
            disadvantages=[
                "Vendor platform constraints on supported programming runtimes and specific binary libraries.",
                "Slight premium on hourly compute costs compared to raw unmanaged virtual machines.",
                "Less flexibility for custom kernel-level network socket and file system tweaks.",
            ],
            fit_score=min(98, max(45, paas_score)),
        ),
        "Serverless": ArchitectureDetail(
            model="Serverless (Function-as-a-Service)",
            tier_name="Event-Driven Micro-Functions + API Gateway",
            compute_specs="Event-triggered ephemeral execution (128MB - 2048MB per request)",
            memory_specs="Dynamic on-demand memory allocation per invocation",
            storage_specs=f"{req.storage_gb} GB Serverless Distributed Document / Object Store",
            scalability_score=10,
            maintenance_overhead="Zero (No servers or containers to patch or maintain)",
            estimated_monthly_cost_usd=serverless_total_cost,
            estimated_monthly_cost_inr=round(serverless_total_cost * INR_PER_USD, 2),
            advantages=[
                "True scale-to-zero economics: zero cost incurred when there is no incoming traffic.",
                "Automatic, instantaneous scaling to tens of thousands of concurrent executions in milliseconds.",
                "Built-in fault tolerance distributed across multiple availability zones.",
                "Minimal DevOps burden; development teams focus exclusively on application business logic.",
            ],
            disadvantages=[
                "Cold start latency (50ms - 500ms) on new function container initialization.",
                "Execution time limits (e.g., 15 minutes max per invocation on AWS Lambda).",
                "Can become significantly more expensive than IaaS/PaaS at ultra-high sustained 24/7 throughput.",
                "Vendor lock-in with proprietary cloud triggers, SDKs, and event buses.",
            ],
            fit_score=min(98, max(45, serverless_score)),
        ),
    }

    comparison_table = [
        {
            "dimension": "Cost Model",
            "iaas": "Fixed hourly provisioned (pay even if idle)",
            "paas": "Provisioned container hours with auto-stop",
            "serverless": "Strict pay-per-invocation & duration (100ms)",
        },
        {
            "dimension": "Scaling Speed",
            "iaas": "Slow (2-5 minutes per VM boot)",
            "paas": "Fast (15-45 seconds per container)",
            "serverless": "Near-Instantaneous (< 100ms)",
        },
        {
            "dimension": "High Availability",
            "iaas": "Requires manual Auto Scaling Group & ALB across AZs",
            "paas": "Built-in managed multi-AZ deployment",
            "serverless": "Native multi-AZ fault tolerance out of the box",
        },
        {
            "dimension": "Operational Overhead",
            "iaas": "High (Security patches, AMI baking, OS upgrades)",
            "paas": "Low (Vendor manages host OS and orchestration)",
            "serverless": "None (No infrastructure management whatsoever)",
        },
        {
            "dimension": "Cold Start Latency",
            "iaas": "Zero (Processes remain hot in memory)",
            "paas": "Minimal (Pre-warmed container standby)",
            "serverless": "Occasional (50-400ms on dormant routes)",
        },
        {
            "dimension": "Max Workload Duration",
            "iaas": "Infinite (Runs persistent 24/7 daemons)",
            "paas": "Infinite (Long-running HTTP and gRPC services)",
            "serverless": "Limited (15 minutes maximum runtime timeout)",
        },
    ]

    cloud_services_mapping = {
        "AWS": {
            "IaaS": "Amazon EC2 + EBS + Application Load Balancer",
            "PaaS": "AWS App Runner / Elastic Beanstalk + Amazon RDS",
            "Serverless": "AWS Lambda + API Gateway + DynamoDB + S3",
        },
        "Azure": {
            "IaaS": "Azure Virtual Machines + Managed Disks + Load Balancer",
            "PaaS": "Azure App Service / Container Apps + Azure SQL",
            "Serverless": "Azure Functions + Azure API Management + Cosmos DB",
        },
        "GCP": {
            "IaaS": "Google Compute Engine + Persistent Disk + Cloud LB",
            "PaaS": "Google Cloud Run / App Engine + Cloud SQL",
            "Serverless": "Google Cloud Functions + API Gateway + Firestore",
        },
    }

    return ArchitectureResponse(
        app_name=req.app_name,
        recommended_architecture=recommended,
        recommendation_reason=reason,
        options=options,
        comparison_table=comparison_table,
        cloud_services_mapping=cloud_services_mapping,
    )
