import React, { useState, useEffect } from 'react';
import {
  ArrowRightLeft,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Layers,
  ShieldCheck,
  Cpu,
  Database,
  Building,
  Target
} from 'lucide-react';
import MetricCard from '../components/MetricCard';
import TooltipHelp from '../components/TooltipHelp';
import { analyzeMigration } from '../services/api';
import { useToast } from '../components/ToastContext';

export default function MigrationAdvisorPage() {
  const notify = useToast();
  const [formData, setFormData] = useState({
    app_name: 'Core ERP & Inventory Management',
    current_hosting: 'on_premises_vm',
    architecture_style: 'monolithic',
    database_type: 'oracle_or_sql_server',
    code_modifiability: 'moderate',
    scalability_urgency: 'high',
    compliance_requirements: 'standard',
    team_cloud_skills: 'intermediate',
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleAnalyze = async (e) => {
    e?.preventDefault();
    try {
      setLoading(true);
      const res = await analyzeMigration(formData);
      setResult(res);
    } catch (err) {
      console.error('Migration analysis failed:', err);
      notify('Could not analyze the migration strategy. Check the local backend.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleAnalyze();
  }, []);

  const handleChange = (field, val) => {
    setFormData(prev => ({ ...prev, [field]: val }));
  };

  return (
    <div className="space-y-6">
      {/* Assessment Form Card */}
      <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center">
              <ArrowRightLeft className="w-5 h-5 text-cyan-400 mr-2.5" />
              Cloud Migration Advisor (AWS 6 Rs Evaluation)
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Evaluates legacy software architectures to recommend optimal migration pathways across:
              <strong> Rehost</strong> (Lift & Shift), <strong>Replatform</strong>, <strong>Refactor</strong>, <strong>Repurchase</strong>, <strong>Retire</strong>, or <strong>Retain</strong>.
            </p>
          </div>

          <span className="hidden md:inline-flex items-center text-xs font-mono font-semibold px-3 py-1 rounded-full bg-cyan-950/80 text-cyan-400 border border-cyan-800/50">
            AWS 6 Rs Framework
          </span>
        </div>

        <form onSubmit={handleAnalyze} className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Workload Name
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
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Current Hosting Environment
            </label>
            <select
              value={formData.current_hosting}
              onChange={(e) => handleChange('current_hosting', e.target.value)}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="on_premises_vm">On-Premises VMware / Hyper-V</option>
              <option value="bare_metal">Physical Bare Metal Servers</option>
              <option value="co_location">Co-Location Data Center</option>
              <option value="basic_vps">Unmanaged Legacy VPS</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Architecture Coupling
            </label>
            <select
              value={formData.architecture_style}
              onChange={(e) => handleChange('architecture_style', e.target.value)}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="monolithic">Tightly-Coupled Monolith</option>
              <option value="multi_tier">3-Tier (Web, App, DB)</option>
              <option value="loosely_coupled">Loosely Coupled Services</option>
              <option value="microservices">Modern Container Microservices</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Database Engine
            </label>
            <select
              value={formData.database_type}
              onChange={(e) => handleChange('database_type', e.target.value)}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="oracle_or_sql_server">Oracle / MS SQL Server</option>
              <option value="postgres_mysql">PostgreSQL / MySQL</option>
              <option value="nosql">MongoDB / Cassandra NoSQL</option>
              <option value="flat_files">Legacy Flat Files / ISAM</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center">
              Source Code Modifiability
              <TooltipHelp text="Determines whether engineering team can refactor business logic or if binary lift-and-shift is required." />
            </label>
            <select
              value={formData.code_modifiability}
              onChange={(e) => handleChange('code_modifiability', e.target.value)}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="easy">Easy (Clean codebase, CI/CD ready)</option>
              <option value="moderate">Moderate (Some legacy tech debt)</option>
              <option value="difficult">Difficult (Heavy proprietary dependencies)</option>
              <option value="no_source_code">No Source Code (COTS / Vendor Binary)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Scalability Urgency
            </label>
            <select
              value={formData.scalability_urgency}
              onChange={(e) => handleChange('scalability_urgency', e.target.value)}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="low">Low (Stable, non-growth workload)</option>
              <option value="moderate">Moderate (Gradual business growth)</option>
              <option value="high">High (Frequent bottlenecking / spikes)</option>
              <option value="extreme">Extreme (Immediate business impediment)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Team Cloud Skills
            </label>
            <select
              value={formData.team_cloud_skills}
              onChange={(e) => handleChange('team_cloud_skills', e.target.value)}
              className="w-full bg-[#161f30] border border-[#2b3954] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="beginner">Beginner (No cloud certifications)</option>
              <option value="intermediate">Intermediate (Familiar with VMs/Docker)</option>
              <option value="advanced">Advanced (Kubernetes & Serverless experts)</option>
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
                  <span>Analyzing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 fill-current" />
                  <span>Analyze Strategy</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Results View */}
      {result && (
        <div className="space-y-6">
          {/* Strategy Recommendation Card */}
          <div className="p-6 rounded-xl bg-gradient-to-br from-[#161f30] to-[#111827] border-2 border-cyan-500/40 relative overflow-hidden shadow-lg">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 bg-cyan-950/80 px-2.5 py-1 rounded-full border border-cyan-800">
                  Recommended AWS 6 Rs Strategy
                </span>
                <h3 className="text-2xl font-black text-white mt-2 flex items-center">
                  Strategy: {result.recommended_strategy}
                  <span className="ml-3 text-sm font-normal text-slate-300">
                    ➔ Target Model: {result.recommended_cloud_model}
                  </span>
                </h3>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed max-w-3xl">
                  {result.strategy_description}
                </p>
              </div>

              <div className="shrink-0 bg-[#0a0e17]/80 p-4 rounded-xl border border-[#2b3954] text-center min-w-[170px]">
                <p className="text-[11px] font-semibold text-slate-400 uppercase">Cloud Readiness</p>
                <p className="text-3xl font-black font-mono text-cyan-400 mt-1">
                  {result.cloud_readiness_score}
                  <span className="text-sm font-normal text-slate-400">/100</span>
                </p>
                <p className="text-[11px] text-emerald-400 font-medium mt-1">
                  Est. {result.estimated_timeline_weeks} Weeks Execution
                </p>
              </div>
            </div>
          </div>

          {/* Readiness Score Breakdown */}
          {result.readiness_breakdown && (
            <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3 flex items-center">
                <Target className="w-4 h-4 text-cyan-400 mr-2" />
                Readiness Score Component Contribution Breakdown
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                {Object.entries(result.readiness_breakdown).map(([factor, pts]) => (
                  <div key={factor} className="p-3 rounded-lg bg-[#161f30] border border-[#1f293d]">
                    <p className="text-[10px] text-slate-400 uppercase font-mono truncate">{factor.replace('_', ' ')}</p>
                    <p className={`text-base font-bold font-mono mt-1 ${pts > 0 ? 'text-emerald-400' : pts < 0 ? 'text-rose-400' : 'text-slate-200'}`}>
                      {pts > 0 ? `+${pts}` : pts} pts
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Benefits & Risks Side-by-Side */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3 flex items-center">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 mr-2" />
                Key Strategic Benefits
              </h4>
              <ul className="space-y-2 text-xs text-slate-300">
                {result.pros.map((p, idx) => (
                  <li key={idx} className="flex items-start">
                    <span className="text-emerald-400 font-bold mr-2">✓</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-5 shadow-sm">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3 flex items-center">
                <AlertTriangle className="w-4 h-4 text-amber-400 mr-2" />
                Risks & Migration Challenges
              </h4>
              <ul className="space-y-2 text-xs text-slate-300">
                {result.risks_and_challenges.map((r, idx) => (
                  <li key={idx} className="flex items-start">
                    <span className="text-amber-400 font-bold mr-2">⚠</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* 5-Phase Migration Execution Roadmap */}
          <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center">
              <Clock className="w-4 h-4 text-cyan-400 mr-2" />
              Structured 5-Phase Migration Execution Roadmap
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              {result.migration_phases.map((phase, idx) => (
                <div key={idx} className="p-4 rounded-lg bg-[#161f30] border border-[#1f293d] flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-cyan-400 uppercase bg-cyan-950 px-2 py-0.5 rounded border border-cyan-800">
                      {phase.duration}
                    </span>
                    <h5 className="text-xs font-bold text-white mt-2 mb-2">{phase.phase}</h5>
                    <ul className="space-y-1.5 text-[11px] text-slate-400">
                      {phase.activities.map((act, i) => (
                        <li key={i} className="flex items-start">
                          <span className="text-slate-600 mr-1.5">•</span>
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="mt-3 pt-3 border-t border-[#1f293d] text-[10px] font-mono text-emerald-400">
                    <strong>Deliverable:</strong> {phase.deliverable}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 6 Rs Strategy Comparison Matrix */}
          <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-bold text-white mb-4">AWS 6 Rs Strategy Comparative Matrix</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#161f30] text-slate-300 uppercase text-[10px] tracking-wider border-b border-[#1f293d]">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">Strategy</th>
                    <th className="py-2.5 px-3 font-bold">Migration Effort</th>
                    <th className="py-2.5 px-3 font-bold">Cutover Speed</th>
                    <th className="py-2.5 px-3 font-bold">Long-Term Cost Savings</th>
                    <th className="py-2.5 px-3 font-bold">Cloud-Native Agility</th>
                    <th className="py-2.5 px-3 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1f293d] text-slate-300">
                  {result.six_r_comparison.map((row, idx) => (
                    <tr key={idx} className={row.recommended ? 'bg-cyan-950/30' : 'hover:bg-[#161f30]/40'}>
                      <td className="py-2.5 px-3 font-bold text-white flex items-center">
                        {row.strategy}
                        {row.recommended && (
                          <span className="ml-2 text-[9px] bg-cyan-400 text-slate-950 font-extrabold px-1.5 py-0.2 rounded">
                            RECOMMENDED
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">{row.effort}</td>
                      <td className="py-2.5 px-3">{row.speed}</td>
                      <td className="py-2.5 px-3">{row.cost_savings}</td>
                      <td className="py-2.5 px-3 font-mono">{row.cloud_native_score}</td>
                      <td className="py-2.5 px-3">
                        {row.recommended ? (
                          <span className="text-emerald-400 font-semibold">Selected Match</span>
                        ) : (
                          <span className="text-slate-500">Alternative</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
