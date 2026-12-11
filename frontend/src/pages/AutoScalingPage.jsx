import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  ArrowUp,
  ArrowDown,
  Minus,
  Cpu,
  HardDrive,
  DollarSign,
  Activity,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Sparkles,
  IndianRupee,
  Server
} from 'lucide-react';
import MetricCard from '../components/MetricCard';
import TooltipHelp from '../components/TooltipHelp';
import { evaluateAutoScaling } from '../services/api';
import { useToast } from '../components/ToastContext';

export default function AutoScalingPage({ currency }) {
  const notify = useToast();
  const [params, setParams] = useState({
    current_instances: 2,
    current_cpu_utilization: 84.0,
    current_memory_utilization: 79.0,
    target_cpu_threshold: 70.0,
    traffic_trend: 'increasing',
    instance_hourly_cost_usd: 0.096,
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleEvaluate = async () => {
    try {
      setLoading(true);
      const res = await evaluateAutoScaling(params);
      setResult(res);
    } catch (err) {
      console.error('Auto-scaling evaluation failed:', err);
      notify('Failed to evaluate the auto-scaling policy. Check the local backend.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleEvaluate();
  }, []);

  const actionConfig = {
    scale_up: {
      color: 'text-amber-400 bg-amber-950/80 border-amber-800',
      icon: ArrowUp,
      title: 'SCALE OUT (ADD CAPACITY)',
      badge: 'Breached High Watermark (>75%)',
    },
    scale_down: {
      color: 'text-cyan-400 bg-cyan-950/80 border-cyan-800',
      icon: ArrowDown,
      title: 'SCALE IN (REDUCE CAPACITY)',
      badge: 'Underutilized Idle Waste (<30%)',
    },
    maintain: {
      color: 'text-emerald-400 bg-emerald-950/80 border-emerald-800',
      icon: Minus,
      title: 'MAINTAIN STEADY STATE',
      badge: 'Within Target Envelope',
    },
  };

  const currentAction = result ? actionConfig[result.action] || actionConfig.maintain : actionConfig.maintain;
  const ActionIcon = currentAction.icon;

  const costDiff = currency === 'INR'
    ? `₹${Math.abs(result?.monthly_cost_diff_inr || 0).toLocaleString()}`
    : `$${Math.abs(result?.monthly_cost_diff_usd || 0).toLocaleString()}`;

  return (
    <div className="space-y-6">
      {/* Parameter Adjustment Panel */}
      <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center">
              <TrendingUp className="w-5 h-5 text-cyan-400 mr-2.5" />
              Intelligent Auto-Scaling Engine & Capacity Right-Sizing
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Simulates reactive and predictive horizontal scaling policies. Evaluates CPU high watermarks (&gt;75%),
              memory pressure (&gt;80%), and low watermarks (&lt;30%) to calculate cost deltas.
            </p>
          </div>

          <button
            onClick={handleEvaluate}
            disabled={loading}
            className="flex items-center space-x-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold px-5 py-2.5 rounded-lg text-xs shadow-lg shadow-cyan-500/20 transition-all disabled:opacity-50 shrink-0"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Evaluating...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 fill-current" />
                <span>Evaluate Scaling Policy</span>
              </>
            )}
          </button>
        </div>

        {/* Sliders and Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-2">
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300">Current Nodes:</span>
              <span className="font-mono text-cyan-400">{params.current_instances} Instances</span>
            </div>
            <input
              type="range"
              min="1"
              max="50"
              value={params.current_instances}
              onChange={(e) => setParams({ ...params, current_instances: parseInt(e.target.value) })}
              className="w-full accent-cyan-400 h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300 flex items-center">
                Current CPU Load:
                <TooltipHelp text="Average utilization across active virtual machines." />
              </span>
              <span className={`font-mono font-bold ${params.current_cpu_utilization > 75 ? 'text-rose-400' : params.current_cpu_utilization < 30 ? 'text-cyan-400' : 'text-emerald-400'}`}>
                {params.current_cpu_utilization}%
              </span>
            </div>
            <input
              type="range"
              min="5"
              max="100"
              value={params.current_cpu_utilization}
              onChange={(e) => setParams({ ...params, current_cpu_utilization: parseFloat(e.target.value) })}
              className="w-full accent-cyan-400 h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300 flex items-center">
                Target CPU Threshold:
                <TooltipHelp text="Desired operating setpoint (typically 70%). Auto-scaling adjusts instance count to hit this level." />
              </span>
              <span className="font-mono text-blue-400">{params.target_cpu_threshold}%</span>
            </div>
            <input
              type="range"
              min="40"
              max="85"
              value={params.target_cpu_threshold}
              onChange={(e) => setParams({ ...params, target_cpu_threshold: parseFloat(e.target.value) })}
              className="w-full accent-blue-400 h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center">
              Traffic Trend Direction
              <TooltipHelp text="Directional momentum used in predictive step scaling." />
            </label>
            <select
              value={params.traffic_trend}
              onChange={(e) => setParams({ ...params, traffic_trend: e.target.value })}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="increasing">Increasing (Ramping Up)</option>
              <option value="sudden_spike">Sudden Flash Crowd (Surge)</option>
              <option value="stable">Stable (Predictable)</option>
              <option value="decreasing">Decreasing (Cooling Off)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Decision Highlight Banner */}
      {result && (
        <div className={`p-6 rounded-xl border-2 relative overflow-hidden shadow-md ${currentAction.color}`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start space-x-3.5">
              <div className="p-3 rounded-xl bg-black/30 border border-white/10 shrink-0 mt-1">
                <ActionIcon className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-black/40 border border-white/15">
                  {currentAction.badge}
                </span>
                <h3 className="text-xl font-black text-white mt-1.5">
                  {currentAction.title}
                </h3>
                <p className="text-xs text-white/90 mt-1 max-w-2xl leading-relaxed">
                  {result.reason}
                </p>
              </div>
            </div>

            <div className="shrink-0 bg-black/40 p-4 rounded-xl border border-white/10 text-center min-w-[170px]">
              <p className="text-[10px] font-bold text-white/70 uppercase">Monthly Cost Delta</p>
              <p className="text-xl font-black font-mono text-white mt-1">
                {result.monthly_cost_diff_usd >= 0 ? '+' : '-'}{costDiff}
                <span className="text-xs font-normal text-white/60">/mo</span>
              </p>
              <p className="text-[10px] text-white/80 font-medium mt-1">
                {result.added_or_removed_instances >= 0 ? `+${result.added_or_removed_instances}` : result.added_or_removed_instances} Nodes ({result.additional_capacity_rps >= 0 ? `+${result.additional_capacity_rps}` : result.additional_capacity_rps} RPS)
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Before vs After Side-by-Side Comparison */}
      {result && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Current State (Before) */}
          <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-[#1f293d] mb-4">
              <h3 className="text-sm font-bold text-white flex items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-500 mr-2" />
                Current Infrastructure State (Before)
              </h3>
              <span className="text-xs font-mono font-bold text-slate-400">Baseline</span>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Cluster Provisioning</span>
                <span className="font-mono font-bold text-white text-sm">
                  {result.comparison.before.instances} Instances
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Average CPU Utilization</span>
                <span className={`font-mono font-bold text-sm ${result.comparison.before.cpu_pct > 75 ? 'text-rose-400' : 'text-slate-200'}`}>
                  {result.comparison.before.cpu_pct}%
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Memory Utilization</span>
                <span className="font-mono font-bold text-slate-200 text-sm">
                  {result.comparison.before.memory_pct}%
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Aggregate RPS Capacity</span>
                <span className="font-mono font-bold text-white text-sm">
                  {result.comparison.before.aggregate_rps_capacity} RPS
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Monthly Run Rate</span>
                <span className="font-mono font-bold text-white text-sm">
                  {currency === 'INR' ? `₹${result.comparison.before.monthly_cost_inr.toLocaleString()}` : `$${result.comparison.before.monthly_cost_usd.toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Safety Headroom</span>
                <span className="font-mono font-bold text-slate-400 text-sm">
                  {result.comparison.before.headroom_pct}%
                </span>
              </div>
            </div>
          </div>

          {/* Recommended State (After) */}
          <div className="bg-[#111827] border border-cyan-500/50 rounded-xl p-6 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-[#1f293d] mb-4">
              <h3 className="text-sm font-bold text-white flex items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 mr-2 animate-pulse" />
                Projected Post-Scaling State (After)
              </h3>
              <span className="text-xs font-mono font-bold text-cyan-400">Optimized</span>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Cluster Provisioning</span>
                <span className="font-mono font-bold text-cyan-400 text-sm">
                  {result.comparison.after.instances} Instances
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Projected CPU Utilization</span>
                <span className="font-mono font-bold text-emerald-400 text-sm">
                  {result.comparison.after.cpu_pct}% (Target Aligned)
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Projected Memory Load</span>
                <span className="font-mono font-bold text-slate-200 text-sm">
                  {result.comparison.after.memory_pct}%
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">New Aggregate Capacity</span>
                <span className="font-mono font-bold text-cyan-400 text-sm">
                  {result.comparison.after.aggregate_rps_capacity} RPS
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">New Monthly Run Rate</span>
                <span className="font-mono font-bold text-white text-sm">
                  {currency === 'INR' ? `₹${result.comparison.after.monthly_cost_inr.toLocaleString()}` : `$${result.comparison.after.monthly_cost_usd.toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Safety Headroom</span>
                <span className="font-mono font-bold text-emerald-400 text-sm">
                  {result.comparison.after.headroom_pct}%
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cloud Auto-Scaling Policies Educational Deep Dive */}
      <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center">
          <Server className="w-4 h-4 text-cyan-400 mr-2" />
          Cloud Computing Principles: Auto-Scaling Policy Types
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-300">
          <div className="p-3.5 rounded-lg bg-[#161f30] border border-[#1f293d]">
            <p className="font-bold text-cyan-400 mb-1">Target Tracking Scaling</p>
            <p className="leading-relaxed">
              Maintains a metric (e.g. aggregate CPU at 70%) like a thermostat. Adds or removes instances in continuous proportion to traffic changes.
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-[#161f30] border border-[#1f293d]">
            <p className="font-bold text-blue-400 mb-1">Step Scaling</p>
            <p className="leading-relaxed">
              Applies tiered adjustments based on severity of breach (e.g., +1 node at 75% CPU, +3 nodes at 85% CPU, +6 nodes at 95% CPU).
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-[#161f30] border border-[#1f293d]">
            <p className="font-bold text-purple-400 mb-1">Cooldown Periods</p>
            <p className="leading-relaxed">
              Prevents "flapping" (rapid oscillations of scaling out and scaling in) by enforcing a 180s stabilization buffer between consecutive scaling activities.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
