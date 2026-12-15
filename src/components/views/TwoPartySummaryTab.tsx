import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  Download,
  Printer,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BUDGET_CATEGORIES,
  BudgetCategory,
  BudgetItem,
  BudgetPayerType,
  WeddingDoc,
} from '../../types/wedding';
import {
  clampSplitPct,
  computeTwoPartySummary,
  derivePartyNames,
  getPayerDisplayLabel,
} from '../../utils/planningLogic';
import { downloadCsvFile, formatBaht, formatThaiDate } from '../../utils/thaiFormat';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  EmptyState,
  InlineAlert,
  INPUT_CLASS,
  LABEL_CLASS,
} from '../ui/CommonUI';

const PAYMENT_STATUS_LABEL = {
  unpaid: 'ยังไม่จ่าย',
  partial: 'จ่ายบางส่วน',
  paid: 'จ่ายครบแล้ว',
};

const SPLIT_SOURCE_LABEL = {
  item: 'เฉพาะรายการ',
  category: 'ตามหมวด',
  default: 'ค่าเริ่มต้น',
};

export function TwoPartySummaryTab({
  wedding,
  budgetItems,
  canEdit,
  onUpdateWeddingSplit,
  onUpdateBudgetItem,
}: {
  wedding: WeddingDoc;
  budgetItems: BudgetItem[];
  canEdit: boolean;
  onUpdateWeddingSplit: (updates: {
    party1Name?: string;
    party2Name?: string;
    defaultSplitParty1Pct?: number;
    categorySplitOverrides?: Record<string, number>;
  }) => Promise<void>;
  onUpdateBudgetItem: (
    id: string,
    data: Omit<BudgetItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
}) {
  const derived = useMemo(() => derivePartyNames(wedding), [wedding]);
  const [party1Draft, setParty1Draft] = useState(wedding.party1Name || derived.party1Name);
  const [party2Draft, setParty2Draft] = useState(wedding.party2Name || derived.party2Name);
  const [defaultPctDraft, setDefaultPctDraft] = useState(
    clampSplitPct(wedding.defaultSplitParty1Pct, 50)
  );
  const [catOverridesDraft, setCatOverridesDraft] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(wedding.categorySplitOverrides || {})) {
      out[k] = String(v);
    }
    return out;
  });
  const [showCategorySplits, setShowCategorySplits] = useState(false);
  const [hideZeroRows, setHideZeroRows] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Build effective wedding config so live edits preview immediately before save
  const effectiveWedding = useMemo(() => {
    const parsedCatOverrides: Record<string, number> = {};
    for (const [k, raw] of Object.entries(catOverridesDraft)) {
      if (raw.trim() !== '' && Number.isFinite(Number(raw))) {
        parsedCatOverrides[k] = clampSplitPct(Number(raw), defaultPctDraft);
      }
    }
    return {
      coupleNames: wedding.coupleNames,
      party1Name: party1Draft.trim() || derived.party1Name,
      party2Name: party2Draft.trim() || derived.party2Name,
      defaultSplitParty1Pct: defaultPctDraft,
      categorySplitOverrides: parsedCatOverrides,
    };
  }, [
    wedding.coupleNames,
    party1Draft,
    party2Draft,
    derived.party1Name,
    derived.party2Name,
    defaultPctDraft,
    catOverridesDraft,
  ]);

  const summary = useMemo(
    () => computeTwoPartySummary(budgetItems, effectiveWedding),
    [budgetItems, effectiveWedding]
  );

  const handleSaveSplitConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setSavingSettings(true);
    try {
      await onUpdateWeddingSplit({
        party1Name: party1Draft.trim().slice(0, 80),
        party2Name: party2Draft.trim().slice(0, 80),
        defaultSplitParty1Pct: clampSplitPct(defaultPctDraft, 50),
        categorySplitOverrides: effectiveWedding.categorySplitOverrides,
      });
      setSavedNotice('บันทึกชื่อสองฝ่ายและสัดส่วนการแบ่งจ่ายเรียบร้อยแล้ว');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleInlineItemPayerChange = async (
    item: BudgetItem,
    nextType: BudgetPayerType,
    nextDetail?: string
  ) => {
    if (!canEdit) return;
    const detail = nextDetail !== undefined ? nextDetail : nextType === 'sponsor' ? item.payerDetail || '' : '';
    const legacyLabel = getPayerDisplayLabel(
      nextType,
      detail,
      summary.party1Name,
      summary.party2Name
    );
    await onUpdateBudgetItem(item.id, {
      category: item.category,
      title: item.title,
      estimatedAmount: item.estimatedAmount,
      actualAmount: item.actualAmount,
      paidAmount: item.paidAmount,
      payer: legacyLabel.slice(0, 120),
      payerType: nextType,
      payerDetail: detail.slice(0, 120),
      splitParty1Pct: item.splitParty1Pct ?? null,
      dueDate: item.dueDate,
      vendorName: item.vendorName,
      notes: item.notes,
      installments: item.installments,
    });
  };

  const handleInlineItemSplitChange = async (item: BudgetItem, rawVal: string) => {
    if (!canEdit) return;
    const nextSplit =
      rawVal.trim() === '' ? null : clampSplitPct(Number(rawVal), summary.defaultSplitParty1Pct);
    await onUpdateBudgetItem(item.id, {
      category: item.category,
      title: item.title,
      estimatedAmount: item.estimatedAmount,
      actualAmount: item.actualAmount,
      paidAmount: item.paidAmount,
      payer: item.payer,
      payerType: item.payerType,
      payerDetail: item.payerDetail,
      splitParty1Pct: nextSplit,
      dueDate: item.dueDate,
      vendorName: item.vendorName,
      notes: item.notes,
      installments: item.installments,
    });
  };

  const handleExportCsv = () => {
    const settlementText =
      summary.transferAmount > 0 && summary.transferFrom && summary.transferTo
        ? `${summary.transferFrom} โอนให้ ${summary.transferTo} ${Math.round(summary.transferAmount)} บาท`
        : 'ลงตัวแล้ว (0 บาท)';

    const rows: (string | number | boolean)[][] = [
      ['สรุปการโอนเคลียร์ยอด (เฉพาะที่จ่ายจริง)', settlementText, '', '', '', '', '', '', ''],
      [summary.party1Name, `จ่ายจริง ${Math.round(summary.party1Paid)}`, `ควรรับผิดชอบ ${Math.round(summary.party1ShouldPay)}`, `ส่วนต่าง ${Math.round(summary.party1Diff)}`, '', '', '', '', ''],
      [summary.party2Name, `จ่ายจริง ${Math.round(summary.party2Paid)}`, `ควรรับผิดชอบ ${Math.round(summary.party2ShouldPay)}`, `ส่วนต่าง ${Math.round(summary.party2Diff)}`, '', '', '', '', ''],
      ['กองกลาง (ไม่หักกลบ)', Math.round(summary.jointPaid), 'ค้างจ่ายคาดการณ์', Math.round(summary.expectedJointUnpaid), '', '', '', '', ''],
      ['ผู้ใหญ่/ผู้สนับสนุน (ไม่หักกลบ)', Math.round(summary.sponsorPaid), 'ค้างจ่ายคาดการณ์', Math.round(summary.expectedSponsorUnpaid), '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ...summary.rows.map((r) => [
        r.category,
        r.title,
        r.payerLabel,
        `${r.splitParty1Pct}/${r.splitParty2Pct} (${SPLIT_SOURCE_LABEL[r.splitSource]})`,
        PAYMENT_STATUS_LABEL[r.paymentStatus],
        Math.round(r.paidAmount),
        Math.round(r.party1ShouldPay),
        Math.round(r.party2ShouldPay),
        Math.round(r.expectedUnpaidAmount),
      ]),
    ];

    downloadCsvFile(
      'สรุปค่าใช้จ่ายสองฝ่าย.csv',
      [
        'หมวดหมู่',
        'รายการ',
        'ผู้จ่าย',
        'สัดส่วนหาร',
        'สถานะการชำระ',
        'ยอดจ่ายจริงแล้ว (บาท)',
        `ส่วนรับผิดชอบ ${summary.party1Name} (บาท)`,
        `ส่วนรับผิดชอบ ${summary.party2Name} (บาท)`,
        'ยอดค้างจ่ายคาดการณ์ (บาท)',
      ],
      rows
    );
  };

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
        {savedNotice && (
          <InlineAlert
            tone="success"
            message={savedNotice}
            onDismiss={() => setSavedNotice(null)}
          />
        )}

        {/* Hero Settlement Banner (Strictly Paid Amounts Only!) */}
        <section className="bg-white border-2 border-[#964B5B]/30 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#964B5B]">
                <ArrowRightLeft className="w-4 h-4" aria-hidden="true" />
                สรุปการโอนเคลียร์ยอดระหว่างสองฝ่าย (คิดเฉพาะยอดที่จ่ายจริงแล้วเท่านั้น)
              </div>
              {summary.transferAmount > 0 && summary.transferFrom && summary.transferTo ? (
                <p className="font-serif text-xl sm:text-2xl font-semibold text-[#2C2623]">
                  <span className="text-[#964B5B]">{summary.transferFrom}</span> ควรโอนให้{' '}
                  <span className="text-[#5F7A61]">{summary.transferTo}</span> จำนวน{' '}
                  <span className="tabular-nums underline decoration-[#964B5B]/40 underline-offset-4">
                    {formatBaht(summary.transferAmount)}
                  </span>
                </p>
              ) : summary.settlementPoolPaid > 0 ? (
                <p className="font-serif text-xl font-semibold text-[#5F7A61]">
                  ยอดที่จ่ายจริงของทั้งสองฝ่ายลงตัวแล้ว ไม่มียอดต้องโอนระหว่างกัน
                </p>
              ) : (
                <p className="font-serif text-lg font-semibold text-[#6B6058]">
                  ยังไม่มียอดที่จ่ายจริงโดย {summary.party1Name} หรือ {summary.party2Name}
                </p>
              )}
              <p className="text-xs text-[#6B6058]">
                ไม่นำยอดกองกลาง ยอดผู้ใหญ่/ผู้สนับสนุน และยอดที่ยังไม่ได้จ่ายจริงมาหักกลบในยอดโอนนี้
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button type="button" onClick={handleExportCsv} className={BTN_SECONDARY}>
                <Download className="w-4 h-4" aria-hidden="true" />
                ส่งออก CSV
              </button>
              <button type="button" onClick={() => window.print()} className={BTN_PRIMARY}>
                <Printer className="w-4 h-4" aria-hidden="true" />
                พิมพ์สรุปสองฝ่าย
              </button>
            </div>
          </div>
        </section>

        {/* Party 1, Party 2, Joint, Sponsor, Expected Unpaid Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Party 1 */}
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5 space-y-2">
            <p className="text-xs font-semibold text-[#964B5B]">{summary.party1Name}</p>
            <p className="font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
              {formatBaht(summary.party1Paid)}
            </p>
            <div className="text-xs text-[#6B6058] space-y-0.5 tabular-nums">
              <p>ยอดจ่ายจริงแล้ว</p>
              <p>ยอดที่ควรรับผิดชอบ: {formatBaht(summary.party1ShouldPay)}</p>
              <p
                className={`font-semibold ${
                  summary.party1Diff > 0.5
                    ? 'text-[#5F7A61]'
                    : summary.party1Diff < -0.5
                    ? 'text-[#964B5B]'
                    : 'text-[#6B6058]'
                }`}
              >
                ส่วนต่าง: {summary.party1Diff >= 0 ? '+' : ''}
                {formatBaht(summary.party1Diff)}
              </p>
            </div>
          </div>

          {/* Party 2 */}
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5 space-y-2">
            <p className="text-xs font-semibold text-[#5F7A61]">{summary.party2Name}</p>
            <p className="font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
              {formatBaht(summary.party2Paid)}
            </p>
            <div className="text-xs text-[#6B6058] space-y-0.5 tabular-nums">
              <p>ยอดจ่ายจริงแล้ว</p>
              <p>ยอดที่ควรรับผิดชอบ: {formatBaht(summary.party2ShouldPay)}</p>
              <p
                className={`font-semibold ${
                  summary.party2Diff > 0.5
                    ? 'text-[#5F7A61]'
                    : summary.party2Diff < -0.5
                    ? 'text-[#964B5B]'
                    : 'text-[#6B6058]'
                }`}
              >
                ส่วนต่าง: {summary.party2Diff >= 0 ? '+' : ''}
                {formatBaht(summary.party2Diff)}
              </p>
            </div>
          </div>

          {/* Joint + Sponsor (Excluded from Settlement) */}
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5 space-y-2">
            <p className="text-xs font-semibold text-[#5C534C]">กองกลาง & ผู้ใหญ่/ผู้สนับสนุน</p>
            <p className="text-[11px] text-[#8C7F75]">แสดงแยก — ไม่นำมาหักกลบระหว่างสองฝ่าย</p>
            <div className="text-xs space-y-1.5 pt-1 tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#6B6058]">กองกลาง (จ่ายแล้ว)</span>
                <span className="font-semibold text-[#2C2623]">{formatBaht(summary.jointPaid)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B6058]">ผู้ใหญ่/ผู้สนับสนุน</span>
                <span className="font-semibold text-[#2C2623]">{formatBaht(summary.sponsorPaid)}</span>
              </div>
              {summary.sponsorsBreakdown.length > 0 && (
                <div className="pt-1 border-t border-[#EFE9DF] space-y-0.5 text-[11px] text-[#6B6058]">
                  {summary.sponsorsBreakdown.map((sp) => (
                    <div key={sp.name} className="flex justify-between gap-2">
                      <span className="truncate">{sp.name}</span>
                      <span className="shrink-0">{formatBaht(sp.paidAmount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Expected Unpaid (Separated!) */}
          <div className="bg-[#FAF7F2] border border-[#E6DDD1] rounded-2xl p-5 space-y-2">
            <p className="text-xs font-semibold text-[#92400E]">ยอดค้างจ่ายที่คาดการณ์</p>
            <p className="font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
              {formatBaht(summary.totalExpectedUnpaid)}
            </p>
            <div className="text-xs text-[#6B6058] space-y-0.5 tabular-nums">
              <p>
                {summary.party1Name}: {formatBaht(summary.expectedParty1Unpaid)}
              </p>
              <p>
                {summary.party2Name}: {formatBaht(summary.expectedParty2Unpaid)}
              </p>
              {(summary.expectedJointUnpaid > 0 || summary.expectedSponsorUnpaid > 0) && (
                <p>
                  กองกลาง {formatBaht(summary.expectedJointUnpaid)} · สนับสนุน{' '}
                  {formatBaht(summary.expectedSponsorUnpaid)}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Split Configuration Panel */}
        <form
          onSubmit={handleSaveSplitConfig}
          className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#964B5B]" aria-hidden="true" />
              <h3 className="font-serif text-base font-semibold text-[#2C2623]">
                ชื่อสองฝ่ายและสัดส่วนการแบ่งจ่าย
              </h3>
            </div>
            {canEdit && (
              <button type="submit" disabled={savingSettings} className={BTN_PRIMARY}>
                <Save className="w-4 h-4" aria-hidden="true" />
                {savingSettings ? 'กำลังบันทึก...' : 'บันทึกสัดส่วน'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="tp-p1" className={LABEL_CLASS}>ชื่อฝ่ายที่ 1</label>
              <input
                id="tp-p1"
                type="text"
                disabled={!canEdit}
                value={party1Draft}
                onChange={(e) => setParty1Draft(e.target.value)}
                maxLength={80}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="tp-p2" className={LABEL_CLASS}>ชื่อฝ่ายที่ 2</label>
              <input
                id="tp-p2"
                type="text"
                disabled={!canEdit}
                value={party2Draft}
                onChange={(e) => setParty2Draft(e.target.value)}
                maxLength={80}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="tp-ratio" className={LABEL_CLASS}>
                สัดส่วนเริ่มต้น ({party1Draft || 'ฝ่ายที่ 1'} {defaultPctDraft}% / {party2Draft || 'ฝ่ายที่ 2'}{' '}
                {100 - defaultPctDraft}%)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="tp-ratio"
                  type="number"
                  min={0}
                  max={100}
                  disabled={!canEdit}
                  value={defaultPctDraft}
                  onChange={(e) => setDefaultPctDraft(clampSplitPct(Number(e.target.value), 50))}
                  className={`${INPUT_CLASS} tabular-nums w-24`}
                />
                <div className="flex flex-wrap gap-1">
                  {[50, 60, 70, 100].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => setDefaultPctDraft(preset)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs border min-h-[36px] tabular-nums ${
                        defaultPctDraft === preset
                          ? 'bg-[#964B5B] text-white border-[#964B5B]'
                          : 'bg-[#FAF7F2] text-[#5C534C] border-[#DDD3C5]'
                      }`}
                    >
                      {preset}/{100 - preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Expandable Per-Category Split Overrides */}
          <div className="pt-2 border-t border-[#EFE9DF]">
            <button
              type="button"
              onClick={() => setShowCategorySplits((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#964B5B] hover:underline"
            >
              {showCategorySplits ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
              กำหนดสัดส่วนเฉพาะหมวดหมู่ (ไม่บังคับ — เว้นว่างเพื่อใช้ค่าเริ่มต้น {defaultPctDraft}/{100 - defaultPctDraft})
            </button>

            {showCategorySplits && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {BUDGET_CATEGORIES.map((cat: BudgetCategory) => {
                  const val = catOverridesDraft[cat] ?? '';
                  const num = val.trim() !== '' && Number.isFinite(Number(val)) ? clampSplitPct(Number(val), defaultPctDraft) : null;
                  return (
                    <div
                      key={cat}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD1]"
                    >
                      <span className="text-xs font-medium text-[#2C2623] truncate">{cat}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          disabled={!canEdit}
                          value={val}
                          placeholder={String(defaultPctDraft)}
                          aria-label={`สัดส่วนฝ่ายที่ 1 สำหรับหมวด ${cat}`}
                          onChange={(e) =>
                            setCatOverridesDraft((prev) => ({ ...prev, [cat]: e.target.value }))
                          }
                          className="w-16 rounded-lg border border-[#DDD3C5] bg-white px-2 py-1 text-xs tabular-nums text-right"
                        />
                        <span className="text-[11px] text-[#6B6058] tabular-nums w-10">
                          /{num !== null ? 100 - num : 100 - defaultPctDraft}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </form>

        {/* Traceable Line-by-Line Audit Table */}
        {summary.rows.length === 0 ? (
          <EmptyState
            title="ยังไม่มีรายการงบประมาณสำหรับสรุปสองฝ่าย"
            description="เพิ่มรายการค่าใช้จ่ายและระบุผู้จ่ายในแท็บภาพรวมและรายการงบ ระบบจะคำนวณสรุปสองฝ่ายให้โดยอัตโนมัติ"
          />
        ) : (
          <div className="bg-white border border-[#E6DDD1] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFE9DF] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-base font-semibold text-[#2C2623]">
                  ตารางตรวจสอบย้อนกลับทุกรายการ ({summary.rows.length} รายการ)
                </h3>
                <p className="text-xs text-[#6B6058] mt-0.5">
                  สามารถเปลี่ยนผู้จ่ายหรือกำหนด % ฝ่ายที่ 1 เฉพาะรายการได้ทันที — เว้นว่างช่อง % เพื่อใช้สัดส่วนตามหมวดหรือค่าเริ่มต้น
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[#5C534C] shrink-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hideZeroRows}
                  onChange={(e) => setHideZeroRows(e.target.checked)}
                  className="accent-[#964B5B]"
                />
                ซ่อนรายการที่ยังเป็น ฿0
              </label>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EFE9DF] bg-[#FAF7F2] text-xs font-medium text-[#6B6058]">
                    <th className="py-3 px-4">รายการ / หมวด</th>
                    <th className="py-3 px-4">ผู้จ่าย</th>
                    <th className="py-3 px-4">สัดส่วน ({summary.party1Name}/{summary.party2Name})</th>
                    <th className="py-3 px-4 text-right">จ่ายจริงแล้ว</th>
                    <th className="py-3 px-4 text-right">ควรจ่าย ({summary.party1Name})</th>
                    <th className="py-3 px-4 text-right">ควรจ่าย ({summary.party2Name})</th>
                    <th className="py-3 px-4 text-right">ค้างจ่ายคาดการณ์</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DF] text-xs sm:text-sm">
                  {summary.rows
                    .filter((r) => !hideZeroRows || r.paidAmount > 0 || r.expectedUnpaidAmount > 0)
                    .map((row) => {
                    const sourceItem = budgetItems.find((b) => b.id === row.budgetItemId);
                    return (
                      <tr key={row.budgetItemId} className="hover:bg-[#FAF7F2]/60">
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#2C2623]">{row.title}</p>
                          <p className="text-[11px] text-[#6B6058]">
                            {row.category} · {PAYMENT_STATUS_LABEL[row.paymentStatus]}
                            {!row.includedInSettlement && row.paidAmount > 0 ? ' · ไม่นำมาหักกลบ' : ''}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          {canEdit && sourceItem ? (
                            <div className="space-y-1">
                              <select
                                aria-label={`ผู้จ่ายของ ${row.title}`}
                                value={row.payerType}
                                onChange={(e) =>
                                  handleInlineItemPayerChange(
                                    sourceItem,
                                    e.target.value as BudgetPayerType
                                  )
                                }
                                className="rounded-lg border border-[#DDD3C5] bg-white px-2 py-1.5 text-xs min-h-[34px]"
                              >
                                <option value="party1">{summary.party1Name}</option>
                                <option value="party2">{summary.party2Name}</option>
                                <option value="joint">กองกลาง</option>
                                <option value="sponsor">ผู้ใหญ่/ผู้สนับสนุน</option>
                              </select>
                              {row.payerType === 'sponsor' && (
                                <input
                                  type="text"
                                  defaultValue={row.payerDetail}
                                  placeholder="ระบุชื่อผู้สนับสนุน"
                                  aria-label={`ชื่อผู้สนับสนุนของ ${row.title}`}
                                  onBlur={(e) =>
                                    handleInlineItemPayerChange(
                                      sourceItem,
                                      'sponsor',
                                      e.target.value
                                    )
                                  }
                                  className="block w-36 rounded-lg border border-[#DDD3C5] bg-white px-2 py-1 text-[11px]"
                                />
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-[#2C2623]">{row.payerLabel}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {canEdit && sourceItem ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                defaultValue={
                                  sourceItem.splitParty1Pct !== null &&
                                  sourceItem.splitParty1Pct !== undefined
                                    ? String(sourceItem.splitParty1Pct)
                                    : ''
                                }
                                placeholder={String(row.splitParty1Pct)}
                                aria-label={`สัดส่วนฝ่ายที่ 1 เฉพาะรายการ ${row.title}`}
                                onBlur={(e) => handleInlineItemSplitChange(sourceItem, e.target.value)}
                                className="w-14 rounded-lg border border-[#DDD3C5] bg-white px-2 py-1 text-xs tabular-nums text-right"
                              />
                              <span className="text-xs text-[#6B6058] tabular-nums">
                                /{row.splitParty2Pct}%
                              </span>
                              <span className="text-[10px] text-[#8C7F75]">
                                ({SPLIT_SOURCE_LABEL[row.splitSource]})
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs tabular-nums text-[#5C534C]">
                              {row.splitParty1Pct}/{row.splitParty2Pct}% ({SPLIT_SOURCE_LABEL[row.splitSource]})
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums font-medium text-[#2C2623]">
                          {formatBaht(row.paidAmount)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-[#5C534C]">
                          {row.includedInSettlement ? formatBaht(row.party1ShouldPay) : '-'}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-[#5C534C]">
                          {row.includedInSettlement ? formatBaht(row.party2ShouldPay) : '-'}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-[#964B5B]">
                          {row.expectedUnpaidAmount > 0 ? formatBaht(row.expectedUnpaidAmount) : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Printable Formal Two-Party Settlement Summary */}
      <div className="hidden print-only space-y-5">
        <div className="border-b-2 border-[#2C2623] pb-3">
          <h1 className="font-serif text-xl font-bold">
            สรุปค่าใช้จ่ายสองฝ่าย — {wedding.coupleNames}
          </h1>
          <p className="text-xs mt-1">
            วันงาน: {wedding.weddingDateTBD ? 'ยังไม่กำหนดวัน' : formatThaiDate(wedding.weddingDate, true)} ·
            สัดส่วนเริ่มต้น: {summary.party1Name} {summary.defaultSplitParty1Pct}% / {summary.party2Name}{' '}
            {100 - summary.defaultSplitParty1Pct}%
          </p>
        </div>

        <div className="border border-gray-400 p-3 text-sm">
          <strong>ผลการคำนวณโอนเคลียร์ยอด (เฉพาะยอดที่จ่ายจริงแล้ว): </strong>
          {summary.transferAmount > 0 && summary.transferFrom && summary.transferTo
            ? `${summary.transferFrom} ควรโอนให้ ${summary.transferTo} จำนวน ${formatBaht(summary.transferAmount)}`
            : 'ลงตัวแล้ว ไม่มียอดต้องโอนระหว่างสองฝ่าย'}
        </div>

        <table className="w-full text-xs border-collapse border border-gray-300">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 p-2 text-left">ฝ่าย / แหล่งเงิน</th>
              <th className="border border-gray-300 p-2 text-right">จ่ายจริงแล้ว</th>
              <th className="border border-gray-300 p-2 text-right">ควรรับผิดชอบ</th>
              <th className="border border-gray-300 p-2 text-right">ส่วนต่าง</th>
              <th className="border border-gray-300 p-2 text-right">ค้างจ่ายคาดการณ์</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-gray-300 p-2 font-medium">{summary.party1Name}</td>
              <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(summary.party1Paid)}</td>
              <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(summary.party1ShouldPay)}</td>
              <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(summary.party1Diff)}</td>
              <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(summary.expectedParty1Unpaid)}</td>
            </tr>
            <tr>
              <td className="border border-gray-300 p-2 font-medium">{summary.party2Name}</td>
              <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(summary.party2Paid)}</td>
              <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(summary.party2ShouldPay)}</td>
              <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(summary.party2Diff)}</td>
              <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(summary.expectedParty2Unpaid)}</td>
            </tr>
            <tr>
              <td className="border border-gray-300 p-2">กองกลาง (ไม่หักกลบ)</td>
              <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(summary.jointPaid)}</td>
              <td className="border border-gray-300 p-2 text-right">-</td>
              <td className="border border-gray-300 p-2 text-right">-</td>
              <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(summary.expectedJointUnpaid)}</td>
            </tr>
            <tr>
              <td className="border border-gray-300 p-2">ผู้ใหญ่/ผู้สนับสนุน (ไม่หักกลบ)</td>
              <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(summary.sponsorPaid)}</td>
              <td className="border border-gray-300 p-2 text-right">-</td>
              <td className="border border-gray-300 p-2 text-right">-</td>
              <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(summary.expectedSponsorUnpaid)}</td>
            </tr>
          </tbody>
        </table>

        <table className="w-full text-xs border-collapse border border-gray-300">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 p-2 text-left">หมวด / รายการ</th>
              <th className="border border-gray-300 p-2 text-left">ผู้จ่าย</th>
              <th className="border border-gray-300 p-2 text-center">สัดส่วน</th>
              <th className="border border-gray-300 p-2 text-right">จ่ายจริง</th>
              <th className="border border-gray-300 p-2 text-right">ค้างจ่ายคาดการณ์</th>
            </tr>
          </thead>
          <tbody>
            {summary.rows.map((r) => (
              <tr key={r.budgetItemId}>
                <td className="border border-gray-300 p-2">{r.category}: {r.title}</td>
                <td className="border border-gray-300 p-2">{r.payerLabel}</td>
                <td className="border border-gray-300 p-2 text-center tabular-nums">{r.splitParty1Pct}/{r.splitParty2Pct}</td>
                <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(r.paidAmount)}</td>
                <td className="border border-gray-300 p-2 text-right tabular-nums">{formatBaht(r.expectedUnpaidAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
