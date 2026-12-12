import React, { useCallback, useEffect, useState } from 'react';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import DashboardPage from './pages/DashboardPage';
import ArchitectureStudioPage from './pages/ArchitectureStudioPage';
import InfrastructureDesignerPage from './pages/InfrastructureDesignerPage';
import TrafficSimulationPage from './pages/TrafficSimulationPage';
import AutoScalingPage from './pages/AutoScalingPage';
import PerformanceAnalyticsPage from './pages/PerformanceAnalyticsPage';
import CostOptimizerPage from './pages/CostOptimizerPage';
import FailureSimulatorPage from './pages/FailureSimulatorPage';
import MigrationAdvisorPage from './pages/MigrationAdvisorPage';
import HistoryPage from './pages/HistoryPage';
import AwsCloudCenterPage from './pages/AwsCloudCenterPage';
import SettingsPage from './pages/SettingsPage';
import { fetchHealth, isRemoteApi, runSimulation } from './services/api';
import { ToastProvider, useToast } from './components/ToastContext';
import AuthGate from './components/AuthGate';

function AppShell() {
  const notify=useToast();
  const [activeTab,setActiveTab]=useState('dashboard');
  const [currency,setCurrency]=useState(()=>localStorage.getItem('cloudtwin.currency')||'USD');
  const [contrastMode,setContrastMode]=useState(()=>localStorage.getItem('cloudtwin.contrast')||'default');
  const [sidebarCollapsed,setSidebarCollapsed]=useState(()=>localStorage.getItem('cloudtwin.sidebarCollapsed')==='true');
  const [mobileOpen,setMobileOpen]=useState(false);
  const [backendHealthy,setBackendHealthy]=useState(false);
  const [healthInfo,setHealthInfo]=useState(null);
  const [isSimulating,setIsSimulating]=useState(false);
  const [refreshTrigger,setRefreshTrigger]=useState(0);
  const [initialTrafficConfig,setInitialTrafficConfig]=useState(null);

  useEffect(()=>{document.documentElement.dataset.contrast=contrastMode;},[contrastMode]);
  useEffect(()=>{
    let active=true;
    const checkHealth=async()=>{try{const health=await fetchHealth();if(active){setHealthInfo(health);setBackendHealthy(health.status==='healthy');}}catch{if(active){setBackendHealthy(false);setHealthInfo(null);}}};
    checkHealth();const interval=window.setInterval(checkHealth,20000);return()=>{active=false;window.clearInterval(interval);};
  },[]);
  const toggleCollapsed=()=>setSidebarCollapsed((current)=>{const next=!current;localStorage.setItem('cloudtwin.sidebarCollapsed',String(next));return next;});
  const quickSimulate=async()=>{
    try{setIsSimulating(true);await runSimulation({profile:'spike',virtual_users:900,request_rate:2.2,duration_seconds:20,server_instances:3,instance_type:'standard_2vcpu_4gb',save_to_history:true});setRefreshTrigger((value)=>value+1);setActiveTab('dashboard');notify('Quick workload simulation completed and saved.', 'success');}
    catch{notify(isRemoteApi ? 'Quick simulation failed. The production API rejected the request or the session expired.' : 'Quick simulation failed. Check that the local FastAPI backend is running.', 'error');}
    finally{setIsSimulating(false);}
  };
  const openTraffic=(config)=>{setInitialTrafficConfig(config);setActiveTab('simulation');};

  return <div className={`app-shell ${sidebarCollapsed?'sidebar-collapsed':''}`}>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} backendHealthy={backendHealthy} collapsed={sidebarCollapsed} onToggleCollapsed={toggleCollapsed} mobileOpen={mobileOpen} onCloseMobile={()=>setMobileOpen(false)}/>
    <div className="app-main-column">
      <Navbar activeTab={activeTab} currency={currency} setCurrency={(value)=>{setCurrency(value);localStorage.setItem('cloudtwin.currency',value);}} onQuickSimulate={quickSimulate} isSimulating={isSimulating} backendHealthy={backendHealthy} onNavigate={setActiveTab} onToggleSidebar={()=>setMobileOpen(true)} contrastMode={contrastMode} onToggleContrast={()=>setContrastMode((value)=>{const next=value==='high'?'default':'high';localStorage.setItem('cloudtwin.contrast',next);return next;})}/>
      <main id="main-content" className="app-content" key={activeTab}>
        {activeTab==='dashboard'&&<DashboardPage key={refreshTrigger} currency={currency} setActiveTab={setActiveTab} onQuickSimulate={quickSimulate} isSimulating={isSimulating}/>}
        {activeTab==='architecture'&&<ArchitectureStudioPage currency={currency}/>}
        {activeTab==='infrastructure'&&<InfrastructureDesignerPage onRunTraffic={openTraffic}/>}
        {activeTab==='simulation'&&<TrafficSimulationPage initialConfig={initialTrafficConfig} onSimulationFinished={()=>setRefreshTrigger((value)=>value+1)}/>}
        {activeTab==='autoscaling'&&<AutoScalingPage currency={currency}/>}
        {activeTab==='analytics'&&<PerformanceAnalyticsPage/>}
        {activeTab==='cost'&&<CostOptimizerPage currency={currency}/>}
        {activeTab==='failure'&&<FailureSimulatorPage/>}
        {activeTab==='migration'&&<MigrationAdvisorPage/>}
        {activeTab==='aws'&&<AwsCloudCenterPage/>}
        {activeTab==='history'&&<HistoryPage/>}
        {activeTab==='settings'&&<SettingsPage currency={currency} setCurrency={(value)=>{setCurrency(value);localStorage.setItem('cloudtwin.currency',value);}} contrastMode={contrastMode} setContrastMode={setContrastMode} backendHealthy={backendHealthy} healthInfo={healthInfo}/>}
      </main>
      <footer className="app-footer"><span>{isRemoteApi ? 'CloudTwin · AWS ap-south-1' : 'CloudTwin · Local virtual environment'}</span><span><span className="simulated-footer-dot"/>Simulation data is modeled, not AWS telemetry</span></footer>
    </div>
  </div>;
}

export default function App(){return <AuthGate><ToastProvider><AppShell/></ToastProvider></AuthGate>;}
