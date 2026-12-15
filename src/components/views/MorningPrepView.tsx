import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Backpack,
  CheckCircle2,
  CheckSquare,
  Clock,
  Columns2,
  Download,
  Edit3,
  Plus,
  Printer,
  RefreshCw,
  Square,
  Trash2,
} from 'lucide-react';
import {
  AuspiciousItem,
  MorningPrepItem,
  MorningPrepParty,
  WeddingDoc,
} from '../../types/wedding';
import { derivePartyNames, sortAuspiciousItems } from '../../utils/planningLogic';
import {
  analyzeMorningPrepWarnings,
  calculateReverseMorningSchedule,
  ComputedMorningStep,
  generateDefaultMorningActivities,
  MORNING_PREP_DISCLAIMER,
  previewShiftedMorningSchedule,
} from '../../utils/operationsLogic';
import { downloadCsvFile, formatThaiDate } from '../../utils/thaiFormat';
import {
  BTN_GHOST_DANGER,
  BTN_PRIMARY,
  BTN_SECONDARY,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  ModalDialog,
  PageHeader,
} from '../ui/CommonUI';

export function MorningPrepView({
  wedding,
  morningPrepItems,
  auspiciousItems,
  canEdit,
  onUpdateMorningConfig,
  onSaveItem,
  onDeleteItem,
  onBatchAddItems,
  onReorderActivities,
}: {
  wedding: WeddingDoc;
  morningPrepItems: MorningPrepItem[];
  auspiciousItems: AuspiciousItem[];
  canEdit: boolean;
  onUpdateMorningConfig: (updates: {
    morningTargetTime?: string;
    morningSourceAuspiciousId?: string;
    morningVendorReadyTime?: string;
  }) => Promise<void>;
  onSaveItem: (
    id: string | null,
    data: Omit<MorningPrepItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onBatchAddItems: (
    items: Omit<MorningPrepItem, 'id' | 'createdAt' | 'updatedAt'>[]
  ) => Promise<void>;
  onReorderActivities: (party: MorningPrepParty, orderedIds: string[]) => Promise<void>;
}) {
  const { party1Name, party2Name } = useMemo(() => derivePartyNames(wedding), [wedding]);
  const sortedAuspicious = useMemo(
    () => sortAuspiciousItems(auspiciousItems),
    [auspiciousItems]
  );

  const targetTime = wedding.morningTargetTime || '08:09';
  const vendorReadyTime = wedding.morningVendorReadyTime || '';

  const [subTab, setSubTab] = useState<'compare' | 'edit' | 'packing'>('compare');
  const [editParty, setEditParty] = useState<MorningPrepParty>('party1');
  const [vendorReadyDraft, setVendorReadyDraft] = useState(vendorReadyTime);

  // Shift Target Time confirmation preview state
  const [shiftTargetDraft, setShiftTargetDraft] = useState(targetTime);
  const [shiftSourceAuspId, setShiftSourceAuspId] = useState(
    wedding.morningSourceAuspiciousId || ''
  );
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [shifting, setShifting] = useState(false);

  // Activity Modal state
  const [actModalOpen, setActModalOpen] = useState(false);
  const [editingAct, setEditingAct] = useState<MorningPrepItem | null>(null);
  const [actParty, setActParty] = useState<MorningPrepParty>('party1');
  const [actTitle, setActTitle] = useState('');
  const [actDuration, setActDuration] = useState('30');
  const [actBuffer, setActBuffer] = useState('5');
  const [actOwner, setActOwner] = useState('');
  const [actLocation, setActLocation] = useState('');
  const [actItemsNeeded, setActItemsNeeded] = useState('');
  const [actNotes, setActNotes] = useState('');
  const [savingAct, setSavingAct] = useState(false);

  // Packing item quick-add
  const [packingTitleParty1, setPackingTitleParty1] = useState('');
  const [packingTitleParty2, setPackingTitleParty2] = useState('');

  const party1Schedule = useMemo(
    () => calculateReverseMorningSchedule(morningPrepItems, targetTime, 'party1'),
    [morningPrepItems, targetTime]
  );
  const party2Schedule = useMemo(
    () => calculateReverseMorningSchedule(morningPrepItems, targetTime, 'party2'),
    [morningPrepItems, targetTime]
  );

  const warnings = useMemo(
    () =>
      analyzeMorningPrepWarnings(
        party1Schedule,
        party2Schedule,
        party1Name,
        party2Name,
        vendorReadyTime
      ),
    [party1Schedule, party2Schedule, party1Name, party2Name, vendorReadyTime]
  );

  const packingParty1 = useMemo(
    () =>
      morningPrepItems
        .filter((i) => i.kind === 'packing' && i.party === 'party1')
        .sort((a, b) => a.order - b.order),
    [morningPrepItems]
  );
  const packingParty2 = useMemo(
    () =>
      morningPrepItems
        .filter((i) => i.kind === 'packing' && i.party === 'party2')
        .sort((a, b) => a.order - b.order),
    [morningPrepItems]
  );

  const shiftPreview = useMemo(
    () =>
      previewShiftedMorningSchedule(
        morningPrepItems,
        targetTime,
        shiftTargetDraft,
        party1Name,
        party2Name
      ),
    [morningPrepItems, targetTime, shiftTargetDraft, party1Name, party2Name]
  );

  const openAddActivity = (party: MorningPrepParty) => {
    setEditingAct(null);
    setActParty(party);
    setActTitle('');
    setActDuration('30');
    setActBuffer('5');
    setActOwner('');
    setActLocation('');
    setActItemsNeeded('');
    setActNotes('');
    setActModalOpen(true);
  };

  const openEditActivity = (item: MorningPrepItem) => {
    setEditingAct(item);
    setActParty(item.party);
    setActTitle(item.title);
    setActDuration(String(item.durationMinutes));
    setActBuffer(String(item.bufferMinutes));
    setActOwner(item.owner);
    setActLocation(item.location);
    setActItemsNeeded(item.itemsNeeded);
    setActNotes(item.notes);
    setActModalOpen(true);
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actTitle.trim()) return;
    setSavingAct(true);
    try {
      const samePartyCount = morningPrepItems.filter(
        (i) => i.kind === 'activity' && i.party === actParty
      ).length;
      await onSaveItem(editingAct?.id ?? null, {
        kind: 'activity',
        party: actParty,
        title: actTitle.trim().slice(0, 200),
        durationMinutes: Math.max(0, Math.min(720, Math.round(Number(actDuration) || 0))),
        bufferMinutes: Math.max(0, Math.min(360, Math.round(Number(actBuffer) || 0))),
        owner: actOwner.trim().slice(0, 120),
        location: actLocation.trim().slice(0, 200),
        itemsNeeded: actItemsNeeded.trim().slice(0, 400),
        notes: actNotes.trim().slice(0, 1000),
        checked: editingAct?.checked ?? false,
        order: editingAct ? editingAct.order : samePartyCount,
      });
      setActModalOpen(false);
    } finally {
      setSavingAct(false);
    }
  };

  const handleAddPacking = async (party: MorningPrepParty) => {
    const raw = party === 'party1' ? packingTitleParty1 : packingTitleParty2;
    if (!raw.trim()) return;
    const count = morningPrepItems.filter((i) => i.kind === 'packing' && i.party === party).length;
    await onSaveItem(null, {
      kind: 'packing',
      party,
      title: raw.trim().slice(0, 200),
      durationMinutes: 0,
      bufferMinutes: 0,
      owner: '',
      location: '',
      itemsNeeded: '',
      notes: '',
      checked: false,
      order: count,
    });
    if (party === 'party1') setPackingTitleParty1('');
    else setPackingTitleParty2('');
  };

  const handleMoveActivity = async (
    party: MorningPrepParty,
    steps: ComputedMorningStep[],
    idx: number,
    delta: -1 | 1
  ) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= steps.length) return;
    const ids = steps.map((s) => s.item.id);
    const [moved] = ids.splice(idx, 1);
    ids.splice(targetIdx, 0, moved);
    await onReorderActivities(party, ids);
  };

  const handleExportCsv = () => {
    const rows: (string | number | boolean)[][] = [];
    const appendSteps = (label: string, steps: ComputedMorningStep[]) => {
      for (const s of steps) {
        rows.push([
          label,
          s.startTime,
          s.endTime,
          s.item.title,
          s.item.durationMinutes,
          s.item.bufferMinutes,
          s.item.owner,
          s.item.location,
          s.item.itemsNeeded,
          s.item.notes,
        ]);
      }
    };
    appendSteps(party1Name, party1Schedule);
    appendSteps(party2Name, party2Schedule);
    downloadCsvFile(
      'ตารางเตรียมตัวเช้าวันงาน.csv',
      [
        'ฝ่าย',
        'เวลาเริ่ม',
        'เวลาเสร็จ',
        'กิจกรรม',
        'ระยะเวลา (นาที)',
        'เวลาเผื่อ (นาที)',
        'ผู้รับผิดชอบ/ช่าง',
        'สถานที่',
        'ของที่ต้องใช้',
        'หมายเหตุ',
      ],
      rows
    );
  };

  const renderTimelineColumn = (
    party: MorningPrepParty,
    partyLabel: string,
    steps: ComputedMorningStep[]
  ) => (
    <section className="bg-white border border-[#E6DDD1] rounded-2xl overflow-hidden flex flex-col">
      <div className="px-5 py-4 bg-[#FAF7F2] border-b border-[#EFE9DF] flex items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-base font-semibold text-[#2C2623]">
            ตารางเช้า — {partyLabel}
          </h2>
          <p className="text-xs text-[#6B6058] tabular-nums">
            {steps.length > 0
              ? `เริ่มตื่น/เตรียมตัว ${steps[0].startTime} น. → พร้อมเข้าพิธี ${targetTime} น.`
              : 'ยังไม่มีกิจกรรม'}
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => openAddActivity(party)}
            className="text-xs font-medium text-[#964B5B] hover:underline whitespace-nowrap"
          >
            + เพิ่มขั้น
          </button>
        )}
      </div>

      {steps.length === 0 ? (
        <div className="p-6 text-center space-y-3">
          <p className="text-sm text-[#6B6058]">
            ยังไม่มีขั้นตอนเตรียมตัวเช้าสำหรับ {partyLabel}
          </p>
          {canEdit && (
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => onBatchAddItems(generateDefaultMorningActivities(party))}
                className={BTN_SECONDARY}
              >
                โหลดขั้นตอนเริ่มต้น (แก้ไขได้)
              </button>
              <button
                type="button"
                onClick={() => openAddActivity(party)}
                className={BTN_PRIMARY}
              >
                เพิ่มขั้นตอนเอง
              </button>
            </div>
          )}
        </div>
      ) : (
        <ol className="divide-y divide-[#EFE9DF]">
          {steps.map((s) => (
            <li key={s.item.id} className="px-5 py-3.5 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="shrink-0 w-24 pt-0.5">
                  <p className="text-sm font-semibold text-[#964B5B] tabular-nums">
                    {s.startTime}–{s.endTime}
                  </p>
                  <p className="text-[11px] text-[#6B6058] tabular-nums">
                    {s.item.durationMinutes} นาที
                    {s.item.bufferMinutes > 0 ? ` (+เผื่อ ${s.item.bufferMinutes})` : ''}
                  </p>
                </div>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium text-[#2C2623]">{s.item.title}</p>
                  {(s.item.owner || s.item.location) && (
                    <p className="text-xs text-[#6B6058]">
                      {s.item.owner ? `ช่าง/ผู้ดูแล: ${s.item.owner}` : ''}
                      {s.item.owner && s.item.location ? ' · ' : ''}
                      {s.item.location ? `ที่: ${s.item.location}` : ''}
                    </p>
                  )}
                  {s.item.itemsNeeded && (
                    <p className="text-xs text-[#5F7A61]">ของที่ใช้: {s.item.itemsNeeded}</p>
                  )}
                  {s.item.notes && <p className="text-xs text-[#8C7F75]">{s.item.notes}</p>}
                </div>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => openEditActivity(s.item)}
                  aria-label={`แก้ไข ${s.item.title}`}
                  className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3] shrink-0"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              )}
            </li>
          ))}
          <li className="px-5 py-3 bg-[#EEF3EE] text-xs font-semibold text-[#2F4F32] flex items-center justify-between">
            <span>เวลาฤกษ์ / พิธีแรก</span>
            <span className="tabular-nums text-sm">{targetTime} น.</span>
          </li>
        </ol>
      )}
    </section>
  );

  const activeEditSteps = editParty === 'party1' ? party1Schedule : party2Schedule;

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
        <PageHeader
          title="ตารางเตรียมตัวเช้าวันงาน"
          subtitle="คำนวณเวลาย้อนกลับอัตโนมัติจากเวลาฤกษ์หรือพิธีแรก แยกตารางสองฝ่ายเทียบกันได้ พร้อมโหมดพิมพ์ตัวใหญ่สำหรับทีมหน้างาน"
          action={
            <div className="flex flex-wrap items-center gap-2">
              {(party1Schedule.length > 0 || party2Schedule.length > 0) && (
                <>
                  <button type="button" onClick={handleExportCsv} className={BTN_SECONDARY}>
                    <Download className="w-4 h-4" aria-hidden="true" />
                    ส่งออก CSV
                  </button>
                  <button type="button" onClick={() => window.print()} className={BTN_PRIMARY}>
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    พิมพ์ตารางตัวใหญ่
                  </button>
                </>
              )}
            </div>
          }
        />

        {/* Mandatory Disclaimer Banner */}
        <div
          role="note"
          className="px-4 py-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs sm:text-sm text-[#92400E] font-medium"
        >
          หมายเหตุ: {MORNING_PREP_DISCLAIMER}
        </div>

        {/* Target Time + Shift Control + Vendor Ready Time */}
        <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label htmlFor="mp-target-time" className={LABEL_CLASS}>
                เวลาฤกษ์หรือพิธีแรก (คำนวณย้อนหลังจากเวลานี้)
              </label>
              <div className="flex gap-2">
                <input
                  id="mp-target-time"
                  type="time"
                  disabled={!canEdit}
                  value={shiftTargetDraft}
                  onChange={(e) => {
                    setShiftTargetDraft(e.target.value);
                    setShiftSourceAuspId('');
                  }}
                  className={`${INPUT_CLASS} tabular-nums font-semibold`}
                />
                {canEdit && (
                  <button
                    type="button"
                    disabled={!shiftTargetDraft || shiftTargetDraft === targetTime}
                    onClick={() => setShiftModalOpen(true)}
                    className={BTN_PRIMARY}
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    เลื่อนเวลาทั้งหมด
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#6B6058] mt-1 tabular-nums">
                เวลาเป้าหมายที่ใช้อยู่ปัจจุบัน: <strong>{targetTime} น.</strong>
              </p>
            </div>

            <div>
              <label htmlFor="mp-ausp-select" className={LABEL_CLASS}>
                หรือดึงจากตารางฤกษ์ที่บันทึกไว้
              </label>
              <select
                id="mp-ausp-select"
                disabled={!canEdit || sortedAuspicious.length === 0}
                value={shiftSourceAuspId}
                onChange={(e) => {
                  const id = e.target.value;
                  setShiftSourceAuspId(id);
                  const found = sortedAuspicious.find((a) => a.id === id);
                  if (found) {
                    setShiftTargetDraft(found.timeStart);
                    if (found.timeStart !== targetTime) {
                      setShiftModalOpen(true);
                    }
                  }
                }}
                className={INPUT_CLASS}
              >
                <option value="">
                  {sortedAuspicious.length === 0
                    ? 'ยังไม่มีข้อมูลในตารางฤกษ์'
                    : '-- เลือกเวลาจากตารางฤกษ์ --'}
                </option>
                {sortedAuspicious.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.timeStart} น. — {a.ceremonyTitle}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="mp-vendor-ready" className={LABEL_CLASS}>
                เวลาที่ช่างพร้อมเริ่มงาน (ไม่บังคับ · ใช้แจ้งเตือน)
              </label>
              <div className="flex gap-2">
                <input
                  id="mp-vendor-ready"
                  type="time"
                  disabled={!canEdit}
                  value={vendorReadyDraft}
                  onChange={(e) => setVendorReadyDraft(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateMorningConfig({ morningVendorReadyTime: vendorReadyDraft })
                    }
                    className={BTN_SECONDARY}
                  >
                    ตั้งเตือน
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Warnings */}
        {warnings.length > 0 && (
          <div
            role="alert"
            className="flex items-start gap-3 px-5 py-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]"
          >
            <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="text-sm space-y-1">
              <p className="font-semibold">
                แจ้งเตือนตารางเช้าวันงาน ({warnings.length} ข้อควรตรวจสอบ)
              </p>
              <ul className="text-xs list-disc list-inside text-[#7F1D1D] space-y-0.5">
                {warnings.map((w, i) => (
                  <li key={i}>{w.message}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Sub-tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#F3EDE3] rounded-xl overflow-x-auto">
          {[
            { id: 'compare' as const, label: 'เทียบสองฝ่ายเคียงกัน', icon: Columns2 },
            { id: 'edit' as const, label: 'เรียงลำดับและแก้ไขรายฝ่าย', icon: Clock },
            {
              id: 'packing' as const,
              label: `ของที่ต้องนำติดตัวเช้าวันงาน (${packingParty1.length + packingParty2.length})`,
              icon: Backpack,
            },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap min-h-[40px] ${
                  subTab === t.id ? 'bg-white text-[#964B5B] shadow-xs' : 'text-[#6B6058]'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Side-by-side comparison */}
        {subTab === 'compare' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {renderTimelineColumn('party1', party1Name, party1Schedule)}
            {renderTimelineColumn('party2', party2Name, party2Schedule)}
          </div>
        )}

        {/* Tab 2: Reorder & Edit by Party */}
        {subTab === 'edit' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 bg-[#F3EDE3] rounded-xl">
                <button
                  type="button"
                  onClick={() => setEditParty('party1')}
                  className={`px-4 py-2 rounded-lg text-xs font-medium ${
                    editParty === 'party1' ? 'bg-white text-[#964B5B] shadow-xs' : 'text-[#6B6058]'
                  }`}
                >
                  {party1Name} ({party1Schedule.length})
                </button>
                <button
                  type="button"
                  onClick={() => setEditParty('party2')}
                  className={`px-4 py-2 rounded-lg text-xs font-medium ${
                    editParty === 'party2' ? 'bg-white text-[#964B5B] shadow-xs' : 'text-[#6B6058]'
                  }`}
                >
                  {party2Name} ({party2Schedule.length})
                </button>
              </div>
              {canEdit && (
                <div className="flex gap-2">
                  {activeEditSteps.length === 0 && (
                    <button
                      type="button"
                      onClick={() => onBatchAddItems(generateDefaultMorningActivities(editParty))}
                      className={BTN_SECONDARY}
                    >
                      โหลดขั้นตอนเริ่มต้น
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openAddActivity(editParty)}
                    className={BTN_PRIMARY}
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    เพิ่มขั้นตอน
                  </button>
                </div>
              )}
            </div>

            {activeEditSteps.length === 0 ? (
              <EmptyState
                title={`ยังไม่มีกิจกรรมสำหรับ ${editParty === 'party1' ? party1Name : party2Name}`}
                description="โหลดขั้นตอนเริ่มต้นเพื่อปรับเวลาตามที่ตกลงกับช่าง หรือเพิ่มแต่ละขั้นตอนเอง"
                actionLabel={canEdit ? 'โหลดขั้นตอนเริ่มต้น (แก้ไขได้)' : undefined}
                onAction={
                  canEdit
                    ? () => onBatchAddItems(generateDefaultMorningActivities(editParty))
                    : undefined
                }
              />
            ) : (
              <div className="space-y-2.5">
                {activeEditSteps.map((s, idx) => (
                  <div
                    key={s.item.id}
                    className="bg-white border border-[#E6DDD1] rounded-2xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="px-2.5 py-1 rounded-lg bg-[#FDF6F7] text-[#964B5B] text-xs font-semibold tabular-nums whitespace-nowrap">
                        {s.startTime}–{s.endTime}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#2C2623] truncate">
                          {s.item.title}
                        </p>
                        <p className="text-xs text-[#6B6058] tabular-nums">
                          ใช้เวลา {s.item.durationMinutes} นาที · เผื่อเวลา {s.item.bufferMinutes} นาที
                          {s.item.owner ? ` · ${s.item.owner}` : ''}
                        </p>
                      </div>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveActivity(editParty, activeEditSteps, idx, -1)}
                          aria-label={`เลื่อนขึ้น ${s.item.title}`}
                          className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3] disabled:opacity-30"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === activeEditSteps.length - 1}
                          onClick={() => handleMoveActivity(editParty, activeEditSteps, idx, 1)}
                          aria-label={`เลื่อนลง ${s.item.title}`}
                          className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3] disabled:opacity-30"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditActivity(s.item)}
                          aria-label={`แก้ไข ${s.item.title}`}
                          className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3]"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(s.item.id)}
                          aria-label={`ลบ ${s.item.title}`}
                          className="p-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Morning Essentials Checklist split by party */}
        {subTab === 'packing' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[
              {
                party: 'party1' as const,
                label: party1Name,
                list: packingParty1,
                draft: packingTitleParty1,
                setDraft: setPackingTitleParty1,
              },
              {
                party: 'party2' as const,
                label: party2Name,
                list: packingParty2,
                draft: packingTitleParty2,
                setDraft: setPackingTitleParty2,
              },
            ].map((col) => (
              <section
                key={col.party}
                className="bg-white border border-[#E6DDD1] rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-base font-semibold text-[#2C2623]">
                    ของที่ต้องนำติดตัว — {col.label}
                  </h2>
                  <span className="text-xs text-[#5F7A61] tabular-nums">
                    พร้อมแล้ว {col.list.filter((i) => i.checked).length}/{col.list.length}
                  </span>
                </div>

                {canEdit && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddPacking(col.party);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={col.draft}
                      onChange={(e) => col.setDraft(e.target.value)}
                      placeholder="เช่น แหวนแต่งงาน / ชุดพิธีเช้า / รองเท้า / ยาประจำตัว"
                      aria-label={`เพิ่มของที่ต้องนำติดตัว ${col.label}`}
                      maxLength={200}
                      className={INPUT_CLASS}
                    />
                    <button type="submit" className={BTN_PRIMARY}>
                      เพิ่ม
                    </button>
                  </form>
                )}

                {col.list.length === 0 ? (
                  <p className="text-xs text-[#8C7F75] py-4 text-center">
                    ยังไม่มีรายการของที่ต้องนำติดตัว
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EFE9DF]">
                    {col.list.map((item) => (
                      <li key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() =>
                            onSaveItem(item.id, {
                              kind: 'packing',
                              party: item.party,
                              title: item.title,
                              durationMinutes: 0,
                              bufferMinutes: 0,
                              owner: item.owner,
                              location: item.location,
                              itemsNeeded: item.itemsNeeded,
                              notes: item.notes,
                              checked: !item.checked,
                              order: item.order,
                            })
                          }
                          className="flex items-center gap-2.5 text-left flex-1"
                        >
                          {item.checked ? (
                            <CheckSquare className="w-5 h-5 text-[#5F7A61] shrink-0" />
                          ) : (
                            <Square className="w-5 h-5 text-[#B8ABA0] shrink-0" />
                          )}
                          <span
                            className={`text-sm ${
                              item.checked ? 'line-through text-[#8C7F75]' : 'text-[#2C2623]'
                            }`}
                          >
                            {item.title}
                          </span>
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onDeleteItem(item.id)}
                            aria-label={`ลบ ${item.title}`}
                            className="p-1.5 text-[#991B1B] hover:bg-[#FEF2F2] rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Large-Print Readable View for Morning Team */}
      <div className="hidden print-only space-y-6">
        <div className="border-b-4 border-[#2C2623] pb-3">
          <h1 className="font-serif text-2xl font-bold">
            ตารางเตรียมตัวเช้าวันงาน — {wedding.coupleNames}
          </h1>
          <p className="text-base mt-1 font-medium">
            วันงาน: {wedding.weddingDateTBD ? 'ยังไม่กำหนดวัน' : formatThaiDate(wedding.weddingDate, true)} ·
            เวลาฤกษ์/พิธีแรก: <strong className="tabular-nums">{targetTime} น.</strong>
          </p>
          <p className="text-xs mt-1 text-gray-700">{MORNING_PREP_DISCLAIMER}</p>
        </div>

        <div className="grid grid-cols-2 gap-6">
          {[
            { label: party1Name, steps: party1Schedule, packing: packingParty1 },
            { label: party2Name, steps: party2Schedule, packing: packingParty2 },
          ].map((col) => (
            <div key={col.label} className="space-y-3">
              <h2 className="font-serif text-xl font-bold border-b-2 border-gray-400 pb-1">
                {col.label}
              </h2>
              <table className="w-full text-sm border-collapse border border-gray-400">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-400 p-2 text-left w-28">เวลา</th>
                    <th className="border border-gray-400 p-2 text-left">กิจกรรม / ผู้ดูแล</th>
                  </tr>
                </thead>
                <tbody>
                  {col.steps.map((s) => (
                    <tr key={s.item.id}>
                      <td className="border border-gray-400 p-2 font-bold tabular-nums text-base">
                        {s.startTime}–{s.endTime}
                      </td>
                      <td className="border border-gray-400 p-2">
                        <div className="font-bold text-base">{s.item.title}</div>
                        {s.item.owner && <div className="text-xs">ช่าง/ดูแล: {s.item.owner}</div>}
                        {s.item.location && <div className="text-xs">ที่: {s.item.location}</div>}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-gray-100 font-bold">
                    <td className="border border-gray-400 p-2 tabular-nums text-base">{targetTime} น.</td>
                    <td className="border border-gray-400 p-2 text-base">เข้าพิธี / ฤกษ์แรก</td>
                  </tr>
                </tbody>
              </table>

              {col.packing.length > 0 && (
                <div className="pt-2">
                  <p className="font-bold text-sm mb-1">ของที่ต้องนำติดตัว ({col.label}):</p>
                  <ul className="text-sm space-y-1">
                    {col.packing.map((p) => (
                      <li key={p.id}>
                        {p.checked ? '☑' : '☐'} {p.title}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Add/Edit Morning Activity Modal */}
      <ModalDialog
        open={actModalOpen}
        title={editingAct ? 'แก้ไขขั้นตอนเตรียมตัวเช้า' : 'เพิ่มขั้นตอนเตรียมตัวเช้า'}
        onClose={() => setActModalOpen(false)}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveActivity} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="act-party" className={LABEL_CLASS}>ฝ่าย</label>
              <select
                id="act-party"
                value={actParty}
                onChange={(e) => setActParty(e.target.value as MorningPrepParty)}
                className={INPUT_CLASS}
              >
                <option value="party1">{party1Name}</option>
                <option value="party2">{party2Name}</option>
              </select>
            </div>
            <div>
              <label htmlFor="act-title" className={LABEL_CLASS}>
                ชื่อกิจกรรม <span className="text-[#964B5B]">*</span>
              </label>
              <input
                id="act-title"
                type="text"
                value={actTitle}
                onChange={(e) => setActTitle(e.target.value)}
                required
                maxLength={200}
                placeholder="เช่น แต่งหน้าทำผม / แต่งชุด"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="act-dur" className={LABEL_CLASS}>ระยะเวลา (นาที)</label>
              <input
                id="act-dur"
                type="number"
                min={0}
                max={720}
                value={actDuration}
                onChange={(e) => setActDuration(e.target.value)}
                required
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="act-buf" className={LABEL_CLASS}>เวลาเผื่อหลังจบกิจกรรม (นาที)</label>
              <input
                id="act-buf"
                type="number"
                min={0}
                max={360}
                value={actBuffer}
                onChange={(e) => setActBuffer(e.target.value)}
                required
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="act-owner" className={LABEL_CLASS}>ผู้รับผิดชอบ / ชื่อช่าง</label>
              <input
                id="act-owner"
                type="text"
                value={actOwner}
                onChange={(e) => setActOwner(e.target.value)}
                maxLength={120}
                placeholder="เช่น ช่างเมคอัพ / ช่างภาพ (ชื่อเดียวกันจะตรวจคิวซ้อนให้)"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="act-loc" className={LABEL_CLASS}>สถานที่ / ห้อง</label>
              <input
                id="act-loc"
                type="text"
                value={actLocation}
                onChange={(e) => setActLocation(e.target.value)}
                maxLength={200}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="act-items" className={LABEL_CLASS}>ของที่ต้องใช้ในช่วงนี้</label>
            <input
              id="act-items"
              type="text"
              value={actItemsNeeded}
              onChange={(e) => setActItemsNeeded(e.target.value)}
              maxLength={400}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="act-notes" className={LABEL_CLASS}>หมายเหตุ</label>
            <textarea
              id="act-notes"
              rows={2}
              value={actNotes}
              onChange={(e) => setActNotes(e.target.value)}
              maxLength={1000}
              className={INPUT_CLASS}
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            {editingAct ? (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteItem(editingAct.id);
                  setActModalOpen(false);
                }}
                className={BTN_GHOST_DANGER}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                ลบขั้นตอน
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => setActModalOpen(false)} className={BTN_SECONDARY}>
                ยกเลิก
              </button>
              <button type="submit" disabled={savingAct} className={BTN_PRIMARY}>
                {savingAct ? 'กำลังบันทึก...' : 'บันทึก'}
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>

      {/* Time Shift Confirmation Preview Modal */}
      <ModalDialog
        open={shiftModalOpen}
        title="ยืนยันการเลื่อนเวลาฤกษ์และปรับตารางทั้งหมด"
        onClose={() => setShiftModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#4F4742]">
            เปลี่ยนเวลาเป้าหมายจาก <strong className="tabular-nums">{targetTime} น.</strong> เป็น{' '}
            <strong className="tabular-nums text-[#964B5B]">{shiftTargetDraft} น.</strong>{' '}
            ({shiftPreview.deltaMinutes >= 0 ? `+${shiftPreview.deltaMinutes}` : shiftPreview.deltaMinutes} นาที)
          </p>

          {shiftPreview.changes.length === 0 ? (
            <p className="text-xs text-[#6B6058]">
              ยังไม่มีขั้นตอนกิจกรรม ตารางจะใช้เวลาเป้าหมายใหม่ {shiftTargetDraft} น. ทันที
            </p>
          ) : (
            <div className="max-h-72 overflow-y-auto border border-[#E6DDD1] rounded-xl bg-white">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF7F2] border-b border-[#EFE9DF] text-[#6B6058]">
                    <th className="py-2 px-3">ฝ่าย / กิจกรรม</th>
                    <th className="py-2 px-3 text-right">เวลาเดิม</th>
                    <th className="py-2 px-3 text-right">เวลาใหม่</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DF]">
                  {shiftPreview.changes.map((c) => (
                    <tr key={c.itemId}>
                      <td className="py-2 px-3">
                        <span className="text-[#6B6058]">[{c.partyLabel}]</span> {c.title}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums text-[#8C7F75]">
                        {c.oldStart}–{c.oldEnd}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-semibold text-[#964B5B]">
                        {c.newStart}–{c.newEnd}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShiftModalOpen(false)} className={BTN_SECONDARY}>
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={shifting}
              onClick={async () => {
                setShifting(true);
                try {
                  await onUpdateMorningConfig({
                    morningTargetTime: shiftTargetDraft,
                    morningSourceAuspiciousId: shiftSourceAuspId,
                  });
                  setShiftModalOpen(false);
                } finally {
                  setShifting(false);
                }
              }}
              className={BTN_PRIMARY}
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              {shifting ? 'กำลังปรับเวลา...' : 'ยืนยันเลื่อนเวลาทั้งตาราง'}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
