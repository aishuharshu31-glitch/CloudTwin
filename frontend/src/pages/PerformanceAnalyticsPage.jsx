import React, { useEffect, useMemo, useState } from 'react';
import { Activity, BarChart3, RefreshCw, Scale, TrendingUp } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import PageIntro from '../components/PageIntro';
import { fetchHistory, fetchHistoryDetail } from '../services/api';
import { useToast } from '../components/ToastContext';

const chartTooltip = { contentStyle: { background: '#111a28', border: '1px solid #304158', borderRadius: 10, color: '#e6edf6', fontSize: 12 } };
const gridColor = '#243348';

export default function PerformanceAnalyticsPage() {
  const notify = useToast();
  const [runs, setRuns] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [details, setDetails] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [error, setError] = useState(false);

  const loadRuns = async () => {
    setLoading(true); setError(false);
    try {
      const history = await fetchHistory('simulation');
      setRuns(history);
      setSelectedIds((current) => {
        const valid = current.filter((id) => history.some((run) => run.id === id)).slice(0, 4);
        return valid.length ? valid : history.slice(0, 2).map((run) => run.id);
      });
    } catch {
      setError(true); notify('Could not load saved simulation runs.', 'error');
    } finally { setLoading(false); }
  };
  useEffect(() => { loadRuns(); }, []);
  useEffect(() => {
    let active = true;
    if (!selectedIds.length) { setDetails([]); return () => { active = false; }; }
    setLoadingDetails(true);
    Promise.all(selectedIds.map((id) => fetchHistoryDetail('simulation', id)))
      .then((items) => { if (active) setDetails(items); })
      .catch(() => { if (active) notify('A selected run could not be loaded. Refresh history and try again.', 'error'); })
      .finally(() => { if (active) setLoadingDetails(false); });
    return () => { active = false; };
  }, [selectedIds.join(',')]);

  const toggleRun = (id) => setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : current.length >= 4 ? (notify('Compare up to four runs at once.', 'info'), current) : [...current, id]);
  const chartRuns = useMemo(() => details.map((run) => ({ ...run, label: run.name || `Run ${run.id}` })), [details]);
  const series = useMemo(() => {
    const maxLength = Math.max(0, ...details.map((item) => item.time_series?.length || 0));
    return Array.from({ length: maxLength }, (_, index) => {
      const row = { time: `T+${index + 1}s` };
      details.forEach((run) => {
        const point = run.time_series?.[index];
        if (point) {
          row[`rps-${run.id}`] = point.incoming_rps;
          row[`cpu-${run.id}`] = point.cpu_utilization;
          row[`latency-${run.id}`] = point.response_time_ms;
        }
      });
      return row;
    });
  }, [details]);
  const colors = ['#66d9cf', '#8d9bff', '#ffb875', '#e695d1'];
  const avgLatency = details.length ? details.reduce((total, run) => total + Number(run.avg_latency || 0), 0) / details.length : 0;
  const avgSuccess = details.length ? details.reduce((total, run) => total + Number(run.success_rate || 0), 0) / details.length : 0;
  const bestPeak = details.length ? Math.max(...details.map((run) => Number(run.peak_rps || 0))) : 0;

  return <div className="space-y-5">
    <PageIntro section="Simulation analysis" title="Performance Analytics" description="Compare measured simulation runs. Charts use saved CloudTwin time-series records and do not show AWS runtime metrics.">
      <button className="secondary-button" onClick={loadRuns} disabled={loading}><RefreshCw size={15} className={loading ? 'animate-spin' : ''}/>Refresh runs</button>
    </PageIntro>
    <section className="surface-panel analytics-run-panel">
      <div className="panel-heading"><div><div className="panel-eyebrow">Saved experiments</div><h2>Choose runs to compare</h2></div><span className="small-count">{selectedIds.length}/4 selected</span></div>
      {loading ? <div className="loading-inline"><RefreshCw size={16} className="animate-spin"/>Loading simulation history…</div> : error ? <div className="empty-state"><strong>Simulation history is unavailable</strong><span>Check the local FastAPI backend and refresh this page.</span></div> : !runs.length ? <div className="empty-state"><strong>No saved simulation runs yet</strong><span>Run a workload in Traffic Lab with “Save to history” enabled, then return here.</span></div> : <div className="run-selector-list">{runs.map((run) => <button key={run.id} className={`run-selector ${selectedIds.includes(run.id) ? 'is-selected' : ''}`} onClick={() => toggleRun(run.id)} aria-pressed={selectedIds.includes(run.id)}>
        <span className="run-check">{selectedIds.includes(run.id) ? '✓' : ''}</span><span className="run-copy"><strong>{run.title}</strong><small>{run.profile} profile · {run.secondary_metric} · {run.created_at}</small></span><span className="run-peak">{run.metric_value}</span>
      </button>)}</div>}
    </section>
    {selectedIds.length > 0 && <>
      {loadingDetails && <div className="loading-inline"><RefreshCw size={15} className="animate-spin"/>Loading measured telemetry…</div>}
      <section className="analytics-summary-grid">
        <div className="analytics-summary surface-panel"><span><Activity size={15}/>Runs in comparison</span><strong>{details.length}</strong><small>Saved simulation results</small></div>
        <div className="analytics-summary surface-panel"><span><TrendingUp size={15}/>Best peak throughput</span><strong>{bestPeak.toLocaleString(undefined,{maximumFractionDigits:1})}<i> req/s</i></strong><small>Across selected runs</small></div>
        <div className="analytics-summary surface-panel"><span><Scale size={15}/>Mean average latency</span><strong>{avgLatency.toLocaleString(undefined,{maximumFractionDigits:1})}<i> ms</i></strong><small>Mean of stored run averages</small></div>
        <div className="analytics-summary surface-panel"><span><BarChart3 size={15}/>Mean success rate</span><strong>{avgSuccess.toLocaleString(undefined,{maximumFractionDigits:2})}<i>%</i></strong><small>Mean of stored run success rates</small></div>
      </section>
      <div className="analytics-chart-grid">
        <section className="surface-panel analytics-chart-card"><div className="panel-heading"><div><div className="panel-eyebrow">Measured time series</div><h2>Traffic throughput</h2></div><span className="simulated-chip">SIMULATED</span></div><div className="analytics-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={series}><CartesianGrid stroke={gridColor} vertical={false}/><XAxis dataKey="time" stroke="#8293aa" fontSize={10}/><YAxis stroke="#8293aa" fontSize={10} unit=" req/s" width={70}/><Tooltip {...chartTooltip}/><Legend/>{chartRuns.map((run,index)=><Line key={run.id} type="monotone" dataKey={`rps-${run.id}`} name={run.label} stroke={colors[index%colors.length]} strokeWidth={2} dot={false} connectNulls/> )}</LineChart></ResponsiveContainer></div></section>
        <section className="surface-panel analytics-chart-card"><div className="panel-heading"><div><div className="panel-eyebrow">Measured time series</div><h2>CPU utilization</h2></div><span className="threshold-chip">Target 75%</span></div><div className="analytics-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={series}><CartesianGrid stroke={gridColor} vertical={false}/><XAxis dataKey="time" stroke="#8293aa" fontSize={10}/><YAxis domain={[0,100]} stroke="#8293aa" fontSize={10} unit="%"/><Tooltip {...chartTooltip}/><Legend/>{chartRuns.map((run,index)=><Area key={run.id} type="monotone" dataKey={`cpu-${run.id}`} name={run.label} stroke={colors[index%colors.length]} fill={colors[index%colors.length]} fillOpacity={0.09} strokeWidth={2} dot={false} connectNulls/> )}</AreaChart></ResponsiveContainer></div></section>
        <section className="surface-panel analytics-chart-card"><div className="panel-heading"><div><div className="panel-eyebrow">Measured time series</div><h2>Response time</h2></div><span className="small-count">Milliseconds</span></div><div className="analytics-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={series}><CartesianGrid stroke={gridColor} vertical={false}/><XAxis dataKey="time" stroke="#8293aa" fontSize={10}/><YAxis stroke="#8293aa" fontSize={10} unit=" ms" width={65}/><Tooltip {...chartTooltip}/><Legend/>{chartRuns.map((run,index)=><Line key={run.id} type="monotone" dataKey={`latency-${run.id}`} name={run.label} stroke={colors[index%colors.length]} strokeWidth={2} dot={false} connectNulls/> )}</LineChart></ResponsiveContainer></div></section>
        <section className="surface-panel analytics-chart-card"><div className="panel-heading"><div><div className="panel-eyebrow">Run summary</div><h2>Capacity comparison</h2></div><span className="small-count">Stored results</span></div><div className="analytics-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartRuns.map((run)=>({name:run.label,peak:run.peak_rps,capacity:run.instances}))} layout="vertical" margin={{left:20,right:20}}><CartesianGrid stroke={gridColor} horizontal={false}/><XAxis type="number" stroke="#8293aa" fontSize={10}/><YAxis type="category" dataKey="name" width={125} stroke="#8293aa" fontSize={10}/><Tooltip {...chartTooltip}/><Bar dataKey="peak" name="Peak req/s" fill="#66d9cf" radius={[0,5,5,0]}/></BarChart></ResponsiveContainer></div></section>
      </div>
    </>}
  </div>;
}
