import React, { useEffect, useState } from 'react';
import { Activity, Cloud, Database, Globe2, Radio, RefreshCw, Server, ShieldCheck } from 'lucide-react';
import { fetchCloudStatus } from '../services/api';

function StatusRow({ label, value, detail }) {
  return <div className="flex items-start justify-between gap-4 border-b border-[#1f293d] py-3 last:border-0">
    <div><div className="text-sm text-slate-200">{label}</div><div className="mt-1 text-xs text-slate-500">{detail}</div></div>
    <span className="rounded-full border border-amber-800/60 bg-amber-950/40 px-2.5 py-1 text-xs font-medium text-amber-300">{value}</span>
  </div>;
}

export default function AwsCloudCenterPage() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const refresh = async () => {
    setLoading(true); setError('');
    try { setStatus(await fetchCloudStatus()); } catch { setError('Cloud status endpoint is unavailable.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, []);

  return <div className="mx-auto max-w-5xl space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-cyan-400"><Cloud size={15}/>Provider status</div>
        <h2 className="text-2xl font-bold text-white">AWS Cloud Center</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">Actual hosting and provider checks are shown separately from CloudTwin’s simulated infrastructure experiments.</p></div>
      <button onClick={refresh} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-[#26334a] bg-[#111827] px-3 py-2 text-sm text-slate-200 hover:border-cyan-700 disabled:opacity-50"><RefreshCw size={15} className={loading ? 'animate-spin' : ''}/>Refresh status</button>
    </header>
    {error && <div className="rounded-lg border border-rose-900/70 bg-rose-950/30 p-4 text-sm text-rose-300">{error}</div>}
    {status && <>
      <div className="grid gap-4 md:grid-cols-3">
        {[
          [Radio, 'AWS connection', status.connection, 'No live AWS API identity check is configured.'],
          [Globe2, 'Configured region', status.region || 'Not configured', 'Read from runtime environment.'],
          [Server, 'Backend runtime', status.runtime, status.backend_deployment],
        ].map(([Icon, title, value, detail]) => <article key={title} className="rounded-xl border border-[#1f293d] bg-[#111827] p-5"><Icon size={18} className="mb-4 text-cyan-400"/><div className="text-xs uppercase tracking-wider text-slate-500">{title}</div><div className="mt-2 font-semibold text-white">{value}</div><p className="mt-2 text-xs leading-5 text-slate-400">{detail}</p></article>)}
      </div>
      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-xl border border-[#1f293d] bg-[#111827] p-5"><h3 className="mb-2 flex items-center gap-2 font-semibold text-white"><Activity size={17} className="text-cyan-400"/>Service checks</h3>
          <StatusRow label="AWS authentication" value="Unverified" detail="No credentials or account identity are displayed in the browser."/>
          <StatusRow label="API and CloudWatch metrics" value="Unavailable" detail={status.metrics}/>
          <StatusRow label="Frontend hosting" value={status.frontend_url ? 'URL configured' : 'Not deployed / unknown'} detail={status.frontend_url || 'No deployment URL configured.'}/>
          <StatusRow label="Backend API" value={status.api_url ? 'URL configured' : 'Local / not configured'} detail={status.api_url || 'No public API URL configured.'}/>
        </article>
        <article className="rounded-xl border border-[#1f293d] bg-[#111827] p-5"><h3 className="mb-2 flex items-center gap-2 font-semibold text-white"><Database size={17} className="text-cyan-400"/>Persistence and deployment</h3>
          <StatusRow label="Database adapter" value={status.database.adapter} detail={status.database.status}/>
          <StatusRow label="DynamoDB target" value={status.database.dynamodb_target_configured ? 'Configured only' : 'Not configured'} detail={status.database.status}/>
          <StatusRow label="Region setting" value={status.region_configured ? 'Present' : 'Missing'} detail="No resource inventory or account identity is inferred."/>
          <div className="mt-4 flex items-start gap-2 rounded-lg bg-[#0b1220] p-3 text-xs leading-5 text-slate-400"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-400"/>This page reports runtime configuration only. It does not create resources, call AWS, or claim the account is connected.</div>
        </article>
      </section>
      <p className="text-xs text-slate-600">Source: {status.source}</p>
    </>}
  </div>;
}
