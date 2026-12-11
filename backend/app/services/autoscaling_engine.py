"""Intelligent Auto-Scaling Engine.

Implements rule-based and predictive horizontal auto-scaling algorithms
mimicking AWS Target Tracking and Step Scaling policies with strict 50-instance ceiling.
"""
import math
from typing import Dict, Any
from ..models.schemas import ScalingRequest, ScalingResponse


INR_PER_USD = 86.5
HOURS_PER_MONTH = 730
MAX_PERMITTED_INSTANCES = 50
MIN_PERMITTED_INSTANCES = 1


def evaluate_autoscaling(req: ScalingRequest) -> ScalingResponse:
    """Calculates scaling recommendations based on CPU, RAM, and traffic trends.

    Guarantees that recommended_instances is strictly bounded within [1, 50].
    No condition or trend override can violate the 50-instance ceiling.
    """
    current_instances = req.current_instances
    current_cpu = req.current_cpu_utilization
    current_memory = req.current_memory_utilization
    target_cpu = req.target_cpu_threshold
    hourly_rate = req.instance_hourly_cost_usd

    # Target tracking formula:
    # Recommended = ceil(Current_Instances * (Current_CPU / Target_CPU))
    scale_factor = current_cpu / max(10.0, target_cpu)

    # Adjust for traffic trend
    if req.traffic_trend == "sudden_spike":
        scale_factor = max(scale_factor, 1.8)
    elif req.traffic_trend == "increasing":
        scale_factor = max(scale_factor, 1.25)
    elif req.traffic_trend == "decreasing":
        scale_factor = min(scale_factor, 0.75)

    raw_recommended = math.ceil(current_instances * scale_factor)

    # Initial clamp to enforce [1, 50]
    recommended_instances = max(MIN_PERMITTED_INSTANCES, min(MAX_PERMITTED_INSTANCES, raw_recommended))

    # Evaluate action
    if current_cpu > 75.0 or (req.traffic_trend == "sudden_spike" and current_cpu > 60.0):
        if recommended_instances <= current_instances:
            recommended_instances = min(MAX_PERMITTED_INSTANCES, current_instances + 1)

        if current_instances >= MAX_PERMITTED_INSTANCES:
            recommended_instances = MAX_PERMITTED_INSTANCES
            action = "maintain"
            reason = (
                f"High CPU utilization ({current_cpu}% > 75%), but cluster is already operating at "
                f"maximum quota ceiling ({MAX_PERMITTED_INSTANCES} instances). Further horizontal scaling "
                "is capped. Recommend vertical scaling (larger instance tier) or workload partitioning."
            )
        else:
            action = "scale_up"
            reason = f"High CPU utilization ({current_cpu}% > 75%) and {req.traffic_trend} workload requires expanding cluster capacity."

    elif current_cpu < 30.0 and current_instances > MIN_PERMITTED_INSTANCES:
        recommended_instances = max(MIN_PERMITTED_INSTANCES, math.floor(current_instances * 0.65))
        if recommended_instances == current_instances:
            recommended_instances = max(MIN_PERMITTED_INSTANCES, current_instances - 1)
        action = "scale_down"
        reason = f"Low CPU utilization ({current_cpu}% < 30%) indicates over-provisioned idle instances. Downscaling to conserve costs."

    elif current_memory > 80.0:
        if current_instances >= MAX_PERMITTED_INSTANCES:
            recommended_instances = MAX_PERMITTED_INSTANCES
            action = "maintain"
            reason = (
                f"Critical Memory pressure ({current_memory}% > 80%), but cluster is at maximum quota "
                f"ceiling ({MAX_PERMITTED_INSTANCES} instances). Recommend optimizing memory buffers or vertically scaling instance RAM."
            )
        else:
            recommended_instances = min(MAX_PERMITTED_INSTANCES, current_instances + 1)
            action = "scale_up"
            reason = f"Critical Memory pressure ({current_memory}% > 80%). Adding nodes to distribute active working set."

    else:
        recommended_instances = current_instances
        action = "maintain"
        reason = f"Resource utilization is well balanced within optimal target envelope ({current_cpu}% CPU, {current_memory}% RAM)."

    # Final absolute clamp to guarantee [MIN_PERMITTED_INSTANCES, MAX_PERMITTED_INSTANCES]
    recommended_instances = max(MIN_PERMITTED_INSTANCES, min(MAX_PERMITTED_INSTANCES, recommended_instances))

    delta_instances = recommended_instances - current_instances

    # Compute additional capacity (approx 55 RPS per standard instance)
    rps_per_instance = 55.0
    additional_capacity_rps = delta_instances * rps_per_instance

    # Cost calculations
    current_monthly_usd = current_instances * hourly_rate * HOURS_PER_MONTH
    recommended_monthly_usd = recommended_instances * hourly_rate * HOURS_PER_MONTH
    diff_usd = round(recommended_monthly_usd - current_monthly_usd, 2)
    diff_inr = round(diff_usd * INR_PER_USD, 2)

    # Post-scaling estimated metrics
    if recommended_instances > 0:
        expected_cpu = round(current_cpu * (current_instances / recommended_instances), 1)
        expected_memory = round(current_memory * (0.35 + 0.65 * (current_instances / recommended_instances)), 1)
    else:
        expected_cpu = current_cpu
        expected_memory = current_memory

    # Cap expected values realistically
    expected_cpu = max(14.0, min(100.0, expected_cpu))
    expected_memory = max(25.0, min(95.0, expected_memory))

    # Latency improvement estimate
    if action == "scale_up" and delta_instances > 0:
        expected_latency_improvement = round(max(5.0, (current_cpu - expected_cpu) * 2.8), 1)
    elif action == "scale_down":
        expected_latency_improvement = -2.5
    else:
        expected_latency_improvement = 0.0

    comparison: Dict[str, Any] = {
        "before": {
            "instances": current_instances,
            "cpu_pct": current_cpu,
            "memory_pct": current_memory,
            "aggregate_rps_capacity": round(current_instances * rps_per_instance, 0),
            "monthly_cost_usd": round(current_monthly_usd, 2),
            "monthly_cost_inr": round(current_monthly_usd * INR_PER_USD, 2),
            "headroom_pct": round(max(0.0, 100.0 - current_cpu), 1),
        },
        "after": {
            "instances": recommended_instances,
            "cpu_pct": expected_cpu,
            "memory_pct": expected_memory,
            "aggregate_rps_capacity": round(recommended_instances * rps_per_instance, 0),
            "monthly_cost_usd": round(recommended_monthly_usd, 2),
            "monthly_cost_inr": round(recommended_monthly_usd * INR_PER_USD, 2),
            "headroom_pct": round(max(0.0, 100.0 - expected_cpu), 1),
        },
        "scaling_policy_applied": f"Target Tracking with Step Overdrive (Target {target_cpu}%, Hard Limit {MAX_PERMITTED_INSTANCES} Instances)",
        "maximum_permitted_instances": MAX_PERMITTED_INSTANCES,
    }

    return ScalingResponse(
        current_instances=current_instances,
        recommended_instances=recommended_instances,
        action=action,
        reason=reason,
        added_or_removed_instances=delta_instances,
        additional_capacity_rps=round(additional_capacity_rps, 1),
        current_monthly_cost_usd=round(current_monthly_usd, 2),
        recommended_monthly_cost_usd=round(recommended_monthly_usd, 2),
        monthly_cost_diff_usd=diff_usd,
        monthly_cost_diff_inr=diff_inr,
        expected_cpu_after_scaling=expected_cpu,
        expected_memory_after_scaling=expected_memory,
        expected_latency_improvement_ms=expected_latency_improvement,
        comparison=comparison,
    )
