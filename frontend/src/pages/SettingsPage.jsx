import React, { useEffect, useState } from 'react';
import { Activity, Contrast, Database, DollarSign, Globe2, MonitorCog, Save, ShieldCheck } from 'lucide-react';
import PageIntro from '../components/PageIntro';
import { useToast } from '../components/ToastContext';
import { API_BASE_URL, fetchCloudStatus } from '../services/api';

export default function SettingsPage({ currency, setCurrency, contrastMode, setContrastMode, backendHealthy, healthInfo }) {
  const notify = useToast();
  const [cloudStatus, setCloudStatus] = useState(null);

  useEffect(() => {
    let active = true;
    fetchCloudStatus().then((data) => { if (active) setCloudStatus(data); }).catch(() => { if (active) setCloudStatus(null); });
    return () => { active = false; };
  }, [backendHealthy]);

  const chooseCurrency = (next) => { setCurrency(next); localStorage.setItem('cloudtwin.currency', next); notify(`Display currency set to ${next}.`, 'success'); };
  const chooseContrast = (next) => { setContrastMode(next); localStorage.setItem('cloudtwin.contrast', next); notify(next === 'high' ? 'High contrast enabled.' : 'Default contrast enabled.', 'success'); };
  const dbEngine = cloudStatus?.database?.adapter || healthInfo?.database_engine || 'Unknown';
  const dbState = cloudStatus?.database?.reachable ? 'connected' : (healthInfo?.database || (backendHealthy ? 'connected' : 'Not checked'));

  return <div className="space-y-5">
    <PageIntro section="Workspace preferences" title="Settings" description="Control local display preferences and check which services are genuinely available to this running application."/>
    <div className="settings-grid">
      <section className="surface-panel settings-section"><div className="panel-heading"><div><div className="panel-eyebrow">Display</div><h2>Workspace appearance</h2></div><MonitorCog size={17} className="text-cyan-300"/></div>
        <div className="setting-row"><div><strong>Cost display currency</strong><small>Changes presentation only; it does not change cost-model inputs.</small></div><div className="segmented-control"><button className={currency==='USD'?'is-active':''} onClick={()=>chooseCurrency('USD')}><DollarSign size={14}/>USD</button><button className={currency==='INR'?'is-active':''} onClick={()=>chooseCurrency('INR')}>₹ INR</button></div></div>
        <div className="setting-row"><div><strong>Contrast</strong><small>Use the default dark theme or increase text and border contrast.</small></div><div className="segmented-control"><button className={contrastMode==='default'?'is-active':''} onClick={()=>chooseContrast('default')}>Default</button><button className={contrastMode==='high'?'is-active':''} onClick={()=>chooseContrast('high')}><Contrast size={14}/>High</button></div></div>
        <div className="settings-footnote"><Save size={14}/>Preferences are stored in this browser only.</div>
      </section>
      <section className="surface-panel settings-section"><div className="panel-heading"><div><div className="panel-eyebrow">Runtime</div><h2>Application status</h2></div><Activity size={17} className="text-cyan-300"/></div>
        <div className="runtime-row"><span>FastAPI backend</span><strong className={backendHealthy?'text-emerald-300':'text-rose-300'}>{backendHealthy?'Reachable':'Unavailable'}</strong></div>
        <div className="runtime-row"><span>Database connection</span><strong className={dbState==='connected'?'text-emerald-300':'text-slate-300'}>{dbState}</strong></div>
        <div className="runtime-row"><span>Database engine</span><strong>{dbEngine}</strong></div>
        <div className="runtime-row"><span>Frontend API base</span><strong><code>{API_BASE_URL}</code></strong></div>
        <div className="settings-footnote"><Database size={14}/>{cloudStatus?.database?.status || 'Uses the configured backend persistence adapter; the browser never holds AWS credentials.'}</div>
      </section>
      <section className="surface-panel settings-section settings-wide"><div className="panel-heading"><div><div className="panel-eyebrow">Provider connection</div><h2>AWS status</h2></div><ShieldCheck size={17} className="text-amber-300"/></div>
        <div className="provider-state"><span className="provider-state-dot"/><div><strong>{cloudStatus?.connection === 'verified_runtime' ? `Deployed runtime (${cloudStatus.runtime})` : 'Not connected in the application'}</strong><p>{cloudStatus?.backend_deployment || 'CloudTwin reports runtime configuration only. It does not call AWS or infer a connected state from your laptop CLI.'}</p></div></div>
        <div className="runtime-row"><span>Application region</span><strong>{cloudStatus?.region || 'Not configured'}</strong></div>
        <div className="runtime-row"><span>Cloud provider API checks</span><strong>{cloudStatus?.metrics || 'Unavailable'}</strong></div>
        <div className="settings-footnote"><Globe2 size={14}/>AWS account access and deployment remain separate from simulated infrastructure metrics.</div>
      </section>
    </div>
  </div>;
}
