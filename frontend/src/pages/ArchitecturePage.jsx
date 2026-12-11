import React, { useState } from 'react';
import {
  Layers,
  Sparkles,
  CheckCircle2,
  XCircle,
  Server,
  Cpu,
  HardDrive,
  DollarSign,
  ShieldCheck,
  ArrowRight,
  RefreshCw,
  IndianRupee
} from 'lucide-react';
import TooltipHelp from '../components/TooltipHelp';
import { recommendArchitecture } from '../services/api';
import { useToast } from '../components/ToastContext';

export default function ArchitecturePage({ currency }) {
  const notify = useToast();
  const [formData, setFormData] = useState({
    app_name: 'Payment & Billing Microservice',
    app_type: 'web_api',
    daily_users: 60000,
    peak_concurrency: 3000,
    avg_rps: 180,
    monthly_budget_usd: 1200,
    availability_sla: '99.95',
    storage_gb: 400,
    latency_sensitivity: 'medium',
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    try {
      setLoading(true);
      const res = await recommendArchitecture(formData);
      setResult(res);
    } catch (err) {
      console.error('Error generating architecture recommendation:', err);
      notify('Could not reach the architecture recommendation engine. Check the local backend.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Run automatically on first mount if empty
  React.useEffect(() => {
    if (!result) {
      handleSubmit();
    }
  }, []);

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center">
              <Layers className="w-5 h-5 text-cyan-400 mr-2.5" />
              Cloud Architecture Designer & Trade-off Analyzer
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Model your application requirements to determine the optimal cloud deployment paradigm:
              <strong> IaaS</strong> (Virtual Machines), <strong>PaaS</strong> (Managed Containers), or <strong>Serverless</strong> (Event-Driven FaaS).
            </p>
          </div>
          <span className="hidden md:inline-flex items-center text-xs font-mono font-semibold px-3 py-1 rounded-full bg-cyan-950/80 text-cyan-400 border border-cyan-800/50">
            Decision Matrix Engine
          </span>
        </div>

        {/* Requirements Form */}
        <form onSubmit={handleSubmit} className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Application Name
            </label>
            <input
              type="text"
              value={formData.app_name}
              onChange={(e) => handleChange('app_name', e.target.value)}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center">
              Application Type
              <TooltipHelp text="Defines request patterns: APIs, microservices, batch processing, or ML models." />
            </label>
            <select
              value={formData.app_type}
              onChange={(e) => handleChange('app_type', e.target.value)}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="web_api">REST / GraphQL Web API</option>
              <option value="microservices">Microservices Backend</option>
              <option value="ecommerce">E-Commerce Web Application</option>
              <option value="batch_processing">Data Pipeline / Batch Jobs</option>
              <option value="ml_inference">Machine Learning Inference</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Average RPS (Req / sec)
            </label>
            <input
              type="number"
              min="1"
              max="10000"
              value={formData.avg_rps}
              onChange={(e) => handleChange('avg_rps', parseFloat(e.target.value) || 1)}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Peak Concurrent Users
            </label>
            <input
              type="number"
              min="10"
              max="500000"
              value={formData.peak_concurrency}
              onChange={(e) => handleChange('peak_concurrency', parseInt(e.target.value) || 10)}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Monthly Budget (USD $)
            </label>
            <input
              type="number"
              min="50"
              max="100000"
              value={formData.monthly_budget_usd}
              onChange={(e) => handleChange('monthly_budget_usd', parseFloat(e.target.value) || 50)}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center">
              Availability SLA
              <TooltipHelp text="Uptime guarantee level: 99.9% (approx 8.7 hrs downtime/year) up to 99.99% (approx 52 min downtime/year)." />
            </label>
            <select
              value={formData.availability_sla}
              onChange={(e) => handleChange('availability_sla', e.target.value)}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="99.9">99.9% (Standard Multi-AZ)</option>
              <option value="99.95">99.95% (High Availability Tier)</option>
              <option value="99.99">99.99% (Mission-Critical 4-Nines)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Persistent Storage (GB)
            </label>
            <input
              type="number"
              min="10"
              max="20000"
              value={formData.storage_gb}
              onChange={(e) => handleChange('storage_gb', parseInt(e.target.value) || 10)}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center">
              Latency Sensitivity
              <TooltipHelp text="Impacts whether cold starts in serverless are acceptable or dedicated instances are required." />
            </label>
            <select
              value={formData.latency_sensitivity}
              onChange={(e) => handleChange('latency_sensitivity', e.target.value)}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="low">Low (Batch / Asynchronous)</option>
              <option value="medium">Medium (Standard HTTP API)</option>
              <option value="high">High (Ultra-low latency / FinTech)</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full h-[38px] bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs rounded-lg shadow-md shadow-cyan-500/20 flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Evaluating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 fill-current" />
                  <span>Evaluate Architecture</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Results View */}
      {result && (
        <div className="space-y-6">
          {/* Recommendation Banner */}
          <div className="p-6 rounded-xl bg-gradient-to-br from-[#161f30] to-[#111827] border-2 border-cyan-500/40 relative overflow-hidden shadow-lg">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 bg-cyan-950/80 px-2.5 py-1 rounded-full border border-cyan-800">
                  Recommended Architecture
                </span>
                <h3 className="text-2xl font-black text-white mt-2 flex items-center">
                  {result.recommended_architecture}
                  <span className="ml-3 text-sm font-normal text-slate-300">
                    ({result.options[result.recommended_architecture]?.tier_name})
                  </span>
                </h3>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed max-w-3xl">
                  {result.recommendation_reason}
                </p>
              </div>

              <div className="shrink-0 bg-[#0a0e17]/80 p-4 rounded-xl border border-[#2b3954] text-center min-w-[160px]">
                <p className="text-[11px] font-semibold text-slate-400 uppercase">Estimated Spend</p>
                <p className="text-xl font-black font-mono text-cyan-400 mt-1">
                  {currency === 'INR'
                    ? `₹${result.options[result.recommended_architecture]?.estimated_monthly_cost_inr?.toLocaleString()}`
                    : `$${result.options[result.recommended_architecture]?.estimated_monthly_cost_usd?.toLocaleString()}`}
                  <span className="text-xs font-normal text-slate-400">/mo</span>
                </p>
                <p className="text-[10px] text-emerald-400 font-medium mt-1">
                  Fit Score: {result.options[result.recommended_architecture]?.fit_score}/100
                </p>
              </div>
            </div>
          </div>

          {/* 3 Architecture Cards (IaaS vs PaaS vs Serverless) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {['IaaS', 'PaaS', 'Serverless'].map((key) => {
              const opt = result.options[key];
              const isBest = result.recommended_architecture === key;
              return (
                <div
                  key={key}
                  className={`bg-[#111827] rounded-xl p-5 border flex flex-col justify-between transition-all ${
                    isBest
                      ? 'border-cyan-500 shadow-md shadow-cyan-500/10'
                      : 'border-[#1f293d] hover:border-[#2b3954]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-sm font-bold text-white">{key}</h4>
                      {isBest && (
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800">
                          Best Fit
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-400 mb-4">{opt.tier_name}</p>

                    <div className="space-y-2 text-xs mb-4">
                      <div className="flex justify-between py-1 border-b border-[#1f293d]">
                        <span className="text-slate-400">Monthly Cost</span>
                        <span className="font-mono font-bold text-white">
                          {currency === 'INR' ? `₹${opt.estimated_monthly_cost_inr.toLocaleString()}` : `$${opt.estimated_monthly_cost_usd.toLocaleString()}`}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-[#1f293d]">
                        <span className="text-slate-400">Scalability</span>
                        <span className="font-bold text-cyan-400">{opt.scalability_score}/10</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-[#1f293d]">
                        <span className="text-slate-400">Maintenance</span>
                        <span className="text-slate-300">{opt.maintenance_overhead.split(' ')[0]}</span>
                      </div>
                    </div>

                    <div className="mb-4">
                      <p className="text-[11px] font-bold text-slate-300 uppercase mb-2">Advantages</p>
                      <ul className="space-y-1.5 text-xs text-slate-400">
                        {opt.advantages.slice(0, 2).map((adv, i) => (
                          <li key={i} className="flex items-start">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mr-1.5 mt-0.5" />
                            <span>{adv}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="text-[11px] font-bold text-slate-300 uppercase mb-2">Trade-offs</p>
                      <ul className="space-y-1.5 text-xs text-slate-400">
                        {opt.disadvantages.slice(0, 2).map((dis, i) => (
                          <li key={i} className="flex items-start">
                            <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mr-1.5 mt-0.5" />
                            <span>{dis}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Full Comparison Table */}
          <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-bold text-white mb-4">Architecture Dimension Comparison Matrix</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#161f30] text-slate-300 uppercase text-[10px] tracking-wider border-b border-[#1f293d]">
                  <tr>
                    <th className="py-3 px-4 font-bold">Dimension</th>
                    <th className="py-3 px-4 font-bold">IaaS (Virtual Machines)</th>
                    <th className="py-3 px-4 font-bold">PaaS (Containers)</th>
                    <th className="py-3 px-4 font-bold">Serverless (FaaS)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1f293d] text-slate-300">
                  {result.comparison_table.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[#161f30]/40 transition-colors">
                      <td className="py-3 px-4 font-semibold text-white">{row.dimension}</td>
                      <td className="py-3 px-4">{row.iaas}</td>
                      <td className="py-3 px-4">{row.paas}</td>
                      <td className="py-3 px-4">{row.serverless}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cloud Provider Service Mapping */}
          <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-bold text-white mb-3">Equivalent Cloud Provider Services</h3>
            <p className="text-xs text-slate-400 mb-4">Cross-cloud mapping for AWS, Microsoft Azure, and Google Cloud Platform.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {Object.entries(result.cloud_services_mapping || {}).map(([provider, services]) => (
                <div key={provider} className="p-4 rounded-lg bg-[#161f30] border border-[#1f293d]">
                  <h4 className="text-xs font-bold text-white mb-2">{provider} Architecture</h4>
                  <div className="space-y-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase font-mono">IaaS:</span>
                      <p className="text-slate-300 font-medium">{services.IaaS}</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase font-mono">PaaS:</span>
                      <p className="text-slate-300 font-medium">{services.PaaS}</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase font-mono">Serverless:</span>
                      <p className="text-slate-300 font-medium">{services.Serverless}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
