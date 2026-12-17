import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Gift,
  MailCheck,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  BudgetItem,
  GiftCountBasis,
  GiftTrackerItem,
  GiftTrackerKind,
  GuestItem,
} from '../../types/wedding';
import {
  computeGiftTrackerMetrics,
  findDuplicateGiftBudgetItem,
  GIFT_COUNT_BASIS_LABELS,
} from '../../utils/weddingUpgradesV3';
import { formatBaht, formatThaiDate } from '../../utils/thaiFormat';
import {
  BTN_GHOST_DANGER,
  BTN_PRIMARY,
  BTN_SECONDARY,
  EmptyState,
  InlineAlert,
  INPUT_CLASS,
  LABEL_CLASS,
  ModalDialog,
  PageHeader,
} from '../ui/CommonUI';

interface GiftsCardsViewProps {
  items: GiftTrackerItem[];
  guests: GuestItem[];
  budgetItems: BudgetItem[];
  canEdit: boolean;
  onSaveItem: (
    itemId: string | null,
    data: Omit<GiftTrackerItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onUpdateGuestInvitationStatus: (
    guest: GuestItem,
    nextStatus: GuestItem['invitationStatus']
  ) => Promise<void>;
  onSyncToBudget: (
    item: GiftTrackerItem,
    existingBudgetId: string | null,
    totalCost: number
  ) => Promise<void>;
}

const KIND_LABELS: Record<GiftTrackerKind, string> = {
  invitation_card: 'การ์ดเชิญ',
  favor: 'ของชำร่วย',
  souvenir: 'ของที่ระลึกอื่น ๆ',
};

const INVITE_STATUS_LABELS: Record<GuestItem['invitationStatus'], string> = {
  not_sent: 'ยังไม่ส่ง',
  sent: 'ส่งแล้ว',
  delivered: 'รับการ์ดแล้ว',
};

const EMPTY_FORM: Omit<GiftTrackerItem, 'id' | 'createdAt' | 'updatedAt'> = {
  kind: 'invitation_card',
  name: '',
  vendorName: '',
  orderDate: '',
  expectedReceiveDate: '',
  orderedQty: 0,
  unitPrice: 0,
  receivedQty: 0,
  distributedQty: 0,
  countBasis: 'families',
  budgetSyncedId: '',
  notes: '',
};

export function GiftsCardsView({
  items,
  guests,
  budgetItems,
  canEdit,
  onSaveItem,
  onDeleteItem,
  onUpdateGuestInvitationStatus,
  onSyncToBudget,
}: GiftsCardsViewProps) {
  const [activeTab, setActiveTab] = useState<'tracker' | 'guest-cards'>('tracker');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null
  );

  // Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Budget Sync Confirm Modal
  const [syncTarget, setSyncTarget] = useState<{
    item: GiftTrackerItem;
    totalCost: number;
    duplicate: BudgetItem | null;
  } | null>(null);
  const [syncingBudget, setSyncingBudget] = useState(false);

  // Guest Card Delivery Filters
  const [guestSearch, setGuestSearch] = useState('');
  const [inviteStatusFilter, setInviteStatusFilter] = useState<
    'all' | GuestItem['invitationStatus']
  >('all');

  const cardStats = useMemo(() => {
    let notSent = 0;
    let sent = 0;
    let delivered = 0;
    for (const g of guests) {
      if (g.invitationStatus === 'delivered') delivered += 1;
      else if (g.invitationStatus === 'sent') sent += 1;
      else notSent += 1;
    }
    return { total: guests.length, notSent, sent, delivered };
  }, [guests]);

  const filteredGuests = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    return guests
      .filter((g) => {
        if (inviteStatusFilter !== 'all' && g.invitationStatus !== inviteStatusFilter) return false;
        if (q) {
          const hay = `${g.name} ${g.nickname} ${g.familyName} ${g.group} ${g.side}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'th'));
  }, [guests, guestSearch, inviteStatusFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (item: GiftTrackerItem) => {
    setEditingId(item.id);
    setForm({
      kind: item.kind,
      name: item.name,
      vendorName: item.vendorName,
      orderDate: item.orderDate,
      expectedReceiveDate: item.expectedReceiveDate,
      orderedQty: item.orderedQty,
      unitPrice: item.unitPrice,
      receivedQty: item.receivedQty,
      distributedQty: item.distributedQty,
      countBasis: item.countBasis,
      budgetSyncedId: item.budgetSyncedId || '',
      notes: item.notes,
    });
    setModalOpen(true);
  };

  const handleKindChange = (kind: GiftTrackerKind) => {
    setForm((prev) => ({
      ...prev,
      kind,
      countBasis:
        kind === 'invitation_card'
          ? 'families'
          : kind === 'favor'
          ? 'heads_attending'
          : prev.countBasis,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveItem(editingId, {
        ...form,
        name: form.name.trim().slice(0, 160),
        vendorName: form.vendorName.trim().slice(0, 120),
        orderedQty: Math.max(0, Math.round(Number(form.orderedQty) || 0)),
        unitPrice: Math.max(0, Number(form.unitPrice) || 0),
        receivedQty: Math.max(0, Math.round(Number(form.receivedQty) || 0)),
        distributedQty: Math.max(0, Math.round(Number(form.distributedQty) || 0)),
        notes: form.notes.trim().slice(0, 500),
      });
      setModalOpen(false);
      setFeedback({
        tone: 'success',
        text: editingId ? 'อัปเดตรายการการ์ด/ของชำร่วยแล้ว' : 'เพิ่มรายการการ์ด/ของชำร่วยแล้ว',
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleOpenSyncBudget = (item: GiftTrackerItem, totalCost: number) => {
    const duplicate = findDuplicateGiftBudgetItem(item, budgetItems);
    setSyncTarget({ item, totalCost, duplicate });
  };

  const handleConfirmSyncBudget = async (mode: 'update_existing' | 'create_new') => {
    if (!syncTarget) return;
    if (syncTarget.totalCost > 1_000_000_000) {
      setSyncTarget(null);
      setFeedback({ tone: 'error', text: 'ยอดรวมเกินวงเงิน 1,000,000,000 บาทต่อรายการ กรุณาตรวจจำนวนและราคาต่อชิ้น' });
      return;
    }
    setSyncingBudget(true);
    setFeedback(null);
    try {
      const targetBudgetId =
        mode === 'update_existing' && syncTarget.duplicate ? syncTarget.duplicate.id : null;
      await onSyncToBudget(syncTarget.item, targetBudgetId, syncTarget.totalCost);
      setFeedback({
        tone: 'success',
        text:
          targetBudgetId
            ? `อัปเดตยอด "${syncTarget.item.name}" ในรายการงบประมาณเดิมเรียบร้อยแล้ว (ไม่นับซ้ำ)`
            : `เพิ่ม "${syncTarget.item.name}" เข้าในหน้างบประมาณเรียบร้อยแล้ว`,
      });
      setSyncTarget(null);
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถส่งเข้างบประมาณได้',
      });
    } finally {
      setSyncingBudget(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="การ์ดและของชำร่วย"
        subtitle="ติดตามยอดสั่งซื้อ รับของ แจกแล้ว คงเหลือ เทียบกับจำนวนแขกจริง และเช็กสถานะการส่งการ์ดให้แขกแต่ละคน"
        action={
          canEdit && activeTab === 'tracker' ? (
            <button
              type="button"
              onClick={openCreate}
              className={BTN_PRIMARY}
              data-testid="add-gift-tracker-btn"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              เพิ่มรายการ
            </button>
          ) : undefined
        }
      />

      {feedback && (
        <InlineAlert
          tone={feedback.tone}
          message={feedback.text}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('tracker')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium min-h-[44px] transition-colors ${
            activeTab === 'tracker'
              ? 'bg-[#964B5B] text-white border-[#964B5B]'
              : 'bg-white text-[#2C2623] border-[#DDD3C5] hover:bg-[#F3EDE3]'
          }`}
        >
          <Gift className="w-4 h-4" aria-hidden="true" />
          สั่งซื้อและสต็อก ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('guest-cards')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium min-h-[44px] transition-colors ${
            activeTab === 'guest-cards'
              ? 'bg-[#964B5B] text-white border-[#964B5B]'
              : 'bg-white text-[#2C2623] border-[#DDD3C5] hover:bg-[#F3EDE3]'
          }`}
          data-testid="guest-card-checklist-tab"
        >
          <MailCheck className="w-4 h-4" aria-hidden="true" />
          เช็กลิสต์ส่งการ์ดแขก ({cardStats.sent + cardStats.delivered}/{cardStats.total})
        </button>
      </div>

      {/* TAB 1: Stock & Ordering */}
      {activeTab === 'tracker' && (
        <>
          {items.length === 0 ? (
            <EmptyState
              title="ยังไม่มีรายการการ์ดหรือของชำร่วย"
              description="เพิ่มรายการการ์ดเชิญ ของชำร่วย หรือของรับไหว้ เพื่อคำนวณยอดสั่งซื้อเทียบกับจำนวนแขกจริงและเตือนเมื่อสั่งไม่พอ"
              actionLabel={canEdit ? 'เพิ่มรายการแรก' : undefined}
              onAction={canEdit ? openCreate : undefined}
            />
          ) : (
            <div className="space-y-4">
              {items.map((item) => {
                const m = computeGiftTrackerMetrics(item, guests);
                const linkedBudget = findDuplicateGiftBudgetItem(item, budgetItems);
                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-[#E6DDD1] p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-[#FAF7F2] border border-[#E6DDD1] text-[#964B5B]">
                            {KIND_LABELS[item.kind]}
                          </span>
                          {m.isShortfall && (
                            <span
                              data-testid={`gift-shortfall-${item.id}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]"
                            >
                              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                              สั่งน้อยกว่าที่ต้องใช้ {m.shortfallQty} ชิ้น
                            </span>
                          )}
                          {linkedBudget && (
                            <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-lg bg-[#EEF3EE] text-[#2F4F32] border border-[#C9DBC9]">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              เชื่อมงบประมาณแล้ว
                            </span>
                          )}
                        </div>
                        <h3 className="font-serif text-lg font-semibold text-[#2C2623]">
                          {item.name}
                        </h3>
                        <p className="text-xs text-[#6B6058]">
                          {item.vendorName ? `ร้าน: ${item.vendorName} · ` : ''}
                          {item.orderDate ? `สั่งเมื่อ ${formatThaiDate(item.orderDate)} · ` : ''}
                          {item.expectedReceiveDate
                            ? `กำหนดรับ ${formatThaiDate(item.expectedReceiveDate)}`
                            : 'ยังไม่กำหนดวันรับ'}
                        </p>
                      </div>

                      {canEdit && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenSyncBudget(item, m.totalCost)}
                            className={BTN_SECONDARY}
                            data-testid={`sync-gift-budget-${item.id}`}
                          >
                            <Wallet className="w-4 h-4 text-[#964B5B]" aria-hidden="true" />
                            ส่งเข้างบประมาณ
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className={BTN_SECONDARY}
                            aria-label={`แก้ไข ${item.name}`}
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteItem(item.id)}
                            className={BTN_GHOST_DANGER}
                            aria-label={`ลบ ${item.name}`}
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Metrics Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                      <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE6DC] p-3">
                        <p className="text-xs text-[#6B6058]">ต้องใช้โดยประมาณ</p>
                        <p className="text-lg font-semibold text-[#2C2623]">{m.estimatedNeeded}</p>
                      </div>
                      <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE6DC] p-3">
                        <p className="text-xs text-[#6B6058]">สั่งซื้อแล้ว</p>
                        <p className="text-lg font-semibold text-[#2C2623]">{item.orderedQty}</p>
                      </div>
                      <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE6DC] p-3">
                        <p className="text-xs text-[#6B6058]">รับของแล้ว</p>
                        <p className="text-lg font-semibold text-[#2F4F32]">{item.receivedQty}</p>
                      </div>
                      <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE6DC] p-3">
                        <p className="text-xs text-[#6B6058]">แจกแล้ว</p>
                        <p className="text-lg font-semibold text-[#964B5B]">{item.distributedQty}</p>
                      </div>
                      <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE6DC] p-3">
                        <p className="text-xs text-[#6B6058]">คงเหลือในมือ</p>
                        <p className="text-lg font-semibold text-[#2C2623]">{m.remainingQty}</p>
                      </div>
                      <div className="rounded-xl bg-[#FAF7F2] border border-[#EDE6DC] p-3">
                        <p className="text-xs text-[#6B6058]">ราคารวม</p>
                        <p className="text-lg font-semibold text-[#2C2623]">
                          {formatBaht(m.totalCost)}
                        </p>
                      </div>
                    </div>

                    <div className="text-xs text-[#6B6058] flex flex-wrap justify-between gap-2">
                      <span>เกณฑ์คำนวณ: {GIFT_COUNT_BASIS_LABELS[item.countBasis]}</span>
                      {item.unitPrice > 0 && <span>ราคาต่อชิ้น: {formatBaht(item.unitPrice)}</span>}
                    </div>
                    {item.notes && (
                      <p className="text-xs text-[#5C514B] bg-[#FAF7F2] rounded-xl px-3 py-2 border border-[#EDE6DC]">
                        หมายเหตุ: {item.notes}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 2: Guest Card Delivery Checklist (shared directly with guests collection) */}
      {activeTab === 'guest-cards' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white rounded-2xl border border-[#E6DDD1] p-4">
              <p className="text-xs text-[#6B6058]">ยังไม่ส่งการ์ด</p>
              <p className="mt-1 text-2xl font-semibold text-[#92400E]">{cardStats.notSent}</p>
            </div>
            <div className="bg-white rounded-2xl border border-[#E6DDD1] p-4">
              <p className="text-xs text-[#6B6058]">ส่งแล้ว</p>
              <p className="mt-1 text-2xl font-semibold text-[#964B5B]">{cardStats.sent}</p>
            </div>
            <div className="bg-white rounded-2xl border border-[#E6DDD1] p-4">
              <p className="text-xs text-[#6B6058]">รับการ์ดแล้ว</p>
              <p className="mt-1 text-2xl font-semibold text-[#2F4F32]">{cardStats.delivered}</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E6DDD1] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#9E9287] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={guestSearch}
                onChange={(e) => setGuestSearch(e.target.value)}
                placeholder="ค้นหาชื่อแขก ชื่อเล่น หรือครอบครัว..."
                className={`${INPUT_CLASS} pl-9`}
              />
            </div>
            <select
              value={inviteStatusFilter}
              onChange={(e) =>
                setInviteStatusFilter(e.target.value as 'all' | GuestItem['invitationStatus'])
              }
              className={INPUT_CLASS}
            >
              <option value="all">ทุกสถานะการส่งการ์ด</option>
              <option value="not_sent">ยังไม่ส่ง ({cardStats.notSent})</option>
              <option value="sent">ส่งแล้ว ({cardStats.sent})</option>
              <option value="delivered">รับการ์ดแล้ว ({cardStats.delivered})</option>
            </select>
          </div>

          {filteredGuests.length === 0 ? (
            <EmptyState
              title="ไม่พบรายชื่อแขก"
              description="ข้อมูลนี้เชื่อมตรงกับหน้ารายชื่อแขก (ไม่ซ้ำซ้อน) เพิ่มรายชื่อแขกในหน้าแขกเพื่อเริ่มเช็กการส่งการ์ด"
            />
          ) : (
            <div className="bg-white rounded-2xl border border-[#E6DDD1] divide-y divide-[#EDE6DC]">
              {filteredGuests.map((guest) => (
                <div
                  key={guest.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#2C2623]">
                      {guest.name}
                      {guest.nickname ? ` (${guest.nickname})` : ''}
                    </p>
                    <p className="text-xs text-[#6B6058]">
                      {[guest.familyName && `ครอบครัว ${guest.familyName}`, guest.group, guest.side]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {(['not_sent', 'sent', 'delivered'] as GuestItem['invitationStatus'][]).map(
                      (st) => {
                        const active = guest.invitationStatus === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={!canEdit}
                            onClick={() => onUpdateGuestInvitationStatus(guest, st)}
                            className={`px-3 py-2 rounded-xl border text-xs font-medium min-h-[44px] transition-colors disabled:opacity-60 ${
                              active
                                ? st === 'delivered'
                                  ? 'bg-[#2F4F32] text-white border-[#2F4F32]'
                                  : st === 'sent'
                                  ? 'bg-[#964B5B] text-white border-[#964B5B]'
                                  : 'bg-[#5C514B] text-white border-[#5C514B]'
                                : 'bg-white text-[#5C514B] border-[#DDD3C5] hover:bg-[#F3EDE3]'
                            }`}
                          >
                            {INVITE_STATUS_LABELS[st]}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add/Edit Gift Tracker Modal */}
      <ModalDialog
        open={modalOpen}
        title={editingId ? 'แก้ไขรายการการ์ด/ของชำร่วย' : 'เพิ่มรายการการ์ด/ของชำร่วย'}
        onClose={() => !saving && setModalOpen(false)}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {feedback?.tone === 'error' && <InlineAlert tone="error" message={feedback.text} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="gt-kind" className={LABEL_CLASS}>
                ประเภท
              </label>
              <select
                id="gt-kind"
                value={form.kind}
                onChange={(e) => handleKindChange(e.target.value as GiftTrackerKind)}
                className={INPUT_CLASS}
              >
                <option value="invitation_card">การ์ดเชิญ</option>
                <option value="favor">ของชำร่วย</option>
                <option value="souvenir">ของที่ระลึกอื่น ๆ</option>
              </select>
            </div>
            <div>
              <label htmlFor="gt-basis" className={LABEL_CLASS}>
                เกณฑ์คำนวณยอดที่ต้องใช้จากรายชื่อแขก
              </label>
              <select
                id="gt-basis"
                value={form.countBasis}
                onChange={(e) =>
                  setForm((f) => ({ ...f, countBasis: e.target.value as GiftCountBasis }))
                }
                className={INPUT_CLASS}
              >
                {(Object.keys(GIFT_COUNT_BASIS_LABELS) as GiftCountBasis[]).map((k) => (
                  <option key={k} value={k}>
                    {GIFT_COUNT_BASIS_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="gt-name" className={LABEL_CLASS}>
                ชื่อรายการ *
              </label>
              <input
                id="gt-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="เช่น การ์ดพิมพ์ทอง 5x7, น้ำผึ้งชำร่วย, ของรับไหว้ผู้ใหญ่"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="gt-vendor" className={LABEL_CLASS}>
                ชื่อร้าน / ผู้ผลิต
              </label>
              <input
                id="gt-vendor"
                type="text"
                value={form.vendorName}
                onChange={(e) => setForm((f) => ({ ...f, vendorName: e.target.value }))}
                placeholder="ชื่อโรงพิมพ์หรือร้านค้า"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="gt-order-date" className={LABEL_CLASS}>
                วันที่สั่งซื้อ
              </label>
              <input
                id="gt-order-date"
                type="date"
                value={form.orderDate}
                onChange={(e) => setForm((f) => ({ ...f, orderDate: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="gt-receive-date" className={LABEL_CLASS}>
                วันที่คาดว่าจะได้รับของ
              </label>
              <input
                id="gt-receive-date"
                type="date"
                value={form.expectedReceiveDate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, expectedReceiveDate: e.target.value }))
                }
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="gt-ordered" className={LABEL_CLASS}>
                สั่งซื้อ (ชิ้น)
              </label>
              <input
                id="gt-ordered"
                type="number"
                max={100000}
                min={0}
                value={form.orderedQty}
                onChange={(e) =>
                  setForm((f) => ({ ...f, orderedQty: Math.max(0, Number(e.target.value) || 0) }))
                }
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="gt-price" className={LABEL_CLASS}>
                ราคา/ชิ้น (บาท)
              </label>
              <input
                id="gt-price"
                type="number"
                max={10000000}
                min={0}
                step="any"
                value={form.unitPrice}
                onChange={(e) =>
                  setForm((f) => ({ ...f, unitPrice: Math.max(0, Number(e.target.value) || 0) }))
                }
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="gt-received" className={LABEL_CLASS}>
                รับแล้ว (ชิ้น)
              </label>
              <input
                id="gt-received"
                type="number"
                max={100000}
                min={0}
                value={form.receivedQty}
                onChange={(e) =>
                  setForm((f) => ({ ...f, receivedQty: Math.max(0, Number(e.target.value) || 0) }))
                }
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="gt-dist" className={LABEL_CLASS}>
                แจกแล้ว (ชิ้น)
              </label>
              <input
                id="gt-dist"
                type="number"
                max={100000}
                min={0}
                value={form.distributedQty}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    distributedQty: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="gt-notes" className={LABEL_CLASS}>
              หมายเหตุ
            </label>
            <textarea
              id="gt-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="เช่น เผื่อเสีย 10%, นัดรับที่ร้านสาขาสยาม"
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className={BTN_SECONDARY}
            >
              ยกเลิก
            </button>
            <button type="submit" disabled={saving} className={BTN_PRIMARY}>
              {saving ? 'กำลังบันทึก...' : 'บันทึก'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Confirm Sync to Budget Modal */}
      <ModalDialog
        open={Boolean(syncTarget)}
        title="ส่งยอดเข้าหน้างบประมาณ"
        onClose={() => !syncingBudget && setSyncTarget(null)}
      >
        {syncTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-[#2C2623]">
              รายการ: <strong>{syncTarget.item.name}</strong> ({syncTarget.item.orderedQty} ชิ้น ×{' '}
              {formatBaht(syncTarget.item.unitPrice)} ={' '}
              <strong className="text-[#964B5B]">{formatBaht(syncTarget.totalCost)}</strong>)
            </p>

            {syncTarget.duplicate ? (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-[#92400E] space-y-1.5">
                <p className="font-semibold">พบรายการใกล้เคียงในงบประมาณอยู่แล้ว (ป้องกันการนับซ้ำ)</p>
                <p className="text-xs">
                  รายการเดิม: "{syncTarget.duplicate.title}" หมวด "{syncTarget.duplicate.category}"
                  (ราคาจริงปัจจุบัน {formatBaht(syncTarget.duplicate.actualAmount)})
                </p>
                <p className="text-xs">
                  แนะนำให้อัปเดตยอดลงในรายการเดิมแทนการสร้างใหม่ เพื่อไม่ให้งบรวมถูกนับซ้ำ
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#6B6058]">
                จะสร้างรายการใหม่ในหมวด "
                {syncTarget.item.kind === 'invitation_card' ? 'การ์ด' : 'ของชำร่วย'}"
                ในหน้างบประมาณเมื่อคุณกดยืนยัน
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={syncingBudget}
                onClick={() => setSyncTarget(null)}
                className={BTN_SECONDARY}
              >
                ยกเลิก
              </button>
              {syncTarget.duplicate ? (
                <>
                  <button
                    type="button"
                    disabled={syncingBudget}
                    onClick={() => handleConfirmSyncBudget('create_new')}
                    className={BTN_SECONDARY}
                  >
                    สร้างเป็นรายการใหม่แยก
                  </button>
                  <button
                    type="button"
                    disabled={syncingBudget}
                    onClick={() => handleConfirmSyncBudget('update_existing')}
                    className={BTN_PRIMARY}
                  >
                    อัปเดตยอดรายการเดิม
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={syncingBudget}
                  onClick={() => handleConfirmSyncBudget('create_new')}
                  className={BTN_PRIMARY}
                >
                  {syncingBudget ? 'กำลังส่งเข้างบ...' : 'ยืนยันส่งเข้างบประมาณ'}
                </button>
              )}
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
