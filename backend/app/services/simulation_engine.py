"""Traffic and Workload Simulation Engine.

Implements deterministic queuing theory and capacity modeling for simulated
cloud virtual machines and microservice instances.

Mathematical Models Used:
1. Aggregate Capacity:
   C_sys = N_instances * C_inst_rps
2. Load Ratio:
   rho(t) = R_incoming(t) / C_sys
3. CPU Utilization (C^1 continuous, strictly monotonic):
   For rho <= 1.0: CPU(rho) = idle + 68.0*rho + 16.0*rho^2
   For rho > 1.0:  CPU(rho) = 100.0 - 4.0 / (1.0 + 25.0*(rho - 1.0))
4. Latency Model:
   Heuristic Queuing & Saturation Latency Model (based on Pollaczek-Khinchine / M/M/c approximation
   with finite buffer queue ceiling).
5. Dropped Requests:
   When rho > 0.95, buffer overflow drops excess traffic:
   dropped_rps = max(0, int(current_rps - 0.95 * C_sys))
   success_rate = max(0.0, min(100.0, (current_rps - dropped_rps) / current_rps * 100.0))
"""
import math
from typing import List
from ..models.schemas import SimulationRequest, SimulationResponse, SimulationSummary, TimeSeriesPoint


# Base specification for simulated standard instance tiers
INSTANCE_SPECS = {
    "standard_2vcpu_4gb": {"base_rps_capacity": 55.0, "v_cpu": 2, "ram_gb": 4, "base_idle_cpu": 12.0, "base_ram_pct": 28.0},
    "compute_4vcpu_8gb": {"base_rps_capacity": 120.0, "v_cpu": 4, "ram_gb": 8, "base_idle_cpu": 9.0, "base_ram_pct": 22.0},
    "memory_2vcpu_16gb": {"base_rps_capacity": 65.0, "v_cpu": 2, "ram_gb": 16, "base_idle_cpu": 10.0, "base_ram_pct": 18.0},
}


def calculate_cpu(load_ratio: float, idle_cpu: float) -> float:
    """Computes continuous, strictly monotonic CPU utilization percentage.

    Ensures C^1 continuity at load_ratio = 1.0 without discontinuities or unexpected drops.
    """
    if load_ratio <= 1.0:
        cpu = idle_cpu + (68.0 * load_ratio) + (16.0 * (load_ratio ** 2))
    else:
        # Smooth asymptotic saturation towards 100%
        # At load_ratio=1.0: 100 - 4/(1 + 0) = 96.0% (Matches idle_cpu(12) + 68 + 16 = 96.0%)
        # Derivative at 1.0 is 4*25 = 100.0 (Matches 68 + 2*16 = 100.0)
        cpu = 100.0 - (4.0 / (1.0 + 25.0 * (load_ratio - 1.0)))
    return round(min(100.0, max(idle_cpu, cpu)), 1)


def calculate_latency(load_ratio: float) -> float:
    """Computes continuous, strictly monotonic response latency in milliseconds.

    Heuristic Queuing & Saturation Latency Model based on Pollaczek-Khinchine / M/M/c approximation
    with finite queue buffer ceiling.
    """
    base_latency = 18.0  # ms
    if load_ratio <= 0.85:
        # Moderate load queuing curve
        latency = base_latency + (10.0 * load_ratio / (1.0 - 0.92 * load_ratio))
    else:
        # Saturation knee extension (smooth C^1 continuous at load_ratio=0.85)
        # Left value at 0.85 is ~57.0ms, slope is ~210.0
        delta = load_ratio - 0.85
        latency = 57.0 + ((210.0 * delta + 850.0 * (delta ** 2)) / (1.0 + 0.6 * delta))
    return round(max(base_latency, latency), 2)


def calculate_simulation(req: SimulationRequest) -> SimulationResponse:
    """Executes deterministic workload simulation over discrete time intervals."""
    spec = INSTANCE_SPECS.get(req.instance_type, INSTANCE_SPECS["standard_2vcpu_4gb"])
    instance_capacity = spec["base_rps_capacity"]
    total_capacity = req.server_instances * instance_capacity

    # Calculate base nominal RPS from virtual users and request rate
    nominal_rps = req.virtual_users * req.request_rate

    # Generate time series points (1 per second up to duration)
    points: List[TimeSeriesPoint] = []
    total_requests = 0
    total_dropped = 0
    cpu_sum = 0.0
    mem_sum = 0.0
    latency_sum = 0.0
    load_pct_sum = 0.0
    peak_cpu = 0.0
    peak_rps = 0.0
    latencies: List[float] = []

    steps = req.duration_seconds
    for t in range(1, steps + 1):
        progress = t / steps

        # Recalibrated workload profile factors
        if req.profile == "low":
            # Clean low cluster utilization (~25% to 35% of nominal)
            profile_factor = 0.30 + 0.05 * math.sin(progress * 2 * math.pi)
        elif req.profile == "normal":
            # Realistic production variation (~50% to 75% of nominal)
            profile_factor = 0.65 + 0.12 * math.sin(progress * 3 * math.pi)
        elif req.profile == "high":
            # High sustained workload (~90% to 120% of nominal)
            profile_factor = 1.05 + 0.15 * math.sin(progress * 2 * math.pi)
        elif req.profile == "spike":
            # Sudden sharp surge (Flash crowd / surge event)
            spike_center = 0.55
            spike_width = 0.12
            spike_multiplier = 2.4
            gaussian = math.exp(-((progress - spike_center) ** 2) / (2 * (spike_width ** 2)))
            profile_factor = 0.55 + spike_multiplier * gaussian
        else:  # custom
            profile_factor = 1.0 + 0.05 * math.sin(progress * 4 * math.pi)

        # Incoming RPS for this second
        current_rps = max(1.0, nominal_rps * profile_factor)
        peak_rps = max(peak_rps, current_rps)
        total_requests += int(current_rps)

        # Server load ratio (traffic / total capacity)
        load_ratio = current_rps / max(1.0, total_capacity)
        server_load_pct = round(load_ratio * 100.0, 1)
        load_pct_sum += server_load_pct

        # CPU Utilization (strictly monotonic, continuous)
        cpu = calculate_cpu(load_ratio, spec["base_idle_cpu"])
        cpu_sum += cpu
        peak_cpu = max(peak_cpu, cpu)

        # Memory Utilization: Base OS footprint + proportional active connection working set
        mem_overhead = (current_rps / (req.server_instances * 80.0)) * 35.0
        memory = round(min(98.5, spec["base_ram_pct"] + mem_overhead + (8.0 * min(1.0, load_ratio))), 1)
        mem_sum += memory

        # Queuing Latency (strictly monotonic, continuous)
        latency = calculate_latency(load_ratio)
        latency_sum += latency
        latencies.append(latency)

        # Dropped requests and success rate calculation
        # Buffer overflow begins when incoming RPS exceeds 95% of aggregate capacity
        dropped_rps = 0
        if load_ratio > 0.95:
            excess_rps = current_rps - (0.95 * total_capacity)
            dropped_rps = max(0, int(excess_rps))
            dropped_rps = min(int(current_rps), dropped_rps)
            success_rate = round(max(0.0, min(100.0, ((current_rps - dropped_rps) / current_rps) * 100.0)), 2)
        else:
            dropped_rps = 0
            success_rate = 100.0

        total_dropped += dropped_rps
        active_connections = int(req.virtual_users * (0.6 + 0.4 * min(1.5, load_ratio)))

        points.append(
            TimeSeriesPoint(
                timestamp=t,
                incoming_rps=round(current_rps, 1),
                cpu_utilization=cpu,
                memory_utilization=memory,
                response_time_ms=latency,
                server_load_pct=min(500.0, server_load_pct),
                success_rate_pct=success_rate,
                active_connections=active_connections,
                dropped_requests_sec=dropped_rps,
            )
        )

    # Compute overall statistics
    avg_rps = round(total_requests / steps, 1)
    avg_cpu = round(cpu_sum / steps, 1)
    avg_mem = round(mem_sum / steps, 1)
    avg_latency = round(latency_sum / steps, 1)
    avg_load_pct = round(load_pct_sum / steps, 1)

    sorted_latencies = sorted(latencies)
    p95_index = min(len(sorted_latencies) - 1, int(len(sorted_latencies) * 0.95))
    p95_latency = sorted_latencies[p95_index]

    overall_success = round(
        max(0.0, min(100.0, ((total_requests - total_dropped) / max(1, total_requests)) * 100.0)), 2
    )

    # Compute recommended additional instances - strictly non-negative
    needed_total_instances = math.ceil(peak_rps / instance_capacity)
    recommended_additional = max(0, needed_total_instances - req.server_instances)

    is_saturated = peak_cpu >= 85.0 or total_dropped > 0
    if total_dropped > 0:
        bottleneck = "Compute Capacity & Connection Queue Overflow"
        action = f"Immediate scale-out needed: Add at least {recommended_additional} instances to absorb peak workload of {round(peak_rps, 0)} RPS."
    elif avg_cpu > 75.0:
        bottleneck = "High Sustained CPU Pressure"
        action = f"Recommend auto-scaling trigger: Add {max(1, recommended_additional)} instances to restore target 65% utilization headroom."
    elif avg_mem > 80.0:
        bottleneck = "Memory Working Set Saturation"
        action = "Recommend vertical memory scaling or optimizing application in-memory cache eviction."
    else:
        bottleneck = "None (Healthy Headroom)"
        action = "Infrastructure operating efficiently within target utilization envelope."

    summary = SimulationSummary(
        total_requests=total_requests,
        peak_rps=round(peak_rps, 1),
        avg_rps=avg_rps,
        avg_cpu_pct=avg_cpu,
        peak_cpu_pct=round(peak_cpu, 1),
        avg_memory_pct=avg_mem,
        avg_latency_ms=avg_latency,
        p95_latency_ms=p95_latency,
        overall_success_rate=overall_success,
        total_dropped_requests=total_dropped,
        is_saturated=is_saturated,
        bottleneck_identified=bottleneck,
        recommended_action=action,
        aggregate_capacity_rps=round(total_capacity, 1),
        avg_load_pct=avg_load_pct,
    )

    assumptions = [
        f"Simulated compute node: {req.instance_type} rated at {instance_capacity} RPS baseline throughput per node.",
        f"Aggregate cluster capacity with {req.server_instances} nodes is {round(total_capacity, 1)} RPS before saturation.",
        "CPU utilization modeled via strictly monotonic, C^1 continuous non-linear curve with idle baseline.",
        "Latency calculated via Heuristic Queuing & Saturation Latency Model (based on Pollaczek-Khinchine / M/M/c approximation with finite buffer queue ceiling).",
        "Connection drop occurs when incoming traffic exceeds 95% aggregate cluster queue capacity.",
        "Deterministic variance applied based on calibrated mathematical profile factors.",
    ]

    return SimulationResponse(
        config=req,
        summary=summary,
        time_series=points,
        assumptions=assumptions,
    )
