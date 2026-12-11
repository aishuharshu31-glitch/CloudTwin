"""Cloud Cost Estimation and Optimization Engine.

Provides granular cost modeling comparing IaaS, PaaS, and Serverless architectures
with multi-currency support (INR ₹ and USD $) and configurable pricing parameters.

NOTE: All calculated costs are illustrative cloud infrastructure estimates
based on standard published on-demand rate tiers, not live AWS/Azure billing invoices.
"""
from typing import Dict, Any, List, Protocol
from ..models.schemas import CostRequest, CostResponse, CostBreakdownItem


HOURS_PER_MONTH = 730


class CloudPricingProvider(Protocol):
    """Protocol for cloud cost estimation providers (AWS, Azure, GCP, or Illustrative)."""
    def estimate(self, req: CostRequest) -> Dict[str, Any]:
        ...


class IllustrativePricingProvider:
    """Configurable FinOps estimation model using standard cloud pricing benchmarks."""

    def __init__(self, req: CostRequest):
        self.req = req
        self.vm_hourly = req.custom_iaas_vm_hourly or 0.096  # Standard 2 vCPU 4GB RAM node
        self.container_hourly = req.custom_paas_container_hourly or 0.038  # 1 vCPU 2GB container
        self.invocations_per_m = req.custom_serverless_per_million or 0.20  # AWS Lambda standard
        self.storage_per_gb = req.custom_storage_per_gb or 0.08  # EBS gp3 / Persistent Disk
        self.egress_per_gb = req.custom_egress_per_gb or 0.09  # Outbound internet transfer
        self.gb_second_rate = 0.0000166667
        self.api_gw_per_m = 1.00

    def calculate(self) -> Dict[str, Any]:
        reqs = self.req.monthly_requests
        exec_sec = self.req.avg_execution_ms / 1000.0
        mem_gb = self.req.allocated_memory_mb / 1024.0
        storage_gb = self.req.storage_gb
        egress_gb = self.req.data_transfer_gb

        # 1. IaaS MODEL
        avg_rps = reqs / 2_628_000.0
        peak_rps = avg_rps * 2.8
        iaas_vms_needed = max(2, int((peak_rps / 50.0) + 0.95))
        iaas_compute = iaas_vms_needed * self.vm_hourly * HOURS_PER_MONTH
        iaas_storage = (storage_gb * self.storage_per_gb) + (iaas_vms_needed * 3.5)
        iaas_network = max(0.0, (egress_gb - 100)) * self.egress_per_gb
        iaas_lb = 22.50
        iaas_total = round(iaas_compute + iaas_storage + iaas_network + iaas_lb, 2)

        # 2. PaaS MODEL
        container_units = max(2, int((avg_rps * 1.4 / 40.0) + 0.95))
        paas_compute = container_units * self.container_hourly * HOURS_PER_MONTH
        paas_storage = (storage_gb * (self.storage_per_gb * 1.4)) + 25.0
        paas_network = max(0.0, (egress_gb - 100)) * (self.egress_per_gb * 0.95)
        paas_platform = 15.0
        paas_total = round(paas_compute + paas_storage + paas_network + paas_platform, 2)

        # 3. Serverless MODEL
        inv_cost = (reqs / 1_000_000.0) * self.invocations_per_m
        gb_seconds = reqs * exec_sec * mem_gb
        lambda_compute = gb_seconds * self.gb_second_rate
        api_gw_cost = (reqs / 1_000_000.0) * self.api_gw_per_m
        serverless_storage = (storage_gb * 0.25) + ((reqs * 0.3 / 1_000_000.0) * 1.25)
        serverless_network = max(0.0, (egress_gb - 100)) * self.egress_per_gb
        serverless_total = round(inv_cost + lambda_compute + api_gw_cost + serverless_storage + serverless_network, 2)

        return {
            "iaas_total": iaas_total,
            "paas_total": paas_total,
            "serverless_total": serverless_total,
            "breakdown": [
                CostBreakdownItem(
                    category="Compute & Execution Time",
                    iaas_cost=round(iaas_compute, 2),
                    paas_cost=round(paas_compute, 2),
                    serverless_cost=round(lambda_compute, 2),
                ),
                CostBreakdownItem(
                    category="API Gateway & Invocations",
                    iaas_cost=0.0,
                    paas_cost=0.0,
                    serverless_cost=round(inv_cost + api_gw_cost, 2),
                ),
                CostBreakdownItem(
                    category="Persistent Storage & Backups",
                    iaas_cost=round(iaas_storage, 2),
                    paas_cost=round(paas_storage, 2),
                    serverless_cost=round(serverless_storage, 2),
                ),
                CostBreakdownItem(
                    category="Data Transfer (Network Egress)",
                    iaas_cost=round(iaas_network, 2),
                    paas_cost=round(paas_network, 2),
                    serverless_cost=round(serverless_network, 2),
                ),
                CostBreakdownItem(
                    category="Managed Services & Load Balancers",
                    iaas_cost=round(iaas_lb, 2),
                    paas_cost=round(paas_platform, 2),
                    serverless_cost=0.0,
                ),
            ],
            "assumptions": {
                "compute_iaas_hourly_vm": f"${self.vm_hourly:.3f} / hr (2 vCPU, 4GB RAM standard VM)",
                "compute_paas_hourly_container": f"${self.container_hourly:.3f} / hr (1 vCPU, 2GB container unit)",
                "serverless_invocations": f"${self.invocations_per_m:.2f} per 1,000,000 requests",
                "serverless_gb_second": f"${self.gb_second_rate:.8f} per GB-second compute",
                "api_gateway_http": f"${self.api_gw_per_m:.2f} per 1,000,000 HTTP requests",
                "storage_ssd_iaas": f"${self.storage_per_gb:.3f} / GB-month (EBS gp3)",
                "network_egress": f"${self.egress_per_gb:.3f} / GB (First 100 GB/mo free tier)",
                "inr_fx_rate": f"₹{self.req.inr_exchange_rate:.2f} per 1 USD",
                "pricing_type": "Configurable illustrative benchmarks (Not live cloud invoices)",
            }
        }


# Future extensibility providers for live AWS, Azure, GCP APIs:
class AWSPricingProvider:
    """Extension point: AWS Price List API integration."""
    pass

class AzurePricingProvider:
    """Extension point: Azure Retail Prices API integration."""
    pass

class GCPPricingProvider:
    """Extension point: Google Cloud Billing Catalog API integration."""
    pass


def estimate_cloud_cost(req: CostRequest) -> CostResponse:
    """Calculates comprehensive cloud cost models across architectural tiers with currency conversion."""
    provider = IllustrativePricingProvider(req)
    result = provider.calculate()

    iaas_total_usd = result["iaas_total"]
    paas_total_usd = result["paas_total"]
    serverless_total_usd = result["serverless_total"]

    inr_rate = req.inr_exchange_rate
    iaas_total_inr = round(iaas_total_usd * inr_rate, 2)
    paas_total_inr = round(paas_total_usd * inr_rate, 2)
    serverless_total_inr = round(serverless_total_usd * inr_rate, 2)

    cost_map = {"IaaS": iaas_total_usd, "PaaS": paas_total_usd, "Serverless": serverless_total_usd}
    most_economical = min(cost_map, key=cost_map.get)
    max_cost = max(cost_map.values())
    min_cost = min(cost_map.values())
    savings_usd = round(max_cost - min_cost, 2)
    savings_inr = round(savings_usd * inr_rate, 2)

    # Unit metrics
    reqs = max(1.0, req.monthly_requests)
    users = max(1, req.active_users)
    cost_per_1000 = {
        "iaas": round((iaas_total_usd / reqs) * 1000.0, 4),
        "paas": round((paas_total_usd / reqs) * 1000.0, 4),
        "serverless": round((serverless_total_usd / reqs) * 1000.0, 4),
    }
    cost_per_user = {
        "iaas": round(iaas_total_usd / users, 4),
        "paas": round(paas_total_usd / users, 4),
        "serverless": round(serverless_total_usd / users, 4),
    }

    if most_economical == "Serverless":
        summary = (
            f"Serverless is the most cost-efficient option at ${serverless_total_usd:.2f}/mo (₹{serverless_total_inr:,.0f}/mo), "
            f"saving ${savings_usd:.2f}/mo (₹{savings_inr:,.0f}/mo) over the highest alternative. "
            "Because your monthly traffic volume is moderate and spiky, paying strictly for invocation duration eliminates idle server waste."
        )
    elif most_economical == "PaaS":
        summary = (
            f"PaaS is the most economical deployment at ${paas_total_usd:.2f}/mo (₹{paas_total_inr:,.0f}/mo), "
            f"saving ${savings_usd:.2f}/mo (₹{savings_inr:,.0f}/mo). Managed container scaling provides "
            "cost-effective rightsizing without the manual server management overhead of IaaS."
        )
    else:
        summary = (
            f"IaaS is the most economical at ${iaas_total_usd:.2f}/mo (₹{iaas_total_inr:,.0f}/mo), "
            f"saving ${savings_usd:.2f}/mo (₹{savings_inr:,.0f}/mo). High continuous request density "
            "saturates dedicated virtual machines, making fixed instance costs vastly cheaper than per-request Serverless fees."
        )

    return CostResponse(
        iaas_total_usd=iaas_total_usd,
        paas_total_usd=paas_total_usd,
        serverless_total_usd=serverless_total_usd,
        iaas_total_inr=iaas_total_inr,
        paas_total_inr=paas_total_inr,
        serverless_total_inr=serverless_total_inr,
        most_economical=most_economical,
        potential_savings_usd=savings_usd,
        potential_savings_inr=savings_inr,
        cost_per_1000_requests_usd=cost_per_1000,
        cost_per_active_user_usd=cost_per_user,
        breakdown=result["breakdown"],
        pricing_assumptions=result["assumptions"],
        recommendation_summary=summary,
        pricing_provider="Configurable FinOps Engine (Extensible Architecture for AWS/Azure/GCP)",
    )
