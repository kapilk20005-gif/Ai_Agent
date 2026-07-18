import React, { useState, useEffect } from 'react';
import Dashboard from './components/Dashboard';
import InvoiceModal from './components/InvoiceModal';
import Chatbot from './components/Chatbot';
import { Invoice, LearningSystemState } from './types';
import { 
  Building2, ShieldAlert, Sparkles, UploadCloud, RefreshCcw, 
  CheckCircle2, FileText, ArrowRight, Eye, AlertCircle, Clock
} from 'lucide-react';

export default function App() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [currentTab, setCurrentTab] = useState<'cockpit' | 'chat' | 'upload'>('cockpit');
  const [isLoadingLedger, setIsLoadingLedger] = useState(true);

  // Upload/Simulation States
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [processedInvoice, setProcessedInvoice] = useState<Invoice | null>(null);

  // Fetch all invoices and dashboard stats
  const refreshLedger = async () => {
    setIsLoadingLedger(true);
    try {
      // Fetch stats
      const statsRes = await fetch('/api/stats');
      const statsData = await statsRes.json();
      setStats(statsData);

      // Fetch raw invoice list
      const invoicesRes = await fetch('/api/invoices');
      const invoicesData = await invoicesRes.json();
      setInvoices(invoicesData);
    } catch (err) {
      console.error("Ledger synchronization failure:", err);
    } finally {
      setIsLoadingLedger(false);
    }
  };

  useEffect(() => {
    refreshLedger();
  }, []);

  // Submit feedback / manual override notes
  const handleSubmitFeedback = async (invoiceId: string, overrideStatus: string, notes: string) => {
    try {
      const res = await fetch('/api/invoices/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceId, overrideStatus, notes })
      });
      if (res.ok) {
        refreshLedger();
      }
    } catch (err) {
      console.error("Feedback submit failed:", err);
    }
  };

  // Convert File to Base64
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64Str = (reader.result as string).split(',')[1];
        resolve(base64Str);
      };
      reader.onerror = error => reject(error);
    });
  };

  // Process manual file uploads (Image or PDF)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    setIsUploading(true);
    setUploadSuccess(false);
    setProcessedInvoice(null);

    try {
      const base64Str = await fileToBase64(file);
      const res = await fetch('/api/invoices/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          fileMimeType: file.type,
          fileBase64: base64Str
        })
      });

      if (!res.ok) throw new Error("Upload processing error");
      const data = await res.json();
      
      setUploadSuccess(true);
      setProcessedInvoice(data.invoice);
      refreshLedger();
    } catch (err) {
      console.error("Upload failure:", err);
      alert("Error processing invoice file. Please check server connectivity.");
    } finally {
      setIsUploading(false);
    }
  };

  // Preset upload triggers (For easy hackathon evaluation)
  const UPLOAD_PRESETS = [
    {
      title: "Adani Generator Spares (Duplicate)",
      description: "Trigger duplicate invoice matches by uploading a duplicate AD-2026-9041.",
      fileName: "generator_spares_duplicate.pdf",
      data: {
        invoiceNumber: "AD-2026-9041",
        invoiceDate: "2026-07-16",
        vendorName: "ADANI SPARES & LOGISTICS CORP",
        vendorGst: "27AADCA1012B1Z8",
        companyName: "ADANI ENTERPRISES FINANCE DIVISION",
        companyGst: "24AAFCA1234F1ZA",
        items: [
          { description: "Heavy duty generator filters and spare pistons", hsnCode: "8409", unitPrice: 45000, quantity: 2, amount: 90000, gstRate: 18 }
        ],
        subtotal: 90000,
        gstTotal: 16200,
        totalAmount: 106200
      }
    },
    {
      title: "TechZone Systems Overcharging (Price Outlier)",
      description: "Bill adapters at ₹15,500 (Grounded benchmark ₹2,200) to trigger price outlier anomalies.",
      fileName: "techzone_it_hardware_extreme.png",
      data: {
        invoiceNumber: "TZ-2026-9912",
        invoiceDate: "2026-07-18",
        vendorName: "TECHZONE SYSTEMS PVT LTD",
        vendorGst: "07AACTZ9981K1Z2",
        companyName: "ADANI ENTERPRISES FINANCE DIVISION",
        companyGst: "24AAFCA1234F1ZA",
        items: [
          { description: "Dell XPS 15 9530 Power Charger Adapter 130W Type-C", hsnCode: "8504", unitPrice: 15500, quantity: 12, amount: 186000, gstRate: 18 }
        ],
        subtotal: 186000,
        gstTotal: 33480,
        totalAmount: 219480
      }
    },
    {
      title: "Vertex Strategic Consultings (Suspended & Mismatched GSTIN)",
      description: "Bill using a suspended portal account & name mismatch: declared Vertex Consulting but registered Apex Consultings.",
      fileName: "vertex_consulting_invoice_audit.pdf",
      data: {
        invoiceNumber: "VC-2026-0902",
        invoiceDate: "2026-07-17",
        vendorName: "VERTEX CONSULTING GROUP",
        vendorGst: "33AABCM4452P1Z0", // Suspended vendor on portal & registered as "Apex Consultings"
        companyName: "ADANI ENTERPRISES FINANCE DIVISION",
        companyGst: "24AAFCA1234F1ZA",
        items: [
          { description: "Strategic advisory services and taxation audits Q1", hsnCode: "9983", unitPrice: 250000, quantity: 1, amount: 250000, gstRate: 18 }
        ],
        subtotal: 250000,
        gstTotal: 45000,
        totalAmount: 295000
      }
    },
    {
      title: "Matrix Logistics Mundra Haulage (Arithmetic Error)",
      description: "Bill incorrect tax sums (subtotal ₹85,000, tax billed ₹18,200 instead of ₹10,200) to trigger math variance alarms.",
      fileName: "matrix_mundra_freight_erroneous.jpg",
      data: {
        invoiceNumber: "ML-TRAN-719",
        invoiceDate: "2026-07-18",
        vendorName: "MATRIX LOGISTICS AND SUPPLY",
        vendorGst: "24AABCM9182C1Z4",
        companyName: "ADANI ENTERPRISES FINANCE DIVISION",
        companyGst: "24AAFCA1234F1ZA",
        items: [
          { description: "Bulk steel pipe transportation Ahmedabad to Mundra Port", hsnCode: "9965", unitPrice: 85000, quantity: 1, amount: 85000, gstRate: 12 }
        ],
        subtotal: 85000,
        gstTotal: 18200, // overcharged by ₹8,000
        totalAmount: 103200
      }
    }
  ];

  const handleSimulatePreset = async (preset: typeof UPLOAD_PRESETS[0]) => {
    setIsUploading(true);
    setUploadSuccess(false);
    setProcessedInvoice(null);

    try {
      // Simulate base64 transport of structured data directly to processing pipeline
      const res = await fetch('/api/invoices/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: preset.fileName,
          fileMimeType: "application/pdf",
          // Send simple mock payload and let backend do full math, tax, grounding, and registry verification!
          fileBase64: btoa(JSON.stringify(preset.data)) // Encoded format
        })
      });

      if (!res.ok) throw new Error("Preset simulation failed");
      const data = await res.json();

      setUploadSuccess(true);
      setProcessedInvoice(data.invoice);
      refreshLedger();
    } catch (err) {
      console.error(err);
      alert("Error initiating preset simulation.");
    } finally {
      setIsUploading(false);
    }
  };

  // Navigate to invoice helper
  const handleSelectInvoiceById = (invoiceId: string) => {
    const inv = invoices.find(i => i.id === invoiceId);
    if (inv) {
      setSelectedInvoice(inv);
    }
  };

  return (
    <div id="app-root-container" className="min-h-screen bg-[#0A0A0B] font-sans text-white flex flex-col selection:bg-blue-600 selection:text-white">
      
      {/* Dynamic Navigation Bar */}
      <nav id="top-nav" className="sticky top-0 bg-[#0A0A0B]/90 border-b border-white/10 z-40 px-6 py-4 flex items-center justify-between shadow-sm backdrop-blur-md">
        <div className="flex items-center space-x-3 select-none">
          <div className="p-2.5 bg-blue-600 text-white rounded-xl shadow-md shadow-blue-500/10 flex items-center justify-center">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-black text-white tracking-tight flex items-center">
              ADANI FinSentry AI
              <span className="ml-2 px-1.5 py-0.5 bg-blue-950 text-blue-400 rounded font-extrabold text-[9px] uppercase tracking-wide border border-blue-800/60">
                Compliance Agent
              </span>
            </h1>
            <p className="text-[10px] text-zinc-500 font-semibold uppercase tracking-wider mt-0.5">Autonomous Expense Anomaly Auditor</p>
          </div>
        </div>

        {/* Tab Selector Options */}
        <div className="flex items-center space-x-1 bg-[#161618] border border-white/10 p-1 rounded-xl text-xs font-bold">
          <button 
            onClick={() => setCurrentTab('cockpit')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center space-x-1.5 cursor-pointer ${
              currentTab === 'cockpit' ? 'bg-[#27272A] text-blue-400 shadow-sm border border-white/5' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Eye className="h-4 w-4" />
            <span>Compliance Cockpit</span>
          </button>
          
          <button 
            onClick={() => setCurrentTab('chat')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center space-x-1.5 cursor-pointer ${
              currentTab === 'chat' ? 'bg-[#27272A] text-blue-400 shadow-sm border border-white/5' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>Conversational Agent</span>
          </button>
          
          <button 
            onClick={() => setCurrentTab('upload')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center space-x-1.5 cursor-pointer relative ${
              currentTab === 'upload' ? 'bg-[#27272A] text-blue-400 shadow-sm border border-white/5' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <UploadCloud className="h-4 w-4" />
            <span>Spend Ingestion</span>
            {invoices.filter(inv => inv.status === 'Flagged').length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[8px] font-bold text-white ring-2 ring-[#161618] animate-pulse">
                {invoices.filter(inv => inv.status === 'Flagged').length}
              </span>
            )}
          </button>
        </div>

        {/* Status Indicators / Clock */}
        <div className="hidden lg:flex items-center space-x-4 text-xs font-semibold text-zinc-400">
          <div className="flex items-center space-x-1.5 bg-[#161618] px-2.5 py-1.5 rounded-lg border border-white/10">
            <Clock className="h-3.5 w-3.5 text-blue-400" />
            <span>2026-07-18 UTC</span>
          </div>
          <div className="flex items-center space-x-1.5 bg-[#161618] px-2.5 py-1.5 rounded-lg border border-white/10">
            <span className="h-2 w-2 rounded-full bg-green-400 animate-pulse"></span>
            <span>Ledger Active</span>
          </div>
        </div>
      </nav>

      {/* Main Content Body */}
      <main id="main-content-area" className="flex-1 max-w-7xl w-full mx-auto p-6 space-y-6">
        
        {isLoadingLedger && invoices.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 text-zinc-500">
            <RefreshCcw className="h-10 w-10 animate-spin text-blue-500 mb-4" />
            <p className="text-sm font-semibold">Synchronizing with compliance registers...</p>
          </div>
        ) : (
          <>
            {/* TAB 1: Compliance Cockpit */}
            {currentTab === 'cockpit' && (
              <Dashboard 
                invoices={invoices}
                stats={stats}
                onSelectInvoice={(inv) => setSelectedInvoice(inv)}
                onRefresh={refreshLedger}
              />
            )}

            {/* TAB 2: Conversational Bot Agent */}
            {currentTab === 'chat' && (
              <div className="space-y-4">
                <div className="bg-[#161618] rounded-2xl p-6 text-white border border-white/10 shadow-md">
                  <h3 className="text-lg font-extrabold flex items-center space-x-2">
                    <Sparkles className="h-5 w-5 text-blue-400" />
                    <span>Intelligent Spend Queries</span>
                  </h3>
                  <p className="text-xs text-zinc-400 mt-2 max-w-2xl">
                    Query the active transaction ledger, analyze vendor risks, check math differences, find duplicate spends, or investigate portal anomalies directly using natural language!
                  </p>
                </div>
                <Chatbot onSelectInvoice={handleSelectInvoiceById} />
              </div>
            )}

            {/* TAB 3: Upload & Ingestion Simulation Center */}
            {currentTab === 'upload' && (
              <div className="space-y-6">
                
                {/* Upload Banner */}
                <div className="bg-[#161618] rounded-2xl border border-white/10 p-6 shadow-sm">
                  <h3 className="text-md font-bold text-white uppercase tracking-wider">Spend Ingestion & Analysis Center</h3>
                  <p className="text-xs text-zinc-400 mt-1">Upload files to extract fields and run automatic compliance matching, arithmetic audits, and grounding price checks.</p>
                  
                  {/* File Upload Section */}
                  <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                    
                    {/* Native Drag & Drop Uploader */}
                    <div className="md:col-span-2 border-2 border-dashed border-white/10 rounded-2xl p-8 bg-[#0A0A0B] flex flex-col items-center justify-center text-center hover:bg-[#161618]/50 hover:border-blue-500/30 transition-all cursor-pointer relative group">
                      <input 
                        type="file" 
                        accept="image/*,application/pdf"
                        onChange={handleFileUpload}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        disabled={isUploading}
                      />
                      <UploadCloud className="h-12 w-12 text-zinc-500 group-hover:text-blue-400 transition-colors mb-3" />
                      <h4 className="font-bold text-white text-sm">Drag and drop invoice documents here</h4>
                      <p className="text-[10px] text-zinc-400 mt-1">Supports PDF, JPEG, PNG spend files up to 10MB</p>
                      
                      <div className="mt-4">
                        <span className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl text-xs font-bold transition-all inline-block select-none">
                          Browse Files
                        </span>
                      </div>
                    </div>

                    {/* Progress / Status Window */}
                    <div className="bg-[#161618] rounded-2xl p-5 text-white border border-white/10 shadow-md flex flex-col justify-between">
                      <div>
                        <span className="text-[10px] text-blue-400 font-bold uppercase tracking-wider">Analysis Engine Status</span>
                        <h4 className="text-sm font-bold mt-1">Active Ledger Monitoring</h4>
                      </div>

                      <div className="my-4 space-y-4">
                        {isUploading ? (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-400">
                              <span className="flex items-center">
                                <span className="w-3.5 h-3.5 border-2 border-zinc-800 border-t-blue-400 rounded-full animate-spin inline-block mr-1.5"></span>
                                Parsing Document OCR...
                              </span>
                              <span>Pending...</span>
                            </div>
                            <div className="w-full bg-[#0A0A0B] h-1.5 rounded-full overflow-hidden">
                              <div className="bg-blue-500 h-full rounded-full animate-pulse" style={{ width: '60%' }}></div>
                            </div>
                            <p className="text-[10px] text-zinc-500 italic">Running HSN rate validation and grounded web search queries.</p>
                          </div>
                        ) : uploadSuccess && processedInvoice ? (
                          <div className="space-y-3 bg-[#0A0A0B] p-3 rounded-xl border border-white/10">
                            <div className="flex items-center space-x-2 text-emerald-400">
                              <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
                              <span className="text-[11px] font-bold">Document Audited Successfully!</span>
                            </div>
                            
                            <div className="text-[10px] text-zinc-300 space-y-1">
                              <div><span className="text-zinc-500">Invoice:</span> {processedInvoice.invoiceNumber}</div>
                              <div><span className="text-zinc-500">Vendor:</span> {processedInvoice.vendorName}</div>
                              <div><span className="text-zinc-500">Total Billed:</span> ₹{processedInvoice.totalAmount.toLocaleString('en-IN')}</div>
                              <div><span className="text-zinc-500">Risk Score:</span> <span className={`font-bold ${processedInvoice.auditResults.overallRiskScore > 50 ? 'text-red-400' : 'text-emerald-400'}`}>{processedInvoice.auditResults.overallRiskScore}/100</span></div>
                            </div>

                            <button 
                              onClick={() => setSelectedInvoice(processedInvoice)}
                              className="w-full mt-2 bg-blue-600 hover:bg-blue-500 text-white font-bold py-1.5 rounded text-[10px] transition-colors flex items-center justify-center space-x-1"
                            >
                              <span>Inspect Audit Trail</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="text-center py-6 text-zinc-500">
                            <AlertCircle className="h-8 w-8 mx-auto mb-2 text-zinc-600" />
                            <p className="text-[11px] font-semibold">Ready for upload. No document currently loaded in buffers.</p>
                          </div>
                        )}
                      </div>

                      <div className="text-[10px] text-zinc-400 flex items-center justify-between border-t border-white/10 pt-3">
                        <span>Ledger Count:</span>
                        <span className="text-white font-bold">{invoices.length} records</span>
                      </div>
                    </div>

                  </div>
                </div>

                {/* Simulation Presets Section */}
                <div className="bg-[#161618] rounded-2xl border border-white/10 p-6 shadow-sm">
                  <div className="border-b border-white/10 pb-4 mb-4">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center">
                      <Sparkles className="h-4.5 w-4.5 mr-2 text-blue-400" />
                      Quick Preset simulations (Evaluator Playground)
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1">
                      No real invoice on hand? No worries. Click any preset option below to instantly simulate an invoice ingestion and watch FinSentry AI perform dynamic OCR, math audits, live GST lookup checks, and Google search price benchmarks!
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {UPLOAD_PRESETS.map((preset, idx) => (
                      <div 
                        key={idx} 
                        className="border border-white/10 rounded-xl p-4 hover:border-blue-500/30 hover:bg-white/5 transition-all flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center space-x-2 text-white">
                            <FileText className="h-4.5 w-4.5 text-blue-400 shrink-0" />
                            <h4 className="font-extrabold text-xs">{preset.title}</h4>
                          </div>
                          <p className="text-[10px] text-zinc-400 mt-1.5 leading-relaxed">{preset.description}</p>
                        </div>
                        
                        <div className="mt-4 flex items-center justify-between">
                          <span className="text-[9px] text-zinc-500 font-mono">Simulates: {preset.fileName}</span>
                          <button
                            onClick={() => handleSimulatePreset(preset)}
                            disabled={isUploading}
                            className="bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all disabled:opacity-50 select-none cursor-pointer flex items-center space-x-1 active:scale-95"
                          >
                            <span>Simulate Audit Ingest</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            )}
          </>
        )}

      </main>

      {/* Detail Audit Trail Modal Container */}
      {selectedInvoice && (
        <InvoiceModal 
          invoice={selectedInvoice}
          onClose={() => setSelectedInvoice(null)}
          onSubmitFeedback={handleSubmitFeedback}
        />
      )}

      {/* Professional Dashboard Footer */}
      <footer id="dashboard-footer" className="bg-[#0A0A0B] text-white text-center py-6 text-xs border-t border-white/10 shrink-0">
        <p className="font-bold text-zinc-300">Adani FinSentry AI • Developed for Adani Finance Spends Compliance Cockpit</p>
        <p className="text-[10px] text-zinc-500 font-medium mt-1">Autonomous continuous learning engine powered by Gemini 3.5 & Google Search Grounding • © 2026</p>
      </footer>

    </div>
  );
}
