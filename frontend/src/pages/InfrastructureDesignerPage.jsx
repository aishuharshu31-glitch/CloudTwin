import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowRight, Cpu, Database, HardDrive, Layers3, Save, Server, SlidersHorizontal, Workflow } from 'lucide-react';
import PageIntro from '../components/PageIntro';
import { useToast } from '../components/ToastContext';

const CONFIG_KEY = 'cloudtwin.infrastructure.config.v1';
const DESIGN_KEY = 'cloudtwin.architecture.designs.v1';
const defaults = { environment: 'simulation', profile: 'normal', targetRps: 140, duration: 30, initialInstances: 3, minInstances: 1, maxInstances: 12, capacityPerInstance: 75, instanceType: 'standard_2vcpu_4gb' };
function loadConfig() { try { return { ...defaults, ...JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}') }; } catch { return defaults; } }

export default function InfrastructureDesignerPage({ onRunTraffic }) {
  const notify = useToast();
  const [config, setConfig] = useState(loadConfig);
  const [design, setDesign] = useState(null);
  const [hasSaved, setHasSaved] = useState(false);
  const capacity = config.initialInstances * config.capacityPerInstance;
  const capacityRatio = Math.min(100, (config.targetRps / Math.max(1, capacity)) * 100);
  const capacityStatus = capacityRatio >= 85 ? 'risk' : capacityRatio >= 65 ? 'watch' : 'balanced';

  useEffect(() => {
    try {
      const record = JSON.parse(localStorage.getItem(DESIGN_KEY) || '[]')[0] || null;
      setDesign(record);
    } catch { setDesign(null); }
  }, []);

  const setField = (key, value) => setConfig((current) => ({ ...current, [key]: value }));
  const validation = useMemo(() => {
    const messages = [];
    if (config.minInstances > config.initialInstances) messages.push('Minimum capacity cannot exceed initial capacity.');
    if (config.initialInstances > config.maxInstances) messages.push('Initial capacity cannot exceed maximum capacity.');
    return messages;
  }, [config]);
  const save = () => {
    if (validation.length) return;
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config)); setHasSaved(true);
    notify('Virtual infrastructure configuration saved in this browser.', 'success');
  };
  const runTraffic = () => {
    if (validation.length) return;
    const virtualUsers = Math.min(50000, Math.max(50, Math.ceil(config.targetRps)));
    const requestRate = Math.max(0.1, Math.min(50, config.targetRps / virtualUsers));
    onRunTraffic({ profile: config.profile, virtual_users: virtualUsers, request_rate: Number(requestRate.toFixed(2)), duration_seconds: config.duration, server_instances: config.initialInstances, instance_type: config.instanceType, save_to_history: true });
  };

  return <div className="space-y-5">
    <PageIntro section="Virtual environment" title="Infrastructure Designer" description="Configure modeled capacity and workload assumptions, review the resulting headroom, and hand the scenario to the existing traffic simulator."/>
    <div className="infra-layout">
      <section className="surface-panel infra-config-panel">
        <div className="panel-heading"><div><div className="panel-eyebrow">Model inputs</div><h2>Environment configuration</h2></div><SlidersHorizontal size={17} className="text-cyan-300"/></div>
        <div className="infra-form-grid">
          <label className="field-label">Environment mode<select className="field-input" value={config.environment} onChange={(event) => setField('environment', event.target.value)}><option value="simulation">Virtual simulation</option><option value="development">Development model</option><option value="production-model">Production architecture model</option></select></label>
          <label className="field-label">Workload pattern<select className="field-input" value={config.profile} onChange={(event) => setField('profile', event.target.value)}><option value="low">Low traffic</option><option value="normal">Normal traffic</option><option value="high">Sustained high</option><option value="spike">Sudden spike</option><option value="custom">Custom</option></select></label>
          <label className="field-label">Target peak requests / sec<input className="field-input" type="number" min="1" max="50000" value={config.targetRps} onChange={(event) => setField('targetRps', Number(event.target.value))}/></label>
          <label className="field-label">Simulation duration (sec)<input className="field-input" type="number" min="10" max="120" value={config.duration} onChange={(event) => setField('duration', Number(event.target.value))}/></label>
          <label className="field-label">Initial compute units<input className="field-input" type="number" min="1" max="50" value={config.initialInstances} onChange={(event) => setField('initialInstances', Number(event.target.value))}/></label>
          <label className="field-label">Capacity per unit (req/sec)<input className="field-input" type="number" min="1" max="100000" value={config.capacityPerInstance} onChange={(event) => setField('capacityPerInstance', Number(event.target.value))}/></label>
          <label className="field-label">Minimum capacity<input className="field-input" type="number" min="1" max="50" value={config.minInstances} onChange={(event) => setField('minInstances', Number(event.target.value))}/></label>
          <label className="field-label">Maximum capacity<input className="field-input" type="number" min="1" max="50" value={config.maxInstances} onChange={(event) => setField('maxInstances', Number(event.target.value))}/></label>
          <label className="field-label infra-wide">Compute profile<select className="field-input" value={config.instanceType} onChange={(event) => setField('instanceType', event.target.value)}><option value="standard_2vcpu_4gb">General purpose · 2 vCPU / 4 GB</option><option value="compute_4vcpu_8gb">Compute optimized · 4 vCPU / 8 GB</option><option value="memory_2vcpu_16gb">Memory optimized · 2 vCPU / 16 GB</option></select></label>
        </div>
        {validation.length > 0 && <div className="inline-warning" role="alert">{validation.join(' ')}</div>}
        <div className="infra-actions"><button className="secondary-button" onClick={save} disabled={validation.length > 0}><Save size={15}/>{hasSaved ? 'Save changes' : 'Save configuration'}</button><button className="primary-button" onClick={runTraffic} disabled={validation.length > 0}><Activity size={15}/>Open in Traffic Lab<ArrowRight size={15}/></button></div>
        <p className="micro-copy">Saving this setup stores it in browser local storage. Running it sends the configuration to CloudTwin’s local simulation API; it does not send traffic to AWS.</p>
      </section>

      <aside className="infra-summary-column">
        <section className="surface-panel headroom-card">
          <div className="panel-eyebrow">Capacity model · simulated</div><div className="headroom-number">{Math.round(capacityRatio)}<span>%</span></div><div className="headroom-label">Configured capacity utilized at target peak</div>
          <div className="capacity-bar"><span style={{ width: `${capacityRatio}%` }} className={`capacity-fill capacity-${capacityStatus}`}/></div>
          <div className="capacity-ends"><span>0%</span><span>85% planning threshold</span><span>100%</span></div>
          <div className={`capacity-status status-${capacityStatus}`}>{capacityStatus === 'risk' ? 'Tight capacity headroom' : capacityStatus === 'watch' ? 'Review peak headroom' : 'Headroom available'}</div>
          <p className="micro-copy">This first-order view is target RPS ÷ configured aggregate capacity. Detailed queueing, latency, and drops are calculated by Traffic Lab.</p>
        </section>
        <section className="surface-panel resource-summary">
          <div className="panel-heading"><div><div className="panel-eyebrow">Environment snapshot</div><h2>Modeled resources</h2></div><Workflow size={17} className="text-cyan-300"/></div>
          <div className="resource-line"><span><Server size={15}/>Compute units</span><strong>{config.initialInstances} / {config.maxInstances}</strong></div>
          <div className="resource-line"><span><Cpu size={15}/>Aggregate capacity</span><strong>{capacity.toLocaleString()} req/s</strong></div>
          <div className="resource-line"><span><Database size={15}/>Workload target</span><strong>{Number(config.targetRps).toLocaleString()} req/s</strong></div>
          <div className="resource-line"><span><HardDrive size={15}/>Instance model</span><strong>{config.instanceType.replaceAll('_',' ')}</strong></div>
        </section>
        <section className="surface-panel topology-summary">
          <div className="panel-heading"><div><div className="panel-eyebrow">Topology link</div><h2>Saved architecture</h2></div><Layers3 size={17} className="text-violet-300"/></div>
          {design ? <><strong>{design.name}</strong><div className="topology-counts"><span>{design.nodes.length} components</span><span>{design.edges.length} dependencies</span></div><div className="topology-chips">{design.nodes.slice(0,5).map((node)=><span key={node.id}>{node.name}</span>)}</div></> : <div className="empty-note">No saved diagram yet. Save one in Architecture Studio to see its topology here.</div>}
        </section>
      </aside>
    </div>
  </div>;
}
