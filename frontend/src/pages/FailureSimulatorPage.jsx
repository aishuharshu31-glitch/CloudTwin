import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Flame,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Server,
  Database,
  WifiOff,
  Zap,
  Clock,
  ArrowRight,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  Cpu
} from 'lucide-react';
import MetricCard from '../components/MetricCard';
import TooltipHelp from '../components/TooltipHelp';
import { simulateFailure } from '../services/api';
import { useToast } from '../components/ToastContext';

export default function FailureSimulatorPage() {
  const notify = useToast();
  const [params, setParams] = useState({
    scenario: 'single_node_crash',
    total_instances: 4,
    has_load_balancer: true,
    has_redundancy_az: true,
    has_circuit_breaker: true,
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleSimulate = async () => {
    try {
      setLoading(true);
      const res = await simulateFailure(params);
      setResult(res);
    } catch (err) {
      console.error('Failure simulation failed:', err);
      notify('Could not run the failure scenario. Check the local backend.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleSimulate();
  }, []);

  const scenarios = [
    { id: 'single_node_crash', label: 'Single Node Crash', icon: Server, desc: 'Hardware fault takes down 1 instance' },
    { id: 'multi_node_crash', label: 'Availability Zone Outage', icon: Flame, desc: '50% of cluster nodes down across AZ-a' },
    { id: 'traffic_overload', label: 'Flash Crowd Overload', icon: Zap, desc: '400% surge floods web queues' },
    { id: 'db_unavailability', label: 'Primary DB Outage', icon: Database, desc: 'Primary relational DB process hangs' },
    { id: 'network_latency', label: 'Cross-AZ Network Latency', icon: WifiOff, desc: '400ms latency spike and 15% packet drop' },
  ];

  const impactStyles = {
    'Low (Graceful Degraded State)': 'text-emerald-400 bg-emerald-950/80 border-emerald-800',
    'Moderate (High Load on Secondary AZ)': 'text-amber-400 bg-amber-950/80 border-amber-800',
    'Moderate (Rate Limited & Graceful Shedding)': 'text-amber-400 bg-amber-950/80 border-amber-800',
    'Moderate (Transient Read-Only Mode During Failover)': 'text-amber-400 bg-amber-950/80 border-amber-800',
    'Moderate (High P99 Tail Latency)': 'text-amber-400 bg-amber-950/80 border-amber-800',
    'Catastrophic (Total Service Blackout)': 'text-rose-400 bg-rose-950/80 border-rose-800',
    'Catastrophic (Data Write Blackout)': 'text-rose-400 bg-rose-950/80 border-rose-800',
  };

  return (
    <div className="space-y-6">
      {/* Control Panel */}
      <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center">
              <ShieldAlert className="w-5 h-5 text-rose-400 mr-2.5" />
              Chaos Engineering & Failure Recovery Simulator
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Inject hardware faults, zone outages, and traffic floods to analyze system resiliency, failover times (RTO), and blast radius.
            </p>
          </div>

          <button
            onClick={handleSimulate}
            disabled={loading}
            className="flex items-center space-x-2 bg-gradient-to-r from-rose-500 to-amber-600 hover:from-rose-400 hover:to-amber-500 text-slate-950 font-bold px-5 py-2.5 rounded-lg text-xs shadow-lg shadow-rose-500/20 transition-all disabled:opacity-50 shrink-0"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Injecting Chaos...</span>
              </>
            ) : (
              <>
                <Flame className="w-4 h-4 fill-current" />
                <span>Inject Fault & Simulate</span>
              </>
            )}
          </button>
        </div>

        {/* Scenario Selection */}
        <div className="mb-6">
          <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
            Select Failure Scenario
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {scenarios.map((s) => {
              const active = params.scenario === s.id;
              const Icon = s.icon;
              return (
                <button
                  key={s.id}
                  onClick={() => setParams({ ...params, scenario: s.id })}
                  className={`p-3.5 rounded-lg border text-left transition-all ${
                    active
                      ? 'bg-rose-950/50 border-rose-500 text-white shadow-sm'
                      : 'bg-[#161f30] border-[#1f293d] text-slate-400 hover:text-white hover:border-[#2b3954]'
                  }`}
                >
                  <Icon className={`w-4 h-4 mb-2 ${active ? 'text-rose-400' : 'text-slate-400'}`} />
                  <p className={`text-xs font-bold ${active ? 'text-rose-300' : 'text-slate-200'}`}>
                    {s.label}
                  </p>
                  <p className="text-[10px] mt-1 line-clamp-1">{s.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Architectural Defenses & Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-4 border-t border-[#1f293d]">
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300">Cluster Size:</span>
              <span className="font-mono text-cyan-400">{params.total_instances} Nodes</span>
            </div>
            <input
              type="range"
              min="2"
              max="16"
              value={params.total_instances}
              onChange={(e) => setParams({ ...params, total_instances: parseInt(e.target.value) })}
              className="w-full accent-cyan-400 h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-[#161f30] border border-[#1f293d]">
            <div>
              <p className="text-xs font-bold text-white">Load Balancer (ALB)</p>
              <p className="text-[10px] text-slate-400">Health-check routing</p>
            </div>
            <button
              onClick={() => setParams({ ...params, has_load_balancer: !params.has_load_balancer })}
              className={`p-1 rounded transition-colors ${params.has_load_balancer ? 'text-emerald-400' : 'text-slate-500'}`}
            >
              {params.has_load_balancer ? <ToggleRight className="w-6 h-6" /> : <ToggleLeft className="w-6 h-6" />}
            </button>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-[#161f30] border border-[#1f293d]">
            <div>
              <p className="text-xs font-bold text-white">Multi-AZ Redundancy</p>
              <p className="text-[10px] text-slate-400">Cross-datacenter failover</p>
            </div>
            <button
              onClick={() => setParams({ ...params, has_redundancy_az: !params.has_redundancy_az })}
              className={`p-1 rounded transition-colors ${params.has_redundancy_az ? 'text-emerald-400' : 'text-slate-500'}`}
            >
              {params.has_redundancy_az ? <ToggleRight className="w-6 h-6" /> : <ToggleLeft className="w-6 h-6" />}
            </button>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-[#161f30] border border-[#1f293d]">
            <div>
              <p className="text-xs font-bold text-white">Circuit Breaker</p>
              <p className="text-[10px] text-slate-400">Prevents cascading collapse</p>
            </div>
            <button
              onClick={() => setParams({ ...params, has_circuit_breaker: !params.has_circuit_breaker })}
              className={`p-1 rounded transition-colors ${params.has_circuit_breaker ? 'text-emerald-400' : 'text-slate-500'}`}
            >
              {params.has_circuit_breaker ? <ToggleRight className="w-6 h-6" /> : <ToggleLeft className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* KPI Overview */}
      {result && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <MetricCard
            title="Recovery Time (RTO)"
            value={`${result.estimated_rto_seconds}s`}
            subtitle="To fully healthy state"
            icon={Clock}
            status={result.estimated_rto_seconds <= 60 ? 'success' : 'danger'}
          />
          <MetricCard
            title="Data Loss Risk (RPO)"
            value={`${result.estimated_rpo_minutes} min`}
            subtitle="Window of unsynced writes"
            icon={Database}
            status={result.estimated_rpo_minutes === 0 ? 'success' : 'warning'}
          />
          <MetricCard
            title="Failed Requests"
            value={`${result.failed_requests_estimate_pct}%`}
            subtitle="During transient failover"
            icon={ShieldAlert}
            status={result.failed_requests_estimate_pct < 5 ? 'success' : 'danger'}
          />
          <MetricCard
            title="Surviving Load Surge"
            value={`+${result.surviving_node_cpu_surge_pct}%`}
            subtitle={`${result.surviving_instances} surviving nodes`}
            icon={Cpu}
            status={result.surviving_node_cpu_surge_pct > 60 ? 'danger' : 'warning'}
          />
        </div>
      )}

      {/* Impact & Mitigation Banner */}
      {result && (
        <div className="p-5 rounded-xl bg-[#161f30] border border-[#2b3954] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold text-white uppercase tracking-wider">Impact Assessment:</span>
              <span className={`text-xs font-bold px-2 py-0.5 rounded border ${impactStyles[result.impact_level] || 'text-amber-400'}`}>
                {result.impact_level}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-2">
              <strong>Event:</strong> {result.event_description}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              <strong>Primary Mitigation:</strong> {result.mitigation_steps[0]}
            </p>
          </div>
        </div>
      )}

      {/* Step-by-Step Incident Recovery Timeline */}
      {result && (
        <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
          <h3 className="text-sm font-bold text-white mb-4 flex items-center">
            <Clock className="w-4 h-4 text-cyan-400 mr-2" />
            Chronological Incident & Recovery Timeline
          </h3>
          <div className="space-y-3 relative pl-6 border-l border-[#1f293d] ml-3">
            {result.timeline_steps.map((step, idx) => {
              const statusDot = {
                critical: 'bg-rose-500 ring-rose-950',
                warning: 'bg-amber-500 ring-amber-950',
                info: 'bg-cyan-500 ring-cyan-950',
                success: 'bg-emerald-500 ring-emerald-950',
              }[step.status] || 'bg-slate-400';

              return (
                <div key={idx} className="relative group">
                  <span className={`absolute -left-[31px] top-1 w-3 h-3 rounded-full ring-4 ${statusDot}`} />
                  <div className="p-3 rounded-lg bg-[#161f30] border border-[#1f293d] flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-cyan-400 shrink-0 mr-3">T + {step.time_sec}s</span>
                    <span className="text-slate-200 flex-1">{step.event}</span>
                    <span className="text-[10px] font-bold uppercase font-mono text-slate-500 px-2 py-0.5 rounded bg-black/40 ml-2">
                      {step.status}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Cloud Reliability Theory Reference Cards */}
      {result?.cloud_concepts && (
        <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center">
            <ShieldCheck className="w-4 h-4 text-emerald-400 mr-2" />
            Core Cloud Computing Reliability Concepts
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {Object.entries(result.cloud_concepts).map(([concept, desc]) => (
              <div key={concept} className="p-3.5 rounded-lg bg-[#161f30] border border-[#1f293d]">
                <h4 className="font-bold text-cyan-400 mb-1">{concept}</h4>
                <p className="text-slate-300 leading-relaxed text-[11px]">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
