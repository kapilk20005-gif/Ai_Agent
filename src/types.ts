export interface InvoiceItem {
  id: string;
  description: string;
  hsnCode: string;
  unitPrice: number;
  quantity: number;
  amount: number;
  gstRate: number; // e.g. 18 for 18%
  calculatedGstAmount: number;
  marketPriceBenchmark?: number; // Grounded price from Gemini Web Search
  marketPriceSources?: string[]; // Citation links
  priceDeviationPercent?: number; // Outlier indicator
}

export interface GstPortalStatus {
  valid: boolean;
  registeredName: string;
  stateCode: string;
  stateName: string;
  taxpayerType: string;
  status: 'Active' | 'Inactive' | 'Suspended' | 'Invalid';
}

export interface AuditResults {
  isDuplicate: boolean;
  duplicateOfInvoiceId?: string;
  
  gstVendorPortalStatus: GstPortalStatus;
  gstCompanyPortalStatus: GstPortalStatus;
  gstMismatches: string[]; // e.g. "Vendor Name on invoice does not match portal registration ('Vertex Consulting' vs 'Apex Consultings')"
  
  hsnRateChecks: {
    itemIndex: number;
    description: string;
    hsnCode: string;
    billedGstRate: number;
    regulatoryGstRate: number;
    isMatch: boolean;
    explanation: string;
  }[];

  arithmeticAudit: {
    itemsSum: number;
    billedSubtotal: number;
    billedGstTotal: number;
    calculatedGstTotal: number;
    billedTotal: number;
    calculatedTotal: number;
    hasDiscrepancy: boolean;
    variance: number; // billedTotal - calculatedTotal
    message: string;
  };

  priceBenchmarkAudit: {
    hasOutliers: boolean;
    outliersCount: number;
    explanation: string;
  };

  overallRiskScore: number; // 0 to 100
  riskCategory: 'Low' | 'Medium' | 'High';
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  vendorName: string;
  vendorGst: string;
  companyName: string;
  companyGst: string;
  items: InvoiceItem[];
  subtotal: number;
  gstTotal: number;
  totalAmount: number;
  status: 'Pending' | 'Approved' | 'Flagged' | 'Overridden';
  fileName: string;
  uploadDate: string;
  auditResults: AuditResults;
  userOverrideNotes?: string;
}

export interface VendorProfile {
  vendorGst: string;
  vendorName: string;
  totalInvoices: number;
  totalSpend: number;
  averageRiskScore: number;
  commonHsn: string[];
  category: string;
  overriddenCount: number;
}

export interface LearningSystemState {
  totalProcessed: number;
  falsePositivesMarked: number;
  feedbackOverridesCount: number;
  currentAccuracy: number; // e.g. 96%
  adjustedTolerances: Record<string, { priceToleranceMultiplier: number; description: string }>;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  timestamp: string;
  data?: any; // To render structured info if any
}
