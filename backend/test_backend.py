"""Backend verification and automated testing script."""
import sys
import os

# Add backend directory to sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database.connection import init_db, SessionLocal
from app.services.sample_data import seed_sample_data_if_empty
from app.services.simulation_engine import calculate_simulation
from app.services.autoscaling_engine import evaluate_autoscaling
from app.services.architecture_recommender import recommend_architecture
from app.services.cost_optimizer import estimate_cloud_cost
from app.services.failure_simulator import simulate_failure
from app.services.migration_advisor import analyze_migration
from app.models.schemas import (
    SimulationRequest,
    ScalingRequest,
    ArchitectureRequest,
    CostRequest,
    FailureRequest,
    MigrationRequest,
)


def run_tests():
    print("=== Testing Database Initialization & Seeding ===")
    init_db()
    db = SessionLocal()
    seed_sample_data_if_empty(db)
    db.close()
    print("Database initialized and sample data seeded successfully!")

    print("\n=== Testing Traffic Simulation Engine ===")
    sim_req = SimulationRequest(profile="spike", virtual_users=800, request_rate=2.5, server_instances=3, duration_seconds=15)
    sim_res = calculate_simulation(sim_req)
    print(f"Simulation OK! Peak RPS: {sim_res.summary.peak_rps}, Avg CPU: {sim_res.summary.avg_cpu_pct}%, Success Rate: {sim_res.summary.overall_success_rate}%, Dropped: {sim_res.summary.total_dropped_requests}")
    assert len(sim_res.time_series) == 15, "Time series points count mismatch"

    print("\n=== Testing Auto-Scaling Engine ===")
    scale_req = ScalingRequest(current_instances=2, current_cpu_utilization=85.0, target_cpu_threshold=70.0)
    scale_res = evaluate_autoscaling(scale_req)
    print(f"Auto-Scaling OK! Action: {scale_res.action}, Recommended instances: {scale_res.recommended_instances}, Cost diff: ${scale_res.monthly_cost_diff_usd}/mo")
    assert scale_res.action == "scale_up", "Scaling action should be scale_up"

    print("\n=== Testing Architecture Recommender ===")
    arch_req = ArchitectureRequest(app_name="Test Web API", app_type="web_api", avg_rps=80.0, monthly_budget_usd=500.0)
    arch_res = recommend_architecture(arch_req)
    print(f"Architecture Recommender OK! Recommended: {arch_res.recommended_architecture}")
    assert arch_res.recommended_architecture in ["IaaS", "PaaS", "Serverless"]

    print("\n=== Testing Cloud Cost Optimizer ===")
    cost_req = CostRequest(monthly_requests=8000000, storage_gb=300, data_transfer_gb=600)
    cost_res = estimate_cloud_cost(cost_req)
    print(f"Cost Optimizer OK! Most economical: {cost_res.most_economical}, IaaS: ${cost_res.iaas_total_usd}, PaaS: ${cost_res.paas_total_usd}, Serverless: ${cost_res.serverless_total_usd}, INR IaaS: INR {cost_res.iaas_total_inr}")

    print("\n=== Testing Failure Simulator ===")
    fail_req = FailureRequest(scenario="single_node_crash", total_instances=4, has_load_balancer=True)
    fail_res = simulate_failure(fail_req)
    print(f"Failure Simulator OK! Scenario: {fail_res.scenario_name}, RTO: {fail_res.estimated_rto_seconds}s, Impact: {fail_res.impact_level}")

    print("\n=== Testing Migration Advisor ===")
    mig_req = MigrationRequest(app_name="Legacy Billing", architecture_style="monolithic", code_modifiability="easy")
    mig_res = analyze_migration(mig_req)
    print(f"Migration Advisor OK! Strategy: {mig_res.recommended_strategy}, Readiness Score: {mig_res.cloud_readiness_score}/100, Timeline: {mig_res.estimated_timeline_weeks} weeks")

    print("\n ALL BACKEND ENGINES AND DATABASE TESTS PASSED SUCCESSFULLY! ")


if __name__ == "__main__":
    run_tests()
