"""Cloud Migration Advisor Engine.

Evaluates legacy architectures using AWS 6 Rs Migration Framework
(Rehost, Replatform, Refactor, Repurchase, Retire, Retain).
"""
from typing import List, Dict, Any
from ..models.schemas import MigrationRequest, MigrationResponse


def analyze_migration(req: MigrationRequest) -> MigrationResponse:
    """Evaluates migration readiness and recommends a tailored cloud adoption roadmap.

    Provides transparent scoring breakdown and clear selection logic for all 6 Rs.
    """
    # Readiness scoring calculation
    base_score = 50
    breakdown: Dict[str, int] = {"baseline": base_score}

    # 1. Architecture style impact
    arch_points = {
        "microservices": 25,
        "loosely_coupled": 15,
        "multi_tier": 5,
        "monolithic": -10,
    }.get(req.architecture_style, 0)
    breakdown["architecture_style"] = arch_points

    # 2. Code modifiability impact
    code_points = {
        "easy": 20,
        "moderate": 10,
        "difficult": -5,
        "no_source_code": -25,
    }.get(req.code_modifiability, 0)
    breakdown["code_modifiability"] = code_points

    # 3. Team cloud skills impact
    skills_points = {
        "advanced": 15,
        "intermediate": 5,
        "beginner": -10,
    }.get(req.team_cloud_skills, 0)
    breakdown["team_cloud_skills"] = skills_points

    # 4. Database factor
    db_points = {
        "postgres_mysql": 10,
        "nosql": 10,
        "oracle_or_sql_server": -5,
        "flat_files": -15,
    }.get(req.database_type, 0)
    breakdown["database_engine"] = db_points

    # 5. Regulatory compliance
    comp_points = {
        "standard": 5,
        "strict_hipaa_pci": -5,
        "government": -15,
    }.get(req.compliance_requirements, 0)
    breakdown["compliance_requirements"] = comp_points

    total_score = base_score + arch_points + code_points + skills_points + db_points + comp_points
    cloud_readiness_score = max(15, min(98, total_score))

    # Evaluate 6 Rs strategy with clear decision criteria
    # Criteria 1: Retire
    # Legacy workload with no source code, low scalability urgency, and standard compliance
    if req.scalability_urgency == "low" and req.code_modifiability == "no_source_code":
        strategy = "Retire"
        model = "Decommission"
        description = (
            "Because this workload has low scalability urgency and no active source code support, "
            "it represents an obsolete or redundant legacy component. Retiring (decommissioning) this application "
            "eliminates on-premises maintenance contracts and immediately frees up infrastructure budget."
        )
        timeline_weeks = 4

    # Criteria 2: Retain
    # Workload with strict compliance constraints and low cloud maturity
    elif req.compliance_requirements == "government" and req.team_cloud_skills == "beginner":
        strategy = "Retain"
        model = "Hybrid On-Premises"
        description = (
            "Given strict government regulatory constraints and early-stage team cloud maturity, "
            "retaining this workload on-premises while developing cloud skills on non-regulated systems "
            "is the safest enterprise risk posture."
        )
        timeline_weeks = 0

    # Criteria 3: Repurchase (Drop and Shop)
    # No source code, but high business urgency
    elif req.code_modifiability == "no_source_code":
        strategy = "Repurchase"
        model = "SaaS (Software-as-a-Service)"
        description = (
            "Proprietary source code is unavailable, preventing code modifications. "
            "The recommended path is Repurchase (Drop and Shop), replacing this legacy package with a modern cloud-native SaaS solution."
        )
        timeline_weeks = 8

    # Criteria 4: Refactor / Re-architect
    # Modern microservices or clean code with high urgency and strong cloud skills
    elif (req.architecture_style in ["microservices", "loosely_coupled"] and req.code_modifiability in ["easy", "moderate"]) or (req.team_cloud_skills == "advanced" and req.code_modifiability == "easy"):
        strategy = "Refactor"
        model = "Cloud-Native / Serverless"
        description = (
            "Refactoring (re-architecting) to cloud-native containers and serverless microservices "
            "unlocks extreme elastic scalability, multi-region high availability, and the highest long-term agility."
        )
        timeline_weeks = 16

    # Criteria 5: Replatform (Lift-Tinker-Shift)
    # Monolith with moderate modifiability or multi-tier wanting managed DB
    elif req.code_modifiability in ["easy", "moderate"]:
        strategy = "Replatform"
        model = "PaaS (Managed Containers & Managed RDS)"
        description = (
            "Replatforming (Lift-Tinker-Shift) containerizes the application and shifts database administration to managed cloud services "
            "(e.g., AWS RDS / Azure SQL), delivering immediate scalability without a full codebase rewrite."
        )
        timeline_weeks = 10

    # Criteria 6: Rehost (Lift and Shift)
    # Difficult code modifiability or fast cutover needed with minimal change
    else:
        strategy = "Rehost"
        model = "IaaS (Virtual Machines)"
        description = (
            "Rehost (Lift and Shift) migrates physical or virtual machine images directly into cloud IaaS "
            "using automated migration tools (AWS Application Migration Service). Delivers the fastest time-to-cloud with zero code modifications."
        )
        timeline_weeks = 6

    # Pros and Risks mapping for all 6 strategies
    pros_map = {
        "Rehost": [
            "Fastest time-to-cloud with minimal business disruption.",
            "Zero code modification required; lowest upfront development investment.",
            "Preserves existing operating system configurations and binary dependencies.",
        ],
        "Replatform": [
            "Offloads database patching, backups, and replication to cloud-managed DB engines.",
            "Enables container orchestration, automated blue-green deployments, and rolling health checks.",
            "Balanced cost-to-benefit ratio with tangible operational improvements.",
        ],
        "Refactor": [
            "Maximum cost efficiency with fine-grained auto-scaling and zero idle infrastructure cost.",
            "Extreme developer velocity, rapid CI/CD deployments, and modular failure domains.",
            "Built-in multi-region fault tolerance and native observability.",
        ],
        "Repurchase": [
            "Transfers 100% of underlying infrastructure and software maintenance to a trusted SaaS vendor.",
            "Continuous automated feature updates and standard enterprise SLA guarantees.",
        ],
        "Retain": [
            "Zero cloud migration risk, zero data egress charges, and no regulatory compliance friction.",
            "Permits existing on-premises capital asset depreciation cycle to complete naturally.",
        ],
        "Retire": [
            "Immediate and permanent reduction in data center power, cooling, licensing, and compute costs.",
            "Simplifies enterprise IT portfolio and removes legacy vulnerability vectors.",
        ],
    }

    risks_map = {
        "Rehost": [
            "Imports legacy technical debt, oversized VM footprints, and manual patching into the cloud.",
            "Misses out on managed cloud services and elastic serverless cost reductions.",
        ],
        "Replatform": [
            "Requires container packaging testing and validating database driver compatibility.",
            "Potential middleware version mismatches on managed platform tiers.",
        ],
        "Refactor": [
            "Longest implementation horizon and highest upfront software engineering investment.",
            "Requires deep cloud-native architectural skills and comprehensive integration testing.",
        ],
        "Repurchase": [
            "Data migration schema transformation complexity and vendor lock-in with proprietary SaaS APIs.",
            "Requires organizational change management and end-user workflow retraining.",
        ],
        "Retain": [
            "Missed opportunities for business agility, elastic scaling, and digital transformation.",
            "Aging hardware carries increasing risk of out-of-warranty hardware component failures.",
        ],
        "Retire": [
            "Requires comprehensive data archiving and audit compliance verification before final decommission.",
            "Ensuring no undocumented external systems rely on sunset API endpoints.",
        ],
    }

    phases = [
        {
            "phase": "Phase 1: Discovery & Dependency Mapping",
            "duration": "Weeks 1-2",
            "activities": [
                "Map network topology, inter-service calls, and storage volume sizes.",
                "Review IAM security posture, compliance boundary, and landing zone requirements.",
                "Calculate 3-year Total Cost of Ownership (TCO) vs on-premises hardware costs.",
            ],
            "deliverable": "Discovery Assessment & Dependency Matrix",
        },
        {
            "phase": "Phase 2: Landing Zone & Cloud Foundation",
            "duration": "Weeks 3-4",
            "activities": [
                "Deploy Infrastructure-as-Code Landing Zone (Terraform / CloudFormation).",
                "Configure VPC subnets, transit gateways, security groups, and encryption keys.",
                "Establish hybrid connectivity via IPSec VPN or AWS Direct Connect.",
            ],
            "deliverable": "Production-Ready Secure Cloud Landing Zone",
        },
        {
            "phase": "Phase 3: Pilot Migration & Validation",
            "duration": f"Weeks 5-{max(6, timeline_weeks - 2)}",
            "activities": [
                f"Execute pilot {strategy} migration in staging/sandbox VPC.",
                "Perform load testing, latency benchmarking, and automated regression tests.",
                "Configure centralized observability (CloudWatch / Prometheus / Datadog).",
            ],
            "deliverable": "Validated Staging Deployment with Benchmarks",
        },
        {
            "phase": "Phase 4: Production Cutover & Data Sync",
            "duration": f"Week {max(1, timeline_weeks)}",
            "activities": [
                "Perform continuous database synchronization via AWS DMS / GoldenGate.",
                "Execute low-traffic maintenance cutover window with DNS CNAME switch.",
                "Verify end-to-end user transactions and monitor error rate alarms.",
            ],
            "deliverable": "Production Workload Live in Cloud",
        },
        {
            "phase": "Phase 5: FinOps Optimization & Governance",
            "duration": "Post Cutover",
            "activities": [
                "Review rightsizing telemetry to eliminate over-provisioned CPU and RAM.",
                "Purchase Compute Savings Plans or Reserved Instances for predictable baseline.",
                "Implement automated snapshot lifecycle policies and tagging governance.",
            ],
            "deliverable": "Optimized Cloud Operating Model",
        },
    ]

    six_r_comparison = [
        {"strategy": "Rehost", "effort": "Low", "speed": "Very Fast", "cost_savings": "Moderate", "cloud_native_score": "2/10", "recommended": strategy == "Rehost"},
        {"strategy": "Replatform", "effort": "Medium", "speed": "Fast", "cost_savings": "High", "cloud_native_score": "6/10", "recommended": strategy == "Replatform"},
        {"strategy": "Refactor", "effort": "High", "speed": "Slow", "cost_savings": "Very High", "cloud_native_score": "10/10", "recommended": strategy == "Refactor"},
        {"strategy": "Repurchase", "effort": "Medium", "speed": "Fast", "cost_savings": "Variable", "cloud_native_score": "8/10", "recommended": strategy == "Repurchase"},
        {"strategy": "Retain", "effort": "None", "speed": "Immediate", "cost_savings": "None", "cloud_native_score": "0/10", "recommended": strategy == "Retain"},
        {"strategy": "Retire", "effort": "Low", "speed": "Fast", "cost_savings": "Maximum", "cloud_native_score": "N/A", "recommended": strategy == "Retire"},
    ]

    return MigrationResponse(
        app_name=req.app_name,
        recommended_strategy=strategy,
        strategy_description=description,
        cloud_readiness_score=cloud_readiness_score,
        readiness_breakdown=breakdown,
        recommended_cloud_model=model,
        business_case=f"Migrating {req.app_name} via {strategy} balances operational risk against cloud scalability, delivering an anticipated 35-45% infrastructure agility boost.",
        pros=pros_map.get(strategy, []),
        risks_and_challenges=risks_map.get(strategy, []),
        estimated_timeline_weeks=timeline_weeks,
        migration_phases=phases,
        six_r_comparison=six_r_comparison,
    )
