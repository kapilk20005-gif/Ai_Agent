import React, { useState } from 'react';
import { Invoice, VendorProfile, LearningSystemState } from '../types';
import { 
  FileText, ShieldAlert, BadgeCheck, TrendingUp, Award, Search, 
  Filter, AlertTriangle, CheckCircle, RefreshCcw, Building2, ChevronRight, Scale
} from 'lucide-react';

interface DashboardProps {
  invoices: Invoice[];
  stats: {
    totalSpend: number;
    totalInvoices: number;
    flaggedCount: number;
    approvedCount: number;
    anomaliesByType: {
      duplicates: number;
      gstMismatches: number;
      hsnRateErrors: number;
      mathDiscrepancies: number;
      priceOutliers: number;
    };
    vendorProfiles: VendorProfile[];
    learningState: LearningSystemState;
  } | null;
  onSelectInvoice: (invoice: Invoice) => void;
  onRefresh: () => void;
}

export default function Dashboard({ invoices, stats, onSelectInvoice, onRefresh }: DashboardProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Flagged' | 'Approved' | 'Overridden'>('All');
  const [riskFilter, setRiskFilter] = useState<'All' | 'High' | 'Medium' | 'Low'>('All');

  if (!stats) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-500">
        <RefreshCcw className="h-10 w-10 animate-spin text-blue-800 mb-4" />
        <p className="text-sm font-medium">Synchronizing live compliance ledger...</p>
      </div>
    );
  }

  // Formatting currency helper (INR)
  const formatINR = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(value);
  };

  // Filter invoices
  const filteredInvoices = invoices.filter(inv => {
    const matchesSearch = 
      inv.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.vendorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.vendorGst.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'All' || inv.status === statusFilter;
    const matchesRisk = riskFilter === 'All' || inv.auditResults.riskCategory === riskFilter;

    return matchesSearch && matchesStatus && matchesRisk;
  });

  // Calculate overall compliance score based on average of risk scores (inverted)
  const averageRisk = invoices.length > 0 
    ? invoices.reduce((sum, inv) => sum + inv.auditResults.overallRiskScore, 0) / invoices.length 
    : 0;
  const complianceScore = Math.max(0, Math.min(100, Math.round(100 - averageRisk)));

  return (
    <div id="dashboard-container" className="space-y-6">
      
      {/* KPI Stats Grid */}
      <div id="kpi-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* Total Audited Spend */}
        <div id="stat-card-spend" className="bg-[#161618] rounded-2xl p-5 border border-white/10 hover:border-white/20 transition-all flex items-start space-x-4">
          <div className="p-3 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20">
            <TrendingUp className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Total Audited Spend</p>
            <h3 className="text-2xl font-bold text-white mt-1">{formatINR(stats.totalSpend)}</h3>
            <p className="text-xs text-zinc-400 mt-2 flex items-center">
              <span className="font-semibold text-blue-400 mr-1">{stats.totalInvoices}</span> invoices processed
            </p>
          </div>
        </div>

        {/* Active Flags / Risk */}
        <div id="stat-card-risk" className="bg-[#161618] rounded-2xl p-5 border border-white/10 hover:border-white/20 transition-all flex items-start space-x-4">
          <div className="p-3 bg-red-500/10 text-red-400 rounded-xl border border-red-500/20">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">High Risk Violations</p>
            <h3 className="text-2xl font-bold text-red-400 mt-1">
              {invoices.filter(inv => inv.auditResults.riskCategory === 'High' && inv.status === 'Flagged').length}
            </h3>
            <p className="text-xs text-zinc-400 mt-2">
              <span className="font-semibold text-red-400 mr-1">{stats.flaggedCount}</span> total pending reviews
            </p>
          </div>
        </div>

        {/* Compliance Rating */}
        <div id="stat-card-compliance" className="bg-[#161618] rounded-2xl p-5 border border-white/10 hover:border-white/20 transition-all flex items-start space-x-4">
          <div className={`p-3 rounded-xl border ${complianceScore > 80 ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border-amber-500/20'}`}>
            <Scale className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">Overall Compliance</p>
            <div className="flex items-baseline space-x-2 mt-1">
              <h3 className={`text-2xl font-bold ${complianceScore > 80 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {complianceScore}%
              </h3>
              <span className="text-xs font-semibold text-zinc-500">Rating</span>
            </div>
            <p className="text-xs text-zinc-400 mt-2">
              Based on {invoices.length} active ledger checks
            </p>
          </div>
        </div>

        {/* Learning System Feedback */}
        <div id="stat-card-learning" className="bg-[#161618] rounded-2xl p-5 border border-white/10 hover:border-white/20 transition-all flex items-start space-x-4">
          <div className="p-3 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20">
            <Award className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">AI Guard Accuracy</p>
            <h3 className="text-2xl font-bold text-indigo-400 mt-1">
              {stats.learningState.currentAccuracy}%
            </h3>
            <p className="text-xs text-zinc-400 mt-2 flex items-center">
              <span className="font-semibold text-indigo-400 mr-1">+{stats.learningState.feedbackOverridesCount}</span> overrides learned
            </p>
          </div>
        </div>

      </div>

      {/* Main Row: Score Visualizers and Audit Summary */}
      <div id="dashboard-row-charts" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Compliance Meter */}
        <div id="compliance-chart-box" className="bg-[#161618] rounded-2xl border border-white/10 p-6 flex flex-col items-center justify-center text-center shadow-sm">
          <h4 className="text-sm font-bold text-white self-start mb-6 uppercase tracking-wider">Compliance Radar</h4>
          
          <div className="relative flex items-center justify-center mb-4">
            {/* Circular Gauge */}
            <svg className="w-36 h-36 transform -rotate-90">
              <circle cx="72" cy="72" r="60" stroke="#27272A" strokeWidth="12" fill="transparent" />
              <circle 
                cx="72" cy="72" 
                r="60" 
                stroke={complianceScore > 80 ? '#10B981' : complianceScore > 50 ? '#F59E0B' : '#EF4444'} 
                strokeWidth="12" 
                fill="transparent" 
                strokeDasharray={2 * Math.PI * 60}
                strokeDashoffset={2 * Math.PI * 60 * (1 - complianceScore / 100)}
                strokeLinecap="round"
                className="transition-all duration-1000 ease-out"
              />
            </svg>
            <div className="absolute text-center">
              <span className="text-3xl font-extrabold text-white">{complianceScore}%</span>
              <p className="text-[10px] text-zinc-400 font-semibold uppercase mt-0.5">Vigilance</p>
            </div>
          </div>

          <p className="text-xs text-zinc-400 max-w-xs mt-2">
            Audit rating is calculated automatically. High-risk duplicates, portal suspensions, and arithmetic errors impact rating.
          </p>

          <div className="w-full border-t border-white/10 mt-5 pt-4 grid grid-cols-2 gap-2 text-left">
            <div>
              <span className="text-[10px] text-zinc-500 uppercase font-semibold">Processed</span>
              <p className="text-sm font-bold text-white">{stats.totalInvoices} files</p>
            </div>
            <div>
              <span className="text-[10px] text-zinc-500 uppercase font-semibold">Tolerances</span>
              <p className="text-sm font-bold text-white">{Object.keys(stats.learningState.adjustedTolerances).length} adjusted</p>
            </div>
          </div>
        </div>

        {/* Anomaly Type Breakdown */}
        <div id="anomaly-breakdown-box" className="bg-[#161618] rounded-2xl border border-white/10 p-6 shadow-sm flex flex-col justify-between">
          <h4 className="text-sm font-bold text-white mb-4 uppercase tracking-wider">Identified Risk Categories</h4>
          
          <div className="space-y-4">
            
            {/* Duplicates */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-zinc-300 flex items-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-600 mr-2 inline-block"></span>
                  Duplicate Spend Matching
                </span>
                <span className="font-bold text-white">{stats.anomaliesByType.duplicates}</span>
              </div>
              <div className="w-full bg-[#0A0A0B] h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-red-600 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${Math.min(100, (stats.anomaliesByType.duplicates / stats.totalInvoices) * 100)}%` }}
                />
              </div>
            </div>

            {/* GST Mismatches */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-zinc-300 flex items-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500 mr-2 inline-block"></span>
                  GST Portal Registry Failures
                </span>
                <span className="font-bold text-white">{stats.anomaliesByType.gstMismatches}</span>
              </div>
              <div className="w-full bg-[#0A0A0B] h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-orange-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${Math.min(100, (stats.anomaliesByType.gstMismatches / stats.totalInvoices) * 100)}%` }}
                />
              </div>
            </div>

            {/* Price Outliers */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-zinc-300 flex items-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 mr-2 inline-block"></span>
                  Market Price Deviations
                </span>
                <span className="font-bold text-white">{stats.anomaliesByType.priceOutliers}</span>
              </div>
              <div className="w-full bg-[#0A0A0B] h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-amber-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${Math.min(100, (stats.anomaliesByType.priceOutliers / stats.totalInvoices) * 100)}%` }}
                />
              </div>
            </div>

            {/* HSN Errors */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-zinc-300 flex items-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 mr-2 inline-block"></span>
                  Regulatory HSN Rate Audits
                </span>
                <span className="font-bold text-white">{stats.anomaliesByType.hsnRateErrors}</span>
              </div>
              <div className="w-full bg-[#0A0A0B] h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-indigo-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${Math.min(100, (stats.anomaliesByType.hsnRateErrors / stats.totalInvoices) * 100)}%` }}
                />
              </div>
            </div>

            {/* Arithmetic Discrepancies */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-zinc-300 flex items-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-500 mr-2 inline-block"></span>
                  Arithmetical Math Audits
                </span>
                <span className="font-bold text-white">{stats.anomaliesByType.mathDiscrepancies}</span>
              </div>
              <div className="w-full bg-[#0A0A0B] h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-sky-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${Math.min(100, (stats.anomaliesByType.mathDiscrepancies / stats.totalInvoices) * 100)}%` }}
                />
              </div>
            </div>

          </div>
        </div>

        {/* AI Learning Continuous Loop */}
        <div id="ai-learning-loop-box" className="bg-[#161618] rounded-2xl p-6 text-white shadow-lg flex flex-col justify-between border border-white/10">
          <div>
            <div className="flex items-center space-x-2 text-indigo-400 mb-2">
              <Award className="h-5 w-5 animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider">Continuous Learning System</span>
            </div>
            <h4 className="text-lg font-bold">Feedback Loop Progress</h4>
            <p className="text-xs text-zinc-400 mt-2 leading-relaxed">
              Every time you review a false positive or approve a vendor overpricing flag, the system dynamically re-calibrates. Price deviation thresholds are updated for individual vendor profiles.
            </p>
          </div>

          <div className="space-y-3 my-4">
            <div className="bg-[#0A0A0B] rounded-lg p-3 border border-white/10">
              <div className="flex justify-between text-xs text-zinc-500 mb-1">
                <span>Active Tolerances</span>
                <span className="text-white font-bold">{Object.keys(stats.learningState.adjustedTolerances).length} Vendors</span>
              </div>
              <div className="space-y-1">
                {Object.keys(stats.learningState.adjustedTolerances).length === 0 ? (
                  <p className="text-[10px] text-zinc-600 italic">No manual overrides registered yet. Override a high-risk flag to trigger learning.</p>
                ) : (
                  Object.entries(stats.learningState.adjustedTolerances).slice(0, 2).map(([gst, t]: any) => (
                    <div key={gst} className="text-[10px] text-indigo-400 flex items-center justify-between">
                      <span className="truncate max-w-[150px]">{t.description}</span>
                      <span className="bg-indigo-950/80 text-indigo-400 border border-indigo-800/40 px-1.5 py-0.5 rounded text-[8px] font-bold">SAVED</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-3 border-t border-white/10">
            <span className="text-zinc-400">FP Mitigation rate:</span>
            <span className="text-emerald-400 font-bold">+{Math.min(30, stats.learningState.feedbackOverridesCount * 5)}% Improved</span>
          </div>
        </div>

      </div>

      {/* Spend and Vendor Profile Audit */}
      <div id="vendor-profiles-grid" className="bg-[#161618] rounded-2xl border border-white/10 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center">
            <Building2 className="h-4 w-4 mr-2 text-blue-400" />
            Vendor spend profiles & compliance risk matrix
          </h4>
          <span className="text-xs text-zinc-400 font-semibold">{stats.vendorProfiles.length} unique vendors audited</span>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 text-zinc-400 font-bold bg-[#0A0A0B]">
                <th className="p-3 rounded-l-lg">Vendor Details</th>
                <th className="p-3">Category</th>
                <th className="p-3">Total Spend</th>
                <th className="p-3">Audits</th>
                <th className="p-3">Avg Risk Score</th>
                <th className="p-3">Status</th>
                <th className="p-3 rounded-r-lg">Profile Compliance Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {stats.vendorProfiles.map(profile => {
                const isHighRisk = profile.averageRiskScore >= 70;
                const isMediumRisk = profile.averageRiskScore >= 30 && profile.averageRiskScore < 70;

                return (
                  <tr key={profile.vendorGst} className="hover:bg-white/5 transition-colors">
                    <td className="p-3">
                      <div className="font-bold text-white">{profile.vendorName}</div>
                      <div className="text-[10px] text-zinc-500 font-mono tracking-tight">{profile.vendorGst}</div>
                    </td>
                    <td className="p-3">
                      <span className="px-2 py-1 bg-[#0A0A0B] text-zinc-300 border border-white/10 rounded-full font-medium text-[10px]">
                        {profile.category}
                      </span>
                    </td>
                    <td className="p-3 font-semibold text-white">
                      {formatINR(profile.totalSpend)}
                    </td>
                    <td className="p-3">
                      <div className="font-medium text-white">{profile.totalInvoices} Invoices</div>
                      {profile.overriddenCount > 0 && (
                        <div className="text-[9px] text-indigo-400 font-bold">{profile.overriddenCount} overrides adjusted</div>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center space-x-2">
                        <div className="w-12 bg-[#0A0A0B] h-1.5 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full ${isHighRisk ? 'bg-red-600' : isMediumRisk ? 'bg-amber-500' : 'bg-emerald-600'}`}
                            style={{ width: `${profile.averageRiskScore}%` }}
                          />
                        </div>
                        <span className={`font-bold ${isHighRisk ? 'text-red-400' : isMediumRisk ? 'text-amber-500' : 'text-emerald-400'}`}>
                          {profile.averageRiskScore}/100
                        </span>
                      </div>
                    </td>
                    <td className="p-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                        isHighRisk ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                        isMediumRisk ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                        'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      }`}>
                        {isHighRisk ? 'High Alert' : isMediumRisk ? 'Review Needed' : 'Compliant'}
                      </span>
                    </td>
                    <td className="p-3">
                      <button 
                        onClick={() => {
                          // Find any invoice from this vendor and select it
                          const firstInv = invoices.find(inv => inv.vendorGst === profile.vendorGst);
                          if (firstInv) onSelectInvoice(firstInv);
                        }}
                        className="text-blue-400 hover:text-blue-300 font-bold flex items-center transition-colors cursor-pointer"
                      >
                        Inspect Transactions
                        <ChevronRight className="h-3.5 w-3.5 ml-0.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoices Log / Compliance Audit Trails */}
      <div id="audit-ledger-box" className="bg-[#161618] rounded-2xl border border-white/10 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider">Dynamic Spend Auditing Ledger</h4>
            <p className="text-xs text-zinc-400 mt-1">Audit status, math verification, price benchmarking and portal active registries</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              <input 
                type="text" 
                placeholder="Search Invoice #, Vendor..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-4 py-2 text-xs border border-white/10 rounded-lg w-56 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-[#0A0A0B] text-white focus:bg-[#0A0A0B]"
              />
            </div>

            {/* Status Filter */}
            <div className="flex items-center space-x-1 border border-white/10 rounded-lg p-0.5 bg-[#0A0A0B]">
              <span className="text-[10px] px-2 text-zinc-500 font-bold uppercase">Status</span>
              {(['All', 'Flagged', 'Approved', 'Overridden'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setStatusFilter(f)}
                  className={`px-2 py-1 text-[10px] font-bold rounded-md transition-all cursor-pointer ${
                    statusFilter === f ? 'bg-[#27272A] text-blue-400 shadow-sm border border-white/5' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {/* Risk Filter */}
            <div className="flex items-center space-x-1 border border-white/10 rounded-lg p-0.5 bg-[#0A0A0B]">
              <span className="text-[10px] px-2 text-zinc-500 font-bold uppercase">Risk</span>
              {(['All', 'High', 'Medium', 'Low'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setRiskFilter(f)}
                  className={`px-2 py-1 text-[10px] font-bold rounded-md transition-all cursor-pointer ${
                    riskFilter === f ? 'bg-[#27272A] text-blue-400 shadow-sm border border-white/5' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {/* Manual Refresh */}
            <button 
              onClick={onRefresh}
              className="p-2 border border-white/10 hover:bg-white/5 rounded-lg transition-colors text-zinc-400 hover:text-white cursor-pointer"
              title="Refresh ledger state"
            >
              <RefreshCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-[#0A0A0B] text-zinc-400 font-bold">
                <th className="p-3">Invoice Details</th>
                <th className="p-3">Vendor / GSTIN</th>
                <th className="p-3">Billed Amount</th>
                <th className="p-3">Compliance Audits Run</th>
                <th className="p-3">Risk Score</th>
                <th className="p-3">Workflow State</th>
                <th className="p-3 text-right">Audit Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-zinc-500 font-medium italic">
                    No active invoice trails matched filters.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map(inv => {
                  const r = inv.auditResults;
                  const isHighRisk = r.riskCategory === 'High';
                  const isMediumRisk = r.riskCategory === 'Medium';
                  
                  return (
                    <tr key={inv.id} className="hover:bg-white/5 transition-all duration-150">
                      
                      {/* Invoice Details */}
                      <td className="p-3">
                        <div className="flex items-center space-x-2">
                          <FileText className="h-4 w-4 text-blue-400 shrink-0" />
                          <div>
                            <span className="font-extrabold text-white hover:underline cursor-pointer" onClick={() => onSelectInvoice(inv)}>
                              {inv.invoiceNumber}
                            </span>
                            <div className="text-[10px] text-zinc-400 font-medium">Billed: {inv.invoiceDate}</div>
                          </div>
                        </div>
                      </td>

                      {/* Vendor / GSTIN */}
                      <td className="p-3">
                        <div className="font-semibold text-white max-w-[180px] truncate">{inv.vendorName}</div>
                        <div className="text-[10px] text-zinc-500 font-mono tracking-tight">{inv.vendorGst}</div>
                      </td>

                      {/* Billed Amount */}
                      <td className="p-3">
                        <div className="font-bold text-white">{formatINR(inv.totalAmount)}</div>
                        <div className="text-[10px] text-zinc-500">Subtotal: {formatINR(inv.subtotal)}</div>
                      </td>

                      {/* Compliance Audits Run Summary */}
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1.5 max-w-[320px]">
                          {/* Duplicate indicator */}
                          {r.isDuplicate ? (
                            <span className="px-1.5 py-0.5 bg-red-500/10 text-red-400 text-[9px] font-bold rounded border border-red-500/20 flex items-center">
                              <AlertTriangle className="h-2.5 w-2.5 mr-0.5 shrink-0" /> DUPLICATE
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 bg-[#0A0A0B] text-zinc-500 text-[9px] font-bold rounded border border-white/5">No Duplicate</span>
                          )}

                          {/* GST registration active status */}
                          {r.gstVendorPortalStatus.status !== 'Active' || r.gstMismatches.length > 0 ? (
                            <span className="px-1.5 py-0.5 bg-orange-500/10 text-orange-400 text-[9px] font-bold rounded border border-orange-500/20 flex items-center">
                              <AlertTriangle className="h-2.5 w-2.5 mr-0.5 shrink-0" /> GST ALERT
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 bg-emerald-500/10 text-emerald-400 text-[9px] font-bold rounded border border-emerald-500/20">GST Verified</span>
                          )}

                          {/* Arithmetic audit */}
                          {r.arithmeticAudit.hasDiscrepancy ? (
                            <span className="px-1.5 py-0.5 bg-red-500/10 text-red-400 text-[9px] font-bold rounded border border-red-500/20 flex items-center">
                              <AlertTriangle className="h-2.5 w-2.5 mr-0.5 shrink-0" /> MATH ERROR
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 bg-[#0A0A0B] text-zinc-500 text-[9px] font-bold rounded border border-white/5">Math Correct</span>
                          )}

                          {/* HSN regulatory rate match */}
                          {r.hsnRateChecks.some(chk => !chk.isMatch) ? (
                            <span className="px-1.5 py-0.5 bg-amber-500/10 text-amber-400 text-[9px] font-bold rounded border border-amber-500/20 flex items-center">
                              <AlertTriangle className="h-2.5 w-2.5 mr-0.5 shrink-0" /> HSN RATE ERR
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 bg-[#0A0A0B] text-zinc-500 text-[9px] font-bold rounded border border-white/5">HSN Rates OK</span>
                          )}

                          {/* Price benchmarking */}
                          {r.priceBenchmarkAudit.hasOutliers ? (
                            <span className="px-1.5 py-0.5 bg-amber-500/10 text-amber-400 text-[9px] font-bold rounded border border-amber-500/20 flex items-center">
                              <AlertTriangle className="h-2.5 w-2.5 mr-0.5 shrink-0" /> PRICE OUTLIER
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 bg-[#0A0A0B] text-zinc-500 text-[9px] font-bold rounded border border-white/5">Rates Competitive</span>
                          )}
                        </div>
                      </td>

                      {/* Risk Score */}
                      <td className="p-3">
                        <div className="flex items-center space-x-1.5">
                          <span className={`inline-block w-2 h-2 rounded-full ${
                            isHighRisk ? 'bg-red-600 animate-pulse' : isMediumRisk ? 'bg-amber-500' : 'bg-emerald-600'
                          }`} />
                          <span className={`font-extrabold ${
                            isHighRisk ? 'text-red-400' : isMediumRisk ? 'text-amber-500' : 'text-emerald-400'
                          }`}>
                            {r.overallRiskScore}/100
                          </span>
                        </div>
                      </td>

                      {/* Workflow State */}
                      <td className="p-3">
                        <span className={`px-2 py-1 rounded-full font-bold text-[10px] ${
                          inv.status === 'Approved' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                          inv.status === 'Overridden' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' :
                          'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}>
                          {inv.status}
                        </span>
                      </td>

                      {/* Audit Action */}
                      <td className="p-3 text-right">
                        <button 
                          onClick={() => onSelectInvoice(inv)}
                          className="bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                        >
                          Trigger Audit
                        </button>
                      </td>

                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
