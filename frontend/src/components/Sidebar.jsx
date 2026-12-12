import React from 'react';
import { isRemoteApi } from '../services/api';
import { Activity, ArrowRightLeft, BarChart3, Cloud, CloudCog, DollarSign, History, Layers3, LayoutDashboard, Settings2, ShieldAlert, SlidersHorizontal, TrendingUp, Workflow, X } from 'lucide-react';

const groups = [
  { label: 'Workspace', items: [{ id: 'dashboard', label: 'Overview', icon: LayoutDashboard }] },
  { label: 'Design & model', items: [
    { id: 'architecture', label: 'Architecture Studio', icon: Layers3 },
    { id: 'infrastructure', label: 'Infrastructure Designer', icon: Workflow },
    { id: 'simulation', label: 'Traffic Lab', icon: Activity },
    { id: 'autoscaling', label: 'Auto Scaling Lab', icon: TrendingUp },
    { id: 'analytics', label: 'Performance Analytics', icon: BarChart3 },
    { id: 'cost', label: 'Cost Intelligence', icon: DollarSign },
    { id: 'failure', label: 'Resilience Lab', icon: ShieldAlert },
    { id: 'migration', label: 'Migration Advisor', icon: ArrowRightLeft },
  ] },
  { label: 'Operations', items: [
    { id: 'aws', label: 'AWS Cloud Center', icon: CloudCog },
    { id: 'history', label: 'Activity History', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings2 },
  ] },
];

export default function Sidebar({ activeTab, setActiveTab, backendHealthy, collapsed, onToggleCollapsed, mobileOpen, onCloseMobile }) {
  return <>
    {mobileOpen && <button className="mobile-sidebar-backdrop" onClick={onCloseMobile} aria-label="Close navigation"/>}
    <aside className={`app-sidebar ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'is-mobile-open' : ''}`} aria-label="Main navigation">
      <div className="sidebar-brand-row">
        <div className="brand-mark"><Cloud size={19}/></div>
        {!collapsed && <div className="brand-copy"><strong>CLOUDTWIN</strong><span>Infrastructure twin</span></div>}
        <button className="sidebar-mobile-close" onClick={onCloseMobile} aria-label="Close navigation"><X size={17}/></button>
      </div>
      <div className="sidebar-project">
        <span className="project-indicator"/><span className="project-label">{collapsed ? (isRemoteApi ? 'P' : 'S') : (isRemoteApi ? 'Production · ap-south-1' : 'Sandbox environment')}</span><span className="project-chevron">⌄</span>
      </div>
      <nav className="sidebar-nav">
        {groups.map((group) => <div className="nav-group" key={group.label}>
          {!collapsed && <div className="nav-group-label">{group.label}</div>}
          {group.items.map((item) => { const Icon=item.icon, active=activeTab===item.id; return <button key={item.id} type="button" onClick={()=>{setActiveTab(item.id);onCloseMobile();}} className={`nav-item ${active?'is-active':''}`} aria-current={active?'page':undefined} title={collapsed?item.label:undefined}>
            <Icon size={17} strokeWidth={active?2.1:1.8}/>{!collapsed&&<span>{item.label}</span>}{active&&<span className="nav-active-rail"/>}
          </button>; })}
        </div>)}
      </nav>
      <div className="sidebar-footer">
        <div className="sidebar-health-dot" data-healthy={backendHealthy}/>
        {!collapsed && <div className="sidebar-health-copy"><strong>{backendHealthy?'API reachable':'API unavailable'}</strong><span>{isRemoteApi ? 'Amplify + API' : 'Local development'}</span></div>}
        {!collapsed && <span className="sidebar-status-pip">{backendHealthy?'OK':'!'}</span>}
      </div>
      <button className="sidebar-collapse-button" onClick={onToggleCollapsed} aria-label={collapsed?'Expand sidebar':'Collapse sidebar'} title={collapsed?'Expand sidebar':'Collapse sidebar'}><SlidersHorizontal size={15}/>{!collapsed&&<span>Collapse sidebar</span>}</button>
    </aside>
  </>;
}
