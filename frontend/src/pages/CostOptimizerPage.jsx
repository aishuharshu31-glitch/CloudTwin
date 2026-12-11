import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  IndianRupee,
  TrendingDown,
  Download,
  Sparkles,
  RefreshCw,
  Layers,
  CheckCircle2,
  PieChart as PieIcon,
  BarChart2,
  HardDrive,
  FileSpreadsheet,
  Info
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import MetricCard from '../components/MetricCard';
import TooltipHelp from '../components/TooltipHelp';
import { estimateCost } from '../services/api';
import { useToast } from '../components/ToastContext';

export default function CostOptimizerPage({ currency }) {
  const notify = useToast();
  const [params, setParams] = useState({
    monthly_requests: 5000000,
    avg_execution_ms: 180,
    allocated_memory_mb: 1024,
    storage_gb: 300,
    data_transfer_gb: 500,
    active_users: 25000,
    inr_exchange_rate: 86.5,
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleEstimate = async () => {
    try {
      setLoading(true);
      const res = await estimateCost(params);
      setResult(res);
    } catch (err) {
      console.error('Cost calculation error:', err);
      notify('Could not estimate costs. Check the local backend.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleEstimate();
  }, []);

  const downloadReport = () => {
    if (!result) return;
    const reportData = {
      platform: "CLOUDTWIN Cloud Infrastructure Cost Report",
      generated_at: new Date().toISOString(),
      parameters: params,
      currency_mode: currency,
      estimates: {
        iaas: { usd: result.iaas_total_usd, inr: result.iaas_total_inr },
        paas: { usd: result.paas_total_usd, inr: result.paas_total_inr },
        serverless: { usd: result.serverless_total_usd, inr: result.serverless_total_inr },
        optimal_tier: result.most_economical,
        potential_savings: { usd: result.potential_savings_usd, inr: result.potential_savings_inr },
      },
      unit_economics: {
        cost_per_1000_requests: result.cost_per_1000_requests_usd,
        cost_per_active_user: result.cost_per_active_user_usd,
      },
      breakdown: result.breakdown,
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cloudtwin-cost-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isINR = currency === 'INR';
  const formatCost = (usd, inr) => (isINR ? `₹${inr.toLocaleString()}` : `$${usd.toLocaleString()}`);

  return (
    <div className="space-y-6">
      {/* Parameter Adjustment Panel */}
      <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center">
              {isINR ? <IndianRupee className="w-5 h-5 text-cyan-400 mr-2.5" /> : <DollarSign className="w-5 h-5 text-cyan-400 mr-2.5" />}
              Multi-Cloud Cost Estimator & FinOps Optimizer
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Compare illustrative monthly cost models across compute, storage, data transfer, and requests. These are not live AWS quotes or account billing data.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={downloadReport}
              disabled={!result}
              className="flex items-center space-x-1.5 bg-[#161f30] hover:bg-[#1f293d] border border-[#2b3954] text-slate-200 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Report</span>
            </button>
            <button
              onClick={handleEstimate}
              disabled={loading}
              className="flex items-center space-x-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold px-4 py-2 rounded-lg text-xs shadow-lg shadow-cyan-500/20 transition-all disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Computing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 fill-current" />
                  <span>Recalculate Costs</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="pricing-reference">
          <Info size={15}/><span>CloudTwin uses fixed model assumptions; current regional service prices are not fetched. Verify any deployment estimate in the <a href="https://calculator.aws/#/estimate" target="_blank" rel="noreferrer">AWS Pricing Calculator</a> and check live rates on the <a href="https://aws.amazon.com/ec2/pricing/on-demand/" target="_blank" rel="noreferrer">EC2 On-Demand pricing page</a>. Reference checked 11 Dec 2026.</span>
        </div>

        {/* Sliders Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pt-2">
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300">Monthly Requests:</span>
              <span className="font-mono text-cyan-400">{(params.monthly_requests / 1000000).toFixed(1)} Million</span>
            </div>
            <input
              type="range"
              min="100000"
              max="25000000"
              step="100000"
              value={params.monthly_requests}
              onChange={(e) => setParams({ ...params, monthly_requests: parseInt(e.target.value) })}
              className="w-full accent-cyan-400 h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300">Avg Execution Time:</span>
              <span className="font-mono text-cyan-400">{params.avg_execution_ms} ms</span>
            </div>
            <input
              type="range"
              min="20"
              max="1500"
              step="20"
              value={params.avg_execution_ms}
              onChange={(e) => setParams({ ...params, avg_execution_ms: parseInt(e.target.value) })}
              className="w-full accent-cyan-400 h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300">Allocated Memory / Node:</span>
              <span className="font-mono text-cyan-400">{params.allocated_memory_mb} MB</span>
            </div>
            <input
              type="range"
              min="256"
              max="8192"
              step="256"
              value={params.allocated_memory_mb}
              onChange={(e) => setParams({ ...params, allocated_memory_mb: parseInt(e.target.value) })}
              className="w-full accent-cyan-400 h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300">Storage Size:</span>
              <span className="font-mono text-cyan-400">{params.storage_gb} GB</span>
            </div>
            <input
              type="range"
              min="10"
              max="2000"
              step="25"
              value={params.storage_gb}
              onChange={(e) => setParams({ ...params, storage_gb: parseInt(e.target.value) })}
              className="w-full accent-cyan-400 h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300">Data Transfer (Egress):</span>
              <span className="font-mono text-cyan-400">{params.data_transfer_gb} GB</span>
            </div>
            <input
              type="range"
              min="10"
              max="5000"
              step="50"
              value={params.data_transfer_gb}
              onChange={(e) => setParams({ ...params, data_transfer_gb: parseInt(e.target.value) })}
              className="w-full accent-cyan-400 h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300">Active Monthly Users:</span>
              <span className="font-mono text-cyan-400">{params.active_users.toLocaleString()} Users</span>
            </div>
            <input
              type="range"
              min="500"
              max="200000"
              step="500"
              value={params.active_users}
              onChange={(e) => setParams({ ...params, active_users: parseInt(e.target.value) })}
              className="w-full accent-cyan-400 h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Primary Comparison Cards */}
      {result && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* IaaS Cost Card */}
          <div className={`bg-[#111827] border rounded-xl p-6 shadow-sm flex flex-col justify-between ${
            result.most_economical === 'IaaS' ? 'border-cyan-400 shadow-md shadow-cyan-500/10' : 'border-[#1f293d]'
          }`}>
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">IaaS (Virtual Machines)</span>
                {result.most_economical === 'IaaS' && (
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800">
                    Most Economical
                  </span>
                )}
              </div>
              <p className="text-3xl font-black font-mono text-white mt-2">
                {formatCost(result.iaas_total_usd, result.iaas_total_inr)}
                <span className="text-xs font-normal text-slate-400">/mo</span>
              </p>
              <p className="text-xs text-slate-400 mt-2">AWS EC2, EBS Storage, ALB</p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#1f293d] space-y-1 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Cost / 1K Requests:</span>
                <span className="font-mono font-semibold text-white">${result.cost_per_1000_requests_usd.iaas}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Cost / Active User:</span>
                <span className="font-mono font-semibold text-white">${result.cost_per_active_user_usd.iaas}</span>
              </div>
            </div>
          </div>

          {/* PaaS Cost Card */}
          <div className={`bg-[#111827] border rounded-xl p-6 shadow-sm flex flex-col justify-between ${
            result.most_economical === 'PaaS' ? 'border-cyan-400 shadow-md shadow-cyan-500/10' : 'border-[#1f293d]'
          }`}>
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">PaaS (Managed Containers)</span>
                {result.most_economical === 'PaaS' && (
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800">
                    Most Economical
                  </span>
                )}
              </div>
              <p className="text-3xl font-black font-mono text-white mt-2">
                {formatCost(result.paas_total_usd, result.paas_total_inr)}
                <span className="text-xs font-normal text-slate-400">/mo</span>
              </p>
              <p className="text-xs text-slate-400 mt-2">AWS App Runner / Cloud Run, RDS</p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#1f293d] space-y-1 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Cost / 1K Requests:</span>
                <span className="font-mono font-semibold text-white">${result.cost_per_1000_requests_usd.paas}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Cost / Active User:</span>
                <span className="font-mono font-semibold text-white">${result.cost_per_active_user_usd.paas}</span>
              </div>
            </div>
          </div>

          {/* Serverless Cost Card */}
          <div className={`bg-[#111827] border rounded-xl p-6 shadow-sm flex flex-col justify-between ${
            result.most_economical === 'Serverless' ? 'border-cyan-400 shadow-md shadow-cyan-500/10' : 'border-[#1f293d]'
          }`}>
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Serverless (FaaS)</span>
                {result.most_economical === 'Serverless' && (
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800">
                    Most Economical
                  </span>
                )}
              </div>
              <p className="text-3xl font-black font-mono text-white mt-2">
                {formatCost(result.serverless_total_usd, result.serverless_total_inr)}
                <span className="text-xs font-normal text-slate-400">/mo</span>
              </p>
              <p className="text-xs text-slate-400 mt-2">AWS Lambda, API Gateway, DynamoDB</p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#1f293d] space-y-1 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Cost / 1K Requests:</span>
                <span className="font-mono font-semibold text-white">${result.cost_per_1000_requests_usd.serverless}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Cost / Active User:</span>
                <span className="font-mono font-semibold text-white">${result.cost_per_active_user_usd.serverless}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Savings & Recommendation Highlight */}
      {result && (
        <div className="p-5 rounded-xl bg-gradient-to-r from-cyan-950/40 to-blue-950/40 border border-cyan-500/40 flex items-start space-x-3.5">
          <TrendingDown className="w-6 h-6 text-cyan-400 shrink-0 mt-0.5" />
          <div>
            <div className="flex items-center space-x-2">
              <h4 className="font-bold text-sm text-white">
                FinOps Recommendation: {result.most_economical} delivers optimal economics
              </h4>
              <span className="text-xs font-bold font-mono text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                Save {formatCost(result.potential_savings_usd, result.potential_savings_inr)}/mo
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              {result.recommendation_summary}
            </p>
          </div>
        </div>
      )}

      {/* Breakdown Bar Chart and Table */}
      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Visual Breakdown Bar Chart */}
          <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
            <h3 className="text-sm font-bold text-white mb-4">Expense Distribution by Category (USD $)</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={result.breakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f293d" vertical={false} />
                  <XAxis dataKey="category" stroke="#64748b" fontSize={10} />
                  <YAxis stroke="#64748b" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#161f30', borderColor: '#2b3954', borderRadius: '8px', fontSize: '12px' }} />
                  <Legend />
                  <Bar dataKey="iaas_cost" name="IaaS" fill="#06b6d4" />
                  <Bar dataKey="paas_cost" name="PaaS" fill="#3b82f6" />
                  <Bar dataKey="serverless_cost" name="Serverless" fill="#8b5cf6" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Breakdown Table */}
          <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
            <h3 className="text-sm font-bold text-white mb-4">Granular Cost Component Breakdown</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#161f30] text-slate-300 uppercase text-[10px] tracking-wider border-b border-[#1f293d]">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">Category</th>
                    <th className="py-2.5 px-3 font-bold">IaaS</th>
                    <th className="py-2.5 px-3 font-bold">PaaS</th>
                    <th className="py-2.5 px-3 font-bold">Serverless</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1f293d] text-slate-300 font-mono">
                  {result.breakdown.map((item, idx) => (
                    <tr key={idx} className="hover:bg-[#161f30]/40">
                      <td className="py-2.5 px-3 font-sans font-medium text-white">{item.category}</td>
                      <td className="py-2.5 px-3">${item.iaas_cost.toFixed(2)}</td>
                      <td className="py-2.5 px-3">${item.paas_cost.toFixed(2)}</td>
                      <td className="py-2.5 px-3">${item.serverless_cost.toFixed(2)}</td>
                    </tr>
                  ))}
                  <tr className="font-bold bg-[#161f30]/80 text-cyan-400">
                    <td className="py-2.5 px-3 font-sans">Total Estimated Spend</td>
                    <td className="py-2.5 px-3">${result.iaas_total_usd.toFixed(2)}</td>
                    <td className="py-2.5 px-3">${result.paas_total_usd.toFixed(2)}</td>
                    <td className="py-2.5 px-3">${result.serverless_total_usd.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Pricing Assumptions Disclosure */}
          {result.pricing_assumptions && (
            <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-white mb-4 flex items-center">
                <Info className="w-4 h-4 text-amber-400 mr-2" />
                Pricing Assumptions &amp; Disclaimers
                <span className="ml-2 text-[10px] font-normal bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded px-2 py-0.5">Illustrative — Not Live Invoices</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {Object.entries(result.pricing_assumptions).map(([key, value]) => (
                  <div key={key} className="flex items-start gap-2 bg-[#161f30] rounded-lg p-2.5">
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-500 font-mono uppercase tracking-wider truncate">{key.replace(/_/g, ' ')}</p>
                      <p className="text-xs text-slate-300 font-medium mt-0.5">{value}</p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-slate-500 mt-3 italic">
                All prices are configurable illustrative benchmarks approximating public cloud list prices (Q1 2025).
                Actual charges depend on reserved/spot pricing, support tiers, data transfer patterns, and geographic region.
                Always consult official cloud provider pricing calculators before making architectural decisions.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
