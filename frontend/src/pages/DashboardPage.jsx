import React, { useState, useEffect } from 'react';
import {
  Server,
  Cpu,
  HardDrive,
  DollarSign,
  Activity,
  ShieldCheck,
  TrendingUp,
  RefreshCw,
  Play,
  ArrowUpRight,
  ShieldAlert,
  Layers,
  IndianRupee
} from 'lucide-react';
import {
  AreaChart, Area, LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import MetricCard from '../components/MetricCard';
import AlertBanner from '../components/AlertBanner';
import TooltipHelp from '../components/TooltipHelp';
import { fetchDashboard, fetchHistory } from '../services/api';
import PageIntro from '../components/PageIntro';

const COLORS = ['#06b6d4', '#3b82f6', '#8b5cf6', '#10b981'];

export default function DashboardPage({ currency, setActiveTab, onQuickSimulate, isSimulating }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [historySummary, setHistorySummary] = useState({ failures: 0, architectures: 0 });

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchDashboard();
      setData(res);
      setError(null);
    } catch (err) {
      console.error('Error fetching dashboard:', err);
      setError('Unable to connect to backend API. Please ensure FastAPI server is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    fetchHistory().then((records) => {
      let architectures = 0;
      try { architectures = JSON.parse(localStorage.getItem('cloudtwin.architecture.designs.v1') || '[]').length; } catch { architectures = 0; }
      setHistorySummary({ failures: records.filter((item) => item.module === 'failure').length, architectures });
    }).catch(() => {});
  }, []);

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin" />
        <p className="text-sm text-slate-400">Loading simulated cloud telemetry...</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="p-6 bg-rose-950/30 border border-rose-900/50 rounded-xl text-rose-200">
        <p className="font-bold mb-1">Backend Connection Issue</p>
        <p className="text-sm opacity-80">{error}</p>
        <button
          onClick={loadData}
          className="mt-4 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const costValue = currency === 'INR'
    ? `₹${kpis.estimated_monthly_cost_inr?.toLocaleString()}`
    : `$${kpis.estimated_monthly_cost_usd?.toLocaleString()}`;

  return (
    <div className="space-y-6">
      <PageIntro section="Workspace overview" title="CloudTwin Overview" description="Explore saved simulation telemetry and local design activity. Provider access remains a separate, unverified status." />
      {/* Alert Banner */}
      <AlertBanner alerts={data?.system_alerts} />

      {/* Data Source & Status Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-[#111827] border border-[#1f293d] rounded-xl text-xs">
        <div className="flex items-center space-x-2">
          <span className="font-semibold text-slate-300">Data Origin:</span>
          {kpis.data_source === 'persisted_simulation' ? (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-semibold bg-emerald-950/80 text-emerald-400 border border-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5 animate-pulse" />
              Persisted Telemetry (Actual Simulation Measurements)
            </span>
          ) : (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-semibold bg-cyan-950/80 text-cyan-400 border border-cyan-800">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 mr-1.5" />
              Initial Baseline Seed (Run Simulation to stream live data)
            </span>
          )}
        </div>
        <div className="text-slate-400 font-mono text-[11px]">
          Latest: {kpis.simulation_status}
        </div>
      </div>

      <section className="overview-signal-grid" aria-label="Workspace activity summary">
        <button className="overview-signal surface-panel" onClick={() => setActiveTab('architecture')}><span>Saved architecture designs</span><strong>{historySummary.architectures}</strong><small>Stored in this browser</small></button>
        <button className="overview-signal surface-panel" onClick={() => { setActiveTab('history'); }}><span>Failure experiments</span><strong>{historySummary.failures}</strong><small>Persisted local history records</small></button>
        <button className="overview-signal surface-panel" onClick={() => setActiveTab('aws')}><span>AWS connection</span><strong className="overview-unverified">Unverified</strong><small>No live provider identity check</small></button>
      </section>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <MetricCard
          title="Active Instances"
          value={kpis.active_instances || 0}
          unit="Nodes"
          subtitle="Simulated cluster"
          icon={Server}
          status="normal"
        />
        <MetricCard
          title="CPU Utilization"
          value={kpis.cpu_utilization || 0}
          unit="%"
          subtitle="Target: <75%"
          icon={Cpu}
          status={kpis.cpu_utilization > 75 ? 'danger' : kpis.cpu_utilization > 60 ? 'warning' : 'success'}
          trend={{ label: kpis.cpu_utilization > 75 ? 'High Load' : 'Nominal', positive: kpis.cpu_utilization <= 75 }}
        />
        <MetricCard
          title="Memory Usage"
          value={kpis.memory_utilization || 0}
          unit="%"
          subtitle="Working set buffer"
          icon={HardDrive}
          status={kpis.memory_utilization > 80 ? 'warning' : 'normal'}
        />
        <MetricCard
          title="Modeled Monthly Cost"
          value={costValue}
          unit={`/${currency}`}
          subtitle="Illustrative estimate"
          icon={currency === 'INR' ? IndianRupee : DollarSign}
          status="normal"
        />
        <MetricCard
          title="Incoming Traffic"
          value={kpis.incoming_rps || 0}
          unit="RPS"
          subtitle="Simulated throughput"
          icon={Activity}
          status="normal"
        />
        <MetricCard
          title="Health Score"
          value={kpis.health_score || 0}
          unit="/100"
          subtitle={kpis.health_score > 85 ? 'Optimal SLA' : 'Degraded SLA'}
          icon={ShieldCheck}
          status={kpis.health_score > 80 ? 'success' : 'warning'}
        />
      </div>

      {/* Primary Telemetry Charts (2 Columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CPU Utilization Over Time */}
        <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center">
                CPU Utilization Over Time
                <TooltipHelp text="Tracks cluster average CPU against the 75% auto-scaling threshold." />
              </h2>
              <p className="text-xs text-slate-400">Aggregated cluster core workload</p>
            </div>
            <span className="text-xs font-mono font-bold text-cyan-400 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800/40">
              {kpis.cpu_utilization}% Current
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.cpu_history || []}>
                <defs>
                  <linearGradient id="cpuGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f293d" vertical={false} />
                <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
                <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} unit="%" />
                <Tooltip
                  contentStyle={{ backgroundColor: '#161f30', borderColor: '#2b3954', borderRadius: '8px', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="cpu" stroke="#06b6d4" strokeWidth={2} fillOpacity={1} fill="url(#cpuGradient)" name="CPU %" />
                <Line type="monotone" dataKey="threshold" stroke="#ef4444" strokeDasharray="4 4" strokeWidth={1.5} dot={false} name="Threshold (75%)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Memory Utilization Over Time */}
        <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center">
                Memory Utilization Over Time
                <TooltipHelp text="RAM consumption by active connections and application resident memory." />
              </h2>
              <p className="text-xs text-slate-400">RAM allocation & buffer capacity</p>
            </div>
            <span className="text-xs font-mono font-bold text-blue-400 bg-blue-950/60 px-2 py-0.5 rounded border border-blue-800/40">
              {kpis.memory_utilization}% Current
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.memory_history || []}>
                <defs>
                  <linearGradient id="memGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f293d" vertical={false} />
                <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
                <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} unit="%" />
                <Tooltip
                  contentStyle={{ backgroundColor: '#161f30', borderColor: '#2b3954', borderRadius: '8px', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="memory" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#memGradient)" name="RAM %" />
                <Line type="monotone" dataKey="threshold" stroke="#f59e0b" strokeDasharray="4 4" strokeWidth={1.5} dot={false} name="Alert Ceiling (80%)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Secondary Graphs: Traffic & Cost Comparison & Resource Allocation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Incoming Traffic & P95 Latency */}
        <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-white">Incoming Traffic & Latency</h2>
              <p className="text-xs text-slate-400">Requests/sec and P95 response delay</p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.traffic_history || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f293d" vertical={false} />
                <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#161f30', borderColor: '#2b3954', borderRadius: '8px', fontSize: '12px' }} />
                <Line type="monotone" dataKey="rps" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} name="RPS" />
                <Line type="monotone" dataKey="p95_latency" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} name="P95 Latency (ms)" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cost Comparison by Architecture */}
        <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-white">Cost by Architecture</h2>
              <p className="text-xs text-slate-400">Monthly estimated spend ({currency})</p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.cost_comparison || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f293d" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#161f30', borderColor: '#2b3954', borderRadius: '8px', fontSize: '12px' }} />
                <Bar
                  dataKey={currency === 'INR' ? 'inr' : 'usd'}
                  fill="#06b6d4"
                  radius={[4, 4, 0, 0]}
                  name={`Cost (${currency})`}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Resource Allocation */}
        <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-white">Resource Allocation</h2>
              <p className="text-xs text-slate-400">Cost & capacity breakdown</p>
            </div>
          </div>
          <div className="h-44 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.resource_allocation || []}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={70}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {(data?.resource_allocation || []).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color || COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#161f30', borderColor: '#2b3954', borderRadius: '8px', fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            {(data?.resource_allocation || []).map((item, idx) => (
              <div key={idx} className="flex items-center space-x-2 text-xs">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-slate-300 truncate">{item.name}</span>
                <span className="text-slate-400 font-mono ml-auto">{item.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Section: Recommendations & Recent History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Optimization Recommendations */}
        <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-white flex items-center">
              <TrendingUp className="w-4 h-4 text-cyan-400 mr-2" />
              Intelligent Optimization Recommendations
            </h2>
            <button
              onClick={() => setActiveTab('cost')}
              className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center font-medium"
            >
              Analyze <ArrowUpRight className="w-3.5 h-3.5 ml-0.5" />
            </button>
          </div>

          <div className="space-y-3">
            {data?.recommendations?.map((rec) => (
              <div
                key={rec.id}
                className="p-3.5 rounded-lg bg-[#161f30] border border-[#1f293d] hover:border-cyan-500/30 transition-colors"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-white">{rec.title}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                    rec.urgency === 'High' ? 'bg-rose-950 text-rose-300 border border-rose-800' :
                    rec.urgency === 'Medium' ? 'bg-amber-950 text-amber-300 border border-amber-800' :
                    'bg-slate-800 text-slate-300'
                  }`}>
                    {rec.urgency} Urgency
                  </span>
                </div>
                <p className="text-xs text-slate-300">{rec.impact}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Simulation Runs */}
        <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-white flex items-center">
              <Activity className="w-4 h-4 text-blue-400 mr-2" />
              Recent Workload Simulations
            </h2>
            <button
              onClick={() => setActiveTab('history')}
              className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center font-medium"
            >
              Full History <ArrowUpRight className="w-3.5 h-3.5 ml-0.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {data?.recent_simulations && data.recent_simulations.length > 0 ? (
              data.recent_simulations.map((sim) => (
                <div
                  key={sim.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-[#161f30] border border-[#1f293d] text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{sim.name}</p>
                    <p className="text-slate-400 text-[11px]">
                      {sim.instances} Nodes • Profile: {sim.profile} • {sim.created_at}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold text-cyan-400">{sim.peak_rps} RPS</p>
                    <p className={`text-[11px] font-medium ${sim.success_rate >= 99 ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {sim.success_rate}% Success
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-slate-400 text-xs">
                No simulations recorded yet. Run your first simulation to generate historical logs!
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
