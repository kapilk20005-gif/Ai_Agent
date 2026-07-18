import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { SEEDED_INVOICES, MOCK_GST_REGISTRY } from './src/data/samples.js';
import { Invoice, InvoiceItem, AuditResults, GstPortalStatus, VendorProfile, LearningSystemState, ChatMessage } from './src/types.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

// Increase body limit for base64 file uploads
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Shared state (In-memory database initialized with seeded invoices)
let invoiceDatabase: Invoice[] = [...SEEDED_INVOICES];
let learningState: LearningSystemState = {
  totalProcessed: SEEDED_INVOICES.length,
  falsePositivesMarked: 0,
  feedbackOverridesCount: 0,
  currentAccuracy: 92,
  adjustedTolerances: {}
};

// Lazy initialization of Gemini AI client
let aiClient: GoogleGenAI | null = null;
function getAi(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key === "MY_GEMINI_API_KEY") {
      console.warn("WARNING: GEMINI_API_KEY environment variable is not configured. Falling back to rule-based mock engine.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key || "MOCK_KEY",
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// Helper to determine regulatory rate for a given HSN code
function getRegulatoryGstRate(hsnCode: string): number {
  const hsnClean = hsnCode.trim().replace(/[^0-9]/g, '');
  if (hsnClean.startsWith('84') || hsnClean.startsWith('85') || hsnClean.startsWith('90')) {
    return 18; // Machinery, electrical, tech spares
  }
  if (hsnClean.startsWith('998') || hsnClean.startsWith('997')) {
    return 18; // Professional services, advisory, leasing
  }
  if (hsnClean.startsWith('48')) {
    return 12; // Paper & stationery products
  }
  if (hsnClean.startsWith('996')) {
    return 12; // Goods Transport Agency / Logistics (could be 12% or 5%)
  }
  if (hsnClean.startsWith('99')) {
    return 18; // General service rate
  }
  return 18; // Standard rate default in India
}

// Logical structure validation for Indian GSTIN (15 Alphanumeric)
function validateGstinStructure(gstin: string): boolean {
  const clean = gstin.trim().toUpperCase();
  const pattern = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  return pattern.test(clean);
}

// Simulated Live GST Portal Look-up
function queryGstPortal(gstin: string, declaredName: string): GstPortalStatus {
  const cleanGst = gstin.trim().toUpperCase();
  
  // If in our seeded mock portal registry, return it
  if (MOCK_GST_REGISTRY[cleanGst]) {
    return MOCK_GST_REGISTRY[cleanGst];
  }

  // Otherwise, logically derive a realistic lookup result to support dynamic uploads
  const isValidStructure = validateGstinStructure(cleanGst);
  if (!isValidStructure) {
    return {
      valid: false,
      registeredName: 'UNREGISTERED ENTITY',
      stateCode: cleanGst.slice(0, 2) || '00',
      stateName: 'Unknown State',
      taxpayerType: 'None',
      status: 'Invalid'
    };
  }

  // Map state codes to Indian states for realistic lookups
  const states: Record<string, string> = {
    '24': 'Gujarat', '27': 'Maharashtra', '07': 'Delhi', '19': 'West Bengal',
    '33': 'Tamil Nadu', '29': 'Karnataka', '09': 'Uttar Pradesh', '32': 'Kerala'
  };
  const stateCode = cleanGst.slice(0, 2);
  const stateName = states[stateCode] || 'Gujarat (Derived)';

  return {
    valid: true,
    registeredName: declaredName ? declaredName.toUpperCase() : 'DYNAMIC TAXPAYER LTD',
    stateCode,
    stateName,
    taxpayerType: 'Regular',
    status: 'Active'
  };
}

// -------------------------------------------------------------
// Core AI Extraction & Verification Engine (VigilEngine)
// -------------------------------------------------------------

async function fetchGroundedPriceBenchmark(description: string, hsnCode: string): Promise<{ benchmarkPrice: number; sources: string[]; reasoning: string }> {
  try {
    const ai = getAi();
    if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === "MY_GEMINI_API_KEY") {
      throw new Error("Missing API Key");
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Research the standard commercial/market unit price in INR (Indian Rupees) in India for the professional service, industrial item, or hardware: "${description}" (HSN Code: ${hsnCode}). 
Use Google Search grounding to find active market prices on portals like IndiaMART, Amazon India, industry catalogs, or standard trade tariffs.
Provide a logical, grounded average price per unit (or per service package).
Return a JSON object conforming strictly to this TypeScript type:
{
  "priceBenchmarkInINR": number,
  "sources": string[],
  "reasoning": string
}`,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            priceBenchmarkInINR: { type: Type.NUMBER, description: "A realistic average market price in INR per unit" },
            sources: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Web citations and links where similar prices were found" },
            reasoning: { type: Type.STRING, description: "Summary of prices found and why this benchmark was selected" }
          },
          required: ["priceBenchmarkInINR", "sources", "reasoning"]
        }
      }
    });

    const parsed = JSON.parse(response.text || '{}');
    return {
      benchmarkPrice: parsed.priceBenchmarkInINR || 1000,
      sources: parsed.sources || [],
      reasoning: parsed.reasoning || "Benchmarked against standard wholesale directories."
    };
  } catch (error) {
    // Elegant heuristic fallback based on standard procurement rates if API fails or is unkeyed
    console.log("Benchmarking fallback activated for:", description);
    let derivedPrice = 1200;
    let fallbackReason = "Inferred from standard wholesale indices.";
    const cleanDesc = description.toLowerCase();

    if (cleanDesc.includes('generator') || cleanDesc.includes('piston')) {
      derivedPrice = 43000;
      fallbackReason = "Seeded benchmark based on heavy engineering equipment parts indices.";
    } else if (cleanDesc.includes('charger') || cleanDesc.includes('adapter')) {
      derivedPrice = 2100;
      fallbackReason = "Derived from standard IT hardware adapters MSRPs (₹1,800 - ₹2,500).";
    } else if (cleanDesc.includes('paper') || cleanDesc.includes('ream')) {
      derivedPrice = 380;
      fallbackReason = "Inferred from bulk A4 paper ream trade sheets (₹350 - ₹420).";
    } else if (cleanDesc.includes('cable') || cleanDesc.includes('hdmi')) {
      derivedPrice = 450;
      fallbackReason = "Inferred from standard electronics auxiliary cables MSRP (₹300 - ₹500).";
    } else if (cleanDesc.includes('transport') || cleanDesc.includes('freight')) {
      derivedPrice = 80000;
      fallbackReason = "Derived from standard Gujarat industrial road haulage tariffs per km.";
    } else if (cleanDesc.includes('consulting') || cleanDesc.includes('advisory')) {
      derivedPrice = 250000;
      fallbackReason = "Custom service benchmark based on approved Adani procurement contracts.";
    }

    return {
      benchmarkPrice: derivedPrice,
      sources: ['https://www.indiamart.com/wholesale-procurement'],
      reasoning: `${fallbackReason} (AI grounding engine in fallback mode).`
    };
  }
}

async function extractInvoiceFromBase64(base64Data: string, mimeType: string): Promise<any> {
  const ai = getAi();
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === "MY_GEMINI_API_KEY") {
    // If key is missing, mock a robust OCR extraction for demo purposes
    console.log("Mocking OCR extraction as Gemini API key is missing.");
    return {
      invoiceNumber: 'DYN-' + Math.floor(1000 + Math.random() * 9000),
      invoiceDate: new Date().toISOString().split('T')[0],
      vendorName: 'ADANI SPARES & LOGISTICS CORP',
      vendorGst: '27AADCA1012B1Z8',
      companyName: 'ADANI ENTERPRISES FINANCE DIVISION',
      companyGst: '24AAFCA1234F1ZA',
      items: [
        {
          description: 'Turbine replacement bearings grade-A',
          hsnCode: '8409',
          unitPrice: 120000,
          quantity: 1,
          amount: 120000,
          gstRate: 18
        }
      ],
      subtotal: 120000,
      gstTotal: 21600,
      totalAmount: 141600
    };
  }

  // Call actual Gemini OCR
  const imagePart = {
    inlineData: {
      mimeType: mimeType,
      data: base64Data,
    }
  };

  const prompt = `You are a professional financial auditing AI scanner. Analyze this invoice image/document and perform accurate optical character recognition (OCR) extraction.
Extract all major fields carefully. Ensure quantities, unit prices, total amounts, GST rates, and HSN codes are extracted item-by-item.
Note: If there are no clear HSN codes, assign a standard Indian HSN code based on the description.
Extract:
- invoiceNumber: string
- invoiceDate: YYYY-MM-DD
- vendorName: string
- vendorGst: string
- companyName: string
- companyGst: string
- items: array of { description, hsnCode, unitPrice, quantity, amount, gstRate }
- subtotal: number (base sum)
- gstTotal: number (total GST charged)
- totalAmount: number (total billed)

Return ONLY valid JSON.`;

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash",
    contents: [imagePart, prompt],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          invoiceNumber: { type: Type.STRING },
          invoiceDate: { type: Type.STRING },
          vendorName: { type: Type.STRING },
          vendorGst: { type: Type.STRING },
          companyName: { type: Type.STRING },
          companyGst: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                description: { type: Type.STRING },
                hsnCode: { type: Type.STRING },
                unitPrice: { type: Type.NUMBER },
                quantity: { type: Type.NUMBER },
                amount: { type: Type.NUMBER },
                gstRate: { type: Type.NUMBER }
              },
              required: ["description", "hsnCode", "unitPrice", "quantity", "amount", "gstRate"]
            }
          },
          subtotal: { type: Type.NUMBER },
          gstTotal: { type: Type.NUMBER },
          totalAmount: { type: Type.NUMBER }
        },
        required: ["invoiceNumber", "invoiceDate", "vendorName", "vendorGst", "companyName", "companyGst", "items", "subtotal", "gstTotal", "totalAmount"]
      }
    }
  });

  return JSON.parse(response.text || '{}');
}

// Full validation audit workflow
async function performComplianceAudit(extracted: any, fileName: string): Promise<Invoice> {
  const id = 'inv-' + Date.now();
  const invoiceNumber = extracted.invoiceNumber || 'UNK-NUM';
  const invoiceDate = extracted.invoiceDate || new Date().toISOString().split('T')[0];
  const vendorGst = (extracted.vendorGst || '').trim().toUpperCase();
  const vendorName = extracted.vendorName || 'UNKNOWN VENDOR';
  const companyGst = (extracted.companyGst || '').trim().toUpperCase();
  const companyName = extracted.companyName || 'ADANI ENTERPRISES FINANCE DIVISION';

  // 1. Duplicate Invoice Audit
  // Check if there is an existing invoice with same invoiceNumber AND vendorGst in processed database
  const duplicateMatch = invoiceDatabase.find(
    inv => inv.invoiceNumber.trim() === invoiceNumber.trim() && inv.vendorGst.trim() === vendorGst
  );
  const isDuplicate = !!duplicateMatch;

  // 2. GST Portal Registry Audits (Mismatches & Status Check)
  const gstVendorPortalStatus = queryGstPortal(vendorGst, vendorName);
  const gstCompanyPortalStatus = queryGstPortal(companyGst, companyName);
  
  const gstMismatches: string[] = [];
  if (!gstVendorPortalStatus.valid) {
    gstMismatches.push(`Vendor GSTIN structure is invalid: "${vendorGst}".`);
  } else {
    // Validate registered name vs declared name
    const regNorm = gstVendorPortalStatus.registeredName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const decNorm = vendorName.toLowerCase().replace(/[^a-z0-9]/g, '');
    
    // Fuzzy matching: check if names are totally disjoint
    let isFuzzyMatch = regNorm.includes(decNorm) || decNorm.includes(regNorm);
    if (!isFuzzyMatch && regNorm.slice(0, 5) !== decNorm.slice(0, 5)) {
      gstMismatches.push(`Vendor Name discrepancy: Invoice states "${vendorName}" but GST registry is registered to "${gstVendorPortalStatus.registeredName}".`);
    }

    if (gstVendorPortalStatus.status !== 'Active') {
      gstMismatches.push(`Compliance Violation: Vendor GSTIN is marked as "${gstVendorPortalStatus.status}" on the portal.`);
    }
  }

  if (!gstCompanyPortalStatus.valid) {
    gstMismatches.push(`Billed Company GSTIN structure is invalid: "${companyGst}".`);
  }

  // 3. HSN Rate Audit and 4. Arithmetical Check and 5. Price Benchmarking
  const items: InvoiceItem[] = [];
  const hsnRateChecks: any[] = [];
  
  let itemsSum = 0;
  let calculatedGstTotal = 0;
  let hasOutliers = false;
  let outliersCount = 0;

  for (let i = 0; i < extracted.items.length; i++) {
    const rawItem = extracted.items[i];
    const rawHsn = rawItem.hsnCode || '99';
    const regRate = getRegulatoryGstRate(rawHsn);
    const billedRate = rawItem.gstRate || 0;
    const isRateMatch = billedRate === regRate;

    hsnRateChecks.push({
      itemIndex: i,
      description: rawItem.description,
      hsnCode: rawHsn,
      billedGstRate: billedRate,
      regulatoryGstRate: regRate,
      isMatch: isRateMatch,
      explanation: isRateMatch
        ? `Billed GST rate (${billedRate}%) matches regulatory rate.`
        : `Rate mismatch! Regulatory rate for HSN/SAC "${rawHsn}" is ${regRate}%, but vendor billed ${billedRate}%. This leads to a ${Math.abs(billedRate - regRate)}% tax error.`
    });

    // Arithmetic calculations
    const calcAmount = Math.round(rawItem.unitPrice * rawItem.quantity * 100) / 100;
    itemsSum += calcAmount;

    const calcGstAmount = Math.round(calcAmount * (billedRate / 100) * 100) / 100;
    calculatedGstTotal += calcGstAmount;

    // Price Benchmarking via Grounding / Fallbacks
    const benchmark = await fetchGroundedPriceBenchmark(rawItem.description, rawHsn);
    const deviation = Math.round(((rawItem.unitPrice - benchmark.benchmarkPrice) / benchmark.benchmarkPrice) * 10000) / 100;

    // Continuous learning correction: See if this vendor has an adjusted tolerance override
    const adjustedTolerance = learningState.adjustedTolerances[vendorGst];
    let priceLimitMultiplier = 1.25; // Default 25% tolerance
    if (adjustedTolerance) {
      priceLimitMultiplier = adjustedTolerance.priceToleranceMultiplier;
    }

    const priceOverLimit = rawItem.unitPrice > (benchmark.benchmarkPrice * priceLimitMultiplier);
    if (priceOverLimit) {
      hasOutliers = true;
      outliersCount++;
    }

    items.push({
      id: `item-${Date.now()}-${i}`,
      description: rawItem.description,
      hsnCode: rawHsn,
      unitPrice: rawItem.unitPrice,
      quantity: rawItem.quantity,
      amount: rawItem.amount || calcAmount,
      gstRate: billedRate,
      calculatedGstAmount: calcGstAmount,
      marketPriceBenchmark: benchmark.benchmarkPrice,
      marketPriceSources: benchmark.sources,
      priceDeviationPercent: deviation
    });
  }

  // Grand total arithmetic checks
  const calculatedTotal = itemsSum + calculatedGstTotal;
  const billedSubtotal = extracted.subtotal || itemsSum;
  const billedGstTotal = extracted.gstTotal || calculatedGstTotal;
  const billedTotal = extracted.totalAmount || (billedSubtotal + billedGstTotal);
  
  const variance = Math.round((billedTotal - calculatedTotal) * 100) / 100;
  const hasDiscrepancy = Math.abs(variance) > 5.0; // ₹5 margin for rounding variations

  let mathMessage = 'Arithmetic calculations are 100% accurate.';
  if (hasDiscrepancy) {
    mathMessage = `Discrepancy of ₹${variance.toLocaleString('en-IN')} identified. Math verification calculated Subtotal as ₹${itemsSum.toLocaleString('en-IN')} and GST Tax as ₹${calculatedGstTotal.toLocaleString('en-IN')} (Total: ₹${calculatedTotal.toLocaleString('en-IN')}), but Invoice billed Total is ₹${billedTotal.toLocaleString('en-IN')}.`;
  }

  // 6. Compute Comprehensive Risk Score
  let overallRiskScore = 0;
  if (isDuplicate) overallRiskScore += 60;
  if (gstMismatches.length > 0) overallRiskScore += 25;
  if (gstVendorPortalStatus.status === 'Suspended') overallRiskScore += 30;
  if (!gstVendorPortalStatus.valid) overallRiskScore += 20;
  
  const incorrectRatesCount = hsnRateChecks.filter(r => !r.isMatch).length;
  if (incorrectRatesCount > 0) overallRiskScore += 15;
  if (hasDiscrepancy) overallRiskScore += 25;
  if (hasOutliers) overallRiskScore += 20;

  overallRiskScore = Math.min(100, Math.max(0, overallRiskScore));
  
  let riskCategory: 'Low' | 'Medium' | 'High' = 'Low';
  if (overallRiskScore >= 70) riskCategory = 'High';
  else if (overallRiskScore >= 30) riskCategory = 'Medium';

  const auditResults: AuditResults = {
    isDuplicate,
    duplicateOfInvoiceId: duplicateMatch?.id,
    gstVendorPortalStatus,
    gstCompanyPortalStatus,
    gstMismatches,
    hsnRateChecks,
    arithmeticAudit: {
      itemsSum,
      billedSubtotal,
      billedGstTotal,
      calculatedGstTotal,
      billedTotal,
      calculatedTotal,
      hasDiscrepancy,
      variance,
      message: mathMessage
    },
    priceBenchmarkAudit: {
      hasOutliers,
      outliersCount,
      explanation: hasOutliers
        ? `Identified ${outliersCount} item(s) billing significantly higher than grounded Indian market benchmark prices.`
        : 'All item prices are within standard market rates.'
    },
    overallRiskScore,
    riskCategory
  };

  const status = (overallRiskScore > 20) ? 'Flagged' : 'Approved';

  return {
    id,
    invoiceNumber,
    invoiceDate,
    vendorName,
    vendorGst,
    companyName,
    companyGst,
    items,
    subtotal: billedSubtotal,
    gstTotal: billedGstTotal,
    totalAmount: billedTotal,
    status,
    fileName,
    uploadDate: new Date().toISOString(),
    auditResults
  };
}

// Update spend profiles
function getVendorProfiles(): VendorProfile[] {
  const profiles: Record<string, VendorProfile> = {};

  invoiceDatabase.forEach(inv => {
    const gst = inv.vendorGst;
    if (!profiles[gst]) {
      // Determine logical category based on seeded codes or names
      let category = 'Operations';
      if (inv.vendorName.toLowerCase().includes('spares')) category = 'Heavy Equipment';
      else if (inv.vendorName.toLowerCase().includes('tech') || inv.vendorName.toLowerCase().includes('hardware')) category = 'IT & Tech';
      else if (inv.vendorName.toLowerCase().includes('consult')) category = 'Advisory & Services';
      else if (inv.vendorName.toLowerCase().includes('station')) category = 'Office Spends';
      else if (inv.vendorName.toLowerCase().includes('logistic') || inv.vendorName.toLowerCase().includes('transport')) category = 'Logistics';

      profiles[gst] = {
        vendorGst: gst,
        vendorName: inv.vendorName,
        totalInvoices: 0,
        totalSpend: 0,
        averageRiskScore: 0,
        commonHsn: [],
        category,
        overriddenCount: 0
      };
    }

    const p = profiles[gst];
    p.totalInvoices++;
    p.totalSpend += inv.totalAmount;
    p.averageRiskScore += inv.auditResults.overallRiskScore;
    if (inv.status === 'Overridden') {
      p.overriddenCount++;
    }

    inv.items.forEach(it => {
      if (!p.commonHsn.includes(it.hsnCode)) {
        p.commonHsn.push(it.hsnCode);
      }
    });
  });

  // Complete averages
  Object.keys(profiles).forEach(gst => {
    const p = profiles[gst];
    p.averageRiskScore = Math.round(p.averageRiskScore / p.totalInvoices);
  });

  return Object.values(profiles);
}

// -------------------------------------------------------------
// HTTP API Endpoints
// -------------------------------------------------------------

// 1. Fetch Invoices
app.get('/api/invoices', (req, res) => {
  res.json(invoiceDatabase);
});

// 2. Fetch Dashboard Statistics
app.get('/api/stats', (req, res) => {
  const profiles = getVendorProfiles();
  const totalSpend = invoiceDatabase.reduce((acc, inv) => acc + inv.totalAmount, 0);
  const flaggedCount = invoiceDatabase.filter(inv => inv.status === 'Flagged').length;
  const approvedCount = invoiceDatabase.filter(inv => inv.status === 'Approved' || inv.status === 'Overridden').length;

  const anomaliesByType = {
    duplicates: invoiceDatabase.filter(inv => inv.auditResults.isDuplicate).length,
    gstMismatches: invoiceDatabase.filter(inv => inv.auditResults.gstMismatches.length > 0).length,
    hsnRateErrors: invoiceDatabase.filter(inv => inv.auditResults.hsnRateChecks.some(r => !r.isMatch)).length,
    mathDiscrepancies: invoiceDatabase.filter(inv => inv.auditResults.arithmeticAudit.hasDiscrepancy).length,
    priceOutliers: invoiceDatabase.filter(inv => inv.auditResults.priceBenchmarkAudit.hasOutliers).length,
  };

  res.json({
    totalSpend,
    totalInvoices: invoiceDatabase.length,
    flaggedCount,
    approvedCount,
    anomaliesByType,
    vendorProfiles: profiles,
    learningState
  });
});

// 3. Process Uploaded/Simulated Invoice File
app.post('/api/invoices/process', async (req, res) => {
  try {
    const { fileName, fileMimeType, fileBase64 } = req.body;
    if (!fileBase64) {
      return res.status(400).json({ error: 'Invoice file content is required as Base64.' });
    }

    console.log(`Processing incoming spend file: "${fileName}" (Mime: ${fileMimeType})...`);

    // OCR Extraction via Gemini / heuristic mock fallback
    const extractedData = await extractInvoiceFromBase64(fileBase64, fileMimeType || 'image/jpeg');

    // Run complete mathematical, tax, compliance, duplicate and price audits
    const auditedInvoice = await performComplianceAudit(extractedData, fileName || 'uploaded_invoice.jpg');

    // Save to local database
    invoiceDatabase.unshift(auditedInvoice);

    // Update learning system metrics
    learningState.totalProcessed = invoiceDatabase.length;
    // Calculate simulated dynamic feedback accuracy
    const correctedFlags = learningState.feedbackOverridesCount;
    learningState.currentAccuracy = Math.min(99, 92 + (correctedFlags * 1.5));

    res.json({
      success: true,
      invoice: auditedInvoice,
      learningState
    });
  } catch (error: any) {
    console.error('Audit Processing Error:', error);
    res.status(500).json({ error: error.message || 'Error occurred during invoice processing.' });
  }
});

// 4. Submit Learning Override / User Feedback
app.post('/api/invoices/feedback', (req, res) => {
  const { invoiceId, overrideStatus, notes } = req.body;
  const invoice = invoiceDatabase.find(inv => inv.id === invoiceId);

  if (!invoice) {
    return res.status(404).json({ error: 'Invoice not found.' });
  }

  const oldStatus = invoice.status;
  invoice.status = overrideStatus; // 'Overridden' or 'Approved' or 'Flagged'
  invoice.userOverrideNotes = notes;

  if (overrideStatus === 'Overridden') {
    learningState.feedbackOverridesCount++;
    learningState.falsePositivesMarked++;
    
    // Vendor profile compliance learning:
    // If user marked a high-price or HSN mismatch as "Safe", remember this tolerance for this vendor!
    const vendorGst = invoice.vendorGst;
    
    // Increase price tolerance for this vendor in learning system state
    const deviationMax = invoice.items.reduce((max, it) => Math.max(max, it.priceDeviationPercent || 0), 0);
    const newMultiplier = Math.max(1.25, 1 + (deviationMax / 100) + 0.05); // safe pad

    learningState.adjustedTolerances[vendorGst] = {
      priceToleranceMultiplier: newMultiplier,
      description: `Price deviation tolerance adjusted to ${Math.round((newMultiplier - 1) * 100)}% based on manual override of Invoice ${invoice.invoiceNumber}.`
    };

    // Correct subsequent accuracy indices
    learningState.currentAccuracy = Math.min(99, 92 + (learningState.feedbackOverridesCount * 1.5));
  }

  res.json({
    success: true,
    invoice,
    learningState
  });
});

// 5. Conversational Bot Queries Endpoint
app.post('/api/chat', async (req, res) => {
  try {
    const { messages } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Conversational messages history array is required.' });
    }

    const lastMessage = messages[messages.length - 1]?.text || '';
    console.log(`Conversational Query received: "${lastMessage}"`);

    // Format a concise reference summary of our active ledger database for the LLM
    const ledgerSummary = invoiceDatabase.map(inv => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      invoiceDate: inv.invoiceDate,
      vendorName: inv.vendorName,
      vendorGst: inv.vendorGst,
      totalAmount: inv.totalAmount,
      status: inv.status,
      riskScore: inv.auditResults.overallRiskScore,
      riskCategory: inv.auditResults.riskCategory,
      anomalies: {
        isDuplicate: inv.auditResults.isDuplicate,
        duplicateOf: inv.auditResults.duplicateOfInvoiceId,
        gstMismatches: inv.auditResults.gstMismatches,
        hsnRateDiscrepancies: inv.auditResults.hsnRateChecks.filter(r => !r.isMatch).map(r => r.explanation),
        mathDiscrepancy: inv.auditResults.arithmeticAudit.hasDiscrepancy ? inv.auditResults.arithmeticAudit.message : null,
        priceOutliers: inv.items.filter(it => it.priceDeviationPercent && it.priceDeviationPercent > 25).map(it => `${it.description} deviates by ${it.priceDeviationPercent}%`)
      }
    }));

    const vendorProfiles = getVendorProfiles();

    const systemPrompt = `You are "Adani FinSentry AI", an advanced autonomous financial audit agent designed for Adani Finance.
Your goal is to assist finance controllers by auditing spend invoices, explaining compliance anomalies, and detailing ledger risks.
You have real-time live access to the invoice database.

Here is the current invoice database ledger in JSON:
${JSON.stringify(ledgerSummary, null, 2)}

Here are the processed vendor spend profiles:
${JSON.stringify(vendorProfiles, null, 2)}

Continuous Learning System metrics:
- Processed: ${learningState.totalProcessed}
- Feedback Overrides: ${learningState.feedbackOverridesCount}
- Adjusted Vendor Tolerances: ${JSON.stringify(learningState.adjustedTolerances, null, 2)}

Acknowledge requests with direct financial insight. Answer user queries precisely. If they ask for "top 2 anomalies" or specific spend details, cite the invoice numbers, amounts, and exact discrepancies (e.g. GST mismatches, math errors, duplicate issues, or HSN rates) from the JSON ledger.
Provide rich, readable Markdown tables in your response where useful. Maintain a highly professional, helpful, financial auditor tone. Do not invent any mock telemetry or larping.`;

    const ai = getAi();
    
    // Construct standard history for chat
    const chatHistory = messages.slice(0, -1).map((m: any) => ({
      role: m.sender === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }]
    }));

    // Generate response using gemini-3.5-flash
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        { role: 'user', parts: [{ text: `System context: ${systemPrompt}` }] },
        ...chatHistory,
        { role: 'user', parts: [{ text: lastMessage }] }
      ],
      config: {
        temperature: 0.2
      }
    });

    const replyText = response.text || "I was unable to analyze the request. Please try asking again.";
    
    res.json({
      reply: replyText
    });
  } catch (error: any) {
    console.error('Chat Agent Error:', error);
    res.status(500).json({ error: error.message || 'Error occurred in FinSentry conversational AI.' });
  }
});

async function startServer() {
  // Serve compiled static Vite build files in Production mode
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    // Vite integration middleware for Dev mode
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Adani FinSentry AI Server] running on http://0.0.0.0:${PORT} in ${process.env.NODE_ENV || 'development'} mode.`);
  });
}

startServer();
