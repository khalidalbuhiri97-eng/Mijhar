import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type, Schema } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';

dotenv.config();

const app = express();
app.use(express.json({ limit: '50mb' }));

const PORT = 3000;

// In-memory mock database store for persistence during session
const db = {
  quotas: {
    user_id: 'default-user',
    plan_name: 'free',
    monthly_limit: 15,
    used_this_month: 2,
    period_start: new Date().toISOString(),
  },
  invoices: [] as any[],
};

// Strict JSON Schema for Gemini extraction
const invoiceExtractionSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    vendor_name: { type: Type.STRING, description: "اسم المورد أو المتجر أو الشركة الصادرة للفاتورة" },
    invoice_number: { type: Type.STRING, description: "رقم الفاتورة أو null إذا لم يوجد" },
    invoice_date: { type: Type.STRING, description: "تاريخ الفاتورة بصيغة YYYY-MM-DD أو null" },
    currency: { type: Type.STRING, description: "رمز أو اسم العملة (مثل SAR, USD, EUR)" },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: "اسم الصنف أو الخدمة" },
          quantity: { type: Type.NUMBER, description: "الكمية أو العدد" },
          unit_price: { type: Type.NUMBER, description: "سعر الوحدة" },
          line_total: { type: Type.NUMBER, description: "إجمالي السطر (الكمية * سعر الوحدة)" },
          confidence: { type: Type.NUMBER, description: "درجة الثقة في قراءة هذا الصنف من 0 إلى 100" }
        },
        required: ["name", "quantity", "unit_price", "line_total", "confidence"]
      },
      description: "قائمة الأصناف أو البنود في الفاتورة"
    },
    subtotal: { type: Type.NUMBER, description: "المجموع الفرعي قبل الضرائب والخصومات" },
    tax_amount: { type: Type.NUMBER, description: "قيمة الضريبة المضافة (VAT) أو 0" },
    discount_amount: { type: Type.NUMBER, description: "قيمة الخصم أو 0" },
    total_amount: { type: Type.NUMBER, description: "الإجمالي النهائي المستحق" },
    overall_confidence: { type: Type.NUMBER, description: "درجة الثقة العامة للفاتورة من 0 إلى 100" },
    unclear_fields: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "الحقول غير الواضحة أو المشكوك فيها في الفاتورة"
    },
    extraction_notes: { type: Type.STRING, description: "ملاحظات الاستخراج أو حالة وضوح الفاتورة" }
  },
  required: ["vendor_name", "currency", "items", "subtotal", "tax_amount", "discount_amount", "total_amount", "overall_confidence"]
};

// Helper to perform deterministic math audit
function performMathAudit(extracted: any) {
  let computedItemsSum = 0;
  const issues: string[] = [];

  if (Array.isArray(extracted.items)) {
    for (let i = 0; i < extracted.items.length; i++) {
      const item = extracted.items[i];
      const q = Number(item.quantity) || 0;
      const up = Number(item.unit_price) || 0;
      const lt = Number(item.line_total) || 0;
      const expectedLt = Number((q * up).toFixed(2));
      
      computedItemsSum += lt;

      if (Math.abs(lt - expectedLt) > 0.05) {
        issues.push(`الصنف "${item.name || i + 1}": خطأ في حساب السطر (الكمية ${q} × سعر الوحدة ${up} = ${expectedLt}، لكن المسجل ${lt})`);
      }
    }
  }

  computedItemsSum = Number(computedItemsSum.toFixed(2));
  const subtotal = Number(extracted.subtotal) || computedItemsSum;
  
  if (Math.abs(subtotal - computedItemsSum) > 0.1 && extracted.items.length > 0) {
    issues.push(`المجموع الفرعي (${subtotal}) لا يطابق مجموع بنود الأصناف (${computedItemsSum})`);
  }

  const tax = Number(extracted.tax_amount) || 0;
  const discount = Number(extracted.discount_amount) || 0;
  const computedGrandTotal = Number((subtotal + tax - discount).toFixed(2));
  const declaredTotal = Number(extracted.total_amount) || computedGrandTotal;
  const discrepancy = Number((declaredTotal - computedGrandTotal).toFixed(2));

  if (Math.abs(discrepancy) > 0.1) {
    issues.push(`الإجمالي النهائي المعلن (${declaredTotal}) لا يطابق الحساب الرياضي (${computedGrandTotal}: الفرعي ${subtotal} + الضريبة ${tax} - الخصم ${discount})`);
  }

  const isValid = issues.length === 0;
  return {
    is_valid: isValid,
    issues,
    computed_items_sum: computedItemsSum,
    computed_grand_total: computedGrandTotal,
    discrepancy
  };
}

// Generate fingerprint for deduplication
function generateFingerprint(userId: string, vendor: string, invNum: string | null, date: string | null, total: number) {
  const raw = `${userId}:${(vendor || '').trim().toLowerCase()}:${(invNum || '').trim().toLowerCase()}:${(date || '').trim()}:${total}`;
  return crypto.createHash('sha256').update(raw).digest('hex');
}

// API Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', engine: 'Fawater Accounting Engine 2.0' });
});

app.get('/api/quota', (req, res) => {
  res.json({
    system_meta: {
      system_name: "Fawater Accounting Engine",
      version: "2.0",
      currency_default: "SAR",
      language: "ar",
      status: "ready"
    },
    quota_state: {
      plan_name: db.quotas.plan_name,
      monthly_limit: db.quotas.monthly_limit,
      used_this_month: db.quotas.used_this_month,
      remaining_quota: Math.max(0, db.quotas.monthly_limit - db.quotas.used_this_month),
      quota_exceeded: db.quotas.used_this_month >= db.quotas.monthly_limit
    }
  });
});

app.post('/api/upgrade-plan', (req, res) => {
  const { plan_name } = req.body;
  if (plan_name === 'pro') {
    db.quotas.plan_name = 'pro';
    db.quotas.monthly_limit = 100;
  } else if (plan_name === 'enterprise') {
    db.quotas.plan_name = 'enterprise';
    db.quotas.monthly_limit = 1000;
  } else {
    db.quotas.plan_name = 'free';
    db.quotas.monthly_limit = 15;
  }
  res.json({ ok: true, quota_state: db.quotas });
});

app.get('/api/invoices', (req, res) => {
  res.json({ ok: true, invoices: db.invoices });
});

app.delete('/api/invoices/:id', (req, res) => {
  const { id } = req.params;
  db.invoices = db.invoices.filter((inv: any) => inv.id !== id);
  res.json({ ok: true });
});

app.post('/api/extract-invoice', async (req, res) => {
  try {
    const { image_base64, mime_type = 'image/jpeg', manual_override } = req.body;

    // Check quota
    if (db.quotas.used_this_month >= db.quotas.monthly_limit) {
      return res.status(403).json({
        error: 'Quota exceeded',
        quota_exceeded: true,
        quota_state: db.quotas
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is not configured in environment secrets.' });
    }

    const ai = new GoogleGenAI({ apiKey });

    // Step 1: Extract using gemini-2.5-flash
    let modelUsed = 'gemini-2.5-flash';
    let extractedData: any = null;
    let attempt = 1;

    const systemInstruction = `أنت نظام استخراج وتدقيق الفواتير المحاسبية المتقدم (Master Invoice Extraction Engine).
استخرج بدقة تامة بيانات الفاتورة من الصورة المقدمة: اسم المورد، رقم الفاتورة، تاريخ الفاتورة (YYYY-MM-DD)، العملة، بنود الأصناف (الاسم، الكمية، سعر الوحدة، إجمالي السطر)، المجموع الفرعي، قيمة الضريبة، قيمة الخصم، والإجمالي النهائي.
إذا كانت الصورة غير واضحة، باهتة، مائلة أو منخفضة الإضاءة، استخرج ما يمكنك قراءته بدقة ولا تخمّن أرقاماً غير واضحة؛ سجّل الحقول غير الواضحة في unclear_fields وضع درجة ثقة منخفضة.`;

    const parts: any[] = [];
    if (image_base64) {
      // Clean base64 prefix if present
      const cleanBase64 = image_base64.replace(/^data:image\/[a-z]+;base64,/, '');
      parts.push({
        inlineData: {
          mimeType: mime_type,
          data: cleanBase64
        }
      });
    }
    parts.push({
      text: "استخرج كافة بيانات الفاتورة وأصنافها بدقة ومحاسبياً بصيغة JSON المطابقة تماماً للمخطط المطلوب."
    });

    let geminiResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: invoiceExtractionSchema,
        temperature: 0.1,
      }
    });

    let rawText = geminiResponse.text;
    if (!rawText) {
      throw new Error('فشل استجابة نموذج الاستخراج');
    }

    try {
      extractedData = JSON.parse(rawText);
    } catch (err) {
      throw new Error('تعذر تحليل استجابة JSON من النموذج');
    }

    // Step 2: Deterministic Math Audit
    let mathAudit = performMathAudit(extractedData);

    // Step 3: Escalation to gemini-2.5-pro if math audit fails or confidence < 85
    if (!mathAudit.is_valid || (extractedData.overall_confidence || 0) < 85) {
      modelUsed = 'gemini-2.5-pro';
      attempt = 2;
      
      const escalationPrompt = `فشلت عملية التدقيق الرياضي أو انخفضت الثقة للفاتورة السابقة.
تفاصيل الأخطاء الحسابية المكتشفة:
${mathAudit.issues.join('\n')}

يرجى إعادة فحص الصورة بدقة بالغة وتصحيح الأخطاء الحسابية واستخراج البيانات بشكل صحيح تماماً مطابق للمخطط المطلوب.`;

      const escalationParts = [...parts, { text: escalationPrompt }];
      const proResponse = await ai.models.generateContent({
        model: 'gemini-2.5-pro',
        contents: [{ role: 'user', parts: escalationParts }],
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: invoiceExtractionSchema,
          temperature: 0.05,
        }
      });

      const proText = proResponse.text;
      if (proText) {
        try {
          const proParsed = JSON.parse(proText);
          extractedData = proParsed;
          mathAudit = performMathAudit(extractedData);
        } catch (e) {
          // Keep flash data if pro json fails
        }
      }
    }

    // Determine if human review is needed
    const needsHumanReview = !mathAudit.is_valid ||
      (extractedData.overall_confidence || 100) < 85 ||
      (extractedData.unclear_fields && extractedData.unclear_fields.length > 0);

    // Generate fingerprint for deduplication
    const fingerprint = generateFingerprint(
      db.quotas.user_id,
      extractedData.vendor_name,
      extractedData.invoice_number,
      extractedData.invoice_date,
      extractedData.total_amount
    );

    // Check duplicate in db
    const existingIndex = db.invoices.findIndex((inv: any) => inv.fingerprint === fingerprint);
    let isDuplicate = false;
    if (existingIndex !== -1 && !manual_override) {
      isDuplicate = true;
      return res.json({
        system_meta: { system_name: "Fawater Accounting Engine", version: "2.0", status: "duplicate" },
        quota_state: db.quotas,
        invoice: db.invoices[existingIndex],
        math_audit: performMathAudit(db.invoices[existingIndex]),
        review_and_export: {
          needs_human_review: db.invoices[existingIndex].needs_human_review,
          duplicate: true,
          export_ready: !db.invoices[existingIndex].needs_human_review,
          excel_template_mode: "blank_template"
        },
        execution_meta: {
          planner_or_vision_model: modelUsed,
          attempt_number: attempt,
          fingerprint
        }
      });
    }

    // Create new invoice record
    const newInvoice = {
      id: 'inv_' + Math.random().toString(36).substring(2, 9),
      user_id: db.quotas.user_id,
      vendor_name: extractedData.vendor_name || 'مورد غير معروف',
      invoice_number: extractedData.invoice_number || null,
      invoice_date: extractedData.invoice_date || new Date().toISOString().split('T')[0],
      currency: extractedData.currency || 'SAR',
      items: extractedData.items || [],
      subtotal: extractedData.subtotal || mathAudit.computed_items_sum,
      tax_amount: extractedData.tax_amount || 0,
      discount_amount: extractedData.discount_amount || 0,
      total_amount: extractedData.total_amount || mathAudit.computed_grand_total,
      overall_confidence: extractedData.overall_confidence || 85,
      unclear_fields: extractedData.unclear_fields || [],
      extraction_notes: extractedData.extraction_notes || '',
      needs_human_review: needsHumanReview,
      audit_notes: mathAudit.issues.join(' | '),
      model_used: modelUsed,
      fingerprint,
      created_at: new Date().toISOString()
    };

    db.invoices.unshift(newInvoice);
    db.quotas.used_this_month += 1;

    res.json({
      system_meta: {
        system_name: "Fawater Accounting Engine",
        version: "2.0",
        currency_default: extractedData.currency || "SAR",
        language: "ar",
        status: "success"
      },
      quota_state: {
        plan_name: db.quotas.plan_name,
        monthly_limit: db.quotas.monthly_limit,
        used_this_month: db.quotas.used_this_month,
        remaining_quota: Math.max(0, db.quotas.monthly_limit - db.quotas.used_this_month),
        quota_exceeded: false
      },
      invoice: newInvoice,
      math_audit: mathAudit,
      review_and_export: {
        needs_human_review: needsHumanReview,
        duplicate: false,
        export_ready: !needsHumanReview,
        excel_template_mode: "blank_template"
      },
      execution_meta: {
        planner_or_vision_model: modelUsed,
        attempt_number: attempt,
        backend: "express_gemini_vision",
        storage_and_db: "in_memory_ledger",
        fingerprint
      }
    });

  } catch (error: any) {
    console.error('Extraction error:', error);
    res.status(500).json({ error: error.message || 'حدث خطأ غير متوقع أثناء معالجة الفاتورة' });
  }
});

app.put('/api/invoices/:id', (req, res) => {
  const { id } = req.params;
  const updatedData = req.body;
  const index = db.invoices.findIndex((inv: any) => inv.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'الفاتورة غير موجودة' });
  }

  // Recalculate math audit on updated data
  const mathAudit = performMathAudit(updatedData);
  const needsReview = !mathAudit.is_valid || (updatedData.overall_confidence || 100) < 85;

  db.invoices[index] = {
    ...db.invoices[index],
    ...updatedData,
    subtotal: updatedData.subtotal ?? mathAudit.computed_items_sum,
    total_amount: updatedData.total_amount ?? mathAudit.computed_grand_total,
    needs_human_review: needsReview,
    audit_notes: mathAudit.issues.join(' | ')
  };

  res.json({
    ok: true,
    invoice: db.invoices[index],
    math_audit: mathAudit,
    review_and_export: {
      needs_human_review: needsReview,
      export_ready: !needsReview
    }
  });
});

// Vite middleware integration for development
const vite = await createViteServer({
  server: { middlewareMode: true },
  appType: 'spa',
});

app.use(vite.middlewares);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Fawater Accounting Engine running on http://localhost:${PORT}`);
});
