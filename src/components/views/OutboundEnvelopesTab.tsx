import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Mail,
  Plus,
  Printer,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  BudgetItem,
  HelperItem,
  OUTBOUND_ENVELOPE_CATEGORIES,
  OutboundEnvelopeItem,
  OutboundEnvelopeStatus,
  WeddingDoc,
} from '../../types/wedding';
import {
  computeOutboundEnvelopeSummary,
  detectDuplicateEnvelopeBudgetItems,
  getOutboundEnvelopeTotal,
} from '../../utils/planningLogic';
import { formatBaht, formatThaiDate } from '../../utils/thaiFormat';
import {
  BTN_GHOST_DANGER,
  BTN_PRIMARY,
  BTN_SECONDARY,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  ModalDialog,
} from '../ui/CommonUI';

const STATUS_LABEL: Record<OutboundEnvelopeStatus, string> = {
  not_prepared: 'ยังไม่เตรียม',
  prepared: 'เตรียมแล้ว',
  handed: 'ส่งมอบแล้ว',
};

const STATUS_STYLE: Record<OutboundEnvelopeStatus, string> = {
  not_prepared: 'bg-[#F3EDE3] text-[#6B6058] border-[#E6DDD1]',
  prepared: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  handed: 'bg-[#EEF3EE] text-[#2F4F32] border-[#C9DBC9]',
};

export function OutboundEnvelopesTab({
  wedding,
  envelopes,
  budgetItems,
  ceremonyOptions,
  helpers = [],
  canEdit,
  onSaveEnvelope,
  onDeleteEnvelope,
  onNavigateToBudgetList,
}: {
  wedding: WeddingDoc;
  envelopes: OutboundEnvelopeItem[];
  budgetItems: BudgetItem[];
  ceremonyOptions: string[];
  helpers?: HelperItem[];
  canEdit: boolean;
  onSaveEnvelope: (
    id: string | null,
    data: Omit<OutboundEnvelopeItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteEnvelope: (id: string) => Promise<void>;
  onNavigateToBudgetList: () => void;
}) {
  const [statusFilter, setStatusFilter] = useState<'all' | OutboundEnvelopeStatus>('all');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [holderSheetOpen, setHolderSheetOpen] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OutboundEnvelopeItem | null>(null);
  const [recipient, setRecipient] = useState('');
  const [categorySelect, setCategorySelect] = useState<string>(OUTBOUND_ENVELOPE_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [amountPerEnvelope, setAmountPerEnvelope] = useState('0');
  const [preparer, setPreparer] = useState('');
  const [holder, setHolder] = useState('');
  const [ceremonyPhase, setCeremonyPhase] = useState('');
  const [status, setStatus] = useState<OutboundEnvelopeStatus>('not_prepared');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const summary = useMemo(() => computeOutboundEnvelopeSummary(envelopes), [envelopes]);
  const duplicateWarnings = useMemo(
    () => detectDuplicateEnvelopeBudgetItems(envelopes, budgetItems),
    [envelopes, budgetItems]
  );

  const allCategories = useMemo(() => {
    const set = new Set<string>(envelopes.map((e) => e.category.trim() || 'ซองอื่น ๆ'));
    return Array.from(set);
  }, [envelopes]);

  const filtered = useMemo(() => {
    return envelopes.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      const cat = e.category.trim() || 'ซองอื่น ๆ';
      if (catFilter !== 'all' && cat !== catFilter) return false;
      return true;
    });
  }, [envelopes, statusFilter, catFilter]);

  const openAdd = () => {
    setEditing(null);
    setRecipient('');
    setCategorySelect(OUTBOUND_ENVELOPE_CATEGORIES[0]);
    setCustomCategory('');
    setQuantity('1');
    setAmountPerEnvelope('0');
    setPreparer('');
    setHolder('');
    setCeremonyPhase(ceremonyOptions[0] || '');
    setStatus('not_prepared');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (item: OutboundEnvelopeItem) => {
    setEditing(item);
    setRecipient(item.recipient);
    const isPreset = (OUTBOUND_ENVELOPE_CATEGORIES as readonly string[]).includes(item.category);
    if (isPreset && item.category !== 'ซองอื่น ๆ') {
      setCategorySelect(item.category);
      setCustomCategory('');
    } else {
      setCategorySelect('ซองอื่น ๆ');
      setCustomCategory(item.category === 'ซองอื่น ๆ' ? '' : item.category);
    }
    setQuantity(String(item.quantity));
    setAmountPerEnvelope(String(item.amountPerEnvelope));
    setPreparer(item.preparer);
    setHolder(item.holder);
    setCeremonyPhase(item.ceremonyPhase);
    setStatus(item.status);
    setNotes(item.notes);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient.trim()) return;
    const resolvedCategory =
      categorySelect === 'ซองอื่น ๆ' && customCategory.trim()
        ? customCategory.trim().slice(0, 120)
        : categorySelect;
    setSaving(true);
    try {
      await onSaveEnvelope(editing?.id ?? null, {
        recipient: recipient.trim().slice(0, 160),
        category: resolvedCategory,
        quantity: Math.max(1, Math.floor(Number(quantity) || 1)),
        amountPerEnvelope: Math.max(0, Number(amountPerEnvelope) || 0),
        preparer: preparer.trim().slice(0, 120),
        holder: holder.trim().slice(0, 120),
        ceremonyPhase: ceremonyPhase.trim().slice(0, 160),
        status,
        notes: notes.trim().slice(0, 1000),
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusChange = async (
    item: OutboundEnvelopeItem,
    nextStatus: OutboundEnvelopeStatus
  ) => {
    if (!canEdit) return;
    await onSaveEnvelope(item.id, {
      recipient: item.recipient,
      category: item.category,
      quantity: item.quantity,
      amountPerEnvelope: item.amountPerEnvelope,
      preparer: item.preparer,
      holder: item.holder,
      ceremonyPhase: item.ceremonyPhase,
      status: nextStatus,
      notes: item.notes,
    });
  };

  const draftTotal =
    Math.max(0, Math.floor(Number(quantity) || 0)) * Math.max(0, Number(amountPerEnvelope) || 0);

  return (
    <div className="space-y-6">
      {/* Screen UI */}
      <div className="no-print space-y-6">
        {/* Intro & Actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-[#E6DDD1] rounded-2xl p-5">
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-semibold text-[#2C2623]">
              ซองที่ต้องจ่ายและค่าตอบแทนวันงาน
            </h2>
            <p className="text-xs text-[#6B6058] mt-1 leading-relaxed">
              แยกจากเงินซองรับเข้าจากแขกอย่างชัดเจน · ยอดรวมจะนับเข้าหมวดงบ “ซองและค่าตอบแทน” อัตโนมัติโดยไม่นับซ้ำ
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {envelopes.length > 0 && (
              <button
                type="button"
                onClick={() => setHolderSheetOpen((v) => !v)}
                className={BTN_SECONDARY}
              >
                <UserCheck className="w-4 h-4" aria-hidden="true" />
                {holderSheetOpen ? 'กลับตารางรายการซอง' : 'ใบแจกซองตามผู้ถือซอง'}
              </button>
            )}
            {envelopes.length > 0 && (
              <button type="button" onClick={() => window.print()} className={BTN_SECONDARY}>
                <Printer className="w-4 h-4" aria-hidden="true" />
                พิมพ์ใบแจกซอง
              </button>
            )}
            {canEdit && (
              <button type="button" onClick={openAdd} className={BTN_PRIMARY}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                เพิ่มซองที่ต้องจ่าย
              </button>
            )}
          </div>
        </div>

        {/* Duplicate Warning Banner */}
        {duplicateWarnings.length > 0 && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 px-5 py-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E]"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
              <div className="text-sm space-y-1">
                <p className="font-semibold">
                  พบรายการในงบประมาณหลักที่อาจซ้ำกับซองที่ต้องจ่าย ({duplicateWarnings.length} รายการ)
                </p>
                <ul className="text-xs space-y-0.5 list-disc list-inside text-[#78350F]">
                  {duplicateWarnings.map((w) => (
                    <li key={w.budgetItemId}>
                      <span className="font-medium">{w.budgetTitle}</span> ({formatBaht(w.budgetAmount)}) — {w.reason}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <button
              type="button"
              onClick={onNavigateToBudgetList}
              className="text-xs font-semibold underline underline-offset-2 whitespace-nowrap self-start"
            >
              ตรวจรายการงบหลัก
            </button>
          </div>
        )}

        {/* Top 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
            <p className="text-xs text-[#6B6058]">ยอดซองที่ต้องจ่ายทั้งหมด</p>
            <p className="mt-2 font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
              {formatBaht(summary.totalAmount)}
            </p>
            <p className="mt-1 text-xs text-[#6B6058] tabular-nums">
              รวม {summary.totalEnvelopesCount.toLocaleString('en-US')} ซอง ({envelopes.length} รายการ)
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
            <p className="text-xs text-[#6B6058]">ยังไม่เตรียม</p>
            <p className="mt-2 font-serif text-2xl font-semibold text-[#964B5B] tabular-nums">
              {formatBaht(summary.byStatus.not_prepared.totalAmount)}
            </p>
            <p className="mt-1 text-xs text-[#6B6058] tabular-nums">
              {summary.byStatus.not_prepared.envelopeCount} ซอง ({summary.byStatus.not_prepared.itemCount} รายการ)
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
            <p className="text-xs text-[#6B6058]">เตรียมใส่ซองแล้ว</p>
            <p className="mt-2 font-serif text-2xl font-semibold text-[#B45309] tabular-nums">
              {formatBaht(summary.byStatus.prepared.totalAmount)}
            </p>
            <p className="mt-1 text-xs text-[#6B6058] tabular-nums">
              {summary.byStatus.prepared.envelopeCount} ซอง ({summary.byStatus.prepared.itemCount} รายการ)
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
            <p className="text-xs text-[#6B6058]">ส่งมอบแล้ว</p>
            <p className="mt-2 font-serif text-2xl font-semibold text-[#5F7A61] tabular-nums">
              {formatBaht(summary.byStatus.handed.totalAmount)}
            </p>
            <p className="mt-1 text-xs text-[#6B6058] tabular-nums">
              {summary.byStatus.handed.envelopeCount} ซอง ({summary.byStatus.handed.itemCount} รายการ)
            </p>
          </div>
        </div>

        {/* Holder Distribution Preview Mode */}
        {holderSheetOpen ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#EEF3EE] border border-[#C9DBC9] text-xs text-[#2F4F32]">
              <span>
                มุมมองใบแจกซองแยกตามผู้ถือซองในวันงาน — กดปุ่ม “พิมพ์ใบแจกซอง” เพื่อสั่งพิมพ์แจกให้ทีมผู้ถือซองแต่ละคนได้ทันที
              </span>
              <button
                type="button"
                onClick={() => window.print()}
                className="font-semibold underline whitespace-nowrap"
              >
                พิมพ์เลย
              </button>
            </div>

            {summary.byHolder.map((group) => (
              <div
                key={group.holder}
                className="bg-white border border-[#E6DDD1] rounded-2xl overflow-hidden"
              >
                <div className="px-5 py-4 bg-[#FAF7F2] border-b border-[#EFE9DF] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-base font-semibold text-[#2C2623]">
                      ผู้ถือซอง: {group.holder}
                    </h3>
                    <p className="text-xs text-[#6B6058] tabular-nums">
                      รวม {group.envelopeCount} ซอง · {group.items.length} รายการ
                    </p>
                  </div>
                  <span className="font-serif text-lg font-semibold text-[#964B5B] tabular-nums">
                    {formatBaht(group.totalAmount)}
                  </span>
                </div>
                <div className="divide-y divide-[#EFE9DF]">
                  {group.items.map((item) => (
                    <div
                      key={item.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className="mt-0.5 text-base text-[#6B6058] select-none"
                          aria-hidden="true"
                        >
                          {item.status === 'handed' ? '☑' : '☐'}
                        </span>
                        <div>
                          <p className="font-medium text-[#2C2623]">{item.recipient}</p>
                          <p className="text-xs text-[#6B6058]">
                            {item.category}
                            {item.ceremonyPhase ? ` · ช่วงพิธี: ${item.ceremonyPhase}` : ''}
                            {item.preparer ? ` · ผู้เตรียม: ${item.preparer}` : ''}
                          </p>
                          {item.notes && (
                            <p className="text-xs text-[#8C7F75] mt-0.5">{item.notes}</p>
                          )}
                        </div>
                      </div>
                      <div className="text-right tabular-nums shrink-0 pl-7 sm:pl-0">
                        <p className="font-semibold text-[#2C2623]">
                          {formatBaht(item.totalAmount)}
                        </p>
                        <p className="text-xs text-[#6B6058]">
                          {item.quantity} ซอง × {formatBaht(item.amountPerEnvelope)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>
        ) : (
          <>
            {/* Category Breakdown Summary */}
            {summary.byCategory.length > 0 && (
              <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
                <h3 className="font-serif text-base font-semibold text-[#2C2623] mb-3">
                  สรุปตามหมวดซอง
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {summary.byCategory.map((cat) => (
                    <div
                      key={cat.category}
                      className="px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#E6DDD1] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#2C2623] truncate">{cat.category}</p>
                        <p className="text-xs text-[#6B6058] tabular-nums">
                          {cat.envelopeCount} ซอง ({cat.itemCount} รายการ)
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-[#2C2623] tabular-nums shrink-0">
                        {formatBaht(cat.totalAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Filter Bar */}
            {envelopes.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(['all', 'not_prepared', 'prepared', 'handed'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap min-h-[36px] ${
                        statusFilter === st
                          ? 'bg-[#2C2623] text-white'
                          : 'bg-white border border-[#E6DDD1] text-[#5C534C]'
                      }`}
                    >
                      {st === 'all' ? `ทุกสถานะ (${envelopes.length})` : STATUS_LABEL[st]}
                    </button>
                  ))}
                </div>
                {allCategories.length > 1 && (
                  <select
                    aria-label="กรองตามหมวดซอง"
                    value={catFilter}
                    onChange={(e) => setCatFilter(e.target.value)}
                    className="rounded-xl border border-[#DDD3C5] bg-white px-3 py-2 text-xs text-[#2C2623] min-h-[36px]"
                  >
                    <option value="all">ทุกหมวดซอง</option>
                    {allCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {/* Main List */}
            {filtered.length === 0 ? (
              <EmptyState
                title={
                  envelopes.length === 0
                    ? 'ยังไม่มีรายการซองที่ต้องจ่าย'
                    : 'ไม่พบรายการซองตามตัวกรองที่เลือก'
                }
                description="บันทึกรายการซองพระ ซองเถ้าแก่ ซองกั้นประตู ซองพิธีกร ทีมงาน และผู้ถือซองแต่ละจุด เพื่อให้วันงานแจกจ่ายครบไม่ตกหล่น"
                actionLabel={canEdit && envelopes.length === 0 ? 'เพิ่มซองที่ต้องจ่ายรายการแรก' : undefined}
                onAction={canEdit && envelopes.length === 0 ? openAdd : undefined}
              />
            ) : (
              <div className="bg-white border border-[#E6DDD1] rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#EFE9DF] bg-[#FAF7F2] text-xs font-medium text-[#6B6058]">
                        <th className="py-3.5 px-4">ผู้รับ / หมวด</th>
                        <th className="py-3.5 px-4 text-right">จำนวน × ต่อซอง</th>
                        <th className="py-3.5 px-4 text-right">ยอดรวม</th>
                        <th className="py-3.5 px-4">ผู้เตรียม / ผู้ถือซอง</th>
                        <th className="py-3.5 px-4">ช่วงพิธี</th>
                        <th className="py-3.5 px-4">สถานะ</th>
                        {canEdit && <th className="py-3.5 px-4 text-right">จัดการ</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE9DF] text-sm">
                      {filtered.map((item) => {
                        const rowTotal = getOutboundEnvelopeTotal(item);
                        return (
                          <tr key={item.id} className="hover:bg-[#FAF7F2]/60">
                            <td className="py-3.5 px-4">
                              <p className="font-medium text-[#2C2623]">{item.recipient}</p>
                              <p className="text-xs text-[#6B6058] mt-0.5">{item.category}</p>
                              {item.notes && (
                                <p className="text-xs text-[#8C7F75] mt-0.5">{item.notes}</p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right tabular-nums text-xs text-[#5C534C] whitespace-nowrap">
                              {item.quantity} ซอง × {formatBaht(item.amountPerEnvelope)}
                            </td>
                            <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-[#2C2623] whitespace-nowrap">
                              {formatBaht(rowTotal)}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#5C534C]">
                              <div>เตรียม: {item.preparer || '-'}</div>
                              <div className="text-[#964B5B] font-medium">
                                ถือซอง: {item.holder || 'ยังไม่ระบุ'}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#5C534C]">
                              {item.ceremonyPhase || '-'}
                            </td>
                            <td className="py-3.5 px-4">
                              {canEdit ? (
                                <select
                                  aria-label={`สถานะซอง ${item.recipient}`}
                                  value={item.status}
                                  onChange={(e) =>
                                    handleQuickStatusChange(
                                      item,
                                      e.target.value as OutboundEnvelopeStatus
                                    )
                                  }
                                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[36px] ${STATUS_STYLE[item.status]}`}
                                >
                                  <option value="not_prepared">ยังไม่เตรียม</option>
                                  <option value="prepared">เตรียมแล้ว</option>
                                  <option value="handed">ส่งมอบแล้ว</option>
                                </select>
                              ) : (
                                <span
                                  className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-medium ${STATUS_STYLE[item.status]}`}
                                >
                                  {STATUS_LABEL[item.status]}
                                </span>
                              )}
                            </td>
                            {canEdit && (
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => openEdit(item)}
                                  aria-label={`แก้ไขซอง ${item.recipient}`}
                                  className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3] hover:text-[#2C2623]"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteEnvelope(item.id)}
                                  aria-label={`ลบซอง ${item.recipient}`}
                                  className="p-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2]"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Printable Holder Checklist (Print Only) */}
      <div className="hidden print-only space-y-5">
        <div className="border-b-2 border-[#2C2623] pb-3">
          <h1 className="font-serif text-xl font-bold">
            ใบเช็กลิสต์แจกซองวันงาน (แยกตามผู้ถือซอง) — {wedding.coupleNames}
          </h1>
          <p className="text-xs mt-1">
            วันงาน: {wedding.weddingDateTBD ? 'ยังไม่กำหนดวัน' : formatThaiDate(wedding.weddingDate, true)} ·
            สถานที่: {wedding.venueName || '-'} · รวมทั้งหมด {summary.totalEnvelopesCount} ซอง ({formatBaht(summary.totalAmount)})
          </p>
        </div>

        {summary.byHolder.map((group) => (
          <div key={group.holder} className="print-break-inside-avoid space-y-2">
            <div className="flex items-center justify-between bg-gray-100 px-3 py-2 border border-gray-300">
              <strong className="text-sm">ผู้ถือซอง: {group.holder}</strong>
              <span className="text-xs tabular-nums">
                รวม {group.envelopeCount} ซอง · {formatBaht(group.totalAmount)}
              </span>
            </div>
            <table className="w-full text-xs border-collapse border border-gray-300">
              <thead>
                <tr className="bg-gray-50">
                  <th className="border border-gray-300 p-2 w-10 text-center">เช็ก</th>
                  <th className="border border-gray-300 p-2 text-left">ผู้รับ / หมวด</th>
                  <th className="border border-gray-300 p-2 text-left">ช่วงพิธีที่ต้องมอบ</th>
                  <th className="border border-gray-300 p-2 text-right">จำนวน × ต่อซอง</th>
                  <th className="border border-gray-300 p-2 text-right">ยอดรวม</th>
                  <th className="border border-gray-300 p-2 text-left">หมายเหตุ</th>
                </tr>
              </thead>
              <tbody>
                {group.items.map((item) => (
                  <tr key={item.id}>
                    <td className="border border-gray-300 p-2 text-center text-sm">
                      {item.status === 'handed' ? '☑' : '☐'}
                    </td>
                    <td className="border border-gray-300 p-2">
                      <div className="font-medium">{item.recipient}</div>
                      <div className="text-[11px] text-gray-600">{item.category}</div>
                    </td>
                    <td className="border border-gray-300 p-2">{item.ceremonyPhase || '-'}</td>
                    <td className="border border-gray-300 p-2 text-right tabular-nums">
                      {item.quantity} × {formatBaht(item.amountPerEnvelope)}
                    </td>
                    <td className="border border-gray-300 p-2 text-right font-semibold tabular-nums">
                      {formatBaht(item.totalAmount)}
                    </td>
                    <td className="border border-gray-300 p-2">{item.notes || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {/* Add/Edit Envelope Modal */}
      <ModalDialog
        open={modalOpen}
        title={editing ? 'แก้ไขรายการซองที่ต้องจ่าย' : 'เพิ่มรายการซองที่ต้องจ่าย'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="env-recipient" className={LABEL_CLASS}>
                ผู้รับหรือกลุ่มผู้รับ <span className="text-[#964B5B]">*</span>
              </label>
              <input
                id="env-recipient"
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="เช่น พระสงฆ์ 9 รูป / ประตูเงินประตูทอง 10 ด่าน"
                maxLength={160}
                required
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="env-cat" className={LABEL_CLASS}>หมวดซอง</label>
              <select
                id="env-cat"
                value={categorySelect}
                onChange={(e) => setCategorySelect(e.target.value)}
                className={INPUT_CLASS}
              >
                {OUTBOUND_ENVELOPE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {categorySelect === 'ซองอื่น ๆ' && (
              <div className="sm:col-span-2">
                <label htmlFor="env-custom-cat" className={LABEL_CLASS}>
                  ระบุชื่อหมวดเอง (ไม่บังคับ)
                </label>
                <input
                  id="env-custom-cat"
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="เช่น ซองพนักงานโรงแรม / ซองคนขับรถ"
                  maxLength={120}
                  className={INPUT_CLASS}
                />
              </div>
            )}

            <div>
              <label htmlFor="env-qty" className={LABEL_CLASS}>จำนวนซอง</label>
              <input
                id="env-qty"
                type="number"
                min={1}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="env-amt" className={LABEL_CLASS}>จำนวนเงินต่อซอง (บาท)</label>
              <input
                id="env-amt"
                type="number"
                min={0}
                value={amountPerEnvelope}
                onChange={(e) => setAmountPerEnvelope(e.target.value)}
                required
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          {/* Live Total Strip */}
          <div className="px-4 py-3 rounded-xl bg-[#F5EFE6] border border-[#E6DDD1] flex items-center justify-between text-sm">
            <span className="inline-flex items-center gap-2 text-[#5C534C]">
              <Mail className="w-4 h-4 text-[#964B5B]" aria-hidden="true" />
              ยอดรวมรายการนี้
            </span>
            <span className="font-serif text-lg font-semibold text-[#2C2623] tabular-nums">
              {formatBaht(draftTotal)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="env-preparer" className={LABEL_CLASS}>ผู้รับผิดชอบเตรียมซอง</label>
              <input
                id="env-preparer"
                type="text"
                value={preparer}
                onChange={(e) => setPreparer(e.target.value)}
                placeholder="เช่น คู่บ่าวสาว / คุณแม่"
                maxLength={120}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="env-holder" className={LABEL_CLASS}>ผู้ถือซองในวันงาน</label>
              <input
                id="env-holder"
                type="text"
                list="env-helper-holders"
                value={holder}
                onChange={(e) => setHolder(e.target.value)}
                placeholder={
                  helpers.length > 0
                    ? 'เลือกจากทีมผู้ช่วยงาน หรือพิมพ์ชื่อเอง'
                    : 'เช่น เพื่อนสนิทฝ่ายที่ 1 / พี่สาว'
                }
                maxLength={120}
                className={INPUT_CLASS}
              />
              <datalist id="env-helper-holders">
                {Array.from(new Set(helpers.map((h) => h.name.trim()).filter(Boolean))).map(
                  (name) => (
                    <option key={name} value={name} />
                  )
                )}
              </datalist>
            </div>

            <div>
              <label htmlFor="env-phase" className={LABEL_CLASS}>ช่วงพิธีที่ต้องส่งมอบ</label>
              <input
                id="env-phase"
                type="text"
                list="env-ceremony-phases"
                value={ceremonyPhase}
                onChange={(e) => setCeremonyPhase(e.target.value)}
                placeholder="เลือกหรือพิมพ์ช่วงพิธี เช่น แห่ขันหมาก / พิธีสงฆ์"
                maxLength={160}
                className={INPUT_CLASS}
              />
              <datalist id="env-ceremony-phases">
                {ceremonyOptions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="env-status" className={LABEL_CLASS}>สถานะ</label>
              <select
                id="env-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as OutboundEnvelopeStatus)}
                className={INPUT_CLASS}
              >
                <option value="not_prepared">ยังไม่เตรียม</option>
                <option value="prepared">เตรียมแล้ว</option>
                <option value="handed">ส่งมอบแล้ว</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="env-notes" className={LABEL_CLASS}>หมายเหตุ</label>
            <textarea
              id="env-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="เช่น ใช้ธนบัตรใหม่ 100 บาท / เตรียมซองชมพู"
              maxLength={1000}
              className={INPUT_CLASS}
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            {editing ? (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteEnvelope(editing.id);
                  setModalOpen(false);
                }}
                className={BTN_GHOST_DANGER}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                ลบรายการ
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className={BTN_SECONDARY}>
                ยกเลิก
              </button>
              <button type="submit" disabled={saving} className={BTN_PRIMARY}>
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                {saving ? 'กำลังบันทึก...' : 'บันทึก'}
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
