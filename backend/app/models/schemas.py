"""Pydantic schemas for request validation and response serialization.

Enforces strict Literal validation, configurable parameters, and comprehensive telemetry.
"""
from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field


# ==================== Type Literals for Strict Validation ====================

TrafficProfile = Literal["low", "normal", "high", "spike", "custom"]
InstanceType = Literal["standard_2vcpu_4gb", "compute_4vcpu_8gb", "memory_2vcpu_16gb"]
TrafficTrend = Literal["increasing", "stable", "decreasing", "sudden_spike"]
FailureScenario = Literal["single_node_crash", "multi_node_crash", "traffic_overload", "db_unavailability", "network_latency"]
AppType = Literal["web_api", "microservices", "batch_processing", "ecommerce", "ml_inference"]
AvailabilitySLA = Literal["99.9", "99.95", "99.99"]
LatencySensitivity = Literal["low", "medium", "high"]
MigrationHosting = Literal["on_premises_vm", "bare_metal", "co_location", "basic_vps"]
ArchitectureStyle = Literal["monolithic", "multi_tier", "loosely_coupled", "microservices"]
DatabaseType = Literal["oracle_or_sql_server", "postgres_mysql", "nosql", "flat_files"]
CodeModifiability = Literal["easy", "moderate", "difficult", "no_source_code"]
ScalabilityUrgency = Literal["low", "moderate", "high", "extreme"]
ComplianceRequirement = Literal["standard", "strict_hipaa_pci", "government"]
TeamCloudSkills = Literal["beginner", "intermediate", "advanced"]
SystemHealthState = Literal["healthy", "degraded", "critical", "optimal"]


# ==================== Dashboard Schemas ====================

class DashboardKPIs(BaseModel):
    active_instances: int
    cpu_utilization: float
    memory_utilization: float
    estimated_monthly_cost_usd: float
    estimated_monthly_cost_inr: float
    incoming_rps: float
    health_score: float
    simulation_status: str
    active_alert_count: int
    data_source: str = "persisted_simulation"  # "persisted_simulation" or "sample_baseline"


class DashboardAlert(BaseModel):
    id: str
    level: Literal["info", "warning", "critical"]
    title: str
    message: str
    timestamp: str
    component: str


class DashboardResponse(BaseModel):
    kpis: DashboardKPIs
    cpu_history: List[Dict[str, Any]]
    memory_history: List[Dict[str, Any]]
    traffic_history: List[Dict[str, Any]]
    cost_comparison: List[Dict[str, Any]]
    resource_allocation: List[Dict[str, Any]]
    system_alerts: List[DashboardAlert]
    recommendations: List[Dict[str, Any]]
    recent_simulations: List[Dict[str, Any]]


# ==================== Simulation Schemas ====================

class SimulationRequest(BaseModel):
    profile: TrafficProfile = Field(default="normal", description="Traffic workload pattern")
    virtual_users: int = Field(default=80, ge=1, le=50000, description="Concurrent simulated virtual users")
    request_rate: float = Field(default=1.0, ge=0.1, le=50.0, description="Requests per second generated per user")
    duration_seconds: int = Field(default=30, ge=10, le=120, description="Simulation duration in seconds")
    server_instances: int = Field(default=3, ge=1, le=50, description="Number of compute instances in cluster (1-50)")
    instance_type: InstanceType = Field(default="standard_2vcpu_4gb", description="Compute instance hardware tier")
    save_to_history: bool = Field(default=True, description="Persist simulation run to SQLite database")


class TimeSeriesPoint(BaseModel):
    timestamp: int
    incoming_rps: float
    cpu_utilization: float
    memory_utilization: float
    response_time_ms: float
    server_load_pct: float
    success_rate_pct: float
    active_connections: int
    dropped_requests_sec: int


class SimulationSummary(BaseModel):
    total_requests: int
    peak_rps: float
    avg_rps: float
    avg_cpu_pct: float
    peak_cpu_pct: float
    avg_memory_pct: float
    avg_latency_ms: float
    p95_latency_ms: float
    overall_success_rate: float
    total_dropped_requests: int
    is_saturated: bool
    bottleneck_identified: str
    recommended_action: str
    aggregate_capacity_rps: float
    avg_load_pct: float


class SimulationResponse(BaseModel):
    id: Optional[int] = None
    config: SimulationRequest
    summary: SimulationSummary
    time_series: List[TimeSeriesPoint]
    assumptions: List[str]


# ==================== Architecture Schemas ====================

class ArchitectureRequest(BaseModel):
    app_name: str = Field(default="FinTech Payment Gateway", min_length=2, max_length=120)
    app_type: AppType = Field(default="web_api", description="Application architecture classification")
    daily_users: int = Field(default=50000, ge=100)
    peak_concurrency: int = Field(default=2500, ge=10)
    avg_rps: float = Field(default=150.0, ge=1.0)
    monthly_budget_usd: float = Field(default=1200.0, ge=50.0)
    availability_sla: AvailabilitySLA = Field(default="99.95", description="Availability SLA tier")
    storage_gb: int = Field(default=500, ge=10)
    latency_sensitivity: LatencySensitivity = Field(default="medium", description="Latency sensitivity classification")


class ArchitectureDetail(BaseModel):
    model: str  # IaaS, PaaS, Serverless
    tier_name: str
    compute_specs: str
    memory_specs: str
    storage_specs: str
    scalability_score: int  # 1-10
    maintenance_overhead: str  # High, Medium, Low
    estimated_monthly_cost_usd: float
    estimated_monthly_cost_inr: float
    advantages: List[str]
    disadvantages: List[str]
    fit_score: int  # 0-100


class ArchitectureResponse(BaseModel):
    app_name: str
    recommended_architecture: str
    recommendation_reason: str
    options: Dict[str, ArchitectureDetail]
    comparison_table: List[Dict[str, Any]]
    cloud_services_mapping: Dict[str, Dict[str, str]]


# ==================== Auto-Scaling Schemas ====================

class ScalingRequest(BaseModel):
    current_instances: int = Field(default=2, ge=1, le=50, description="Current provisioned instances (1 to 50)")
    current_cpu_utilization: float = Field(default=82.0, ge=0.0, le=100.0, description="Current average cluster CPU %")
    current_memory_utilization: float = Field(default=78.0, ge=0.0, le=100.0, description="Current average cluster RAM %")
    target_cpu_threshold: float = Field(default=70.0, ge=40.0, le=85.0, description="Target tracking setpoint (40-85%)")
    traffic_trend: TrafficTrend = Field(default="increasing", description="Directional workload trend")
    instance_hourly_cost_usd: float = Field(default=0.096, ge=0.01, description="Hourly rate per instance in USD")


class ScalingResponse(BaseModel):
    current_instances: int
    recommended_instances: int  # STRICT: Must never exceed 50
    action: Literal["scale_up", "scale_down", "maintain"]
    reason: str
    added_or_removed_instances: int
    additional_capacity_rps: float
    current_monthly_cost_usd: float
    recommended_monthly_cost_usd: float
    monthly_cost_diff_usd: float
    monthly_cost_diff_inr: float
    expected_cpu_after_scaling: float
    expected_memory_after_scaling: float
    expected_latency_improvement_ms: float
    comparison: Dict[str, Any]


# ==================== Cost Optimizer Schemas ====================

class CostRequest(BaseModel):
    monthly_requests: float = Field(default=5000000, gt=0, description="Total expected monthly incoming requests")
    avg_execution_ms: int = Field(default=150, ge=10, le=5000, description="Average request processing duration in ms")
    allocated_memory_mb: int = Field(default=1024, ge=128, le=32768, description="Memory per execution container/VM in MB")
    storage_gb: int = Field(default=250, ge=0, description="Attached persistent disk storage in GB")
    data_transfer_gb: int = Field(default=500, ge=0, description="Monthly network outbound egress in GB")
    active_users: int = Field(default=25000, gt=0, description="Monthly active user count for unit economics")
    inr_exchange_rate: float = Field(default=86.5, gt=0, description="USD to INR currency conversion exchange rate")
    # Configurable unit cost assumptions (Allows custom FinOps modelling)
    custom_iaas_vm_hourly: Optional[float] = Field(default=None, ge=0.001, description="Optional override: VM hourly rate ($)")
    custom_paas_container_hourly: Optional[float] = Field(default=None, ge=0.001, description="Optional override: Container hourly rate ($)")
    custom_serverless_per_million: Optional[float] = Field(default=None, ge=0.01, description="Optional override: Function invocation cost per 1M ($)")
    custom_storage_per_gb: Optional[float] = Field(default=None, ge=0.001, description="Optional override: Storage cost per GB-mo ($)")
    custom_egress_per_gb: Optional[float] = Field(default=None, ge=0.001, description="Optional override: Egress cost per GB ($)")


class CostBreakdownItem(BaseModel):
    category: str
    iaas_cost: float
    paas_cost: float
    serverless_cost: float


class CostResponse(BaseModel):
    iaas_total_usd: float
    paas_total_usd: float
    serverless_total_usd: float
    iaas_total_inr: float
    paas_total_inr: float
    serverless_total_inr: float
    most_economical: Literal["IaaS", "PaaS", "Serverless"]
    potential_savings_usd: float
    potential_savings_inr: float
    cost_per_1000_requests_usd: Dict[str, float]
    cost_per_active_user_usd: Dict[str, float]
    breakdown: List[CostBreakdownItem]
    pricing_assumptions: Dict[str, Any]
    recommendation_summary: str
    pricing_provider: str = "Illustrative Configurable FinOps Engine"


# ==================== Failure Simulator Schemas ====================

class FailureRequest(BaseModel):
    scenario: FailureScenario = Field(default="single_node_crash", description="Chaos scenario fault type")
    total_instances: int = Field(default=4, ge=2, le=30, description="Total active instances in cluster")
    has_load_balancer: bool = Field(default=True, description="Whether Application Load Balancer is active")
    has_redundancy_az: bool = Field(default=True, description="Whether cluster is deployed across multiple AZs")
    has_circuit_breaker: bool = Field(default=True, description="Whether circuit breakers are enabled on microservices")


class FailureResponse(BaseModel):
    scenario_name: str
    event_description: str
    failed_instances: int
    surviving_instances: int
    impact_level: Literal["Low (Graceful Degraded State)", "Moderate (Direct Traffic Blackhole)", "Moderate (High Load on Secondary AZ)", "Moderate (Rate Limited & Graceful Shedding)", "Moderate (Transient Read-Only Mode During Failover)", "Moderate (High P99 Tail Latency)", "Severe (Connection Timeouts & 504 Gateway Exhaustion)", "Catastrophic (Total Service Blackout)", "Catastrophic (Data Write Blackout)"]
    estimated_rto_seconds: int
    estimated_rpo_minutes: int
    failed_requests_estimate_pct: float
    surviving_node_cpu_surge_pct: float
    mitigation_steps: List[str]
    timeline_steps: List[Dict[str, Any]]
    cloud_concepts: Dict[str, str]


# ==================== Migration Advisor Schemas ====================

class MigrationRequest(BaseModel):
    app_name: str = Field(default="Legacy ERP Portal", min_length=2, max_length=120)
    current_hosting: MigrationHosting = Field(default="on_premises_vm", description="Current hosting environment")
    architecture_style: ArchitectureStyle = Field(default="monolithic", description="Application architecture coupling")
    database_type: DatabaseType = Field(default="oracle_or_sql_server", description="Relational or document database engine")
    code_modifiability: CodeModifiability = Field(default="moderate", description="Ease of modifying codebase")
    scalability_urgency: ScalabilityUrgency = Field(default="high", description="Urgency for elasticity and scaling")
    compliance_requirements: ComplianceRequirement = Field(default="standard", description="Regulatory compliance tier")
    team_cloud_skills: TeamCloudSkills = Field(default="intermediate", description="Engineering team cloud maturity")


class MigrationResponse(BaseModel):
    app_name: str
    recommended_strategy: Literal["Rehost", "Replatform", "Refactor", "Repurchase", "Retire", "Retain"]
    strategy_description: str
    cloud_readiness_score: int  # 0 to 100
    readiness_breakdown: Dict[str, int]
    recommended_cloud_model: str  # IaaS, PaaS, Serverless, SaaS, Hybrid
    business_case: str
    pros: List[str]
    risks_and_challenges: List[str]
    estimated_timeline_weeks: int
    migration_phases: List[Dict[str, Any]]
    six_r_comparison: List[Dict[str, Any]]


# ==================== History Schemas ====================

class HistoryItemSummary(BaseModel):
    id: int
    module: str
    title: str
    metric_label: str
    metric_value: str
    secondary_metric: str
    status: str
    created_at: str
