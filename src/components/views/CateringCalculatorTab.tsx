import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import {
  BudgetItem,
  CateringCalcConfig,
  CateringGuestBasis,
  GuestItem,
} from '../../types/wedding';
import {
  calculateAllCateringScenarios,
  DEFAULT_CATERING_CONFIG,
} from '../../utils/planningLogic';
import { formatBaht, generateSecureId } from '../../utils/thaiFormat';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  InlineAlert,
  INPUT_CLASS,
  LABEL_CLASS,
  ModalDialog,
} from '../ui/CommonUI';

export function CateringCalculatorTab({
  savedConfig,
  guests,
  foodBudgetItems,
  canEdit,
  onSaveConfig,
  onApplyToFoodBudget,
}: {
  savedConfig?: CateringCalcConfig;
  guests: GuestItem[];
  foodBudgetItems: BudgetItem[];
  canEdit: boolean;
  onSaveConfig: (config: CateringCalcConfig) => Promise<void>;
  onApplyToFoodBudget: (
    targetBudgetItemId: string | null,
    newEstimatedAmount: number,
    summaryNote: string
  ) => Promise<void>;
}) {
  const [config, setConfig] = useState<CateringCalcConfig>(() => ({
    ...DEFAULT_CATERING_CONFIG,
    ...(savedConfig || {}),
    extraCosts: savedConfig?.extraCosts ? [...savedConfig.extraCosts] : [],
  }));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Confirm modal for applying estimate to Food budget
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [targetItemId, setTargetItemId] = useState<string>(foodBudgetItems[0]?.id || '__new__');
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (savedConfig && !dirty) {
      setConfig({
        ...DEFAULT_CATERING_CONFIG,
        ...savedConfig,
        extraCosts: savedConfig.extraCosts ? [...savedConfig.extraCosts] : [],
      });
    }
  }, [savedConfig, dirty]);

  const updateField = <K extends keyof CateringCalcConfig>(
    key: K,
    value: CateringCalcConfig[K]
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setSavedMsg(null);
  };

  const addExtraRow = () => {
    setConfig((prev) => ({
      ...prev,
      extraCosts: [
        ...prev.extraCosts.slice(0, 19),
        { id: generateSecureId(8), label: '', amount: 0 },
      ],
    }));
    setDirty(true);
  };

  const updateExtraRow = (id: string, patch: { label?: string; amount?: number }) => {
    setConfig((prev) => ({
      ...prev,
      extraCosts: prev.extraCosts.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    }));
    setDirty(true);
  };

  const removeExtraRow = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      extraCosts: prev.extraCosts.filter((row) => row.id !== id),
    }));
    setDirty(true);
  };

  const { counts, scenarios, activeScenario } = useMemo(
    () => calculateAllCateringScenarios(config, guests),
    [config, guests]
  );

  const handleSaveConfig = async () => {
    if (!canEdit) return;
    setSaving(true);
    try {
      await onSaveConfig(config);
      setDirty(false);
      setSavedMsg('บันทึกค่าการคำนวณค่าอาหารเรียบร้อยแล้ว');
    } finally {
      setSaving(false);
    }
  };

  const openApplyConfirm = () => {
    setTargetItemId(foodBudgetItems[0]?.id || '__new__');
    setConfirmOpen(true);
  };

  const selectedFoodItem = foodBudgetItems.find((b) => b.id === targetItemId) || null;
  const previousEstimated = selectedFoodItem ? selectedFoodItem.estimatedAmount : 0;
  const roundedNewEstimated = Math.round(activeScenario.grandTotal);
  const estimateDiff = roundedNewEstimated - previousEstimated;

  const handleConfirmApply = async () => {
    if (!canEdit) return;
    setApplying(true);
    try {
      if (dirty) {
        await onSaveConfig(config);
        setDirty(false);
      }
      const note = `คำนวณจากฐาน "${activeScenario.label}" ${activeScenario.guestCount} ท่าน (${activeScenario.totalTables} โต๊ะ, ${config.priceIncludesServiceAndVat ? 'รวมค่าบริการ/VAT แล้ว' : `ค่าบริการ ${config.serviceChargePct}% + VAT ${config.vatPct}%`})`;
      await onApplyToFoodBudget(
        targetItemId === '__new__' ? null : targetItemId,
        roundedNewEstimated,
        note
      );
      setConfirmOpen(false);
      setSavedMsg(`อัปเดตราคาประมาณในงบหมวดอาหารเป็น ${formatBaht(roundedNewEstimated)} เรียบร้อยแล้ว`);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mandatory Disclaimer */}
      <div
        role="note"
        className="flex items-start gap-3 px-4 py-3.5 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-sm"
      >
        <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-semibold">ค่าประมาณจากข้อมูลที่กรอก โปรดยืนยันกับสถานที่จัดงาน</p>
          <p className="text-xs text-[#78350F] mt-0.5">
            ตัวเลขแขกตอบรับแล้วและแขกที่ส่งการ์ดดึงจากรายชื่อแขกจริงในระบบ · การอัปเดตเข้าหมวดอาหารจะเกิดขึ้นเมื่อคุณกดยืนยันเท่านั้น
          </p>
        </div>
      </div>

      {savedMsg && <InlineAlert tone="success" message={savedMsg} onDismiss={() => setSavedMsg(null)} />}

      {/* 3-Scenario Comparison Cards */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[#2C2623]">
              เปรียบเทียบ 3 กรณีฐานจำนวนแขก
            </h2>
            <p className="text-xs text-[#6B6058]">
              แตะเลือกกรณีที่ต้องการใช้คำนวณหลักและแสดงขั้นตอนคำนวณละเอียดด้านล่าง
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={handleSaveConfig}
              disabled={saving || !dirty}
              className={BTN_SECONDARY}
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              {saving ? 'กำลังบันทึก...' : dirty ? 'บันทึกค่าที่กรอก' : 'บันทึกแล้ว'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['attending', 'invited', 'custom'] as CateringGuestBasis[]).map((basisKey) => {
            const sc = scenarios[basisKey];
            const isSelected = config.guestBasis === basisKey;
            return (
              <button
                key={basisKey}
                type="button"
                onClick={() => updateField('guestBasis', basisKey)}
                aria-pressed={isSelected}
                className={`text-left rounded-2xl p-5 border transition-colors ${
                  isSelected
                    ? 'bg-[#FDF6F7] border-[#964B5B] ring-2 ring-[#964B5B]/15'
                    : 'bg-white border-[#E6DDD1] hover:border-[#CBBDB0]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#964B5B]">{sc.label}</span>
                  {isSelected && (
                    <span className="text-[11px] font-semibold text-[#964B5B]">กำลังเลือก</span>
                  )}
                </div>
                <p className="mt-2 font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
                  {formatBaht(sc.grandTotal)}
                </p>
                <div className="mt-2 space-y-1 text-xs text-[#6B6058] tabular-nums">
                  <p>
                    แขก {sc.guestCount.toLocaleString('en-US')} ท่าน · รวม {sc.totalTables} โต๊ะ (
                    {sc.mainTables} + สำรอง {sc.reserveTables})
                  </p>
                  <p>เฉลี่ยต่อหัว: {formatBaht(sc.averagePerGuest)} / ท่าน</p>
                  <p className="text-[#964B5B] font-medium">
                    คงเหลือหลังหักมัดจำ: {formatBaht(sc.remainingAfterDeposit)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Calculator Form + Detailed Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Editable Inputs */}
        <section className="lg:col-span-7 bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2 border-b border-[#EFE9DF] pb-3">
            <Calculator className="w-5 h-5 text-[#964B5B]" aria-hidden="true" />
            <h3 className="font-serif text-base font-semibold text-[#2C2623]">
              ตั้งค่าตัวเลขค่าอาหารและโต๊ะเลี้ยง
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cat-price" className={LABEL_CLASS}>ราคาต่อโต๊ะ (บาท)</label>
              <input
                id="cat-price"
                type="number"
                min={0}
                disabled={!canEdit}
                value={config.pricePerTable}
                onChange={(e) => updateField('pricePerTable', Math.max(0, Number(e.target.value) || 0))}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="cat-seats" className={LABEL_CLASS}>จำนวนคนต่อโต๊ะ</label>
              <input
                id="cat-seats"
                type="number"
                min={1}
                step={1}
                disabled={!canEdit}
                value={config.seatsPerTable}
                onChange={(e) =>
                  updateField('seatsPerTable', Math.max(1, Math.floor(Number(e.target.value) || 1)))
                }
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="cat-reserve" className={LABEL_CLASS}>จำนวนโต๊ะสำรอง</label>
              <input
                id="cat-reserve"
                type="number"
                min={0}
                step={1}
                disabled={!canEdit}
                value={config.reserveTables}
                onChange={(e) =>
                  updateField('reserveTables', Math.max(0, Math.floor(Number(e.target.value) || 0)))
                }
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="cat-custom-guests" className={LABEL_CLASS}>
                จำนวนแขกกรณีกรอกเอง (ท่าน)
              </label>
              <input
                id="cat-custom-guests"
                type="number"
                min={0}
                step={1}
                disabled={!canEdit}
                value={config.customGuestCount}
                onChange={(e) =>
                  updateField('customGuestCount', Math.max(0, Math.floor(Number(e.target.value) || 0)))
                }
                className={`${INPUT_CLASS} tabular-nums`}
              />
              <p className="mt-1 text-[11px] text-[#6B6058] tabular-nums">
                ข้อมูลจริงในหน้ารายชื่อแขก: ตอบรับแล้ว {counts.attendingHeads} ท่าน · ส่งการ์ดแล้ว {counts.sentInvitationHeads} ท่าน
              </p>
            </div>
          </div>

          {/* Service Charge & VAT Mode */}
          <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E6DDD1] space-y-4">
            <div>
              <p className="text-sm font-medium text-[#2C2623] mb-2">รูปแบบราคาที่โรงแรม/สถานที่เสนอ</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => updateField('priceIncludesServiceAndVat', false)}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium text-left min-h-[44px] ${
                    !config.priceIncludesServiceAndVat
                      ? 'bg-[#964B5B] text-white border-[#964B5B]'
                      : 'bg-white text-[#2C2623] border-[#DDD3C5]'
                  }`}
                >
                  ยังไม่รวมค่าบริการและ VAT (++)
                </button>
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => updateField('priceIncludesServiceAndVat', true)}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium text-left min-h-[44px] ${
                    config.priceIncludesServiceAndVat
                      ? 'bg-[#964B5B] text-white border-[#964B5B]'
                      : 'bg-white text-[#2C2623] border-[#DDD3C5]'
                  }`}
                >
                  รวมค่าบริการและ VAT แล้ว (Net)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="cat-sc" className={LABEL_CLASS}>ค่าบริการ Service Charge (%)</label>
                <input
                  id="cat-sc"
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  disabled={!canEdit}
                  value={config.serviceChargePct}
                  onChange={(e) =>
                    updateField('serviceChargePct', Math.max(0, Number(e.target.value) || 0))
                  }
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="cat-vat" className={LABEL_CLASS}>VAT (%)</label>
                <input
                  id="cat-vat"
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  disabled={!canEdit}
                  value={config.vatPct}
                  onChange={(e) => updateField('vatPct', Math.max(0, Number(e.target.value) || 0))}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>
          </div>

          {/* Beverage, Corkage, Deposit */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="cat-bev" className={LABEL_CLASS}>ค่าเครื่องดื่ม (บาท)</label>
              <input
                id="cat-bev"
                type="number"
                min={0}
                disabled={!canEdit}
                value={config.beverageCost}
                onChange={(e) => updateField('beverageCost', Math.max(0, Number(e.target.value) || 0))}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="cat-cork" className={LABEL_CLASS}>ค่าเปิดขวด (บาท)</label>
              <input
                id="cat-cork"
                type="number"
                min={0}
                disabled={!canEdit}
                value={config.corkageCost}
                onChange={(e) => updateField('corkageCost', Math.max(0, Number(e.target.value) || 0))}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="cat-dep" className={LABEL_CLASS}>มัดจำที่จ่ายไปแล้ว (บาท)</label>
              <input
                id="cat-dep"
                type="number"
                min={0}
                disabled={!canEdit}
                value={config.depositPaid}
                onChange={(e) => updateField('depositPaid', Math.max(0, Number(e.target.value) || 0))}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          {/* Multi-row Extra Costs */}
          <div className="pt-2 border-t border-[#EFE9DF] space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-[#2C2623]">ค่าใช้จ่ายเพิ่มเติมอื่น ๆ (เพิ่มได้หลายรายการ)</p>
              {canEdit && (
                <button
                  type="button"
                  onClick={addExtraRow}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#964B5B] hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  เพิ่มรายการ
                </button>
              )}
            </div>
            {config.extraCosts.length === 0 ? (
              <p className="text-xs text-[#8C7F75]">
                เช่น ค่าซุ้มอาหารเพิ่ม ค่าอาหารพนักงาน ค่าเบรกพิธีเช้า หรือค่าน้ำแข็ง
              </p>
            ) : (
              <div className="space-y-2">
                {config.extraCosts.map((row) => (
                  <div key={row.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={row.label}
                      onChange={(e) => updateExtraRow(row.id, { label: e.target.value.slice(0, 120) })}
                      placeholder="ชื่อรายการ เช่น ซุ้มข้าวต้ม / คอฟฟี่เบรก"
                      aria-label="ชื่อค่าใช้จ่ายเพิ่มเติม"
                      className={`${INPUT_CLASS} col-span-7`}
                    />
                    <input
                      type="number"
                      min={0}
                      disabled={!canEdit}
                      value={row.amount}
                      onChange={(e) =>
                        updateExtraRow(row.id, { amount: Math.max(0, Number(e.target.value) || 0) })
                      }
                      aria-label="จำนวนเงินค่าใช้จ่ายเพิ่มเติม"
                      className={`${INPUT_CLASS} col-span-4 tabular-nums`}
                    />
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => removeExtraRow(row.id)}
                        aria-label={`ลบค่าใช้จ่ายเพิ่มเติม ${row.label || 'รายการ'}`}
                        className="col-span-1 flex items-center justify-center p-2 text-[#991B1B] hover:bg-[#FEF2F2] rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Step-by-Step Calculation Result */}
        <section className="lg:col-span-5 bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="border-b border-[#EFE9DF] pb-3">
              <p className="text-xs text-[#964B5B] font-semibold">ผลลัพธ์ของกรณีที่เลือก</p>
              <h3 className="font-serif text-xl font-semibold text-[#2C2623] mt-0.5">
                {activeScenario.label} ({activeScenario.guestCount.toLocaleString('en-US')} ท่าน)
              </h3>
            </div>

            {/* Step-by-step Table */}
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[#6B6058]">
                  จำนวนโต๊ะ (ปัดขึ้น {activeScenario.guestCount}÷{config.seatsPerTable} + สำรอง {activeScenario.reserveTables})
                </dt>
                <dd className="font-semibold text-[#2C2623] tabular-nums shrink-0">
                  {activeScenario.totalTables} โต๊ะ
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#6B6058]">
                  ค่าโต๊ะ ({activeScenario.totalTables} × {formatBaht(config.pricePerTable)})
                </dt>
                <dd className="tabular-nums text-[#2C2623] shrink-0">
                  {formatBaht(activeScenario.tableSubtotal)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#6B6058]">เครื่องดื่ม + เปิดขวด + เพิ่มเติม</dt>
                <dd className="tabular-nums text-[#2C2623] shrink-0">
                  {formatBaht(activeScenario.extrasSubtotal)}
                </dd>
              </div>

              <div className="border-t border-dashed border-[#E6DDD1] pt-2.5 space-y-2">
                <div className="flex justify-between gap-3">
                  <dt className="text-[#6B6058]">1. ยอดก่อนค่าบริการและ VAT</dt>
                  <dd className="tabular-nums text-[#2C2623] shrink-0">
                    {formatBaht(activeScenario.beforeServiceAndVat)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#6B6058]">
                    2. ค่าบริการ ({config.serviceChargePct}%)
                  </dt>
                  <dd className="tabular-nums text-[#2C2623] shrink-0">
                    {formatBaht(activeScenario.serviceChargeAmount)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#6B6058]">3. ยอดหลังรวมค่าบริการ</dt>
                  <dd className="tabular-nums text-[#2C2623] shrink-0">
                    {formatBaht(activeScenario.subtotalAfterService)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#6B6058]">4. VAT ({config.vatPct}%)</dt>
                  <dd className="tabular-nums text-[#2C2623] shrink-0">
                    {formatBaht(activeScenario.vatAmount)}
                  </dd>
                </div>
              </div>

              <div className="border-t border-[#E6DDD1] pt-3 flex justify-between items-baseline gap-3">
                <dt className="font-semibold text-[#2C2623]">ยอดรวมสุทธิประมาณการ</dt>
                <dd className="font-serif text-2xl font-semibold text-[#964B5B] tabular-nums">
                  {formatBaht(activeScenario.grandTotal)}
                </dd>
              </div>

              <div className="flex justify-between gap-3 text-xs text-[#6B6058]">
                <dt>เฉลี่ยต่อหัว</dt>
                <dd className="tabular-nums font-medium text-[#2C2623]">
                  {formatBaht(activeScenario.averagePerGuest)} / ท่าน
                </dd>
              </div>
              <div className="flex justify-between gap-3 text-xs text-[#6B6058]">
                <dt>หักมัดจำที่จ่ายไปแล้ว</dt>
                <dd className="tabular-nums text-[#5F7A61]">
                  -{formatBaht(activeScenario.depositPaid)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 text-sm font-semibold text-[#2C2623] pt-1">
                <dt>ยอดคงเหลือหลังหักมัดจำ</dt>
                <dd className="tabular-nums text-[#964B5B]">
                  {formatBaht(activeScenario.remainingAfterDeposit)}
                </dd>
              </div>
            </dl>

            {/* Formula Steps */}
            <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD1] space-y-1.5">
              <p className="text-xs font-semibold text-[#2C2623]">ขั้นตอนการคำนวณ</p>
              {activeScenario.formulaSteps.map((step, i) => (
                <p key={i} className="text-xs text-[#5C534C] leading-relaxed tabular-nums">
                  {i + 1}. {step}
                </p>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#EFE9DF]">
            {canEdit && (
              <button
                type="button"
                disabled={activeScenario.grandTotal <= 0}
                onClick={openApplyConfirm}
                className={`${BTN_PRIMARY} w-full`}
              >
                ใช้ยอดนี้เป็นราคาประมาณในงบหมวดอาหาร
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <p className="text-[11px] text-[#8C7F75] text-center">
              ค่าประมาณจากข้อมูลที่กรอก โปรดยืนยันกับสถานที่จัดงาน
            </p>
          </div>
        </section>
      </div>

      {/* Confirm Update Food Budget Modal */}
      <ModalDialog
        open={confirmOpen}
        title="ยืนยันอัปเดตงบประมาณหมวดอาหาร"
        onClose={() => setConfirmOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#5C534C] leading-relaxed">
            ระบบจะอัปเดตเฉพาะช่อง <strong>“งบตั้งไว้ (ราคาประมาณ)”</strong> ของรายการในหมวดอาหาร โดยไม่แตะต้องราคาจริงหรือยอดจ่ายแล้วที่คุณบันทึกไว้
          </p>

          <div>
            <label htmlFor="cat-target-item" className={LABEL_CLASS}>
              เลือกรายการในหมวดอาหารที่จะอัปเดต
            </label>
            <select
              id="cat-target-item"
              value={targetItemId}
              onChange={(e) => setTargetItemId(e.target.value)}
              className={INPUT_CLASS}
            >
              {foodBudgetItems.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} (งบตั้งไว้เดิม {formatBaht(b.estimatedAmount)})
                </option>
              ))}
              <option value="__new__">+ สร้างรายการใหม่ในหมวดอาหาร</option>
            </select>
          </div>

          <div className="p-4 rounded-xl bg-white border border-[#E6DDD1] space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#6B6058]">ราคาประมาณเดิม</span>
              <span className="tabular-nums font-medium text-[#2C2623]">
                {formatBaht(previousEstimated)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B6058]">ราคาประมาณใหม่ ({activeScenario.label})</span>
              <span className="tabular-nums font-semibold text-[#964B5B]">
                {formatBaht(roundedNewEstimated)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#EFE9DF] text-xs">
              <span className="text-[#6B6058]">ส่วนต่าง</span>
              <span
                className={`tabular-nums font-semibold ${
                  estimateDiff > 0 ? 'text-[#991B1B]' : 'text-[#5F7A61]'
                }`}
              >
                {estimateDiff > 0 ? '+' : ''}
                {formatBaht(estimateDiff)}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setConfirmOpen(false)} className={BTN_SECONDARY}>
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={applying}
              onClick={handleConfirmApply}
              className={BTN_PRIMARY}
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              {applying ? 'กำลังอัปเดต...' : 'ยืนยันอัปเดตงบหมวดอาหาร'}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
