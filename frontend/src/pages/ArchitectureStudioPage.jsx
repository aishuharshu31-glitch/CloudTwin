import React, { useMemo, useRef, useState } from 'react';
import {
  Activity, Archive, ArrowDownToLine, ArrowRight, Box, Braces, Cloud, CloudCog,
  Copy, Database, Globe2, HardDrive, Layers3, Link2, Network, Plus, Save, Search,
  Server, Settings2, ShieldCheck, Trash2, Workflow, X
} from 'lucide-react';
import ArchitectureAdvisorPage from './ArchitecturePage';
import PageIntro from '../components/PageIntro';
import { useToast } from '../components/ToastContext';

const STORAGE_KEY = 'cloudtwin.architecture.designs.v1';
const TYPES = [
  { type: 'client', label: 'Web client', provider: 'Application', icon: Globe2, color: '#86a7ff', defaults: { capacityRps: 600, bandwidthMbps: 1000, replicas: 1 } },
  { type: 'cdn', label: 'CDN', provider: 'CloudFront', icon: Cloud, color: '#66d9cf', defaults: { capacityRps: 1200, bandwidthMbps: 10000, replicas: 1 } },
  { type: 'load-balancer', label: 'Load balancer', provider: 'Application LB', icon: Network, color: '#6fd5ae', defaults: { capacityRps: 900, replicas: 2 } },
  { type: 'virtual-server', label: 'Virtual server', provider: 'Amazon EC2', icon: Server, color: '#89b3fa', defaults: { capacityRps: 280, cpu: 2, memoryGb: 4, replicas: 2 } },
  { type: 'network', label: 'Virtual network', provider: 'Amazon VPC', icon: Workflow, color: '#6fbcd2', defaults: { bandwidthMbps: 10000, replicas: 1 } },
  { type: 'api', label: 'API gateway', provider: 'Amazon API Gateway', icon: Braces, color: '#78b8ff', defaults: { capacityRps: 1000, replicas: 1 } },
  { type: 'compute', label: 'Compute service', provider: 'Lambda / EC2', icon: Server, color: '#b5a4ff', defaults: { capacityRps: 350, cpu: 2, memoryGb: 4, replicas: 2 } },
  { type: 'database', label: 'Database', provider: 'DynamoDB / RDS', icon: Database, color: '#f0bf76', defaults: { storageGb: 50, capacityRps: 500, replicas: 1 } },
  { type: 'storage', label: 'Object storage', provider: 'Amazon S3', icon: HardDrive, color: '#7dd3fc', defaults: { storageGb: 100, replicas: 1 } },
  { type: 'cache', label: 'Cache', provider: 'ElastiCache', icon: Layers3, color: '#f0a7d8', defaults: { memoryGb: 8, capacityRps: 500, replicas: 1 } },
  { type: 'queue', label: 'Message queue', provider: 'Amazon SQS', icon: Activity, color: '#f3a77d', defaults: { capacityRps: 300, replicas: 1 } },
  { type: 'monitoring', label: 'Observability', provider: 'CloudWatch', icon: ShieldCheck, color: '#7dd9a8', defaults: { replicas: 1 } },
];

const seedNodes = [
  { id: 'web', type: 'client', name: 'Web application', x: 40, y: 92, config: { ...TYPES[0].defaults } },
  { id: 'cdn', type: 'cdn', name: 'Edge delivery', x: 315, y: 92, config: { ...TYPES[1].defaults } },
  { id: 'api', type: 'api', name: 'API entry', x: 590, y: 92, config: { ...TYPES[3].defaults } },
  { id: 'compute', type: 'compute', name: 'Application compute', x: 590, y: 340, config: { ...TYPES[4].defaults } },
  { id: 'database', type: 'database', name: 'Application data', x: 865, y: 340, config: { ...TYPES[5].defaults } },
  { id: 'monitoring', type: 'monitoring', name: 'Service telemetry', x: 315, y: 340, config: { ...TYPES[9].defaults } },
];
const seedEdges = [
  { id: 'e1', source: 'web', target: 'cdn' }, { id: 'e2', source: 'cdn', target: 'api' },
  { id: 'e3', source: 'api', target: 'compute' }, { id: 'e4', source: 'compute', target: 'database' },
  { id: 'e5', source: 'compute', target: 'monitoring' },
];

function readSaved() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
}
function nodeType(type) { return TYPES.find((item) => item.type === type) || TYPES[4]; }
function esc(value) { return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[char])); }

export default function ArchitectureStudioPage({ currency }) {
  const notify = useToast();
  const canvasRef = useRef(null);
  const [mode, setMode] = useState('studio');
  const [nodes, setNodes] = useState(seedNodes);
  const [edges, setEdges] = useState(seedEdges);
  const [selected, setSelected] = useState('compute');
  const [target, setTarget] = useState('database');
  const [name, setName] = useState('CloudTwin reference environment');
  const [saved, setSaved] = useState(() => readSaved());
  const [savedId, setSavedId] = useState(null);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [dirty, setDirty] = useState(false);
  const [drag, setDrag] = useState(null);
  const selectedNode = nodes.find((node) => node.id === selected);
  const nodeMap = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
  const visibleTypes = TYPES.filter((item) => `${item.label} ${item.provider}`.toLowerCase().includes(paletteQuery.toLowerCase()));

  const addNode = (item) => {
    const id = `${item.type}-${Date.now()}`;
    const x = 80 + (nodes.length % 3) * 290;
    const y = 90 + Math.floor(nodes.length / 3) * 220;
    setNodes((current) => [...current, { id, type: item.type, name: item.label, x, y, config: { ...item.defaults } }]);
    setSelected(id); setDirty(true);
  };
  const updateNode = (patch) => {
    setNodes((current) => current.map((node) => node.id === selected ? { ...node, ...patch } : node));
    setDirty(true);
  };
  const updateConfig = (key, value) => {
    setNodes((current) => current.map((node) => node.id === selected ? { ...node, config: { ...node.config, [key]: value } } : node));
    setDirty(true);
  };
  const connect = () => {
    if (!selected || !target || selected === target) return;
    if (edges.some((edge) => edge.source === selected && edge.target === target)) {
      notify('Those components are already connected.', 'info'); return;
    }
    setEdges((current) => [...current, { id: `edge-${Date.now()}`, source: selected, target }]);
    setDirty(true); notify('Dependency added to the diagram.', 'success');
  };
  const saveDesign = () => {
    const id = savedId || `design-${Date.now()}`;
    const record = { id, name: name.trim() || 'Untitled architecture', nodes, edges, updatedAt: new Date().toISOString() };
    const next = [record, ...saved.filter((item) => item.id !== id)];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSaved(next); setSavedId(id); setName(record.name); setDirty(false);
    notify('Architecture saved in this browser.', 'success');
  };
  const loadDesign = (id) => {
    const record = saved.find((item) => item.id === id);
    if (!record) return;
    setNodes(record.nodes); setEdges(record.edges); setName(record.name); setSavedId(record.id);
    setSelected(record.nodes[0]?.id || null); setDirty(false);
  };
  const duplicateDesign = () => {
    setSavedId(null); setName(`${name} copy`); setDirty(true);
    notify('Copy ready. Save it to add a separate local design.', 'info');
  };
  const deleteDesign = () => {
    if (!selectedNode) return;
    const id = selectedNode.id;
    setNodes((current) => current.filter((node) => node.id !== id));
    setEdges((current) => current.filter((edge) => edge.source !== id && edge.target !== id));
    setSelected(nodes.find((node) => node.id !== id)?.id || null); setDirty(true);
  };
  const deleteSavedDesign = () => {
    if (!savedId) return;
    const next = saved.filter((item) => item.id !== savedId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); setSaved(next); setSavedId(null); setDirty(true);
    notify('Saved design removed from this browser.', 'success');
  };
  const exportSvg = () => {
    const lineMarkup = edges.map((edge) => {
      const a = nodeMap.get(edge.source); const b = nodeMap.get(edge.target);
      if (!a || !b) return '';
      const x1 = a.x + 210; const y1 = a.y + 57; const x2 = b.x; const y2 = b.y + 57;
      const mid = (x1 + x2) / 2;
      return `<path d="M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}" fill="none" stroke="#4c6c8e" stroke-width="2" marker-end="url(#arrow)"/>`;
    }).join('');
    const nodeMarkup = nodes.map((node) => {
      const kind = nodeType(node.type);
      return `<g transform="translate(${node.x} ${node.y})"><rect width="210" height="114" rx="14" fill="#111b2a" stroke="#2c4059"/><rect width="3" height="114" rx="2" fill="${kind.color}"/><text x="18" y="38" fill="#f1f5f9" font-size="16" font-family="Arial" font-weight="700">${esc(node.name)}</text><text x="18" y="64" fill="#8ba3bf" font-size="12" font-family="Arial">${esc(kind.provider)}</text><text x="18" y="91" fill="#b7c5d8" font-size="11" font-family="Arial">${esc(node.config.capacityRps ? `${node.config.capacityRps} req/s capacity` : 'Virtual component')}</text></g>`;
    }).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1160" height="700" viewBox="0 0 1160 700"><defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="#4c6c8e"/></marker></defs><rect width="100%" height="100%" fill="#0a101a"/><text x="36" y="42" fill="#f8fafc" font-size="21" font-family="Arial" font-weight="700">${esc(name)}</text>${lineMarkup}${nodeMarkup}</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a');
    link.href = url; link.download = `${(name || 'cloudtwin-architecture').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
    link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); notify('SVG diagram exported.', 'success');
  };
  const beginDrag = (event, node) => {
    if (event.button !== 0) return;
    event.preventDefault();
    setSelected(node.id);
    setDrag({ id: node.id, x: event.clientX, y: event.clientY, nodeX: node.x, nodeY: node.y });
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event) => {
    if (!drag || !canvasRef.current) return;
    const bounds = canvasRef.current.getBoundingClientRect();
    const scale = bounds.width / 1100;
    setNodes((current) => current.map((node) => node.id === drag.id ? {
      ...node,
      x: Math.max(8, Math.min(870, drag.nodeX + (event.clientX - drag.x) / scale)),
      y: Math.max(70, Math.min(475, drag.nodeY + (event.clientY - drag.y) / scale)),
    } : node));
    setDirty(true);
  };

  if (mode === 'advisor') return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><button onClick={() => setMode('studio')} className="secondary-button"><ArrowRight className="rotate-180" size={15}/>Back to Architecture Studio</button><span className="text-xs text-slate-500">Decision matrix uses the existing FastAPI recommendation engine.</span></div>
    <ArchitectureAdvisorPage currency={currency}/>
  </div>;

  return <div className="space-y-5">
    <PageIntro section="Design workspace" title="Architecture Studio" description="Compose a cloud topology, set component capacity and dependencies, then save or export the virtual architecture." >
      <button onClick={() => setMode('advisor')} className="secondary-button"><Settings2 size={15}/>Architecture decision matrix</button>
    </PageIntro>

    <section className="studio-toolbar surface-panel">
      <div className="studio-title-control"><label className="field-label" htmlFor="design-name">Architecture name</label><input id="design-name" value={name} onChange={(event) => { setName(event.target.value); setDirty(true); }} /></div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="saved-designs">Load saved architecture</label>
        <select id="saved-designs" value={savedId || ''} onChange={(event) => loadDesign(event.target.value)} className="compact-select">
          <option value="">{saved.length ? 'Load saved design…' : 'No saved designs'}</option>
          {saved.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <span className={`save-state ${dirty ? 'is-dirty' : ''}`}>{dirty ? 'Unsaved changes' : savedId ? 'Saved locally' : 'New design'}</span>
        <button className="secondary-button" onClick={duplicateDesign} title="Duplicate design"><Copy size={15}/><span className="hidden sm:inline">Duplicate</span></button>
        <button className="secondary-button" onClick={exportSvg} title="Export SVG"><ArrowDownToLine size={15}/><span className="hidden sm:inline">Export</span></button>
        {savedId && <button className="icon-button danger-hover" onClick={deleteSavedDesign} title="Delete saved architecture" aria-label="Delete saved architecture"><Trash2 size={15}/></button>}
        <button className="primary-button" onClick={saveDesign}><Save size={15}/>Save</button>
      </div>
    </section>

    <div className="studio-workspace">
      <aside className="studio-palette surface-panel">
        <div className="panel-heading"><div><div className="panel-eyebrow">Components</div><h2>Service library</h2></div><span className="small-count">{TYPES.length}</span></div>
        <div className="palette-search"><Search size={15}/><input value={paletteQuery} onChange={(event) => setPaletteQuery(event.target.value)} placeholder="Filter services" aria-label="Filter components"/></div>
        <div className="palette-list">
          {visibleTypes.map((item) => { const Icon = item.icon; return <button key={item.type} className="palette-item" onClick={() => addNode(item)}>
            <span className="palette-icon" style={{ '--component-color': item.color }}><Icon size={16}/></span><span><strong>{item.label}</strong><small>{item.provider}</small></span><Plus size={14} className="palette-add"/>
          </button>; })}
          {!visibleTypes.length && <p className="empty-note">No services match that filter.</p>}
        </div>
        <div className="palette-hint"><Box size={15}/><span>Drag a node to arrange it. Select a node to edit capacity and dependencies.</span></div>
      </aside>

      <section className="studio-canvas-panel surface-panel" aria-label="Architecture diagram editor">
        <div className="canvas-topline"><div className="flex items-center gap-2"><span className="live-dot"/><span>Virtual topology</span><span className="simulated-chip">SIMULATED</span></div><span>{nodes.length} components · {edges.length} dependencies</span></div>
        <div className="architecture-canvas-scroll">
          <div className="architecture-canvas" ref={canvasRef} onPointerMove={moveDrag} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}>
            <svg className="architecture-edges" viewBox="0 0 1100 620" preserveAspectRatio="none" aria-hidden="true">
              <defs><marker id="studio-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L0,7 L7,3.5 z" fill="#6684a6"/></marker></defs>
              {edges.map((edge) => { const a = nodeMap.get(edge.source); const b = nodeMap.get(edge.target); if (!a || !b) return null; const x1=a.x+210,y1=a.y+57,x2=b.x,y2=b.y+57,mid=(x1+x2)/2; return <g key={edge.id}><path d={`M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`} fill="none" stroke="#3c5878" strokeWidth="2" markerEnd="url(#studio-arrow)"/><path d={`M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`} fill="none" stroke="#8eb3dc" strokeOpacity=".22" strokeWidth="7"/></g>; })}
            </svg>
            {nodes.map((node) => { const kind=nodeType(node.type), Icon=kind.icon; return <article key={node.id} className={`architecture-node ${selected===node.id?'is-selected':''}`} style={{ left: node.x, top: node.y, '--component-color': kind.color }} onClick={() => setSelected(node.id)}>
              <div className="node-drag-handle" onPointerDown={(event) => beginDrag(event,node)} onPointerUp={() => setDrag(null)}>
                <span className="node-icon"><Icon size={16}/></span><span className="node-title"><strong>{node.name}</strong><small>{kind.provider}</small></span><span className="node-grip" aria-hidden="true">⠿</span>
              </div>
              <div className="node-metrics"><span>{node.config.replicas || 1} unit{(node.config.replicas || 1) === 1 ? '' : 's'}</span>{node.config.capacityRps && <span>{node.config.capacityRps} req/s</span>}{node.config.memoryGb && <span>{node.config.memoryGb} GB RAM</span>}</div>
            </article>; })}
            {!nodes.length && <div className="canvas-empty"><Layers3 size={28}/><strong>Start with a service</strong><span>Add components from the service library.</span></div>}
          </div>
        </div>
        <div className="canvas-footer"><span><span className="legend-line"/>Request or dependency path</span><span>Canvas is a virtual design model; it does not provision cloud resources.</span></div>
      </section>

      <aside className="studio-inspector surface-panel">
        <div className="panel-heading"><div><div className="panel-eyebrow">Configuration</div><h2>Inspector</h2></div>{selectedNode && <button className="icon-button danger-hover" onClick={deleteDesign} aria-label="Delete selected component"><Trash2 size={15}/></button>}</div>
        {selectedNode ? <div className="inspector-content">
          <div className="inspector-kind"><span className="palette-icon large" style={{ '--component-color': nodeType(selectedNode.type).color }}>{React.createElement(nodeType(selectedNode.type).icon,{size:18})}</span><div><strong>{nodeType(selectedNode.type).label}</strong><small>{nodeType(selectedNode.type).provider}</small></div></div>
          <label className="field-label" htmlFor="node-name">Component label</label><input id="node-name" className="field-input" value={selectedNode.name} onChange={(event) => updateNode({ name: event.target.value })}/>
          {[
            ['replicas','Instance count',1,50],['cpu','vCPU per unit',1,128],['memoryGb','Memory (GB)',1,1024],['storageGb','Storage (GB)',1,100000],['capacityRps','Capacity (req/s)',1,1000000],['bandwidthMbps','Bandwidth (Mbps)',1,100000],
          ].filter(([key]) => selectedNode.config[key] !== undefined).map(([key,label,min,max]) => <label className="field-label" key={key}>{label}<input className="field-input" type="number" min={min} max={max} value={selectedNode.config[key]} onChange={(event) => updateConfig(key, Math.max(min, Math.min(max, Number(event.target.value))))}/></label>)}
          <div className="dependency-editor"><div className="panel-eyebrow">Dependencies</div><div className="dependency-list">{edges.filter((edge) => edge.source === selectedNode.id || edge.target === selectedNode.id).map((edge) => <div className="dependency-pill" key={edge.id}><Link2 size={13}/><span>{nodeMap.get(edge.source)?.name} → {nodeMap.get(edge.target)?.name}</span><button onClick={() => { setEdges((current) => current.filter((item) => item.id !== edge.id)); setDirty(true); }} aria-label="Remove dependency"><X size={13}/></button></div>)}{!edges.some((edge) => edge.source === selectedNode.id || edge.target === selectedNode.id) && <p className="empty-note">No connected services.</p>}</div>
            {nodes.length > 1 && <div className="connect-control"><label className="field-label" htmlFor="connect-target">Connect to</label><select id="connect-target" className="field-input" value={target} onChange={(event) => setTarget(event.target.value)}>{nodes.filter((node) => node.id !== selectedNode.id).map((node) => <option key={node.id} value={node.id}>{node.name}</option>)}</select><button className="secondary-button full-button" onClick={connect}><Link2 size={14}/>Add dependency</button></div>}
          </div>
          <p className="inspector-footnote"><CloudCog size={14}/>These values describe a simulation model. Real AWS metrics and resources are not read or changed here.</p>
        </div> : <div className="inspector-empty"><Layers3 size={24}/><p>Select a component to inspect its configuration.</p></div>}
      </aside>
    </div>
    <div className="architecture-note"><span className="note-mark"><Archive size={15}/></span><div><strong>Local design persistence</strong><p>Saved architectures are stored in this browser's local storage. The existing FastAPI decision-matrix records remain in the database separately.</p></div></div>
  </div>;
}
