import React, { useState, useEffect } from 'react';
import {
  History,
  Trash2,
  Eye,
  RefreshCw,
  Activity,
  Layers,
  TrendingUp,
  DollarSign,
  ShieldAlert,
  ArrowRightLeft,
  ArrowDownToLine,
  X,
  Calendar,
  CheckCircle2,
  Search
} from 'lucide-react';
import { fetchHistory, fetchHistoryDetail, deleteHistoryItem } from '../services/api';
import { useToast } from '../components/ToastContext';

export default function HistoryPage() {
  const notify = useToast();
  const [activeFilter, setActiveFilter] = useState('all');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [search, setSearch] = useState('');

  const loadHistory = async (module = null) => {
    try {
      setLoading(true);
      const res = await fetchHistory(module === 'all' ? null : module);
      setItems(res);
    } catch (err) {
      console.error('Failed to load history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory(activeFilter);
  }, [activeFilter]);

  const handleDelete = async (module, id, e) => {
    e.stopPropagation();
    if (!window.confirm(`Delete ${module} record #${id}?`)) return;
    try {
      await deleteHistoryItem(module, id);
      setItems(prev => prev.filter(item => !(item.module === module && item.id === id)));
      if (selectedDetail && selectedDetail.id === id && selectedDetail.module === module) {
        setSelectedDetail(null);
      }
    } catch (err) {
      notify('Could not delete that history record.', 'error');
    }
  };

  const handleViewDetail = async (item) => {
    try {
      setLoadingDetail(true);
      const detail = await fetchHistoryDetail(item.module, item.id);
      setSelectedDetail(detail);
    } catch (err) {
      notify('Could not load details for that history record.', 'error');
    } finally {
      setLoadingDetail(false);
    }
  };

  const moduleIcon = {
    simulation: Activity,
    architecture: Layers,
    scaling: TrendingUp,
    cost: DollarSign,
    failure: ShieldAlert,
    migration: ArrowRightLeft,
  };

  const filters = [
    { id: 'all', label: 'All Records' },
    { id: 'simulation', label: 'Simulations' },
    { id: 'architecture', label: 'Architectures' },
    { id: 'scaling', label: 'Auto-Scaling' },
    { id: 'cost', label: 'Cost Models' },
    { id: 'failure', label: 'Chaos Tests' },
    { id: 'migration', label: 'Migrations' },
  ];
  const filteredItems = items.filter((item) => `${item.title || ''} ${item.module || ''} ${item.secondary_metric || ''} ${item.metric_label || ''} ${item.created_at || ''}`.toLowerCase().includes(search.trim().toLowerCase()));
  const exportHistory = () => {
    const blob = new Blob([JSON.stringify(filteredItems, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = `cloudtwin-history-${new Date().toISOString().slice(0,10)}.json`;
    link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(`${filteredItems.length} visible history records exported.`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Tabs */}
      <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center">
              <History className="w-5 h-5 text-cyan-400 mr-2.5" />
              Persisted Simulation History & Audit Trail
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              All cloud simulations, architectural trade-offs, auto-scaling calculations, and chaos scenarios are persisted to SQLite.
            </p>
          </div>

          <div className="history-actions">
            <label className="history-search"><Search size={15}/><input aria-label="Search activity history" value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="Search records"/></label>
            <button onClick={exportHistory} disabled={!filteredItems.length} className="secondary-button"><ArrowDownToLine size={14}/>Export JSON</button>
            <button onClick={() => loadHistory(activeFilter)} disabled={loading} className="secondary-button"><RefreshCw size={14} className={loading ? 'animate-spin' : ''}/><span>Refresh</span></button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-1">
          {filters.map((f) => (
            <button
              key={f.id}
              onClick={() => setActiveFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                activeFilter === f.id
                  ? 'bg-cyan-500 text-slate-950 shadow-sm'
                  : 'bg-[#161f30] text-slate-400 hover:text-white border border-[#1f293d]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* History Items Grid */}
      <div className="space-y-3">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            <RefreshCw className="w-6 h-6 text-cyan-400 animate-spin mx-auto mb-2" />
            Loading historical logs from SQLite database...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-[#111827] border border-[#1f293d] rounded-xl p-12 text-center text-slate-400 text-xs">
            {search ? 'No records match this search.' : 'No records found for this category. Run a simulation or analysis to record new history!'}
          </div>
        ) : (
          filteredItems.map((item) => {
            const Icon = moduleIcon[item.module] || History;
            return (
              <div
                key={`${item.module}-${item.id}`}
                onClick={() => handleViewDetail(item)}
                className="bg-[#111827] hover:bg-[#141d2e] border border-[#1f293d] hover:border-cyan-500/40 rounded-xl p-4 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm group"
              >
                <div className="flex items-center space-x-3.5">
                  <div className="p-2.5 rounded-lg bg-[#161f30] border border-[#1f293d] text-cyan-400 shrink-0 group-hover:border-cyan-500/40">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-sm text-white">{item.title}</span>
                      <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-black/40 text-slate-400 border border-slate-800">
                        {item.module}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {item.secondary_metric} • <span className="font-mono text-[11px]">{item.created_at}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end space-x-4 shrink-0">
                  <div className="text-right">
                    <p className="text-[10px] text-slate-400 uppercase font-medium">{item.metric_label}</p>
                    <p className="font-mono font-bold text-cyan-400 text-xs">{item.metric_value}</p>
                  </div>

                  <div className="flex items-center space-x-1 pl-2 border-l border-[#1f293d]">
                    <button
                      onClick={(e) => { e.stopPropagation(); handleViewDetail(item); }}
                      className="p-1.5 text-slate-400 hover:text-cyan-400 hover:bg-[#161f30] rounded-lg transition-colors"
                      title="Inspect Details"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => handleDelete(item.module, item.id, e)}
                      className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-[#161f30] rounded-lg transition-colors"
                      title="Delete Record"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Detail Inspection Modal */}
      {selectedDetail && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111827] border border-[#2b3954] rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="p-5 border-b border-[#1f293d] flex items-center justify-between bg-[#161f30]">
              <div className="flex items-center space-x-2.5">
                <span className="text-xs uppercase font-bold font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800">
                  {selectedDetail.module}
                </span>
                <h3 className="text-base font-bold text-white">Record #{selectedDetail.id} Details</h3>
              </div>
              <button
                onClick={() => setSelectedDetail(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-4 text-xs font-mono">
              <div className="p-3 bg-[#0a0e17] rounded-lg border border-[#1f293d] text-slate-300">
                <p><strong>Timestamp:</strong> {selectedDetail.created_at}</p>
                {selectedDetail.name && <p><strong>Scenario:</strong> {selectedDetail.name}</p>}
                {selectedDetail.app_name && <p><strong>Application:</strong> {selectedDetail.app_name}</p>}
                {selectedDetail.recommended && <p><strong>Recommendation:</strong> {selectedDetail.recommended}</p>}
                {selectedDetail.action && <p><strong>Scaling Action:</strong> {selectedDetail.action}</p>}
                {selectedDetail.scenario && <p><strong>Fault Scenario:</strong> {selectedDetail.scenario}</p>}
              </div>

              <div>
                <p className="text-slate-400 font-sans font-bold uppercase text-[11px] mb-2">Raw JSON Payload:</p>
                <pre className="p-4 bg-[#0a0e17] border border-[#1f293d] rounded-lg text-[11px] text-cyan-300 overflow-x-auto max-h-72">
                  {JSON.stringify(selectedDetail, null, 2)}
                </pre>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-[#1f293d] bg-[#161f30] flex justify-end">
              <button
                onClick={() => setSelectedDetail(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
