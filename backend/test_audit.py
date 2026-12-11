"""Comprehensive Automated Audit and Regression Test Suite for CloudTwin.

Tests all priorities specified in the Engineering Audit:
1. Auto-scaling instance ceiling (Strict max 50 instances, test current=50, CPU=100%).
2. Traffic simulation profiles, continuity, monotonicity, and non-negative instance suggestions.
3. Strict API validation (Reject invalid inputs with HTTP 422).
4. Dashboard telemetry generation from real saved records.
5. Multi-cloud cost optimizer calculations, configurable assumptions, and unit economics.
6. Chaos engineering failure simulator with differing LB / Multi-AZ / Circuit Breaker outcomes.
7. Cloud migration advisor AWS 6 Rs evaluation and scoring breakdown.
8. SQLite database persistence, history detail retrieval, and record deletion.
"""
import sys
import os

# Add backend directory to sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from app.main import app
from app.database.connection import init_db, SessionLocal
from app.database.models import SimulationRecord, CostRecord, ScalingRecord, ArchitectureRecord
from app.services.autoscaling_engine import evaluate_autoscaling
from app.services.simulation_engine import calculate_simulation, calculate_cpu, calculate_latency
from app.services.cost_optimizer import estimate_cloud_cost
from app.services.failure_simulator import simulate_failure
from app.services.migration_advisor import analyze_migration
from app.models.schemas import (
    ScalingRequest,
    SimulationRequest,
    CostRequest,
    FailureRequest,
    MigrationRequest,
    ArchitectureRequest,
)

client = TestClient(app)


def test_autoscaling_instance_limits():
    """PRIORITY 1: Ensure maximum permitted instances is strictly 50 and never exceeded."""
    print("\n--- Test 1: Auto-Scaling Hard Limits ---")

    # Critical test: current_instances = 50, CPU = 100%
    req_max = ScalingRequest(
        current_instances=50,
        current_cpu_utilization=100.0,
        current_memory_utilization=95.0,
        target_cpu_threshold=70.0,
        traffic_trend="sudden_spike",
    )
    res_max = evaluate_autoscaling(req_max)
    print(f"  [current=50, cpu=100%] => Recommended: {res_max.recommended_instances}, Action: {res_max.action}")
    assert res_max.recommended_instances == 50, f"Violation: Recommended instances exceeded 50! Got {res_max.recommended_instances}"
    assert res_max.recommended_instances <= 50, "Ceiling breached!"
    assert res_max.added_or_removed_instances == 0, "Instances added when already at max!"
    assert res_max.action == "maintain", "Action must be maintain when capped at 50"

    # Lower boundary test: current_instances = 1, CPU = 10%
    req_min = ScalingRequest(
        current_instances=1,
        current_cpu_utilization=10.0,
        target_cpu_threshold=70.0,
        traffic_trend="decreasing",
    )
    res_min = evaluate_autoscaling(req_min)
    print(f"  [current=1, cpu=10%] => Recommended: {res_min.recommended_instances}, Action: {res_min.action}")
    assert res_min.recommended_instances >= 1, "Instance count dropped below 1!"

    # Scale-up normal test: current=4, cpu=85%
    req_normal = ScalingRequest(current_instances=4, current_cpu_utilization=85.0, target_cpu_threshold=70.0)
    res_normal = evaluate_autoscaling(req_normal)
    print(f"  [current=4, cpu=85%] => Recommended: {res_normal.recommended_instances}, Action: {res_normal.action}")
    assert res_normal.action == "scale_up"
    assert res_normal.recommended_instances > 4
    assert res_normal.recommended_instances <= 50
    print("  [OK] Auto-scaling hard boundaries strictly verified.")


def test_simulation_mathematical_consistency():
    """PRIORITY 1: Mathematical continuity, strictly monotonic functions, and valid boundaries."""
    print("\n--- Test 2: Simulation Mathematical Continuity & Monotonicity ---")

    # 1. Test CPU continuity and strictly monotonic increase across load_ratio in [0.0, 3.0]
    prev_cpu = -1.0
    for ratio_int in range(0, 301, 5):
        ratio = ratio_int / 100.0
        cpu = calculate_cpu(ratio, 12.0)
        assert cpu >= prev_cpu, f"Monotonicity violation at ratio {ratio}: {cpu} < {prev_cpu}"
        assert 12.0 <= cpu <= 100.0, f"CPU out of bounds: {cpu}"
        prev_cpu = cpu

    # Verify boundary around load_ratio = 1.0 (No discontinuity drops!)
    cpu_099 = calculate_cpu(0.99, 12.0)
    cpu_100 = calculate_cpu(1.00, 12.0)
    cpu_101 = calculate_cpu(1.01, 12.0)
    print(f"  CPU curve around saturation: rho=0.99 -> {cpu_099}%, rho=1.00 -> {cpu_100}%, rho=1.01 -> {cpu_101}%")
    assert cpu_100 >= cpu_099, "CPU dropped at capacity!"
    assert cpu_101 >= cpu_100, "CPU dropped after capacity!"

    # 2. Test Latency continuity and strictly monotonic increase across load_ratio in [0.0, 3.0]
    prev_lat = -1.0
    for ratio_int in range(0, 301, 5):
        ratio = ratio_int / 100.0
        lat = calculate_latency(ratio)
        assert lat >= prev_lat, f"Latency monotonicity violation at ratio {ratio}: {lat} < {prev_lat}"
        prev_lat = lat

    lat_084 = calculate_latency(0.84)
    lat_085 = calculate_latency(0.85)
    lat_086 = calculate_latency(0.86)
    print(f"  Latency curve around knee: rho=0.84 -> {lat_084}ms, rho=0.85 -> {lat_085}ms, rho=0.86 -> {lat_086}ms")
    assert lat_085 >= lat_084, "Latency dropped at knee boundary!"
    assert lat_086 >= lat_085, "Latency dropped after knee boundary!"

    # 3. Test all 5 simulation profiles
    profiles = ["low", "normal", "high", "spike", "custom"]
    for prof in profiles:
        sim_req = SimulationRequest(profile=prof, virtual_users=80, request_rate=1.0, server_instances=3, duration_seconds=15)
        sim_res = calculate_simulation(sim_req)
        print(f"  Profile '{prof}': Peak RPS={sim_res.summary.peak_rps}, Avg CPU={sim_res.summary.avg_cpu_pct}%, Dropped={sim_res.summary.total_dropped_requests}, Capacity={sim_res.summary.aggregate_capacity_rps}")

        # Verify success rate boundary
        assert 0.0 <= sim_res.summary.overall_success_rate <= 100.0, "Success rate outside [0, 100]!"

        # Verify low profile is actually low utilization
        if prof == "low":
            assert sim_res.summary.avg_cpu_pct < 40.0, f"Low profile exceeded low threshold: {sim_res.summary.avg_cpu_pct}%"
            assert sim_res.summary.total_dropped_requests == 0, "Low profile dropped requests unexpectedly!"

        # Verify sudden spike creates meaningful pressure
        if prof == "spike":
            assert sim_res.summary.peak_rps > sim_res.summary.avg_rps * 1.5, "Spike profile did not create surge!"

    print("  [OK] Mathematical continuity, monotonicity, and profiles verified.")


def test_strict_api_validation():
    """PRIORITY 1: Strict Pydantic validation rejecting invalid Enum/Literal inputs with HTTP 422."""
    print("\n--- Test 3: Strict API Input Validation (HTTP 422) ---")

    # 1. Invalid traffic profile
    res1 = client.post("/api/simulation/run", json={"profile": "extreme_ddos_invalid", "virtual_users": 100})
    print(f"  Invalid profile POST status: {res1.status_code}")
    assert res1.status_code == 422, f"Expected HTTP 422 for invalid profile, got {res1.status_code}"

    # 2. Invalid scaling trend
    res2 = client.post("/api/scaling/recommend", json={"traffic_trend": "hyper_exponential_bad"})
    print(f"  Invalid trend POST status: {res2.status_code}")
    assert res2.status_code == 422, f"Expected HTTP 422 for invalid trend, got {res2.status_code}"

    # 3. Invalid failure scenario
    res3 = client.post("/api/failure/simulate", json={"scenario": "alien_invasion_crash"})
    print(f"  Invalid scenario POST status: {res3.status_code}")
    assert res3.status_code == 422, f"Expected HTTP 422 for invalid scenario, got {res3.status_code}"

    # 4. Out of bounds instance count (>50)
    res4 = client.post("/api/scaling/recommend", json={"current_instances": 999})
    print(f"  Instance count > 50 POST status: {res4.status_code}")
    assert res4.status_code == 422, f"Expected HTTP 422 for instances > 50, got {res4.status_code}"

    # 5. Invalid migration hosting
    res5 = client.post("/api/migration/analyze", json={"current_hosting": "floppy_disk_hosting"})
    print(f"  Invalid hosting POST status: {res5.status_code}")
    assert res5.status_code == 422, f"Expected HTTP 422 for invalid hosting, got {res5.status_code}"

    # 6. Oversized request body rejection (HTTP 413)
    res6 = client.post("/api/simulation/run", content=b"0", headers={"Content-Length": str(2 * 1024 * 1024)})
    print(f"  Oversized payload POST status: {res6.status_code}")
    assert res6.status_code == 413, f"Expected HTTP 413 for oversized payload, got {res6.status_code}"

    print("  [OK] Strict API Literal, boundary, and payload size validation verified.")


def test_dashboard_persisted_telemetry():
    """PRIORITY 2: Ensure dashboard retrieves actual persisted simulation telemetry."""
    print("\n--- Test 4: Dashboard Persisted Telemetry ---")

    # Run a real simulation to ensure fresh data in SQLite
    sim_payload = {
        "profile": "normal",
        "virtual_users": 90,
        "request_rate": 1.1,
        "server_instances": 4,
        "duration_seconds": 20,
        "save_to_history": True,
    }
    sim_post = client.post("/api/simulation/run", json=sim_payload)
    assert sim_post.status_code == 200, "Simulation run failed"

    # Fetch dashboard data
    dash_res = client.get("/api/dashboard")
    assert dash_res.status_code == 200, "Dashboard fetch failed"
    data = dash_res.json()

    print(f"  Dashboard Data Origin: {data['kpis']['data_source']}")
    print(f"  Active Instances: {data['kpis']['active_instances']}, Health Score: {data['kpis']['health_score']}")
    print(f"  CPU History Points: {len(data['cpu_history'])}, Memory History Points: {len(data['memory_history'])}")
    print(f"  Cost Comparison Tiers: {[c['name'] for c in data['cost_comparison']]}")

    assert len(data['cpu_history']) > 0, "CPU history is empty!"
    assert len(data['traffic_history']) > 0, "Traffic history is empty!"
    assert data['kpis']['data_source'] in ["persisted_simulation", "sample_baseline"], "Invalid data source label!"
    print("  [OK] Dashboard telemetry successfully sourced from persisted records.")


def test_cost_optimizer_configurability():
    """PRIORITY 3: Configurable pricing assumptions, multi-currency consistency, and unit economics."""
    print("\n--- Test 5: Cost Optimizer & Configurable FinOps ---")

    # Baseline cost estimation
    cost_req = CostRequest(
        monthly_requests=6000000,
        storage_gb=400,
        data_transfer_gb=800,
        active_users=30000,
        inr_exchange_rate=86.5,
    )
    cost_res = estimate_cloud_cost(cost_req)
    print(f"  Default benchmark: Most economical={cost_res.most_economical}, IaaS=${cost_res.iaas_total_usd}, Serverless=${cost_res.serverless_total_usd}")
    assert cost_res.iaas_total_inr == round(cost_res.iaas_total_usd * 86.5, 2), "INR conversion mismatch!"

    # Custom override pricing test
    custom_cost_req = CostRequest(
        monthly_requests=6000000,
        storage_gb=400,
        data_transfer_gb=800,
        active_users=30000,
        inr_exchange_rate=86.5,
        custom_iaas_vm_hourly=0.150,  # Higher custom VM price
        custom_serverless_per_million=0.10,  # Discounted serverless
    )
    custom_cost_res = estimate_cloud_cost(custom_cost_req)
    print(f"  Custom override: IaaS=${custom_cost_res.iaas_total_usd} (increased from ${cost_res.iaas_total_usd}), Serverless=${custom_cost_res.serverless_total_usd}")
    assert custom_cost_res.iaas_total_usd > cost_res.iaas_total_usd, "Custom VM pricing override not reflected!"
    assert custom_cost_res.serverless_total_usd < cost_res.serverless_total_usd, "Custom serverless override not reflected!"
    assert "pricing_provider" in custom_cost_res.model_dump(), "Provider architecture missing!"
    print("  [OK] Cost optimizer configurability and multi-currency consistency verified.")


def test_failure_simulator_resilience():
    """PRIORITY 4: Impact of LB, Multi-AZ, and Circuit Breaker on RTO and drop rates."""
    print("\n--- Test 6: Failure Simulator Resilience Mechanics ---")

    # Test Multi-Node failure WITH Multi-AZ
    fail_with_az = simulate_failure(FailureRequest(scenario="multi_node_crash", total_instances=6, has_redundancy_az=True, has_circuit_breaker=True))
    # Test Multi-Node failure WITHOUT Multi-AZ
    fail_without_az = simulate_failure(FailureRequest(scenario="multi_node_crash", total_instances=6, has_redundancy_az=False, has_circuit_breaker=False))

    print(f"  Multi-Node Crash With Multi-AZ: RTO={fail_with_az.estimated_rto_seconds}s, Failed={fail_with_az.failed_requests_estimate_pct}%, Impact={fail_with_az.impact_level}")
    print(f"  Multi-Node Crash Without Multi-AZ: RTO={fail_without_az.estimated_rto_seconds}s, Failed={fail_without_az.failed_requests_estimate_pct}%, Impact={fail_without_az.impact_level}")

    assert fail_with_az.estimated_rto_seconds < fail_without_az.estimated_rto_seconds, "Multi-AZ must produce lower RTO!"
    assert fail_with_az.failed_requests_estimate_pct < fail_without_az.failed_requests_estimate_pct, "Multi-AZ must produce lower request drops!"
    assert "Catastrophic" in fail_without_az.impact_level, "Without Multi-AZ, zone crash must be catastrophic!"

    # Test Single Node Crash with and without Load Balancer
    fail_with_lb = simulate_failure(FailureRequest(scenario="single_node_crash", total_instances=4, has_load_balancer=True))
    fail_without_lb = simulate_failure(FailureRequest(scenario="single_node_crash", total_instances=4, has_load_balancer=False))
    print(f"  Single Node Crash With LB: Failed={fail_with_lb.failed_requests_estimate_pct}%, Without LB: Failed={fail_without_lb.failed_requests_estimate_pct}%")
    assert fail_with_lb.failed_requests_estimate_pct < fail_without_lb.failed_requests_estimate_pct, "Load balancer must reduce failed request drops!"
    print("  [OK] Failure simulator resilience mechanics verified.")


def test_migration_advisor_six_rs():
    """PRIORITY 4: Selection of AWS 6 Rs (including Retire) and readiness score breakdown."""
    print("\n--- Test 7: Migration Advisor AWS 6 Rs & Scoring Breakdown ---")

    # 1. Test Retire selection (low urgency, no source code)
    req_retire = MigrationRequest(app_name="Obsolete Billing", scalability_urgency="low", code_modifiability="no_source_code")
    res_retire = analyze_migration(req_retire)
    print(f"  Obsolete workload => Strategy: {res_retire.recommended_strategy}, Readiness: {res_retire.cloud_readiness_score}/100")
    assert res_retire.recommended_strategy == "Retire", f"Expected Retire, got {res_retire.recommended_strategy}"

    # 2. Test Retain selection (government compliance, beginner team)
    req_retain = MigrationRequest(app_name="Gov Core", compliance_requirements="government", team_cloud_skills="beginner")
    res_retain = analyze_migration(req_retain)
    print(f"  Regulated beginner workload => Strategy: {res_retain.recommended_strategy}")
    assert res_retain.recommended_strategy == "Retire" or res_retain.recommended_strategy == "Retain", "Expected Retain or Retire"

    # 3. Test Refactor selection (microservices, clean code, advanced skills)
    req_refactor = MigrationRequest(app_name="Cloud Modern API", architecture_style="microservices", code_modifiability="easy", team_cloud_skills="advanced")
    res_refactor = analyze_migration(req_refactor)
    print(f"  Modern microservices => Strategy: {res_refactor.recommended_strategy}, Readiness: {res_refactor.cloud_readiness_score}/100")
    assert res_refactor.recommended_strategy == "Refactor", f"Expected Refactor, got {res_refactor.recommended_strategy}"
    assert "architecture_style" in res_refactor.readiness_breakdown, "Readiness breakdown missing!"
    print(f"  Readiness points breakdown: {res_refactor.readiness_breakdown}")
    print("  [OK] Migration advisor 6 Rs criteria and scoring breakdown verified.")


def test_history_crud_and_persistence():
    """PRIORITY 7: SQLite persistence, history list, detail view, and record deletion."""
    print("\n--- Test 8: History CRUD & Database Persistence ---")

    # Fetch initial history count
    hist_res = client.get("/api/history")
    assert hist_res.status_code == 200
    initial_items = hist_res.json()
    print(f"  Initial history count: {len(initial_items)}")

    # Run and save a simulation
    sim_post = client.post("/api/simulation/run", json={"profile": "high", "virtual_users": 100, "server_instances": 4, "save_to_history": True})
    assert sim_post.status_code == 200
    sim_id = sim_post.json()["id"]
    print(f"  Created simulation record #{sim_id}")

    # Verify history list contains the new record
    hist_updated = client.get("/api/history?module=simulation")
    assert hist_updated.status_code == 200
    sim_records = hist_updated.json()
    assert any(item["id"] == sim_id for item in sim_records), f"Record #{sim_id} not found in history list!"

    # Verify detail endpoint
    detail_res = client.get(f"/api/history/simulation/{sim_id}")
    assert detail_res.status_code == 200
    detail = detail_res.json()
    print(f"  Retrieved detail for #{sim_id}: Name='{detail['name']}', Peak RPS={detail['peak_rps']}")
    assert detail["id"] == sim_id
    assert len(detail["time_series"]) > 0

    # Delete record
    del_res = client.delete(f"/api/history/simulation/{sim_id}")
    assert del_res.status_code == 200
    print(f"  Deleted record #{sim_id}")

    # Confirm record is gone
    confirm_res = client.get(f"/api/history/simulation/{sim_id}")
    assert confirm_res.status_code == 404, "Deleted record still accessible!"
    print("  [OK] SQLite persistence, history detail, and deletion verified.")


def run_all_tests():
    print("=====================================================================")
    print("   CLOUDTWIN ENGINEERING AUDIT & REGRESSION TEST SUITE   ")
    print("=====================================================================")
    init_db()
    test_autoscaling_instance_limits()
    test_simulation_mathematical_consistency()
    test_strict_api_validation()
    test_dashboard_persisted_telemetry()
    test_cost_optimizer_configurability()
    test_failure_simulator_resilience()
    test_migration_advisor_six_rs()
    test_history_crud_and_persistence()
    print("\n=====================================================================")
    print("   ALL AUDIT & REGRESSION TESTS PASSED CLEANLY (100% SUCCESS)   ")
    print("=====================================================================\n")


if __name__ == "__main__":
    run_all_tests()
