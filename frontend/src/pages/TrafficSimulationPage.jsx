import React, { useState, useEffect } from 'react';
import {
  Activity,
  Play,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  HardDrive,
  Clock,
  Flame,
  ShieldAlert,
  Server,
  Zap,
  Sliders
} from 'lucide-react';
import {
  AreaChart, Area, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import MetricCard from '../components/MetricCard';
import TooltipHelp from '../components/TooltipHelp';
import { runSimulation } from '../services/api';
import { useToast } from '../components/ToastContext';

export default function TrafficSimulationPage({ onSimulationFinished, initialConfig }) {
  const notify = useToast();
  const [config, setConfig] = useState(() => ({
    profile: 'normal',
    virtual_users: 80,
    request_rate: 1.0,
    duration_seconds: 30,
    server_instances: 3,
    instance_type: 'standard_2vcpu_4gb',
    save_to_history: true,
    ...(initialConfig || {}),
  }));

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleSimulate = async (customConfig = null) => {
    const payload = customConfig || config;
    try {
      setLoading(true);
      const res = await runSimulation(payload);
      setResult(res);
      if (onSimulationFinished) {
        onSimulationFinished();
      }
    } catch (err) {
      console.error('Simulation error:', err);
      notify('Failed to run traffic simulation. Ensure the local backend is running.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleSimulate();
  }, []);

  const profiles = [
    { id: 'low', label: 'Low Traffic', desc: 'Mild 30% baseline load' },
    { id: 'normal', label: 'Normal Traffic', desc: 'Sinusoidal daytime cycle (~65% capacity)' },
    { id: 'high', label: 'High Traffic', desc: 'Sustained peak pressure (~85-95%)' },
    { id: 'spike', label: 'Sudden Spike', desc: 'Sharp 250% surge flash crowd / DDoS' },
    { id: 'custom', label: 'Custom Traffic', desc: 'User configured parametric curve' },
  ];

  const summary = result?.summary;

  return (
    <div className="space-y-6">
      {/* Simulation Controls Card */}
      <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center">
              <Activity className="w-5 h-5 text-cyan-400 mr-2.5" />
              Traffic Simulation Engine & Queue Saturation Modeling
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Simulates realistic client traffic, server thread pool queuing, M/M/c latency degradation, and dropped requests under load.
            </p>
          </div>

          <button
            onClick={() => handleSimulate()}
            disabled={loading}
            className="flex items-center space-x-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold px-5 py-2.5 rounded-lg text-xs shadow-lg shadow-cyan-500/20 transition-all disabled:opacity-50 shrink-0"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Simulating Telemetry...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Run Workload Simulation</span>
              </>
            )}
          </button>
        </div>

        {/* Traffic Profile Selector */}
        <div className="mb-6">
          <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
            Workload Profile Pattern
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {profiles.map((p) => {
              const active = config.profile === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    const updated = { ...config, profile: p.id };
                    setConfig(updated);
                    handleSimulate(updated);
                  }}
                  className={`p-3 rounded-lg border text-left transition-all ${
                    active
                      ? 'bg-cyan-950/60 border-cyan-400 text-white shadow-sm'
                      : 'bg-[#161f30] border-[#1f293d] text-slate-400 hover:text-slate-200 hover:border-[#2b3954]'
                  }`}
                >
                  <p className={`text-xs font-bold ${active ? 'text-cyan-400' : 'text-slate-200'}`}>
                    {p.label}
                  </p>
                  <p className="text-[10px] mt-1 line-clamp-1">{p.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sliders Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-4 border-t border-[#1f293d]">
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300">Virtual Users:</span>
              <span className="font-mono text-cyan-400">{config.virtual_users.toLocaleString()}</span>
            </div>
            <input
              type="range"
              min="50"
              max="5000"
              step="50"
              value={config.virtual_users}
              onChange={(e) => setConfig({ ...config, virtual_users: parseInt(e.target.value) })}
              className="w-full accent-cyan-400 h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300">Request Rate / User:</span>
              <span className="font-mono text-cyan-400">{config.request_rate} RPS</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="10.0"
              step="0.5"
              value={config.request_rate}
              onChange={(e) => setConfig({ ...config, request_rate: parseFloat(e.target.value) })}
              className="w-full accent-cyan-400 h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300">Server Nodes:</span>
              <span className="font-mono text-cyan-400">{config.server_instances} Instances</span>
            </div>
            <input
              type="range"
              min="1"
              max="20"
              step="1"
              value={config.server_instances}
              onChange={(e) => setConfig({ ...config, server_instances: parseInt(e.target.value) })}
              className="w-full accent-cyan-400 h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300">Duration:</span>
              <span className="font-mono text-cyan-400">{config.duration_seconds} Seconds</span>
            </div>
            <input
              type="range"
              min="10"
              max="60"
              step="5"
              value={config.duration_seconds}
              onChange={(e) => setConfig({ ...config, duration_seconds: parseInt(e.target.value) })}
              className="w-full accent-cyan-400 h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Summary KPI Badges */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
          <MetricCard
            title="Cluster Capacity"
            value={summary.aggregate_capacity_rps ? summary.aggregate_capacity_rps.toLocaleString() : (config.server_instances * 55).toLocaleString()}
            unit="RPS"
            subtitle={`${config.server_instances} Nodes (${summary.avg_load_pct || 0}% load)`}
            icon={Server}
            status="normal"
          />
          <MetricCard
            title="Peak Throughput"
            value={summary.peak_rps.toLocaleString()}
            unit="RPS"
            subtitle={`Avg: ${summary.avg_rps} RPS`}
            icon={Zap}
            status="normal"
          />
          <MetricCard
            title="Avg CPU Load"
            value={summary.avg_cpu_pct}
            unit="%"
            subtitle={`Peak: ${summary.peak_cpu_pct}%`}
            icon={Cpu}
            status={summary.peak_cpu_pct > 85 ? 'danger' : summary.avg_cpu_pct > 70 ? 'warning' : 'success'}
          />
          <MetricCard
            title="Avg RAM Load"
            value={summary.avg_memory_pct}
            unit="%"
            subtitle="Buffer working set"
            icon={HardDrive}
            status="normal"
          />
          <MetricCard
            title="Avg Latency"
            value={summary.avg_latency_ms}
            unit="ms"
            subtitle={`P95: ${summary.p95_latency_ms} ms`}
            icon={Clock}
            status={summary.avg_latency_ms > 200 ? 'danger' : summary.avg_latency_ms > 80 ? 'warning' : 'normal'}
          />
          <MetricCard
            title="Success Rate"
            value={summary.overall_success_rate}
            unit="%"
            subtitle={`${summary.total_dropped_requests} dropped`}
            icon={summary.overall_success_rate >= 99 ? CheckCircle2 : ShieldAlert}
            status={summary.overall_success_rate >= 99 ? 'success' : 'danger'}
          />
          <MetricCard
            title="Saturation State"
            value={summary.is_saturated ? 'SATURATED' : 'STABLE'}
            subtitle={summary.bottleneck_identified.split(' ')[0]}
            icon={Flame}
            status={summary.is_saturated ? 'danger' : 'success'}
          />
        </div>
      )}

      {/* Identified Bottleneck & Action Banner */}
      {summary && (
        <div className={`p-4 rounded-xl border flex items-start space-x-3 ${
          summary.is_saturated
            ? 'bg-rose-950/40 border-rose-800/80 text-rose-200'
            : 'bg-emerald-950/40 border-emerald-800/80 text-emerald-200'
        }`}>
          {summary.is_saturated ? (
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-sm text-white">
                Identified Bottleneck: {summary.bottleneck_identified}
              </span>
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-black/40">
                {summary.is_saturated ? 'Action Required' : 'Optimal Band'}
              </span>
            </div>
            <p className="text-xs mt-1 text-slate-300">
              <strong>Recommendation: </strong> {summary.recommended_action}
            </p>
          </div>
        </div>
      )}

      {/* Telemetry Charts (4 Detailed Visualizations) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Incoming RPS Curve */}
        <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-bold text-white flex items-center">
              Incoming Workload & RPS Curve
              <TooltipHelp text="Tracks incoming client request rate per second over simulation duration." />
            </h3>
            <span className="text-xs font-mono text-cyan-400">RPS over time</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={result?.time_series || []}>
                <defs>
                  <linearGradient id="rpsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f293d" vertical={false} />
                <XAxis dataKey="timestamp" stroke="#64748b" fontSize={11} unit="s" />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#161f30', borderColor: '#2b3954', borderRadius: '8px', fontSize: '12px' }} />
                <Area type="monotone" dataKey="incoming_rps" stroke="#06b6d4" strokeWidth={2} fillOpacity={1} fill="url(#rpsGrad)" name="Incoming RPS" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: CPU & Memory Saturation */}
        <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-bold text-white flex items-center">
              CPU & Memory Saturation
              <TooltipHelp text="Shows non-linear queuing CPU saturation and memory working set." />
            </h3>
            <span className="text-xs font-mono text-blue-400">Utilization %</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={result?.time_series || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f293d" vertical={false} />
                <XAxis dataKey="timestamp" stroke="#64748b" fontSize={11} unit="s" />
                <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} unit="%" />
                <Tooltip contentStyle={{ backgroundColor: '#161f30', borderColor: '#2b3954', borderRadius: '8px', fontSize: '12px' }} />
                <Line type="monotone" dataKey="cpu_utilization" stroke="#ef4444" strokeWidth={2} dot={false} name="CPU %" />
                <Line type="monotone" dataKey="memory_utilization" stroke="#3b82f6" strokeWidth={2} dot={false} name="RAM %" />
                <Line type="monotone" dataKey="server_load_pct" stroke="#f59e0b" strokeDasharray="3 3" dot={false} name="Load Ratio %" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Response Time / Latency Hockey Stick Curve */}
        <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-bold text-white flex items-center">
              Response Time (Queuing Hockey-Stick Curve)
              <TooltipHelp text="Demonstrates Pollaczek-Khinchine / M/M/c queuing theory: response time spikes exponentially as load approaches 100%." />
            </h3>
            <span className="text-xs font-mono text-purple-400">Latency (ms)</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={result?.time_series || []}>
                <defs>
                  <linearGradient id="latencyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f293d" vertical={false} />
                <XAxis dataKey="timestamp" stroke="#64748b" fontSize={11} unit="s" />
                <YAxis stroke="#64748b" fontSize={11} unit="ms" />
                <Tooltip contentStyle={{ backgroundColor: '#161f30', borderColor: '#2b3954', borderRadius: '8px', fontSize: '12px' }} />
                <Area type="monotone" dataKey="response_time_ms" stroke="#8b5cf6" strokeWidth={2} fillOpacity={1} fill="url(#latencyGrad)" name="Latency (ms)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 4: Success Rate & Dropped Packets */}
        <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-bold text-white flex items-center">
              Success Rate & Dropped Requests
              <TooltipHelp text="Shows dropped connection timeouts when incoming load exceeds cluster processing capacity." />
            </h3>
            <span className="text-xs font-mono text-emerald-400">Reliability %</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={result?.time_series || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f293d" vertical={false} />
                <XAxis dataKey="timestamp" stroke="#64748b" fontSize={11} unit="s" />
                <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} unit="%" />
                <Tooltip contentStyle={{ backgroundColor: '#161f30', borderColor: '#2b3954', borderRadius: '8px', fontSize: '12px' }} />
                <Line type="monotone" dataKey="success_rate_pct" stroke="#10b981" strokeWidth={2} dot={false} name="Success %" />
                <Line type="monotone" dataKey="dropped_requests_sec" stroke="#f43f5e" strokeWidth={2} dot={false} name="Dropped/s" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Mathematical Assumptions Accordion */}
      {result?.assumptions && (
        <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 text-xs">
          <h4 className="font-bold text-white mb-2 uppercase text-[11px] tracking-wider text-slate-400">
            Mathematical Assumptions & Deterministic Formulas
          </h4>
          <ul className="space-y-1.5 text-slate-300">
            {result.assumptions.map((assump, i) => (
              <li key={i} className="flex items-start">
                <span className="text-cyan-400 font-bold mr-2">•</span>
                <span>{assump}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
