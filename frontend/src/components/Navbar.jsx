import React, { useEffect, useRef, useState } from 'react';
import { isRemoteApi } from '../services/api';
import { ArrowUpRight, Bell, Contrast, Menu, Play, Search } from 'lucide-react';

const pages = [
  { id:'dashboard',label:'Overview',group:'Workspace' },{ id:'architecture',label:'Architecture Studio',group:'Design & model' },
  { id:'infrastructure',label:'Infrastructure Designer',group:'Design & model' },{ id:'simulation',label:'Traffic Lab',group:'Design & model' },
  { id:'autoscaling',label:'Auto Scaling Lab',group:'Design & model' },{ id:'analytics',label:'Performance Analytics',group:'Design & model' },
  { id:'cost',label:'Cost Intelligence',group:'Design & model' },{ id:'failure',label:'Resilience Lab',group:'Design & model' },
  { id:'migration',label:'Migration Advisor',group:'Design & model' },{ id:'aws',label:'AWS Cloud Center',group:'Operations' },
  { id:'history',label:'Activity History',group:'Operations' },{ id:'settings',label:'Settings',group:'Operations' },
];
const descriptions = {
  dashboard:'Live view of saved simulation telemetry and model recommendations.', architecture:'Compose and inspect virtual cloud topologies.',
  infrastructure:'Set workload targets and modeled capacity before running an experiment.', simulation:'Explore workload curves, bottlenecks, and request outcomes.',
  autoscaling:'Evaluate scaling thresholds and capacity trade-offs.', analytics:'Compare measured results from saved simulation runs.',
  cost:'Compare illustrative infrastructure cost models.', failure:'Explore recovery behavior under virtual fault scenarios.',
  migration:'Assess migration pathways using the AWS 6 Rs framework.', aws:'Check configured provider metadata and deployment status.',
  history:'Review persisted simulations and analysis records.', settings:'Manage display preferences and local runtime details.',
};

export default function Navbar({ activeTab, currency, setCurrency, onQuickSimulate, isSimulating, backendHealthy, onNavigate, onToggleSidebar, contrastMode, onToggleContrast }) {
  const [query,setQuery]=useState(''); const [searchOpen,setSearchOpen]=useState(false); const searchRef=useRef(null);
  const current=pages.find((page)=>page.id===activeTab)||pages[0];
  const matches=pages.filter((page)=>`${page.label} ${page.group}`.toLowerCase().includes(query.toLowerCase())).slice(0,6);
  useEffect(()=>{const close=(event)=>{if(searchRef.current&&!searchRef.current.contains(event.target))setSearchOpen(false);};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close);},[]);
  useEffect(()=>{const handler=(event)=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();searchRef.current?.querySelector('input')?.focus();setSearchOpen(true);}};document.addEventListener('keydown',handler);return()=>document.removeEventListener('keydown',handler);},[]);
  const choosePage=(id)=>{onNavigate(id);setQuery('');setSearchOpen(false);};
  return <header className="topbar">
    <div className="topbar-left"><button className="topbar-icon mobile-menu-button" onClick={onToggleSidebar} aria-label="Open navigation"><Menu size={19}/></button><div className="topbar-title"><div className="breadcrumb"><span>CloudTwin</span><span className="breadcrumb-slash">/</span><span>{current.group}</span></div><div className="topbar-page-name">{current.label}</div></div></div>
    <div className="topbar-controls">
      <div className="global-search" ref={searchRef}><Search size={16}/><input aria-label="Search pages" placeholder="Search workspace" value={query} onFocus={()=>setSearchOpen(true)} onChange={(event)=>{setQuery(event.target.value);setSearchOpen(true);}} onKeyDown={(event)=>{if(event.key==='Enter'&&matches[0])choosePage(matches[0].id);if(event.key==='Escape')setSearchOpen(false);}}/><kbd>Ctrl K</kbd>
        {searchOpen&&<div className="search-popover">{matches.map((page)=><button key={page.id} onClick={()=>choosePage(page.id)}><span>{page.label}</span><small>{page.group}</small><ArrowUpRight size={14}/></button>)}{matches.length===0&&<div className="search-no-results">No matching pages</div>}</div>}
      </div>
      <div className="topbar-status"><span className={`status-indicator ${backendHealthy?'is-ok':'is-down'}`}/><span>{backendHealthy?'API online':'API offline'}</span></div>
      <button className="provider-pill" onClick={()=>choosePage('aws')} title={isRemoteApi ? 'Open AWS Cloud Center for the configured deployment' : 'AWS is not connected in the local application'}><span className="provider-pill-dot"/>{isRemoteApi ? 'AWS ap-south-1' : 'AWS unverified'}</button>
      <div className="currency-switch" role="group" aria-label="Cost display currency"><button className={currency==='USD'?'is-active':''} onClick={()=>setCurrency('USD')}>USD</button><button className={currency==='INR'?'is-active':''} onClick={()=>setCurrency('INR')}>INR</button></div>
      <button className={`topbar-icon ${contrastMode==='high'?'is-toggled':''}`} onClick={onToggleContrast} title={contrastMode==='high'?'Disable high contrast':'Enable high contrast'} aria-label="Toggle high contrast"><Contrast size={17}/></button>
      <button className="activity-shortcut" onClick={()=>choosePage('history')} title="Open activity history"><Bell size={16}/></button>
      <button className="primary-button quick-run" onClick={onQuickSimulate} disabled={isSimulating}><Play size={14} fill="currentColor"/><span>{isSimulating?'Running…':'Quick simulation'}</span></button>
    </div>
    <div className="topbar-mobile-description"><span className={`status-indicator ${backendHealthy?'is-ok':'is-down'}`}/>{descriptions[activeTab]}</div>
  </header>;
}
