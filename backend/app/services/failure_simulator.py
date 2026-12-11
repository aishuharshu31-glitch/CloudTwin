"""Failure and Recovery Simulator Engine.

Models cloud chaos engineering, fault injection, failover mechanisms,
and recovery time objectives (RTO) across multi-tier topologies.
"""
from typing import List, Dict, Any
from ..models.schemas import FailureRequest, FailureResponse


def simulate_failure(req: FailureRequest) -> FailureResponse:
    """Simulates infrastructure failure, cascade dynamics, and recovery timeline.

    Architectural resilience parameters (Load Balancer, Multi-AZ, Circuit Breaker)
    directly and consistently govern failover outcomes, RTO, RPO, and request drop rates.
    """
    total = req.total_instances
    lb = req.has_load_balancer
    multi_az = req.has_redundancy_az
    cb = req.has_circuit_breaker

    timeline: List[Dict[str, Any]] = []

    if req.scenario == "single_node_crash":
        scenario_name = "Single Compute Node Hard Crash"
        description = "One compute instance suffers a kernel panic / hypervisor hardware fault and stops responding."
        failed_count = 1
        surviving = total - 1

        # Load redistribution factor on surviving nodes
        load_multiplier = total / max(1, surviving)
        base_surge = (load_multiplier - 1.0) * 40.0

        if lb:
            impact = "Low (Graceful Degraded State)"
            rto_sec = 45 if multi_az else 90
            rpo_min = 0
            failed_req_pct = 1.2 if cb else 3.8
            surviving_cpu_surge = round(base_surge, 1)
            mitigation = "Load balancer health checks automatically evict dead instance. Auto Scaling Group launches healthy replacement node."
        else:
            impact = "Moderate (Direct Traffic Blackhole)"
            rto_sec = 180
            rpo_min = 2
            # Without load balancer, 1/N of traffic blackholes into the dead server IP directly
            failed_req_pct = round((1.0 / total) * 100.0, 1)
            surviving_cpu_surge = 0.0  # Remaining nodes don't receive rerouted traffic automatically
            mitigation = "Deploy an Application Load Balancer (ALB) to dynamically remove unhealthy targets and eliminate direct-to-IP routing."

        timeline = [
            {"time_sec": 0, "event": "Hardware hypervisor fault crashes Worker Node #2.", "status": "critical"},
            {"time_sec": 10, "event": "Target health probe fails consecutive heartbeat checks." if lb else "Clients continue sending requests to dead IP; TCP SYN timeouts occur.", "status": "warning" if lb else "critical"},
            {"time_sec": 25, "event": "ALB deregisters Worker Node #2 and drains in-flight TCP connections." if lb else "DNS TTL caching delays client awareness; error rates escalate.", "status": "info" if lb else "critical"},
            {"time_sec": 45, "event": "CloudWatch / Prometheus alarm triggers Auto Scaling launch request.", "status": "info"},
            {"time_sec": 75, "event": "Replacement instance passes initialization health check and registers in target pool.", "status": "success"},
            {"time_sec": 90 if not multi_az else 45, "event": "Cluster capacity restored to 100%. Latency normalizes.", "status": "success"},
        ]

    elif req.scenario == "multi_node_crash":
        scenario_name = "Availability Zone Outage (Multi-Node Failure)"
        description = "A utility power loss in primary Availability Zone (AZ-a) takes down 50% of cluster nodes simultaneously."
        failed_count = max(1, total // 2)
        surviving = total - failed_count

        if multi_az:
            impact = "Moderate (High Load on Secondary AZ)"
            rto_sec = 45 if cb else 60
            rpo_min = 0
            failed_req_pct = 4.5 if cb else 12.0
            surviving_cpu_surge = round(((total / max(1, surviving)) - 1.0) * 65.0, 1)
            mitigation = "Secondary Availability Zone nodes absorb traffic. Step-scaling policy doubles surviving AZ capacity."
        else:
            impact = "Catastrophic (Total Service Blackout)"
            rto_sec = 600
            rpo_min = 15
            failed_req_pct = 95.0
            surviving_cpu_surge = 0.0
            mitigation = "Deploy cross-zone Multi-AZ redundancy with Route 53 latency routing to eliminate single-datacenter dependency."

        timeline = [
            {"time_sec": 0, "event": "Utility power feed lost to Datacenter Availability Zone us-east-1a.", "status": "critical"},
            {"time_sec": 12, "event": f"{failed_count} instances in AZ-a become unreachable simultaneously.", "status": "critical"},
            {"time_sec": 20, "event": "Route 53 & ALB shift 100% of ingress requests to healthy surviving AZ-b." if multi_az else "Entire cluster offline; zero surviving compute capacity.", "status": "warning" if multi_az else "critical"},
            {"time_sec": 40, "event": "Surviving instances absorb doubled traffic load; CPU surges." if multi_az else "Incident response team paged for disaster recovery initiation.", "status": "warning" if multi_az else "critical"},
            {"time_sec": 65, "event": "Circuit breakers trip on secondary non-critical services to prevent cascade." if cb else "High queuing latency leads to cascading connection pool exhaustion.", "status": "info" if cb else "critical"},
            {"time_sec": 110, "event": "Auto Scaling provisions new capacity in AZ-b; cluster load normalizes." if multi_az else "Disaster recovery replica initialized in backup region.", "status": "success"},
        ]

    elif req.scenario == "traffic_overload":
        scenario_name = "Flash Crowd / Distributed Traffic Overload"
        description = "Incoming request volume suddenly spikes to 400% of baseline nominal cluster capacity."
        failed_count = 0
        surviving = total
        surviving_cpu_surge = 95.0
        rto_sec = 35 if cb else 90
        rpo_min = 0

        if cb:
            impact = "Moderate (Rate Limited & Graceful Shedding)"
            failed_req_pct = 18.0
            mitigation = "Distributed circuit breakers and token-bucket rate limiters shed non-critical requests, protecting database."
        else:
            impact = "Severe (Connection Timeouts & 504 Gateway Exhaustion)"
            failed_req_pct = 54.0
            mitigation = "Implement adaptive rate-limiting, CloudFront CDN edge caching, and aggressive step-scaling policies."

        timeline = [
            {"time_sec": 0, "event": "Viral marketing surge triggers 400% traffic increase.", "status": "warning"},
            {"time_sec": 8, "event": "Worker thread pools approach saturation limit.", "status": "warning"},
            {"time_sec": 15, "event": "Circuit breakers shed non-essential background reporting queries." if cb else "Backlog queue fills up; TCP connections begin timing out.", "status": "info" if cb else "critical"},
            {"time_sec": 30, "event": "Auto-scaling policy triggers immediate +3 node capacity expansion.", "status": "info"},
            {"time_sec": 55, "event": "Rate limiters maintain checkout API availability at 100% SLA.", "status": "success" if cb else "warning"},
            {"time_sec": 85, "event": "New instances initialize; aggregate cluster throughput quadrupled.", "status": "success"},
        ]

    elif req.scenario == "db_unavailability":
        scenario_name = "Primary Database Instance Failure"
        description = "Primary relational database instance crashes; replication heartbeat halts."
        failed_count = 1
        surviving = total
        surviving_cpu_surge = 20.0

        if multi_az:
            impact = "Moderate (Transient Read-Only Mode During Failover)"
            rto_sec = 35 if cb else 75
            rpo_min = 1
            failed_req_pct = 3.5 if cb else 14.0
            mitigation = "Managed DB automatically promotes Multi-AZ standby replica to primary and updates internal DNS pointer."
        else:
            impact = "Catastrophic (Data Write Blackout)"
            rto_sec = 1200
            rpo_min = 30
            failed_req_pct = 88.0
            mitigation = "Migrate to Multi-AZ RDS / Aurora with automated cross-zone synchronous replication and zero-data-loss failover."

        timeline = [
            {"time_sec": 0, "event": "Primary database storage volume IOPS threshold breached; process hangs.", "status": "critical"},
            {"time_sec": 10, "event": "Application backend connections to DB pool time out.", "status": "critical"},
            {"time_sec": 20, "event": "Circuit breaker trips to open state, serving cached read responses." if cb else "Database connection pool exhausted; web tier begins failing with HTTP 500.", "status": "warning" if cb else "critical"},
            {"time_sec": 35, "event": "Automated Multi-AZ election promotes Standby Replica to new Primary." if multi_az else "DBA team manually restoring latest nightly snapshot.", "status": "info" if multi_az else "critical"},
            {"time_sec": 50, "event": "Internal DB DNS pointer repointed; application connection pool resets.", "status": "success"},
            {"time_sec": 70, "event": "Full write capabilities restored; circuit breaker resets to closed state.", "status": "success"},
        ]

    else:  # network_latency
        scenario_name = "Cross-AZ Network Latency & Packet Loss"
        description = "Transcontinental backbone link experiences 400ms latency degradation and 15% packet loss."
        failed_count = 0
        surviving = total
        surviving_cpu_surge = 35.0
        rto_sec = 25 if cb else 60
        rpo_min = 0
        failed_req_pct = 6.0 if cb else 15.0
        impact = "Moderate (High P99 Tail Latency)"
        mitigation = "Deploy AWS Global Accelerator or Cloudflare Anycast to route around congested public internet hops."

        timeline = [
            {"time_sec": 0, "event": "Upstream ISP fiber cut causes asymmetric routing and high packet drop.", "status": "warning"},
            {"time_sec": 10, "event": "TCP retransmission timers expire; P99 API latency increases from 25ms to 750ms.", "status": "critical"},
            {"time_sec": 22, "event": "Circuit breaker short-circuits cross-region queries to fallback local cache." if cb else "Worker threads tied up waiting for slow network sockets.", "status": "info" if cb else "warning"},
            {"time_sec": 35, "event": "Smart Anycast routing bypasses degraded internet exchange point.", "status": "info"},
            {"time_sec": 55, "event": "Network latency returns to nominal baseline (18ms round-trip).", "status": "success"},
        ]

    cloud_concepts = {
        "Fault Tolerance": "The architectural property of distributed systems to continue functioning correctly despite the complete failure of individual hardware or software components.",
        "High Availability (HA)": "System design ensuring a pre-agreed operational uptime percentage (e.g. 99.99% allows no more than 52.6 minutes total unplanned downtime per calendar year).",
        "Redundancy (N+1 vs 2N)": "N+1 provisions exactly one spare instance beyond peak workload demand. 2N provides full dual-redundant 100% standby infrastructure across independent failure domains.",
        "Disaster Recovery (RTO & RPO)": "Recovery Time Objective (RTO) is the maximum acceptable duration to restore service. Recovery Point Objective (RPO) is the maximum acceptable data loss window.",
        "Load Balancing": "Uniform distribution of incoming application traffic across an elastic target pool of backend instances with automated health check eviction.",
        "Circuit Breaker Pattern": "Fails fast when a downstream dependency (such as a database or microservice) is unhealthy, preventing thread pool exhaustion and catastrophic cascading failures.",
    }

    return FailureResponse(
        scenario_name=scenario_name,
        event_description=description,
        failed_instances=failed_count,
        surviving_instances=surviving,
        impact_level=impact,
        estimated_rto_seconds=rto_sec,
        estimated_rpo_minutes=rpo_min,
        failed_requests_estimate_pct=failed_req_pct,
        surviving_node_cpu_surge_pct=surviving_cpu_surge,
        mitigation_steps=[
            mitigation,
            "Enable aggressive Application Load Balancer health checks (unhealthy threshold: 2 consecutive failures).",
            "Deploy multi-AZ redundancy across at least two independent failure domains.",
            "Implement resilience patterns (hystrix/resilience4j circuit breakers and exponential backoff retry).",
        ],
        timeline_steps=timeline,
        cloud_concepts=cloud_concepts,
    )
