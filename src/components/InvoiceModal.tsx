import React, { useState } from 'react';
import { Invoice } from '../types';
import { 
  X, ShieldCheck, ShieldAlert, CheckCircle, AlertTriangle, Info,
  ExternalLink, Building, DollarSign, Calculator, Percent, Tag, Award, Edit
} from 'lucide-react';

interface InvoiceModalProps {
  invoice: Invoice;
  onClose: () => void;
  onSubmitFeedback: (invoiceId: string, overrideStatus: 'Approved' | 'Overridden' | 'Flagged', notes: string) => void;
}

export default function InvoiceModal({ invoice, onClose, onSubmitFeedback }: InvoiceModalProps) {
  const [overrideStatus, setOverrideStatus] = useState<'Approved' | 'Overridden' | 'Flagged'>(invoice.status);
  const [notes, setNotes] = useState(invoice.userOverrideNotes || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const r = invoice.auditResults;
  const isHighRisk = r.riskCategory === 'High';
  const isMediumRisk = r.riskCategory === 'Medium';

  const formatINR = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(value);
  };

  const handleSaveFeedback = () => {
    setIsSubmitting(true);
    setTimeout(() => {
      onSubmitFeedback(invoice.id, overrideStatus, notes);
      setIsSubmitting(false);
      onClose();
    }, 600);
  };

  return (
    <div id="invoice-modal-backdrop" className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto text-white">
      <div id="invoice-modal-content" className="bg-[#161618] rounded-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-white/10 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div id="modal-header" className="p-5 bg-[#0A0A0B] text-white flex items-center justify-between shrink-0 border-b border-white/10">
          <div className="flex items-center space-x-3">
            <div className={`p-2 rounded-xl ${isHighRisk ? 'bg-red-500/20 text-red-400' : isMediumRisk ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
              {isHighRisk ? <ShieldAlert className="h-6 w-6" /> : <ShieldCheck className="h-6 w-6" />}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-lg font-extrabold">{invoice.invoiceNumber}</h3>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  invoice.status === 'Approved' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' :
                  invoice.status === 'Overridden' ? 'bg-indigo-950 text-indigo-400 border border-indigo-800' :
                  'bg-amber-950 text-amber-400 border border-amber-800'
                }`}>
                  {invoice.status}
                </span>
              </div>
              <p className="text-xs text-gray-400">File: {invoice.fileName} • Audited via FinSentry AI</p>
            </div>
          </div>
          
          <button 
            onClick={onClose}
            className="p-1.5 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div id="modal-body" className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
          
          {/* Main Anomaly Flags Alert */}
          {(r.isDuplicate || r.gstMismatches.length > 0 || r.arithmeticAudit.hasDiscrepancy || r.priceBenchmarkAudit.hasOutliers || r.hsnRateChecks.some(c => !c.isMatch)) && (
            <div id="violations-callout" className="bg-red-950/20 rounded-xl p-4 border border-red-500/20 flex items-start space-x-3">
              <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-extrabold text-red-400 text-sm">FinSentry Audit Alerts & Violations Identified</h4>
                <ul className="list-disc pl-4 mt-2 space-y-1 text-red-300 leading-relaxed font-medium">
                  {r.isDuplicate && (
                    <li>Duplicate spend detected: This invoice number and vendor details match existing database record: <strong>{r.duplicateOfInvoiceId}</strong>.</li>
                  )}
                  {r.gstMismatches.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                  {r.arithmeticAudit.hasDiscrepancy && (
                    <li>Mathematical Error: {r.arithmeticAudit.message}</li>
                  )}
                  {r.hsnRateChecks.filter(c => !c.isMatch).map((m, i) => (
                    <li key={i}>{m.explanation}</li>
                  ))}
                  {r.priceBenchmarkAudit.hasOutliers && (
                    <li>Price Outlier Alert: {r.priceBenchmarkAudit.explanation}</li>
                  )}
                </ul>
              </div>
            </div>
          )}

          {/* Grid: Invoice Details & Portal Status */}
          <div id="modal-metadata-grid" className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Document Extract */}
            <div className="bg-[#0A0A0B] rounded-xl p-5 border border-white/5 space-y-4">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center">
                <Building className="h-4 w-4 mr-1.5 text-blue-400" />
                OCR Fields Extracted (Accuracy 96%)
              </h4>
              
              <div className="grid grid-cols-2 gap-3 leading-relaxed">
                <div>
                  <span className="text-[10px] text-gray-400 font-semibold uppercase">Vendor Name</span>
                  <p className="font-bold text-white truncate">{invoice.vendorName}</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-semibold uppercase">Vendor GSTIN</span>
                  <p className="font-mono font-bold text-white">{invoice.vendorGst}</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-semibold uppercase">Billed Company</span>
                  <p className="font-bold text-white truncate">{invoice.companyName}</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-semibold uppercase">Company GSTIN</span>
                  <p className="font-mono font-bold text-white">{invoice.companyGst}</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-semibold uppercase">Invoice Date</span>
                  <p className="font-bold text-white">{invoice.invoiceDate}</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-semibold uppercase">Invoice Number</span>
                  <p className="font-bold text-white">{invoice.invoiceNumber}</p>
                </div>
              </div>
            </div>

            {/* Portal Live Status Verification */}
            <div className="bg-[#0A0A0B] rounded-xl p-5 border border-white/5 space-y-4">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center">
                <Award className="h-4 w-4 mr-1.5 text-blue-400" />
                Live GST Portal Verification
              </h4>
              
              <div className="space-y-3 leading-relaxed">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div>
                    <span className="text-[10px] text-gray-400 font-semibold uppercase">Vendor Portal Registry</span>
                    <p className="font-bold text-white">{r.gstVendorPortalStatus.registeredName}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    r.gstVendorPortalStatus.status === 'Active' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                  }`}>
                    {r.gstVendorPortalStatus.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-[10px] text-gray-400 font-semibold uppercase">Portal Jurisdiction</span>
                    <p className="font-semibold text-gray-300">{r.gstVendorPortalStatus.stateName} (State {r.gstVendorPortalStatus.stateCode})</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-400 font-semibold uppercase">Taxpayer Category</span>
                    <p className="font-semibold text-gray-300">{r.gstVendorPortalStatus.taxpayerType}</p>
                  </div>
                </div>

                <div className="bg-[#161618] rounded p-2.5 text-[11px] border border-white/5 flex items-start space-x-2">
                  <Info className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
                  <p className="text-gray-400">
                    Live checking verifies vendor registration and state code jurisdiction matching directly with central government database registers.
                  </p>
                </div>
              </div>
            </div>

          </div>

          {/* Itemized Spend Rates & Grounded Price Benchmarking */}
          <div id="modal-items-audit" className="space-y-4">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center">
              <DollarSign className="h-4 w-4 mr-1.5 text-blue-400" />
              Itemized Spends & Grounded Price Benchmarks (AI Grounding enabled)
            </h4>
            
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A0B]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-[#0A0A0B] text-gray-400 font-bold">
                    <th className="p-3">Item Description</th>
                    <th className="p-3">HSN Code</th>
                    <th className="p-3">Billed Price</th>
                    <th className="p-3">Grounded Market Bench</th>
                    <th className="p-3">Deviation %</th>
                    <th className="p-3">Billed GST</th>
                    <th className="p-3">HSN Rate Audit</th>
                    <th className="p-3 text-right">Total Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {invoice.items.map((item, index) => {
                    const hsnRateInfo = r.hsnRateChecks.find(c => c.itemIndex === index);
                    const isGstCompliant = hsnRateInfo ? hsnRateInfo.isMatch : true;
                    
                    const priceDev = item.priceDeviationPercent || 0;
                    const isPriceCompliant = priceDev <= 25;

                    return (
                      <tr key={item.id} className="hover:bg-white/5 transition-colors">
                        
                        {/* Description */}
                        <td className="p-3 font-semibold text-white max-w-[200px]">
                          {item.description}
                        </td>

                        {/* HSN */}
                        <td className="p-3 font-mono font-bold text-gray-300">
                          {item.hsnCode}
                        </td>

                        {/* Billed unit price */}
                        <td className="p-3 font-semibold text-gray-200">
                          {formatINR(item.unitPrice)}
                          <span className="text-[10px] text-gray-400 block font-normal">Qty: {item.quantity}</span>
                        </td>

                        {/* Grounded average price */}
                        <td className="p-3">
                          <div className="font-semibold text-white">
                            {item.marketPriceBenchmark ? formatINR(item.marketPriceBenchmark) : 'N/A'}
                          </div>
                          
                          {/* Grounded Citation Links */}
                          {item.marketPriceSources && item.marketPriceSources.length > 0 && (
                            <div className="flex items-center space-x-1.5 mt-1">
                              <span className="text-[9px] text-gray-400 font-semibold uppercase">Sources:</span>
                              {item.marketPriceSources.map((link, lidx) => (
                                <a 
                                  key={lidx} 
                                  href={link} 
                                  target="_blank" 
                                  referrerPolicy="no-referrer"
                                  className="text-[10px] text-blue-400 hover:underline inline-flex items-center"
                                  title={link}
                                >
                                  [{lidx + 1}]
                                  <ExternalLink className="h-2 w-2 ml-0.5" />
                                </a>
                              ))}
                            </div>
                          )}
                        </td>

                        {/* Deviation margin */}
                        <td className="p-3">
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            isPriceCompliant ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400 font-extrabold'
                          }`}>
                            {priceDev > 0 ? `+${priceDev}%` : `${priceDev}%`}
                          </span>
                          {!isPriceCompliant && (
                            <span className="text-[9px] text-red-400 block font-semibold mt-0.5">Outlier Alert</span>
                          )}
                        </td>

                        {/* Billed GST tax */}
                        <td className="p-3 text-gray-200">
                          <span className="font-semibold">{item.gstRate}%</span>
                          <span className="text-[10px] text-gray-400 block font-normal">Tax: {formatINR(item.calculatedGstAmount)}</span>
                        </td>

                        {/* GST compliance by HSN */}
                        <td className="p-3">
                          <div className="flex items-center space-x-1">
                            <span className={`w-1.5 h-1.5 rounded-full ${isGstCompliant ? 'bg-emerald-400' : 'bg-red-400'}`} />
                            <span className={`font-semibold ${isGstCompliant ? 'text-emerald-400' : 'text-red-400'}`}>
                              {isGstCompliant ? 'Compliant' : `Expected ${hsnRateInfo?.regulatoryGstRate}%`}
                            </span>
                          </div>
                          {!isGstCompliant && (
                            <span className="text-[9px] text-red-400 block mt-0.5 font-medium">Regulatory rate deviation</span>
                          )}
                        </td>

                        {/* Row amount total */}
                        <td className="p-3 font-bold text-white text-right">
                          {formatINR(item.amount)}
                        </td>

                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Math Verification Audit Summary */}
          <div id="modal-math-audit" className="bg-[#0A0A0B] rounded-xl p-5 border border-white/5 space-y-4">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center">
              <Calculator className="h-4 w-4 mr-1.5 text-blue-400" />
              Mathematical Arithmetical Audit Summary
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 leading-relaxed">
              <div className="bg-[#161618] p-3 rounded-lg border border-white/5">
                <span className="text-[10px] text-gray-400 font-semibold uppercase">Extracted Base Subtotal</span>
                <p className="text-sm font-bold text-white mt-1">{formatINR(invoice.subtotal)}</p>
              </div>
              <div className="bg-[#161618] p-3 rounded-lg border border-white/5">
                <span className="text-[10px] text-gray-400 font-semibold uppercase">Extracted Billed GST</span>
                <p className="text-sm font-bold text-white mt-1">{formatINR(invoice.gstTotal)}</p>
              </div>
              <div className="bg-[#161618] p-3 rounded-lg border border-white/5">
                <span className="text-[10px] text-gray-400 font-semibold uppercase">Calculated Grand Total</span>
                <p className="text-sm font-bold text-blue-400 mt-1">{formatINR(r.arithmeticAudit.calculatedTotal)}</p>
              </div>
              <div className="bg-[#161618] p-3 rounded-lg border border-white/5">
                <span className="text-[10px] text-gray-400 font-semibold uppercase">Audit Variance Diff</span>
                <p className={`text-sm font-bold mt-1 ${r.arithmeticAudit.hasDiscrepancy ? 'text-red-400' : 'text-emerald-400'}`}>
                  {r.arithmeticAudit.variance === 0 ? '₹0 (Match)' : formatINR(r.arithmeticAudit.variance)}
                </p>
              </div>
            </div>

            <div className={`p-3 rounded-lg text-[11px] font-medium ${
              r.arithmeticAudit.hasDiscrepancy ? 'bg-red-500/10 text-red-400 border border-red-500/20' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
            }`}>
              {r.arithmeticAudit.message}
            </div>
          </div>

          {/* Feedback & Continuous Learning Interface */}
          <div id="modal-feedback-form" className="border-t border-white/10 pt-5 space-y-4">
            <div className="flex items-center space-x-2 text-white">
              <Edit className="h-4 w-4 text-blue-400" />
              <h4 className="text-xs font-bold uppercase tracking-wider">Compliance Workflow & ML Feedback Loop</h4>
            </div>
            
            <p className="text-gray-400 leading-relaxed max-w-2xl text-[11px]">
              Submitting manual overrides trains the central **FinSentry AI Agent**. If you mark a flagged price outlier as "Approved", the agent automatically adjusts spend tolerances and custom vendor margins for {invoice.vendorName}, eliminating future false alarms on similar invoice runs.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              
              {/* Select Status */}
              <div>
                <label className="block text-[10px] text-gray-400 uppercase font-bold mb-1.5">Action Status</label>
                <select 
                  value={overrideStatus}
                  onChange={(e: any) => setOverrideStatus(e.target.value)}
                  className="w-full border border-white/10 rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-[#0A0A0B] text-[11px] font-semibold text-white"
                >
                  <option value="Approved">Compliant (Approve)</option>
                  <option value="Overridden">Override Flag (Mark Safe - Train AI)</option>
                  <option value="Flagged">Flag as Policy Violation</option>
                </select>
              </div>

              {/* Action Notes */}
              <div className="md:col-span-2">
                <label className="block text-[10px] text-gray-400 uppercase font-bold mb-1.5">Override Reasoning / Auditor Notes</label>
                <input 
                  type="text"
                  placeholder="Specify procurement justification, contract reference, or audit comment..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full border border-white/10 rounded-lg p-2.5 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-[#0A0A0B] text-[11px] text-white"
                />
              </div>

            </div>
          </div>

        </div>

        {/* Footer actions */}
        <div id="modal-footer" className="p-5 border-t border-white/10 bg-[#0A0A0B] flex justify-between shrink-0">
          <div className="flex items-center text-gray-400 text-[10px] font-bold uppercase">
            <span className="w-2.5 h-2.5 bg-blue-500 rounded-full mr-2 inline-block"></span>
            FinSentry continuous learning engine active
          </div>
          
          <div className="flex space-x-3 text-xs">
            <button 
              onClick={onClose}
              className="px-4 py-2 hover:bg-white/10 border border-white/10 bg-[#161618] text-white rounded-lg font-bold transition-all"
            >
              Cancel
            </button>
            <button 
              onClick={handleSaveFeedback}
              disabled={isSubmitting}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold transition-all shadow-sm flex items-center space-x-2"
            >
              {isSubmitting ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin inline-block mr-1"></span>
                  Processing Feed...
                </>
              ) : (
                <span>Register Audit Feedback</span>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
