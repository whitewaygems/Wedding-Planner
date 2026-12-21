import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  ExternalLink,
  ListChecks,
  MapPin,
  Minus,
  Pencil,
  Phone,
  Plus,
  PlusCircle,
  Printer,
  Trash2,
  Utensils,
  Wallet,
} from 'lucide-react';
import {
  BudgetItem,
  FIELD_LIMITS,
  GuestItem,
  VENUE_INCLUSION_CATEGORIES,
  VenueComparisonItem,
  VenueComparisonStatus,
  VenueExtraFee,
  VenueInclusionCategory,
  VenueInclusionEntry,
  VenueInclusionStatus,
  WeddingDoc,
} from '../../types/wedding';
import {
  buildVenueComparisonCsv,
  calculateVenueEconomics,
  compareVenues,
  createStandardVenueInclusions,
  FOOD_STYLE_PRESETS,
  TIME_SLOT_PRESETS,
  VENUE_STATUS_LABELS,
} from '../../utils/venueComparison';
import { formatBaht, generateSecureId, sanitizeUrl } from '../../utils/thaiFormat';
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

type VenueDraft = Omit<VenueComparisonItem, 'id' | 'createdAt' | 'updatedAt'>;

const QUICK_EXTRA_FEE_PRESETS = [
  'ค่านำเข้าตกแต่งภายนอก',
  'ค่านำเข้าวงดนตรี/เครื่องเสียง',
  'ค่าเปิดขวด/นำเข้าเครื่องดื่ม',
  'ค่านำเข้าซุ้มอาหาร/อาหารภายนอก',
  'ค่าเช่าสถานที่เพิ่มเติม',
];

const STATUS_BADGE_STYLES: Record<VenueComparisonStatus, string> = {
  considering: 'text-[#6B6058]',
  visited: 'text-[#1D4ED8]',
  shortlisted: 'text-[#92400E]',
  selected: 'text-[#2F4F32] font-semibold',
  rejected: 'text-[#991B1B]',
};

function createEmptyVenueDraft(defaultGuestCount: number, withStandardInclusions: boolean): VenueDraft {
  return {
    name: '',
    packageName: '',
    location: '',
    status: 'considering',
    contactName: '',
    phone: '',
    websiteUrl: '',
    maxCapacity: 0,
    parkingSpaces: '',
    timeSlotLabel: 'พิธีเช้า + เลี้ยงเที่ยง',
    setupTime: '',
    eventStartTime: '',
    eventEndTime: '',
    includedHours: 0,
    overtimeRatePerHour: 0,
    estimatedOvertimeHours: 0,
    foodStyle: 'โต๊ะจีน',
    foodSummary: '',
    basePrice: 0,
    priceIsPlusPlus: false,
    serviceChargePct: 10,
    vatPct: 7,
    includedGuests: defaultGuestCount > 0 ? defaultGuestCount : 0,
    extraGuestPrice: 0,
    depositAmount: 0,
    inclusions: withStandardInclusions ? createStandardVenueInclusions() : [],
    extraFees: [],
    pros: '',
    cons: '',
    notes: '',
    budgetSyncedId: '',
  };
}

export function VenueComparisonView({
  wedding,
  venues,
  guests,
  budgetItems,
  canEdit,
  onSaveVenue,
  onDeleteVenue,
  onSyncToBudget,
  onSelectAsWeddingVenue,
}: {
  wedding: WeddingDoc;
  venues: VenueComparisonItem[];
  guests: GuestItem[];
  budgetItems: BudgetItem[];
  canEdit: boolean;
  onSaveVenue: (id: string | null, data: VenueDraft) => Promise<void>;
  onDeleteVenue: (id: string) => Promise<void>;
  onSyncToBudget: (
    venue: VenueComparisonItem,
    existingBudgetId: string | null,
    amount: number,
    modeLabel: string
  ) => Promise<void>;
  onSelectAsWeddingVenue: (venue: VenueComparisonItem) => Promise<void>;
}) {
  const attendingHeadcount = useMemo(
    () =>
      guests
        .filter((g) => g.rsvpStatus === 'attending')
        .reduce((sum, g) => sum + 1 + (g.companions || 0) + (g.childrenCount || 0), 0),
    [guests]
  );

  const defaultGuestBasis = wedding.estimatedGuests > 0 ? wedding.estimatedGuests : attendingHeadcount;
  const [targetGuestInput, setTargetGuestInput] = useState<string>(
    defaultGuestBasis > 0 ? String(defaultGuestBasis) : ''
  );
  const targetGuestCount = Math.max(0, Math.round(Number(targetGuestInput) || 0));

  const [viewMode, setViewMode] = useState<'matrix' | 'cards'>('matrix');
  const [hideRejected, setHideRejected] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Record<VenueInclusionCategory, boolean>>({
    food: true,
    mc_av: false,
    ceremony_steps: false,
    ceremony_items: false,
    decor: false,
    facilities: false,
  });

  // Add/Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [modalTab, setModalTab] = useState<'info' | 'pricing' | 'inclusions'>('info');
  const [activeInclusionCat, setActiveInclusionCat] = useState<VenueInclusionCategory>('food');
  const [draft, setDraft] = useState<VenueDraft>(() => createEmptyVenueDraft(defaultGuestBasis, true));
  const [customInclusionName, setCustomInclusionName] = useState('');
  const [newFeeLabel, setNewFeeLabel] = useState('');
  const [newFeeAmount, setNewFeeAmount] = useState('');
  const [saving, setSaving] = useState(false);

  // Sync to Budget Modal state
  const [syncTarget, setSyncTarget] = useState<VenueComparisonItem | null>(null);
  const [syncBasis, setSyncBasis] = useState<'all_in' | 'base_net'>('all_in');
  const [syncingBudget, setSyncingBudget] = useState(false);

  // Select as Wedding Venue Modal state
  const [selectVenueTarget, setSelectVenueTarget] = useState<VenueComparisonItem | null>(null);
  const [selectingVenue, setSelectingVenue] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<VenueComparisonItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error' | 'warning'; message: string } | null>(
    null
  );

  const visibleVenues = useMemo(() => {
    const filtered = hideRejected ? venues.filter((v) => v.status !== 'rejected') : venues;
    return [...filtered].sort((a, b) => {
      if (a.status === 'selected' && b.status !== 'selected') return -1;
      if (b.status === 'selected' && a.status !== 'selected') return 1;
      return a.name.localeCompare(b.name, 'th');
    });
  }, [venues, hideRejected]);

  const rejectedCount = useMemo(
    () => venues.filter((v) => v.status === 'rejected').length,
    [venues]
  );

  const summary = useMemo(
    () => compareVenues(visibleVenues, targetGuestCount),
    [visibleVenues, targetGuestCount]
  );

  const totalUnpricedGaps = useMemo(
    () => summary.entries.reduce((sum, e) => sum + e.economics.unpricedGapCount, 0),
    [summary.entries]
  );

  const modalPreviewEconomics = useMemo(
    () =>
      calculateVenueEconomics(
        { id: editingId || 'draft', ...draft },
        targetGuestCount > 0 ? targetGuestCount : draft.includedGuests
      ),
    [draft, editingId, targetGuestCount]
  );

  const allExpanded = VENUE_INCLUSION_CATEGORIES.every((c) => expandedCategories[c.id]);

  const toggleAllCategories = () => {
    const next = !allExpanded;
    setExpandedCategories({
      food: next,
      mc_av: next,
      ceremony_steps: next,
      ceremony_items: next,
      decor: next,
      facilities: next,
    });
  };

  const openAddModal = () => {
    setEditingId(null);
    setDraft(createEmptyVenueDraft(targetGuestCount || defaultGuestBasis, true));
    setModalTab('info');
    setActiveInclusionCat('food');
    setCustomInclusionName('');
    setNewFeeLabel('');
    setNewFeeAmount('');
    setFeedback(null);
    setModalOpen(true);
  };

  const openEditModal = (venue: VenueComparisonItem, initialTab: 'info' | 'pricing' | 'inclusions' = 'info') => {
    setEditingId(venue.id);
    setDraft({
      name: venue.name,
      packageName: venue.packageName || '',
      location: venue.location || '',
      status: venue.status || 'considering',
      contactName: venue.contactName || '',
      phone: venue.phone || '',
      websiteUrl: venue.websiteUrl || '',
      maxCapacity: venue.maxCapacity || 0,
      parkingSpaces: venue.parkingSpaces || '',
      timeSlotLabel: venue.timeSlotLabel || '',
      setupTime: venue.setupTime || '',
      eventStartTime: venue.eventStartTime || '',
      eventEndTime: venue.eventEndTime || '',
      includedHours: venue.includedHours || 0,
      overtimeRatePerHour: venue.overtimeRatePerHour || 0,
      estimatedOvertimeHours: venue.estimatedOvertimeHours || 0,
      foodStyle: venue.foodStyle || '',
      foodSummary: venue.foodSummary || '',
      basePrice: venue.basePrice || 0,
      priceIsPlusPlus: Boolean(venue.priceIsPlusPlus),
      serviceChargePct: venue.serviceChargePct ?? 10,
      vatPct: venue.vatPct ?? 7,
      includedGuests: venue.includedGuests || 0,
      extraGuestPrice: venue.extraGuestPrice || 0,
      depositAmount: venue.depositAmount || 0,
      inclusions: (venue.inclusions || []).map((inc) => ({ ...inc })),
      extraFees: (venue.extraFees || []).map((f) => ({ ...f })),
      pros: venue.pros || '',
      cons: venue.cons || '',
      notes: venue.notes || '',
      budgetSyncedId: venue.budgetSyncedId || '',
    });
    setModalTab(initialTab);
    setActiveInclusionCat('food');
    setCustomInclusionName('');
    setNewFeeLabel('');
    setNewFeeAmount('');
    setFeedback(null);
    setModalOpen(true);
  };

  const handleDuplicateVenue = async (venue: VenueComparisonItem) => {
    if (!canEdit) return;
    setFeedback(null);
    try {
      const copyDraft: VenueDraft = {
        name: `${venue.name} (แพ็กเกจเทียบ)`.slice(0, 160),
        packageName: venue.packageName || '',
        location: venue.location || '',
        status: 'considering',
        contactName: venue.contactName || '',
        phone: venue.phone || '',
        websiteUrl: venue.websiteUrl || '',
        maxCapacity: venue.maxCapacity || 0,
        parkingSpaces: venue.parkingSpaces || '',
        timeSlotLabel: venue.timeSlotLabel || '',
        setupTime: venue.setupTime || '',
        eventStartTime: venue.eventStartTime || '',
        eventEndTime: venue.eventEndTime || '',
        includedHours: venue.includedHours || 0,
        overtimeRatePerHour: venue.overtimeRatePerHour || 0,
        estimatedOvertimeHours: venue.estimatedOvertimeHours || 0,
        foodStyle: venue.foodStyle || '',
        foodSummary: venue.foodSummary || '',
        basePrice: venue.basePrice || 0,
        priceIsPlusPlus: Boolean(venue.priceIsPlusPlus),
        serviceChargePct: venue.serviceChargePct ?? 10,
        vatPct: venue.vatPct ?? 7,
        includedGuests: venue.includedGuests || 0,
        extraGuestPrice: venue.extraGuestPrice || 0,
        depositAmount: venue.depositAmount || 0,
        inclusions: (venue.inclusions || []).map((inc) => ({ ...inc, id: generateSecureId(10) })),
        extraFees: (venue.extraFees || []).map((f) => ({ ...f, id: generateSecureId(10) })),
        pros: venue.pros || '',
        cons: venue.cons || '',
        notes: venue.notes || '',
        budgetSyncedId: '',
      };
      await onSaveVenue(null, copyDraft);
      setFeedback({ tone: 'success', message: `คัดลอกข้อมูล "${venue.name}" เพื่อเปรียบเทียบแพ็กเกจแล้ว` });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'คัดลอกข้อมูลสถานที่ไม่ได้ กรุณาลองใหม่',
      });
    }
  };

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const trimmedName = draft.name.trim();
    if (!trimmedName) {
      setModalTab('info');
      setFeedback({ tone: 'error', message: 'กรุณาระบุชื่อสถานที่จัดงาน' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const cleanPayload: VenueDraft = {
        name: trimmedName.slice(0, 160),
        packageName: draft.packageName.trim().slice(0, 160),
        location: draft.location.trim().slice(0, 240),
        status: draft.status,
        contactName: draft.contactName.trim().slice(0, 120),
        phone: draft.phone.trim().slice(0, 40),
        websiteUrl: sanitizeUrl(draft.websiteUrl).slice(0, 600),
        maxCapacity: Math.max(0, Math.min(50000, Math.round(Number(draft.maxCapacity) || 0))),
        parkingSpaces: draft.parkingSpaces.trim().slice(0, 120),
        timeSlotLabel: draft.timeSlotLabel.trim().slice(0, 120),
        setupTime: draft.setupTime.trim().slice(0, 80),
        eventStartTime: draft.eventStartTime.trim().slice(0, 16),
        eventEndTime: draft.eventEndTime.trim().slice(0, 16),
        includedHours: Math.max(0, Math.min(72, Number(draft.includedHours) || 0)),
        overtimeRatePerHour: Math.max(0, Math.min(10000000, Math.round(Number(draft.overtimeRatePerHour) || 0))),
        estimatedOvertimeHours: Math.max(0, Math.min(24, Number(draft.estimatedOvertimeHours) || 0)),
        foodStyle: draft.foodStyle.trim().slice(0, 100),
        foodSummary: draft.foodSummary.trim().slice(0, 400),
        basePrice: Math.max(0, Math.min(1000000000, Math.round(Number(draft.basePrice) || 0))),
        priceIsPlusPlus: Boolean(draft.priceIsPlusPlus),
        serviceChargePct: Math.max(0, Math.min(100, Number(draft.serviceChargePct) || 0)),
        vatPct: Math.max(0, Math.min(100, Number(draft.vatPct) || 0)),
        includedGuests: Math.max(0, Math.min(50000, Math.round(Number(draft.includedGuests) || 0))),
        extraGuestPrice: Math.max(0, Math.min(10000000, Math.round(Number(draft.extraGuestPrice) || 0))),
        depositAmount: Math.max(0, Math.min(1000000000, Math.round(Number(draft.depositAmount) || 0))),
        inclusions: draft.inclusions.slice(0, 60).map((inc) => ({
          id: inc.id || generateSecureId(10),
          category: inc.category,
          name: inc.name.trim().slice(0, 160),
          status: inc.status,
          extraCost:
            inc.status === 'addon' || inc.status === 'missing'
              ? Math.max(0, Math.min(100000000, Math.round(Number(inc.extraCost) || 0)))
              : 0,
          note: (inc.note || '').trim().slice(0, 200),
        })),
        extraFees: draft.extraFees
          .filter((f) => f.label.trim())
          .slice(0, 15)
          .map((f) => ({
            id: f.id || generateSecureId(10),
            label: f.label.trim().slice(0, 120),
            amount: Math.max(0, Math.min(100000000, Math.round(Number(f.amount) || 0))),
          })),
        pros: draft.pros.trim().slice(0, 800),
        cons: draft.cons.trim().slice(0, 800),
        notes: draft.notes.trim().slice(0, FIELD_LIMITS.notes),
        budgetSyncedId: draft.budgetSyncedId || '',
      };

      await onSaveVenue(editingId, cleanPayload);
      setModalOpen(false);
      setFeedback({
        tone: 'success',
        message: editingId ? `อัปเดตข้อมูล "${cleanPayload.name}" แล้ว` : `เพิ่มสถานที่ "${cleanPayload.name}" แล้ว`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'บันทึกข้อมูลสถานที่ไม่ได้ กรุณาลองใหม่',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLoadMissingStandardInclusions = () => {
    setDraft((prev) => {
      const existingNames = new Set(prev.inclusions.map((i) => i.name.trim().toLowerCase()));
      const additions = createStandardVenueInclusions().filter(
        (t) => !existingNames.has(t.name.trim().toLowerCase())
      );
      const merged = [...prev.inclusions, ...additions].slice(0, 60);
      return { ...prev, inclusions: merged };
    });
  };

  const handleAddCustomInclusion = () => {
    const clean = customInclusionName.trim();
    if (!clean) return;
    if (draft.inclusions.length >= 60) {
      setFeedback({ tone: 'warning', message: 'เพิ่มรายการได้สูงสุด 60 รายการต่อสถานที่' });
      return;
    }
    const nextItem: VenueInclusionEntry = {
      id: generateSecureId(10),
      category: activeInclusionCat,
      name: clean.slice(0, 160),
      status: 'missing',
      extraCost: 0,
      note: '',
    };
    setDraft((prev) => ({ ...prev, inclusions: [...prev.inclusions, nextItem] }));
    setCustomInclusionName('');
  };

  const handleUpdateInclusion = (id: string, patch: Partial<VenueInclusionEntry>) => {
    setDraft((prev) => ({
      ...prev,
      inclusions: prev.inclusions.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, ...patch };
        if (updated.status === 'included' || updated.status === 'not_needed') {
          updated.extraCost = 0;
        }
        return updated;
      }),
    }));
  };

  const handleRemoveInclusion = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      inclusions: prev.inclusions.filter((item) => item.id !== id),
    }));
  };

  const handleAddExtraFee = (presetLabel?: string) => {
    const label = (presetLabel ?? newFeeLabel).trim();
    if (!label) return;
    if (draft.extraFees.length >= 15) {
      setFeedback({ tone: 'warning', message: 'เพิ่มค่านำเข้า/ค่าใช้จ่ายเพิ่มได้สูงสุด 15 รายการ' });
      return;
    }
    const fee: VenueExtraFee = {
      id: generateSecureId(10),
      label: label.slice(0, 120),
      amount: presetLabel ? 0 : Math.max(0, Math.round(Number(newFeeAmount) || 0)),
    };
    setDraft((prev) => ({ ...prev, extraFees: [...prev.extraFees, fee] }));
    if (!presetLabel) {
      setNewFeeLabel('');
      setNewFeeAmount('');
    }
  };

  const handleExportCsv = () => {
    const csv = buildVenueComparisonCsv(visibleVenues, targetGuestCount);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `venue-comparison-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmSyncBudget = async () => {
    if (!syncTarget) return;
    setSyncingBudget(true);
    setFeedback(null);
    try {
      const econ = calculateVenueEconomics(syncTarget, targetGuestCount);
      const amount = syncBasis === 'all_in' ? econ.trueAllInTotal : econ.basePackageNet;
      const modeLabel =
        syncBasis === 'all_in'
          ? 'ยอดรวมสุทธิทั้งหมด (รวมของเพิ่ม/หาเอง/ค่านำเข้า)'
          : 'ยอดแพ็กเกจตั้งต้นสุทธิ (รวม SC/VAT)';
      const existingBudget = syncTarget.budgetSyncedId
        ? budgetItems.find((b) => b.id === syncTarget.budgetSyncedId)
        : undefined;
      await onSyncToBudget(syncTarget, existingBudget ? existingBudget.id : null, amount, modeLabel);
      setSyncTarget(null);
      setFeedback({
        tone: 'success',
        message: existingBudget
          ? `อัปเดตรายการงบประมาณของ "${syncTarget.name}" เป็น ${formatBaht(amount)} แล้ว`
          : `ส่ง "${syncTarget.name}" (${formatBaht(amount)}) เข้างบประมาณหมวดสถานที่แล้ว`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'ส่งเข้างบประมาณไม่สำเร็จ กรุณาลองใหม่',
      });
    } finally {
      setSyncingBudget(false);
    }
  };

  const handleConfirmSelectWeddingVenue = async () => {
    if (!selectVenueTarget) return;
    setSelectingVenue(true);
    setFeedback(null);
    try {
      await onSelectAsWeddingVenue(selectVenueTarget);
      setFeedback({
        tone: 'success',
        message: `ตั้ง "${selectVenueTarget.name}" เป็นสถานที่จัดงานหลักเรียบร้อยแล้ว`,
      });
      setSelectVenueTarget(null);
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'ตั้งเป็นสถานที่จัดงานไม่ได้ กรุณาลองใหม่',
      });
    } finally {
      setSelectingVenue(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      await onDeleteVenue(deleteTarget.id);
      setFeedback({ tone: 'success', message: `ลบ "${deleteTarget.name}" ออกจากรายการเปรียบเทียบแล้ว` });
      setDeleteTarget(null);
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'ลบข้อมูลสถานที่ไม่ได้ กรุณาลองใหม่',
      });
    } finally {
      setDeleting(false);
    }
  };

  // Build unified list of item names per category across all visible venues for the matrix
  const unifiedItemsByCategory = useMemo(() => {
    const map = {} as Record<VenueInclusionCategory, string[]>;
    for (const cat of VENUE_INCLUSION_CATEGORIES) {
      const seen = new Set<string>();
      const names: string[] = [];
      for (const venue of visibleVenues) {
        for (const inc of venue.inclusions || []) {
          if (inc.category !== cat.id) continue;
          const key = inc.name.trim();
          if (key && !seen.has(key)) {
            seen.add(key);
            names.push(key);
          }
        }
      }
      map[cat.id] = names;
    }
    return map;
  }, [visibleVenues]);

  const bestAllInEntry = summary.entries.find((e) => e.venue.id === summary.cheapestAllInId);
  const lowestPerGuestEntry = summary.entries.find((e) => e.venue.id === summary.lowestPerGuestId);
  const highestCoverageEntry = summary.entries.find((e) => e.venue.id === summary.highestCoverageId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="เปรียบเทียบสถานที่จัดงาน"
        subtitle="เทียบราคาแพ็กเกจ ภาษี ++ อาหาร พิธีกร ขั้นตอนพิธี สิ่งของ การตกแต่ง เวลา และค่านำเข้า เพื่อคำนวณความคุ้มค่าจริง"
        action={
          <div className="flex flex-wrap items-center gap-2 no-print">
            {venues.length > 0 && (
              <>
                <button type="button" onClick={handleExportCsv} className={BTN_SECONDARY}>
                  <Download className="w-4 h-4" aria-hidden="true" />
                  ส่งออก CSV
                </button>
                <button type="button" onClick={() => window.print()} className={BTN_SECONDARY}>
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  พิมพ์สรุป
                </button>
              </>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={openAddModal}
                data-testid="add-venue-compare-btn"
                className={BTN_PRIMARY}
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                เพิ่มสถานที่
              </button>
            )}
          </div>
        }
      />

      {feedback && (
        <InlineAlert
          tone={feedback.tone}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Comparison Basis & Controls Strip */}
      {venues.length > 0 && (
        <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="venue-compare-guest-count"
              className="text-sm font-medium text-[#3E3632] whitespace-nowrap"
            >
              เทียบที่จำนวนแขกเท่ากัน:
            </label>
            <div className="flex items-center gap-2">
              <input
                id="venue-compare-guest-count"
                data-testid="venue-compare-guest-input"
                type="number"
                min={0}
                max={50000}
                value={targetGuestInput}
                onChange={(e) => setTargetGuestInput(e.target.value)}
                placeholder="ตามแพ็กเกจแต่ละที่"
                className="w-32 rounded-xl border border-[#DDD3C5] bg-[#FAF7F2] px-3 py-2 text-sm font-semibold tabular-nums text-[#2C2623] focus:border-[#964B5B] focus:outline-none min-h-[44px]"
              />
              <span className="text-sm text-[#6B6058]">ท่าน</span>
            </div>
            {(wedding.estimatedGuests > 0 || attendingHeadcount > 0) && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B6058]">
                {wedding.estimatedGuests > 0 && (
                  <button
                    type="button"
                    onClick={() => setTargetGuestInput(String(wedding.estimatedGuests))}
                    className="underline decoration-[#D4C7B8] underline-offset-2 hover:text-[#964B5B] min-h-[36px] px-1"
                  >
                    ใช้ประมาณการ ({wedding.estimatedGuests} ท่าน)
                  </button>
                )}
                {attendingHeadcount > 0 && (
                  <button
                    type="button"
                    onClick={() => setTargetGuestInput(String(attendingHeadcount))}
                    className="underline decoration-[#D4C7B8] underline-offset-2 hover:text-[#964B5B] min-h-[36px] px-1"
                  >
                    ใช้ผู้ตอบรับ ({attendingHeadcount} ท่าน)
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {rejectedCount > 0 && (
              <label className="inline-flex items-center gap-2 text-xs text-[#5C534C] cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={hideRejected}
                  onChange={(e) => setHideRejected(e.target.checked)}
                  className="rounded border-[#C8BCB0] text-[#964B5B] focus:ring-[#964B5B]"
                />
                ซ่อนที่ตัดออก ({rejectedCount})
              </label>
            )}

            <div
              className="inline-flex items-center bg-[#F3EDE3] p-1 rounded-xl border border-[#E6DDD1]"
              role="tablist"
              aria-label="รูปแบบการแสดงผลเปรียบเทียบสถานที่"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'matrix'}
                onClick={() => setViewMode('matrix')}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium min-h-[40px] transition-colors ${
                  viewMode === 'matrix'
                    ? 'bg-white text-[#964B5B] shadow-xs'
                    : 'text-[#6B6058] hover:text-[#2C2623]'
                }`}
              >
                ตารางเทียบคุ้มค่า
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'cards'}
                onClick={() => setViewMode('cards')}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium min-h-[40px] transition-colors ${
                  viewMode === 'cards'
                    ? 'bg-white text-[#964B5B] shadow-xs'
                    : 'text-[#6B6058] hover:text-[#2C2623]'
                }`}
              >
                การ์ดรายสถานที่ ({visibleVenues.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {venues.length === 0 ? (
        <EmptyState
          title="ยังไม่มีสถานที่จัดงานสำหรับเปรียบเทียบ"
          description="เพิ่มสถานที่หรือแพ็กเกจที่สนใจตั้งแต่ 2 แห่งขึ้นไป ระบบจะช่วยคำนวณราคาสุทธิหลังบวกภาษี ++ ค่าของในพิธี พิธีกร การตกแต่งที่ต้องหาเพิ่ม และค่านำเข้า เพื่อดูว่าที่ไหนคุ้มค่าจริง"
          actionLabel={canEdit ? 'เพิ่มสถานที่แรก' : undefined}
          onAction={canEdit ? openAddModal : undefined}
        />
      ) : visibleVenues.length === 0 ? (
        <EmptyState
          title="ไม่มีสถานที่ที่แสดงอยู่ในตัวกรองนี้"
          description="สถานที่ทั้งหมดถูกตั้งสถานะเป็น “ตัดออก” กดปิดตัวกรองเพื่อดูรายการทั้งหมด"
          actionLabel="แสดงสถานที่ทั้งหมด"
          onAction={() => setHideRejected(false)}
        />
      ) : (
        <>
          {/* Value Verdict Summary Strip (2+ venues) */}
          {summary.entries.length >= 2 && (
            <section
              aria-label="สรุปผลคำนวณความคุ้มค่า"
              className="space-y-3"
              data-testid="venue-value-verdict"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4">
                  <p className="text-xs font-medium text-[#5F7A61]">รวมสุทธิประหยัดที่สุด (จ่ายจริงทั้งหมด)</p>
                  <p className="mt-1 font-serif text-lg font-semibold text-[#2C2623] truncate">
                    {bestAllInEntry ? bestAllInEntry.venue.name : '—'}
                  </p>
                  {bestAllInEntry && (
                    <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xl font-bold tabular-nums text-[#2F4F32]">
                        {formatBaht(bestAllInEntry.economics.trueAllInTotal)}
                      </span>
                      {bestAllInEntry.savingsVsMostExpensive > 0 && (
                        <span className="text-xs text-[#5F7A61] tabular-nums">
                          ประหยัดกว่าแพงสุด {formatBaht(bestAllInEntry.savingsVsMostExpensive)}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4">
                  <p className="text-xs font-medium text-[#6B6058]">ราคาเฉลี่ยต่อแขกต่ำสุด</p>
                  <p className="mt-1 font-serif text-lg font-semibold text-[#2C2623] truncate">
                    {lowestPerGuestEntry ? lowestPerGuestEntry.venue.name : '—'}
                  </p>
                  {lowestPerGuestEntry && (
                    <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xl font-bold tabular-nums text-[#964B5B]">
                        {formatBaht(lowestPerGuestEntry.economics.costPerGuest)}
                        <span className="text-xs font-normal text-[#6B6058]"> / ท่าน</span>
                      </span>
                      <span className="text-xs text-[#6B6058] tabular-nums">
                        เทียบที่ {lowestPerGuestEntry.economics.effectiveGuestCount} ท่าน
                      </span>
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4">
                  <p className="text-xs font-medium text-[#6B6058]">แพ็กเกจรวมของครบที่สุด</p>
                  <p className="mt-1 font-serif text-lg font-semibold text-[#2C2623] truncate">
                    {highestCoverageEntry ? highestCoverageEntry.venue.name : '—'}
                  </p>
                  {highestCoverageEntry && (
                    <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xl font-bold tabular-nums text-[#2C2623]">
                        {highestCoverageEntry.economics.coveragePct}%
                      </span>
                      <span className="text-xs text-[#6B6058] tabular-nums">
                        รวมให้ {highestCoverageEntry.economics.includedCount} /{' '}
                        {highestCoverageEntry.economics.requiredCount} รายการ
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {summary.hiddenCostTrap && summary.hiddenCostTrapDetail && (
                <div
                  data-testid="hidden-cost-trap-alert"
                  className="bg-[#FFFBEB] border border-[#F3D79B] rounded-2xl p-4 flex items-start gap-3 text-sm text-[#78350F]"
                >
                  <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      ข้อสังเกตความคุ้มค่า: ราคาแพ็กเกจตั้งต้นถูกกว่า ไม่ได้แปลว่าจ่ายจริงถูกกว่า
                    </p>
                    <p className="text-xs sm:text-sm leading-relaxed tabular-nums">
                      <strong>{summary.hiddenCostTrapDetail.cheapestBaseName}</strong> มีราคาตั้งต้นต่ำกว่า (
                      {formatBaht(summary.hiddenCostTrapDetail.cheapestBasePrice)}) แต่เมื่อรวมภาษี ++
                      รายการที่ต้องหาเพิ่มเอง และค่านำเข้าแล้ว ยอดจ่ายจริงอยู่ที่{' '}
                      <strong>{formatBaht(summary.hiddenCostTrapDetail.cheapestBaseAllIn)}</strong> — สูงกว่า{' '}
                      <strong>{summary.hiddenCostTrapDetail.cheapestAllInName}</strong> (
                      {formatBaht(summary.hiddenCostTrapDetail.cheapestAllInTotal)}) อยู่{' '}
                      <strong>{formatBaht(summary.hiddenCostTrapDetail.savings)}</strong>
                    </p>
                  </div>
                </div>
              )}

              {totalUnpricedGaps > 0 && (
                <div className="bg-[#F5EFE6] border border-[#E6DDD1] rounded-xl px-4 py-2.5 text-xs text-[#5C534C]">
                  หมายเหตุการคำนวณ: มีรายการที่ตั้งเป็น “จ่ายเพิ่ม” หรือ “หาจ้างเอง” จำนวน {totalUnpricedGaps}{' '}
                  ช่องที่ยังไม่ได้ใส่ราคาประเมิน (0 บาท) — กดแก้ไขเพื่อใส่ราคาประเมินให้ยอดเทียบแม่นยำยิ่งขึ้น
                </div>
              )}
            </section>
          )}

          {/* MATRIX VIEW */}
          {viewMode === 'matrix' && (
            <section className="bg-white border border-[#E6DDD1] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse min-w-[680px]">
                  <thead>
                    <tr className="border-b border-[#E6DDD1] bg-[#F5EFE6]/70">
                      <th className="text-left p-4 font-semibold text-[#3E3632] w-56 sm:sticky sm:left-0 sm:bg-[#F5EFE6] sm:z-10 border-r border-[#E6DDD1] align-bottom">
                        หัวข้อเปรียบเทียบ
                      </th>
                      {summary.entries.map(({ venue, economics }) => {
                        const isBestAllIn = summary.entries.length >= 2 && summary.cheapestAllInId === venue.id;
                        const isSelected = venue.status === 'selected';
                        return (
                          <th
                            key={venue.id}
                            className={`text-left p-4 align-top min-w-[230px] border-r last:border-r-0 border-[#E6DDD1] ${
                              isBestAllIn ? 'bg-[#EEF3EE]/60' : ''
                            }`}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-serif text-base font-semibold text-[#2C2623] leading-snug">
                                    {venue.name}
                                  </p>
                                  {venue.packageName && (
                                    <p className="text-xs font-normal text-[#6B6058] mt-0.5">
                                      {venue.packageName}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-normal">
                                <span className={STATUS_BADGE_STYLES[venue.status]}>
                                  {VENUE_STATUS_LABELS[venue.status]}
                                </span>
                                {isBestAllIn && (
                                  <span className="text-[#2F4F32] font-semibold">· รวมสุทธิคุ้มสุด</span>
                                )}
                                {isSelected && (
                                  <span className="text-[#964B5B] font-semibold">· สถานที่หลัก</span>
                                )}
                              </div>

                              {venue.location && (
                                <p className="text-xs font-normal text-[#6B6058] flex items-center gap-1">
                                  <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span className="truncate">{venue.location}</span>
                                </p>
                              )}

                              {economics.overCapacity && (
                                <p className="text-xs font-medium text-[#991B1B] flex items-center gap-1">
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  แขกเกินความจุสูงสุด ({venue.maxCapacity} ท่าน)
                                </p>
                              )}

                              {canEdit && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-2 no-print">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(venue)}
                                    className="px-2.5 py-1.5 rounded-lg border border-[#DDD3C5] bg-white text-xs font-medium text-[#2C2623] hover:bg-[#F3EDE3] min-h-[36px] inline-flex items-center gap-1"
                                  >
                                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                    แก้ไข
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDuplicateVenue(venue)}
                                    className="px-2.5 py-1.5 rounded-lg border border-[#DDD3C5] bg-white text-xs font-medium text-[#6B6058] hover:bg-[#F3EDE3] min-h-[36px] inline-flex items-center gap-1"
                                    title="คัดลอกเพื่อเทียบอีกแพ็กเกจ"
                                  >
                                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                    เทียบแพ็กเกจ
                                  </button>
                                </div>
                              )}
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#EFE8DC]">
                    {/* Section A: Pricing & True All-In */}
                    <tr className="bg-[#FAF7F2]">
                      <td
                        colSpan={summary.entries.length + 1}
                        className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[#7C7067]"
                      >
                        1. โครงสร้างราคาและต้นทุนจ่ายจริงทั้งหมด
                      </td>
                    </tr>

                    <tr>
                      <td className="p-3.5 text-[#4F4742] font-medium sm:sticky sm:left-0 bg-white border-r border-[#E6DDD1]">
                        ราคาแพ็กเกจตั้งต้น
                      </td>
                      {summary.entries.map(({ venue, economics }) => (
                        <td
                          key={venue.id}
                          className="p-3.5 border-r last:border-r-0 border-[#E6DDD1] tabular-nums"
                        >
                          <p className="font-medium text-[#2C2623]">{formatBaht(economics.basePriceRaw)}</p>
                          {venue.priceIsPlusPlus ? (
                            <p className="text-xs text-[#92400E] mt-0.5">
                              ++ (SC {venue.serviceChargePct}% + VAT {venue.vatPct}% = +
                              {formatBaht(economics.serviceChargeAmount + economics.vatAmount)})
                            </p>
                          ) : (
                            <p className="text-xs text-[#5F7A61] mt-0.5">ราคา Net รวมภาษีแล้ว</p>
                          )}
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-3.5 text-[#4F4742] font-medium sm:sticky sm:left-0 bg-white border-r border-[#E6DDD1]">
                        ค่าแขกเพิ่ม (เทียบที่ {targetGuestCount > 0 ? `${targetGuestCount} ท่าน` : 'จำนวนในแพ็ก'})
                      </td>
                      {summary.entries.map(({ venue, economics }) => (
                        <td
                          key={venue.id}
                          className="p-3.5 border-r last:border-r-0 border-[#E6DDD1] tabular-nums"
                        >
                          <p className="text-[#2C2623]">{formatBaht(economics.extraGuestCostNet)}</p>
                          <p className="text-xs text-[#6B6058] mt-0.5">
                            แพ็กเกจรวม {venue.includedGuests || 0} ท่าน
                            {economics.extraGuestsCount > 0
                              ? ` · เพิ่ม ${economics.extraGuestsCount} ท่าน (${formatBaht(venue.extraGuestPrice)}/ท่าน)`
                              : ''}
                          </p>
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-3.5 text-[#4F4742] font-medium sm:sticky sm:left-0 bg-white border-r border-[#E6DDD1]">
                        จ่ายเพิ่มกับสถานที่ (Add-ons)
                      </td>
                      {summary.entries.map(({ venue, economics }) => (
                        <td
                          key={venue.id}
                          className="p-3.5 border-r last:border-r-0 border-[#E6DDD1] tabular-nums"
                        >
                          <p className="text-[#2C2623]">{formatBaht(economics.addonItemsTotal)}</p>
                          <p className="text-xs text-[#6B6058] mt-0.5">{economics.addonCount} รายการ</p>
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-3.5 text-[#4F4742] font-medium sm:sticky sm:left-0 bg-white border-r border-[#E6DDD1]">
                        ต้องหาจ้าง/ซื้อเพิ่มเองภายนอก
                      </td>
                      {summary.entries.map(({ venue, economics }) => (
                        <td
                          key={venue.id}
                          className="p-3.5 border-r last:border-r-0 border-[#E6DDD1] tabular-nums"
                        >
                          <p className={economics.missingSelfSourceTotal > 0 ? 'text-[#964B5B] font-medium' : 'text-[#2C2623]'}>
                            {formatBaht(economics.missingSelfSourceTotal)}
                          </p>
                          <p className="text-xs text-[#6B6058] mt-0.5">{economics.missingCount} รายการที่แพ็กเกจไม่มี</p>
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-3.5 text-[#4F4742] font-medium sm:sticky sm:left-0 bg-white border-r border-[#E6DDD1]">
                        ค่านำเข้า + ค่าล่วงเวลา
                      </td>
                      {summary.entries.map(({ venue, economics }) => {
                        const feesAndOt = economics.extraFeesTotal + economics.overtimeCost;
                        return (
                          <td
                            key={venue.id}
                            className="p-3.5 border-r last:border-r-0 border-[#E6DDD1] tabular-nums"
                          >
                            <p className="text-[#2C2623]">{formatBaht(feesAndOt)}</p>
                            <p className="text-xs text-[#6B6058] mt-0.5">
                              นำเข้า/อื่น ๆ {formatBaht(economics.extraFeesTotal)}
                              {economics.overtimeCost > 0
                                ? ` · OT ${venue.estimatedOvertimeHours} ชม. (${formatBaht(economics.overtimeCost)})`
                                : ''}
                            </p>
                          </td>
                        );
                      })}
                    </tr>

                    {/* TRUE ALL-IN HIGHLIGHT ROW */}
                    <tr className="bg-[#FDFBF8]">
                      <td className="p-4 font-semibold text-[#2C2623] sm:sticky sm:left-0 bg-[#FDFBF8] border-r border-[#E6DDD1]">
                        ราคารวมสุทธิที่ต้องจ่ายจริงทั้งหมด
                      </td>
                      {summary.entries.map(({ venue, economics, deltaVsCheapestAllIn }) => {
                        const isBest = summary.entries.length >= 2 && summary.cheapestAllInId === venue.id;
                        return (
                          <td
                            key={venue.id}
                            className={`p-4 border-r last:border-r-0 border-[#E6DDD1] tabular-nums ${
                              isBest ? 'bg-[#EEF3EE]/70' : ''
                            }`}
                          >
                            <p
                              className={`text-lg font-bold ${
                                isBest ? 'text-[#2F4F32]' : 'text-[#2C2623]'
                              }`}
                            >
                              {formatBaht(economics.trueAllInTotal)}
                            </p>
                            {summary.entries.length >= 2 && (
                              <p className="text-xs mt-0.5">
                                {isBest ? (
                                  <span className="font-semibold text-[#2F4F32]">ประหยัดที่สุดในกลุ่ม</span>
                                ) : deltaVsCheapestAllIn > 0 ? (
                                  <span className="text-[#964B5B]">
                                    แพงกว่าตัวเลือกคุ้มสุด +{formatBaht(deltaVsCheapestAllIn)}
                                  </span>
                                ) : (
                                  <span className="text-[#6B6058]">ราคาเท่าตัวเลือกคุ้มสุด</span>
                                )}
                              </p>
                            )}
                          </td>
                        );
                      })}
                    </tr>

                    <tr>
                      <td className="p-3.5 text-[#4F4742] font-medium sm:sticky sm:left-0 bg-white border-r border-[#E6DDD1]">
                        เฉลี่ยต่อแขก 1 ท่าน
                      </td>
                      {summary.entries.map(({ venue, economics }) => {
                        const isLowest = summary.entries.length >= 2 && summary.lowestPerGuestId === venue.id;
                        return (
                          <td
                            key={venue.id}
                            className="p-3.5 border-r last:border-r-0 border-[#E6DDD1] tabular-nums"
                          >
                            <p className={`font-semibold ${isLowest ? 'text-[#2F4F32]' : 'text-[#2C2623]'}`}>
                              {economics.costPerGuest > 0 ? `${formatBaht(economics.costPerGuest)} / ท่าน` : '—'}
                            </p>
                            <p className="text-xs text-[#6B6058] mt-0.5">
                              {economics.effectiveGuestCount > 0
                                ? `คำนวณจาก ${economics.effectiveGuestCount} ท่าน`
                                : 'กรุณาระบุจำนวนแขก'}
                            </p>
                          </td>
                        );
                      })}
                    </tr>

                    <tr>
                      <td className="p-3.5 text-[#4F4742] font-medium sm:sticky sm:left-0 bg-white border-r border-[#E6DDD1]">
                        ความครบของรายการที่ต้องใช้
                      </td>
                      {summary.entries.map(({ venue, economics }) => {
                        const isHighest = summary.entries.length >= 2 && summary.highestCoverageId === venue.id;
                        return (
                          <td
                            key={venue.id}
                            className="p-3.5 border-r last:border-r-0 border-[#E6DDD1] tabular-nums"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className={`font-semibold ${isHighest ? 'text-[#2F4F32]' : 'text-[#2C2623]'}`}>
                                {economics.coveragePct}%
                              </span>
                              <span className="text-xs text-[#6B6058]">
                                รวม {economics.includedCount}/{economics.requiredCount} รายการ
                              </span>
                            </div>
                            <div className="mt-1.5 h-2 w-full rounded-full bg-[#EFE8DC] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  isHighest ? 'bg-[#5F7A61]' : 'bg-[#964B5B]'
                                }`}
                                style={{ width: `${economics.coveragePct}%` }}
                              />
                            </div>
                          </td>
                        );
                      })}
                    </tr>

                    {/* Section B: Time, Food & Space */}
                    <tr className="bg-[#FAF7F2]">
                      <td
                        colSpan={summary.entries.length + 1}
                        className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[#7C7067]"
                      >
                        2. ช่วงเวลาจัดงาน อาหาร และข้อมูลสถานที่
                      </td>
                    </tr>

                    <tr>
                      <td className="p-3.5 text-[#4F4742] font-medium sm:sticky sm:left-0 bg-white border-r border-[#E6DDD1]">
                        ช่วงเวลา & เซ็ตอัพ
                      </td>
                      {summary.entries.map(({ venue }) => (
                        <td key={venue.id} className="p-3.5 border-r last:border-r-0 border-[#E6DDD1]">
                          <p className="font-medium text-[#2C2623]">{venue.timeSlotLabel || '—'}</p>
                          {(venue.eventStartTime || venue.eventEndTime) && (
                            <p className="text-xs text-[#6B6058] mt-0.5 tabular-nums">
                              เวลาจัดงาน: {venue.eventStartTime || '?'} – {venue.eventEndTime || '?'}
                              {venue.includedHours > 0 ? ` (${venue.includedHours} ชม.)` : ''}
                            </p>
                          )}
                          {venue.setupTime && (
                            <p className="text-xs text-[#6B6058] mt-0.5">เข้าเซ็ตอัพ: {venue.setupTime}</p>
                          )}
                          {venue.overtimeRatePerHour > 0 && (
                            <p className="text-xs text-[#92400E] mt-0.5 tabular-nums">
                              ค่าล่วงเวลา: {formatBaht(venue.overtimeRatePerHour)}/ชม.
                            </p>
                          )}
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-3.5 text-[#4F4742] font-medium sm:sticky sm:left-0 bg-white border-r border-[#E6DDD1]">
                        อาหารและเครื่องดื่ม
                      </td>
                      {summary.entries.map(({ venue }) => (
                        <td key={venue.id} className="p-3.5 border-r last:border-r-0 border-[#E6DDD1]">
                          <p className="font-medium text-[#2C2623]">{venue.foodStyle || '—'}</p>
                          {venue.foodSummary && (
                            <p className="text-xs text-[#6B6058] mt-0.5 leading-relaxed whitespace-pre-line">
                              {venue.foodSummary}
                            </p>
                          )}
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-3.5 text-[#4F4742] font-medium sm:sticky sm:left-0 bg-white border-r border-[#E6DDD1]">
                        ความจุ · ที่จอดรถ · มัดจำ
                      </td>
                      {summary.entries.map(({ venue }) => (
                        <td key={venue.id} className="p-3.5 border-r last:border-r-0 border-[#E6DDD1] text-xs space-y-1">
                          <p className="text-[#2C2623] tabular-nums">
                            รองรับสูงสุด: {venue.maxCapacity > 0 ? `${venue.maxCapacity} ท่าน` : 'ไม่ระบุ'}
                          </p>
                          <p className="text-[#6B6058]">ที่จอดรถ: {venue.parkingSpaces || 'ไม่ระบุ'}</p>
                          <p className="text-[#6B6058] tabular-nums">
                            เงินมัดจำ: {venue.depositAmount > 0 ? formatBaht(venue.depositAmount) : 'ไม่ระบุ'}
                          </p>
                        </td>
                      ))}
                    </tr>

                    {/* Section C: 6-Category Checklist Matrix */}
                    <tr className="bg-[#FAF7F2]">
                      <td
                        colSpan={summary.entries.length + 1}
                        className="px-4 py-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wide text-[#7C7067]">
                            3. เทียบรายการที่ได้และต้องหาเพิ่มแยกตาม 6 หมวด
                          </span>
                          <button
                            type="button"
                            onClick={toggleAllCategories}
                            className="text-xs font-medium text-[#964B5B] hover:underline no-print"
                          >
                            {allExpanded ? 'ย่อรายละเอียดทุกหมวด' : 'ขยายดูรายละเอียดครบทั้ง 6 หมวด'}
                          </button>
                        </div>
                      </td>
                    </tr>

                    {VENUE_INCLUSION_CATEGORIES.map((cat) => {
                      const isExpanded = expandedCategories[cat.id];
                      const itemNames = unifiedItemsByCategory[cat.id] || [];
                      return (
                        <React.Fragment key={cat.id}>
                          <tr className="bg-[#FAF7F2]/60 hover:bg-[#F5EFE6]/60">
                            <td className="p-3.5 font-semibold text-[#2C2623] sm:sticky sm:left-0 bg-[#FAF7F2] border-r border-[#E6DDD1]">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedCategories((prev) => ({
                                    ...prev,
                                    [cat.id]: !prev[cat.id],
                                  }))
                                }
                                className="w-full flex items-center justify-between gap-2 text-left min-h-[36px]"
                              >
                                <span>{cat.label}</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-4 h-4 text-[#7C7067] shrink-0" aria-hidden="true" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-[#7C7067] shrink-0" aria-hidden="true" />
                                )}
                              </button>
                            </td>
                            {summary.entries.map(({ venue, economics }) => {
                              const catStats = economics.byCategory[cat.id];
                              return (
                                <td
                                  key={venue.id}
                                  className="p-3.5 border-r last:border-r-0 border-[#E6DDD1] tabular-nums"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                                    <span className="font-semibold text-[#2F4F32]">
                                      รวม {catStats.included}/{catStats.required}
                                    </span>
                                    {catStats.extraCost > 0 ? (
                                      <span className="text-[#964B5B] font-medium">
                                        +{formatBaht(catStats.extraCost)}
                                      </span>
                                    ) : catStats.addon + catStats.missing > 0 ? (
                                      <span className="text-[#92400E]">
                                        ขาด/เพิ่ม {catStats.addon + catStats.missing} รายการ
                                      </span>
                                    ) : (
                                      <span className="text-[#5F7A61]">ครบหมวดนี้</span>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>

                          {isExpanded &&
                            (itemNames.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={summary.entries.length + 1}
                                  className="px-4 py-3 text-xs text-[#7C7067] italic"
                                >
                                  ยังไม่มีรายการในหมวด {cat.label} — กด “แก้ไข” ที่สถานที่เพื่อเพิ่มรายการเปรียบเทียบ
                                </td>
                              </tr>
                            ) : (
                              itemNames.map((itemName) => (
                                <tr key={`${cat.id}-${itemName}`} className="text-xs">
                                  <td className="pl-7 pr-3 py-2.5 text-[#4F4742] sm:sticky sm:left-0 bg-white border-r border-[#E6DDD1]">
                                    {itemName}
                                  </td>
                                  {summary.entries.map(({ venue }) => {
                                    const match = (venue.inclusions || []).find(
                                      (inc) => inc.category === cat.id && inc.name.trim() === itemName
                                    );
                                    if (!match) {
                                      return (
                                        <td
                                          key={venue.id}
                                          className="px-3.5 py-2.5 border-r last:border-r-0 border-[#E6DDD1] text-[#9E9287]"
                                        >
                                          ไม่ได้ระบุ
                                        </td>
                                      );
                                    }
                                    return (
                                      <td
                                        key={venue.id}
                                        className="px-3.5 py-2.5 border-r last:border-r-0 border-[#E6DDD1] tabular-nums"
                                      >
                                        {match.status === 'included' && (
                                          <span className="inline-flex items-center gap-1.5 text-[#2F4F32] font-medium">
                                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                            รวมแล้ว
                                          </span>
                                        )}
                                        {match.status === 'addon' && (
                                          <span className="inline-flex items-center gap-1.5 text-[#92400E] font-medium">
                                            <PlusCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                            จ่ายเพิ่ม {match.extraCost > 0 ? formatBaht(match.extraCost) : '(ยังไม่ระบุราคา)'}
                                          </span>
                                        )}
                                        {match.status === 'missing' && (
                                          <span className="inline-flex items-center gap-1.5 text-[#964B5B] font-medium">
                                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                            หาเอง {match.extraCost > 0 ? `~${formatBaht(match.extraCost)}` : '(ยังไม่ระบุราคา)'}
                                          </span>
                                        )}
                                        {match.status === 'not_needed' && (
                                          <span className="inline-flex items-center gap-1.5 text-[#7C7067]">
                                            <Minus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                            ไม่ใช้ในงานนี้
                                          </span>
                                        )}
                                        {match.note && (
                                          <p className="text-[11px] text-[#6B6058] mt-0.5">{match.note}</p>
                                        )}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))
                            ))}
                        </React.Fragment>
                      );
                    })}

                    {/* Section D: Pros, Cons & Actions */}
                    <tr className="bg-[#FAF7F2]">
                      <td
                        colSpan={summary.entries.length + 1}
                        className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[#7C7067]"
                      >
                        4. จุดเด่น ข้อควรระวัง และการดำเนินการ
                      </td>
                    </tr>

                    <tr>
                      <td className="p-3.5 text-[#4F4742] font-medium sm:sticky sm:left-0 bg-white border-r border-[#E6DDD1]">
                        จุดเด่น / ข้อควรระวัง
                      </td>
                      {summary.entries.map(({ venue }) => (
                        <td
                          key={venue.id}
                          className="p-3.5 border-r last:border-r-0 border-[#E6DDD1] text-xs space-y-2 align-top"
                        >
                          {venue.pros && (
                            <p className="text-[#2F4F32] leading-relaxed">
                              <span className="font-semibold">จุดเด่น:</span> {venue.pros}
                            </p>
                          )}
                          {venue.cons && (
                            <p className="text-[#964B5B] leading-relaxed">
                              <span className="font-semibold">ข้อควรระวัง:</span> {venue.cons}
                            </p>
                          )}
                          {!venue.pros && !venue.cons && <span className="text-[#9E9287]">—</span>}
                        </td>
                      ))}
                    </tr>

                    {canEdit && (
                      <tr className="no-print">
                        <td className="p-3.5 text-[#4F4742] font-medium sm:sticky sm:left-0 bg-white border-r border-[#E6DDD1]">
                          ดำเนินการ
                        </td>
                        {summary.entries.map(({ venue }) => {
                          const syncedBudgetExists =
                            Boolean(venue.budgetSyncedId) &&
                            budgetItems.some((b) => b.id === venue.budgetSyncedId);
                          return (
                            <td
                              key={venue.id}
                              className="p-3.5 border-r last:border-r-0 border-[#E6DDD1] align-top"
                            >
                              <div className="flex flex-col gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSyncTarget(venue);
                                    setSyncBasis('all_in');
                                  }}
                                  className="w-full px-3 py-2 rounded-xl border border-[#DDD3C5] bg-white text-xs font-medium text-[#2C2623] hover:bg-[#F3EDE3] min-h-[40px] inline-flex items-center justify-center gap-1.5"
                                >
                                  <Wallet className="w-3.5 h-3.5 text-[#964B5B]" aria-hidden="true" />
                                  {syncedBudgetExists ? 'อัปเดตในงบประมาณ' : 'ส่งเข้างบประมาณ'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectVenueTarget(venue)}
                                  className="w-full px-3 py-2 rounded-xl border border-[#C9DBC9] bg-[#EEF3EE] text-xs font-medium text-[#2F4F32] hover:bg-[#E1ECE1] min-h-[40px] inline-flex items-center justify-center gap-1.5"
                                >
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  เลือกเป็นสถานที่จัดงาน
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(venue)}
                                  className="w-full px-3 py-1.5 rounded-xl text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2] min-h-[36px] inline-flex items-center justify-center gap-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  ลบรายการนี้
                                </button>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* CARDS VIEW */}
          {viewMode === 'cards' && (
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {summary.entries.map(({ venue, economics, deltaVsCheapestAllIn }) => {
                const isBest = summary.entries.length >= 2 && summary.cheapestAllInId === venue.id;
                const syncedBudgetExists =
                  Boolean(venue.budgetSyncedId) && budgetItems.some((b) => b.id === venue.budgetSyncedId);
                return (
                  <article
                    key={venue.id}
                    className={`bg-white border rounded-2xl p-5 space-y-4 ${
                      isBest ? 'border-[#5F7A61]' : 'border-[#E6DDD1]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className={STATUS_BADGE_STYLES[venue.status]}>
                            {VENUE_STATUS_LABELS[venue.status]}
                          </span>
                          {isBest && <span className="text-[#2F4F32] font-semibold">· รวมสุทธิคุ้มสุด</span>}
                          {syncedBudgetExists && (
                            <span className="text-[#5F7A61]">· ส่งเข้างบแล้ว</span>
                          )}
                        </div>
                        <h3 className="mt-1 font-serif text-xl font-semibold text-[#2C2623]">
                          {venue.name}
                        </h3>
                        {venue.packageName && (
                          <p className="text-sm text-[#6B6058]">{venue.packageName}</p>
                        )}
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-xs text-[#6B6058]">รวมสุทธิทั้งหมด</p>
                        <p className={`text-xl font-bold ${isBest ? 'text-[#2F4F32]' : 'text-[#2C2623]'}`}>
                          {formatBaht(economics.trueAllInTotal)}
                        </p>
                        {economics.costPerGuest > 0 && (
                          <p className="text-xs text-[#6B6058]">
                            {formatBaht(economics.costPerGuest)} / ท่าน
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Cost Breakdown Table */}
                    <div className="bg-[#FAF7F2] rounded-xl p-3.5 space-y-1.5 text-xs tabular-nums">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#6B6058]">
                          แพ็กเกจตั้งต้น {venue.priceIsPlusPlus ? `(++ SC ${venue.serviceChargePct}% + VAT ${venue.vatPct}%)` : '(Net)'}
                        </span>
                        <span className="font-medium text-[#2C2623]">{formatBaht(economics.basePackageNet)}</span>
                      </div>
                      {economics.extraGuestCostNet > 0 && (
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6B6058]">
                            แขกเพิ่ม {economics.extraGuestsCount} ท่าน
                          </span>
                          <span className="font-medium text-[#2C2623]">{formatBaht(economics.extraGuestCostNet)}</span>
                        </div>
                      )}
                      {economics.addonItemsTotal > 0 && (
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6B6058]">จ่ายเพิ่มกับสถานที่ ({economics.addonCount} รายการ)</span>
                          <span className="font-medium text-[#92400E]">{formatBaht(economics.addonItemsTotal)}</span>
                        </div>
                      )}
                      {economics.missingSelfSourceTotal > 0 && (
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6B6058]">ต้องหาจ้าง/ซื้อเพิ่มเอง ({economics.missingCount} รายการ)</span>
                          <span className="font-medium text-[#964B5B]">{formatBaht(economics.missingSelfSourceTotal)}</span>
                        </div>
                      )}
                      {economics.extraFeesTotal + economics.overtimeCost > 0 && (
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6B6058]">ค่านำเข้าและค่าล่วงเวลา</span>
                          <span className="font-medium text-[#2C2623]">
                            {formatBaht(economics.extraFeesTotal + economics.overtimeCost)}
                          </span>
                        </div>
                      )}
                      {summary.entries.length >= 2 && deltaVsCheapestAllIn > 0 && (
                        <div className="pt-1.5 border-t border-[#E6DDD1] flex justify-between gap-2 text-[#964B5B]">
                          <span>ส่วนต่างเทียบตัวเลือกคุ้มสุด</span>
                          <span className="font-semibold">+{formatBaht(deltaVsCheapestAllIn)}</span>
                        </div>
                      )}
                    </div>

                    {/* Key Metadata */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#4F4742]">
                      <div className="flex items-start gap-2">
                        <Clock className="w-4 h-4 text-[#7C7067] shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <p className="font-medium text-[#2C2623]">{venue.timeSlotLabel || 'ยังไม่ระบุช่วงเวลา'}</p>
                          {(venue.eventStartTime || venue.eventEndTime) && (
                            <p className="text-[#6B6058] tabular-nums">
                              {venue.eventStartTime || '?'} – {venue.eventEndTime || '?'}
                              {venue.setupTime ? ` · เซ็ตอัพ ${venue.setupTime}` : ''}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <Utensils className="w-4 h-4 text-[#7C7067] shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <p className="font-medium text-[#2C2623]">{venue.foodStyle || 'ยังไม่ระบุอาหาร'}</p>
                          {venue.foodSummary && <p className="text-[#6B6058] line-clamp-2">{venue.foodSummary}</p>}
                        </div>
                      </div>
                    </div>

                    {/* 6 Category Coverage Summary */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#3E3632]">ความครบของแพ็กเกจ (6 หมวด)</span>
                        <span className="font-semibold tabular-nums text-[#2C2623]">
                          {economics.coveragePct}% ({economics.includedCount}/{economics.requiredCount})
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs tabular-nums">
                        {VENUE_INCLUSION_CATEGORIES.map((cat) => {
                          const s = economics.byCategory[cat.id];
                          return (
                            <div
                              key={cat.id}
                              className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#EFE8DC]"
                            >
                              <p className="text-[#6B6058] truncate">{cat.shortLabel}</p>
                              <p className="font-medium text-[#2C2623]">
                                รวม {s.included}/{s.required}
                                {s.extraCost > 0 ? ` · +${formatBaht(s.extraCost)}` : ''}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Contact */}
                    {(venue.contactName || venue.phone || venue.websiteUrl) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B6058] pt-1">
                        {venue.contactName && <span>ผู้ติดต่อ: {venue.contactName}</span>}
                        {venue.phone && (
                          <a href={`tel:${venue.phone}`} className="inline-flex items-center gap-1 text-[#964B5B] hover:underline">
                            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                            {venue.phone}
                          </a>
                        )}
                        {venue.websiteUrl && (
                          <a
                            href={venue.websiteUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#964B5B] hover:underline"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            ดูลิงก์แพ็กเกจ
                          </a>
                        )}
                      </div>
                    )}

                    {/* Card Actions */}
                    {canEdit && (
                      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#EFE8DC] no-print">
                        <button
                          type="button"
                          onClick={() => openEditModal(venue, 'inclusions')}
                          className={BTN_SECONDARY}
                        >
                          <ListChecks className="w-4 h-4" aria-hidden="true" />
                          เช็กรายการที่ได้
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(venue, 'info')}
                          className={BTN_SECONDARY}
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                          แก้ไข
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSyncTarget(venue);
                            setSyncBasis('all_in');
                          }}
                          className={BTN_SECONDARY}
                        >
                          <Wallet className="w-4 h-4" aria-hidden="true" />
                          {syncedBudgetExists ? 'อัปเดตงบ' : 'ส่งเข้างบ'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectVenueTarget(venue)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C9DBC9] bg-[#EEF3EE] text-[#2F4F32] text-xs font-semibold hover:bg-[#E1ECE1] min-h-[44px]"
                        >
                          <Building2 className="w-4 h-4" aria-hidden="true" />
                          เลือกสถานที่นี้
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(venue)}
                          className={BTN_GHOST_DANGER}
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                          ลบ
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
          )}
        </>
      )}

      {/* ADD / EDIT VENUE MODAL */}
      <ModalDialog
        open={modalOpen}
        title={editingId ? 'แก้ไขข้อมูลสถานที่และแพ็กเกจ' : 'เพิ่มสถานที่จัดงานเพื่อเปรียบเทียบ'}
        onClose={() => !saving && setModalOpen(false)}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveSubmit} className="space-y-5">
          {/* Modal Section Tabs */}
          <div className="grid grid-cols-3 gap-1.5 bg-[#EFE8DC] p-1 rounded-xl">
            {(
              [
                { id: 'info', label: '1. ข้อมูล & เวลา' },
                { id: 'pricing', label: '2. ราคา & ค่านำเข้า' },
                { id: 'inclusions', label: `3. สิ่งที่ได้ (${draft.inclusions.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setModalTab(tab.id)}
                className={`px-2.5 py-2 rounded-lg text-xs sm:text-sm font-medium min-h-[42px] transition-colors ${
                  modalTab === tab.id
                    ? 'bg-white text-[#964B5B] shadow-xs'
                    : 'text-[#5C534C] hover:text-[#2C2623]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB 1: Basic Info, Time Slot & Food */}
          {modalTab === 'info' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLASS} htmlFor="venue-name-input">
                    ชื่อสถานที่จัดงาน *
                  </label>
                  <input
                    id="venue-name-input"
                    required
                    maxLength={160}
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder="เช่น โรงแรม / เรือนไทย / สตูดิโอ"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="venue-package-input">
                    ชื่อแพ็กเกจ
                  </label>
                  <input
                    id="venue-package-input"
                    maxLength={160}
                    value={draft.packageName}
                    onChange={(e) => setDraft({ ...draft, packageName: e.target.value })}
                    placeholder="เช่น แพ็กเกจพิธีเช้า + เลี้ยงเที่ยง 200 ท่าน"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS} htmlFor="venue-location-input">
                    ทำเล / ที่อยู่ย่อ
                  </label>
                  <input
                    id="venue-location-input"
                    maxLength={240}
                    value={draft.location}
                    onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                    placeholder="เช่น สุขุมวิท / ริมแม่น้ำเจ้าพระยา / ราชพฤกษ์"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="venue-status-select">
                    สถานะการพิจารณา
                  </label>
                  <select
                    id="venue-status-select"
                    value={draft.status}
                    onChange={(e) =>
                      setDraft({ ...draft, status: e.target.value as VenueComparisonStatus })
                    }
                    className={INPUT_CLASS}
                  >
                    {(Object.keys(VENUE_STATUS_LABELS) as VenueComparisonStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {VENUE_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Time Slot & Schedule */}
              <div className="bg-white border border-[#E6DDD1] rounded-xl p-4 space-y-3">
                <p className="text-sm font-semibold text-[#2C2623]">ช่วงเวลาจัดงานและเงื่อนไขเวลา</p>
                <div className="flex flex-wrap gap-1.5">
                  {TIME_SLOT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDraft({ ...draft, timeSlotLabel: preset })}
                      className={`px-2.5 py-1.5 rounded-lg text-xs border min-h-[36px] ${
                        draft.timeSlotLabel === preset
                          ? 'bg-[#964B5B] text-white border-[#964B5B]'
                          : 'bg-[#FAF7F2] text-[#5C534C] border-[#E6DDD1] hover:bg-[#EFE8DC]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLASS}>ระบุช่วงเวลาจัดงาน</label>
                    <input
                      maxLength={120}
                      value={draft.timeSlotLabel}
                      onChange={(e) => setDraft({ ...draft, timeSlotLabel: e.target.value })}
                      placeholder="เช่น พิธีเช้า + เลี้ยงเที่ยง"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>เวลาเข้าเซ็ตอัพได้</label>
                    <input
                      maxLength={80}
                      value={draft.setupTime}
                      onChange={(e) => setDraft({ ...draft, setupTime: e.target.value })}
                      placeholder="เช่น ล่วงหน้า 1 คืน 22:00 หรือ 05:00"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className={LABEL_CLASS}>เวลาเริ่มงาน</label>
                    <input
                      type="time"
                      value={draft.eventStartTime}
                      onChange={(e) => setDraft({ ...draft, eventStartTime: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>เวลาเลิกงาน</label>
                    <input
                      type="time"
                      value={draft.eventEndTime}
                      onChange={(e) => setDraft({ ...draft, eventEndTime: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>ชั่วโมงที่รวม (ชม.)</label>
                    <input
                      type="number"
                      min={0}
                      max={72}
                      step="0.5"
                      value={draft.includedHours || ''}
                      onChange={(e) => setDraft({ ...draft, includedHours: Number(e.target.value) || 0 })}
                      placeholder="เช่น 8"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>ค่าล่วงเวลา (บาท/ชม.)</label>
                    <input
                      type="number"
                      min={0}
                      value={draft.overtimeRatePerHour || ''}
                      onChange={(e) =>
                        setDraft({ ...draft, overtimeRatePerHour: Number(e.target.value) || 0 })
                      }
                      placeholder="0"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>

              {/* Food & Capacity */}
              <div className="bg-white border border-[#E6DDD1] rounded-xl p-4 space-y-3">
                <p className="text-sm font-semibold text-[#2C2623]">อาหาร ความจุ และที่จอดรถ</p>
                <div className="flex flex-wrap gap-1.5">
                  {FOOD_STYLE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDraft({ ...draft, foodStyle: preset })}
                      className={`px-2.5 py-1.5 rounded-lg text-xs border min-h-[36px] ${
                        draft.foodStyle === preset
                          ? 'bg-[#964B5B] text-white border-[#964B5B]'
                          : 'bg-[#FAF7F2] text-[#5C534C] border-[#E6DDD1] hover:bg-[#EFE8DC]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL_CLASS}>รูปแบบอาหาร</label>
                    <input
                      maxLength={100}
                      value={draft.foodStyle}
                      onChange={(e) => setDraft({ ...draft, foodStyle: e.target.value })}
                      placeholder="เช่น โต๊ะจีน 8 อย่าง / บุฟเฟต์นานาชาติ"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>ความจุสูงสุดของห้อง (ท่าน)</label>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      value={draft.maxCapacity || ''}
                      onChange={(e) => setDraft({ ...draft, maxCapacity: Number(e.target.value) || 0 })}
                      placeholder="เช่น 300"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
                <div>
                  <label className={LABEL_CLASS}>รายละเอียดอาหาร/เครื่องดื่มในแพ็กเกจ</label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={draft.foodSummary}
                    onChange={(e) => setDraft({ ...draft, foodSummary: e.target.value })}
                    placeholder="เช่น โต๊ะจีน 20 โต๊ะ (โต๊ะละ 10 ท่าน) + น้ำอัดลมฟรี 4 ชม. + คอฟฟี่เบรก 50 ที่"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={LABEL_CLASS}>ที่จอดรถ</label>
                    <input
                      maxLength={120}
                      value={draft.parkingSpaces}
                      onChange={(e) => setDraft({ ...draft, parkingSpaces: e.target.value })}
                      placeholder="เช่น จอดได้ 150 คัน ฟรี 6 ชม."
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>ผู้ติดต่อ / เซลล์</label>
                    <input
                      maxLength={120}
                      value={draft.contactName}
                      onChange={(e) => setDraft({ ...draft, contactName: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>เบอร์โทร</label>
                    <input
                      maxLength={40}
                      value={draft.phone}
                      onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
                <div>
                  <label className={LABEL_CLASS}>ลิงก์ใบเสนอราคา / เว็บไซต์สถานที่</label>
                  <input
                    maxLength={600}
                    value={draft.websiteUrl}
                    onChange={(e) => setDraft({ ...draft, websiteUrl: e.target.value })}
                    placeholder="https://..."
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Pros, Cons, Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>จุดเด่น</label>
                  <textarea
                    rows={2}
                    maxLength={800}
                    value={draft.pros}
                    onChange={(e) => setDraft({ ...draft, pros: e.target.value })}
                    placeholder="เช่น ห้องสวย อาหารอร่อย เดินทางติดรถไฟฟ้า"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>ข้อควรระวัง</label>
                  <textarea
                    rows={2}
                    maxLength={800}
                    value={draft.cons}
                    onChange={(e) => setDraft({ ...draft, cons: e.target.value })}
                    placeholder="เช่น ค่านำเข้าตกแต่งสูง ต้องเลิกงานตรงเวลา"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div>
                <label className={LABEL_CLASS}>หมายเหตุเพิ่มเติม</label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.notes}
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          )}

          {/* TAB 2: Pricing, ++ Taxes & Extra/Bring-In Fees */}
          {modalTab === 'pricing' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E6DDD1] rounded-xl p-4 space-y-4">
                <p className="text-sm font-semibold text-[#2C2623]">ราคาแพ็กเกจตั้งต้นและภาษี</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={LABEL_CLASS} htmlFor="venue-base-price">
                      ราคาแพ็กเกจตั้งต้น (บาท)
                    </label>
                    <input
                      id="venue-base-price"
                      type="number"
                      min={0}
                      value={draft.basePrice || ''}
                      onChange={(e) => setDraft({ ...draft, basePrice: Number(e.target.value) || 0 })}
                      placeholder="เช่น 220000"
                      className={`${INPUT_CLASS} tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS} htmlFor="venue-deposit-amount">
                      เงินมัดจำจองสถานที่ (บาท)
                    </label>
                    <input
                      id="venue-deposit-amount"
                      type="number"
                      min={0}
                      value={draft.depositAmount || ''}
                      onChange={(e) => setDraft({ ...draft, depositAmount: Number(e.target.value) || 0 })}
                      placeholder="เช่น 50000"
                      className={`${INPUT_CLASS} tabular-nums`}
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={draft.priceIsPlusPlus}
                    onChange={(e) => setDraft({ ...draft, priceIsPlusPlus: e.target.checked })}
                    className="mt-1 rounded border-[#C8BCB0] text-[#964B5B] focus:ring-[#964B5B]"
                  />
                  <span className="text-sm text-[#2C2623]">
                    ราคานี้เป็นแบบ <strong>++</strong> (ยังไม่รวม Service Charge และ VAT)
                  </span>
                </label>

                {draft.priceIsPlusPlus && (
                  <div className="grid grid-cols-2 gap-4 pl-6">
                    <div>
                      <label className={LABEL_CLASS}>Service Charge (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        value={draft.serviceChargePct}
                        onChange={(e) =>
                          setDraft({ ...draft, serviceChargePct: Number(e.target.value) || 0 })
                        }
                        className={`${INPUT_CLASS} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>VAT (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.5"
                        value={draft.vatPct}
                        onChange={(e) => setDraft({ ...draft, vatPct: Number(e.target.value) || 0 })}
                        className={`${INPUT_CLASS} tabular-nums`}
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#EFE8DC]">
                  <div>
                    <label className={LABEL_CLASS} htmlFor="venue-included-guests">
                      จำนวนแขกที่รวมในแพ็ก (ท่าน)
                    </label>
                    <input
                      id="venue-included-guests"
                      type="number"
                      min={0}
                      max={50000}
                      value={draft.includedGuests || ''}
                      onChange={(e) =>
                        setDraft({ ...draft, includedGuests: Number(e.target.value) || 0 })
                      }
                      placeholder="เช่น 200"
                      className={`${INPUT_CLASS} tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS} htmlFor="venue-extra-guest-price">
                      เพิ่มแขกเกิน (บาท/ท่าน)
                    </label>
                    <input
                      id="venue-extra-guest-price"
                      type="number"
                      min={0}
                      value={draft.extraGuestPrice || ''}
                      onChange={(e) =>
                        setDraft({ ...draft, extraGuestPrice: Number(e.target.value) || 0 })
                      }
                      placeholder="เช่น 1200"
                      className={`${INPUT_CLASS} tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>คาดว่าเกินเวลา (ชม.)</label>
                    <input
                      type="number"
                      min={0}
                      max={24}
                      step="0.5"
                      value={draft.estimatedOvertimeHours || ''}
                      onChange={(e) =>
                        setDraft({ ...draft, estimatedOvertimeHours: Number(e.target.value) || 0 })
                      }
                      placeholder="0"
                      className={`${INPUT_CLASS} tabular-nums`}
                    />
                  </div>
                </div>
              </div>

              {/* Bring-in & Hidden Extra Fees */}
              <div className="bg-white border border-[#E6DDD1] rounded-xl p-4 space-y-3">
                <div>
                  <p className="text-sm font-semibold text-[#2C2623]">
                    ค่านำเข้า (Bring-in Fee) และค่าใช้จ่ายแฝงอื่น ๆ
                  </p>
                  <p className="text-xs text-[#6B6058] mt-0.5">
                    เช่น ค่านำเข้าตกแต่งภายนอก ค่านำเข้าวงดนตรี ค่าเปิดขวด หรือค่าเช่าสถานที่เพิ่ม
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_EXTRA_FEE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleAddExtraFee(preset)}
                      className="px-2.5 py-1.5 rounded-lg text-xs border border-[#E6DDD1] bg-[#FAF7F2] text-[#4F4742] hover:bg-[#EFE8DC] min-h-[36px]"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>

                {draft.extraFees.length > 0 && (
                  <div className="space-y-2">
                    {draft.extraFees.map((fee) => (
                      <div key={fee.id} className="flex flex-col sm:flex-row gap-2">
                        <input
                          maxLength={120}
                          value={fee.label}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              extraFees: prev.extraFees.map((f) =>
                                f.id === fee.id ? { ...f, label: e.target.value } : f
                              ),
                            }))
                          }
                          placeholder="ชื่อค่าใช้จ่าย"
                          className={`${INPUT_CLASS} flex-1`}
                        />
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            value={fee.amount || ''}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                extraFees: prev.extraFees.map((f) =>
                                  f.id === fee.id
                                    ? { ...f, amount: Number(e.target.value) || 0 }
                                    : f
                                ),
                              }))
                            }
                            placeholder="จำนวนเงิน (บาท)"
                            className={`${INPUT_CLASS} sm:w-40 tabular-nums`}
                          />
                          <button
                            type="button"
                            aria-label={`ลบ ${fee.label}`}
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                extraFees: prev.extraFees.filter((f) => f.id !== fee.id),
                              }))
                            }
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#991B1B] hover:bg-[#FEF2F2]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#EFE8DC]">
                  <input
                    maxLength={120}
                    value={newFeeLabel}
                    onChange={(e) => setNewFeeLabel(e.target.value)}
                    placeholder="เพิ่มรายการค่าใช้จ่ายอื่น ๆ..."
                    className={`${INPUT_CLASS} flex-1`}
                  />
                  <input
                    type="number"
                    min={0}
                    value={newFeeAmount}
                    onChange={(e) => setNewFeeAmount(e.target.value)}
                    placeholder="บาท"
                    className={`${INPUT_CLASS} sm:w-32 tabular-nums`}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddExtraFee()}
                    className={BTN_SECONDARY}
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    เพิ่มค่าใช้จ่าย
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: 6-Category Inclusions & Missing Cost Estimator */}
          {modalTab === 'inclusions' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F5EFE6] border border-[#E6DDD1] rounded-xl p-3 text-xs">
                <p className="text-[#4F4742]">
                  ติ๊กว่าแต่ละรายการ <strong>รวมในแพ็กเกจ</strong>, <strong>จ่ายเพิ่มกับสถานที่</strong>,{' '}
                  <strong>หาจ้างเอง</strong> หรือ <strong>ไม่ใช้</strong> พร้อมใส่ราคาประเมินเพื่อคำนวณความคุ้มค่าจริง
                </p>
                <button
                  type="button"
                  onClick={handleLoadMissingStandardInclusions}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#D8CEC0] text-[#964B5B] font-medium hover:bg-[#FDF6F7] min-h-[36px] shrink-0"
                >
                  เติมรายการมาตรฐานงานแต่งไทยที่ขาด
                </button>
              </div>

              {/* 6 Category Selector */}
              <div className="flex flex-wrap gap-1.5">
                {VENUE_INCLUSION_CATEGORIES.map((cat) => {
                  const catItems = draft.inclusions.filter((i) => i.category === cat.id);
                  const includedCount = catItems.filter((i) => i.status === 'included').length;
                  const active = activeInclusionCat === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveInclusionCat(cat.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-medium border min-h-[40px] transition-colors ${
                        active
                          ? 'bg-[#964B5B] text-white border-[#964B5B]'
                          : 'bg-white text-[#4F4742] border-[#E6DDD1] hover:bg-[#F3EDE3]'
                      }`}
                    >
                      {cat.shortLabel} ({includedCount}/{catItems.length})
                    </button>
                  );
                })}
              </div>

              {/* Items inside selected category */}
              <div className="space-y-2.5">
                {draft.inclusions
                  .filter((inc) => inc.category === activeInclusionCat)
                  .map((inc) => {
                    const needsPrice = inc.status === 'addon' || inc.status === 'missing';
                    return (
                      <div
                        key={inc.id}
                        className="bg-white border border-[#E6DDD1] rounded-xl p-3 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium text-[#2C2623]">{inc.name}</p>
                          <button
                            type="button"
                            aria-label={`ลบรายการ ${inc.name}`}
                            onClick={() => handleRemoveInclusion(inc.id)}
                            className="p-1.5 rounded-lg text-[#7C7067] hover:text-[#991B1B] hover:bg-[#FEF2F2] shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {(
                            [
                              { st: 'included', label: 'รวมแล้ว', activeCls: 'bg-[#EEF3EE] border-[#5F7A61] text-[#2F4F32]' },
                              { st: 'addon', label: 'จ่ายเพิ่ม', activeCls: 'bg-[#FFFBEB] border-[#D97706] text-[#92400E]' },
                              { st: 'missing', label: 'หาจ้างเอง', activeCls: 'bg-[#FDF2F4] border-[#964B5B] text-[#964B5B]' },
                              { st: 'not_needed', label: 'ไม่ใช้', activeCls: 'bg-[#F3EDE3] border-[#9E9287] text-[#5C534C]' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.st}
                              type="button"
                              onClick={() =>
                                handleUpdateInclusion(inc.id, { status: opt.st })
                              }
                              className={`px-2 py-1.5 rounded-lg text-xs font-medium border min-h-[38px] transition-colors ${
                                inc.status === opt.st
                                  ? opt.activeCls
                                  : 'bg-[#FAF7F2] border-[#E6DDD1] text-[#6B6058] hover:bg-[#EFE8DC]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>

                        {needsPrice && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                            <div>
                              <label className="block text-[11px] font-medium text-[#6B6058] mb-1">
                                {inc.status === 'addon'
                                  ? 'ราคาจ่ายเพิ่มกับสถานที่ (บาท)'
                                  : 'ราคาประเมินหาจ้าง/ซื้อเพิ่มเอง (บาท)'}
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={inc.extraCost || ''}
                                onChange={(e) =>
                                  handleUpdateInclusion(inc.id, {
                                    extraCost: Number(e.target.value) || 0,
                                  })
                                }
                                placeholder="0"
                                className="w-full rounded-lg border border-[#DDD3C5] bg-[#FAF7F2] px-3 py-2 text-xs tabular-nums min-h-[40px]"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-[#6B6058] mb-1">
                                โน้ตสั้น ๆ (ถ้ามี)
                              </label>
                              <input
                                maxLength={200}
                                value={inc.note}
                                onChange={(e) =>
                                  handleUpdateInclusion(inc.id, { note: e.target.value })
                                }
                                placeholder="เช่น รวมดอกไม้สด / เช่าร้านนอก"
                                className="w-full rounded-lg border border-[#DDD3C5] bg-[#FAF7F2] px-3 py-2 text-xs min-h-[40px]"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>

              {/* Add custom inclusion item */}
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#E6DDD1]">
                <input
                  maxLength={160}
                  value={customInclusionName}
                  onChange={(e) => setCustomInclusionName(e.target.value)}
                  placeholder={`เพิ่มรายการเองในหมวด${
                    VENUE_INCLUSION_CATEGORIES.find((c) => c.id === activeInclusionCat)?.shortLabel || ''
                  }...`}
                  className={`${INPUT_CLASS} flex-1`}
                />
                <button
                  type="button"
                  onClick={handleAddCustomInclusion}
                  className={BTN_SECONDARY}
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  เพิ่มรายการ
                </button>
              </div>
            </div>
          )}

          {/* Live Calculated Footer Preview */}
          <div className="bg-[#F5EFE6] border border-[#E6DDD1] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 tabular-nums">
            <div className="text-xs space-y-0.5">
              <p className="text-[#6B6058]">
                แพ็กเกจสุทธิ {formatBaht(modalPreviewEconomics.basePackageNet)} + ค่าเพิ่ม/หาเอง/นำเข้า{' '}
                {formatBaht(modalPreviewEconomics.additionalCostsTotal)}
              </p>
              <p className="text-sm font-bold text-[#2C2623]">
                รวมสุทธิที่ต้องจ่ายจริง: {formatBaht(modalPreviewEconomics.trueAllInTotal)}
                {modalPreviewEconomics.costPerGuest > 0
                  ? ` (${formatBaht(modalPreviewEconomics.costPerGuest)}/ท่าน)`
                  : ''}
              </p>
            </div>
            <div className="text-xs text-[#5F7A61] font-medium">
              ความครบแพ็กเกจ {modalPreviewEconomics.coveragePct}% ({modalPreviewEconomics.includedCount}/
              {modalPreviewEconomics.requiredCount})
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#E6DDD1]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={saving}
              className={BTN_SECONDARY}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              data-testid="save-venue-compare-btn"
              className={BTN_PRIMARY}
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกสถานที่'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* SYNC TO BUDGET CONFIRMATION MODAL */}
      <ModalDialog
        open={Boolean(syncTarget)}
        title="ส่งยอดสถานที่เข้างบประมาณ"
        onClose={() => !syncingBudget && setSyncTarget(null)}
      >
        {syncTarget && (() => {
          const econ = calculateVenueEconomics(syncTarget, targetGuestCount);
          const existingBudget = syncTarget.budgetSyncedId
            ? budgetItems.find((b) => b.id === syncTarget.budgetSyncedId)
            : undefined;
          return (
            <div className="space-y-4">
              <p className="text-sm text-[#4F4742]">
                {existingBudget
                  ? `สถานที่ "${syncTarget.name}" เคยส่งเข้างบประมาณแล้ว ระบบจะอัปเดตรายการเดิมแทนการสร้างซ้ำ`
                  : `เลือกยอดที่ต้องการส่งสำหรับ "${syncTarget.name}" ไปบันทึกในหน้างบประมาณ (หมวดสถานที่)`}
              </p>

              <div className="space-y-2.5">
                <label className="flex items-start gap-3 p-3.5 rounded-xl border border-[#DDD3C5] bg-white cursor-pointer">
                  <input
                    type="radio"
                    name="venue-sync-basis"
                    checked={syncBasis === 'all_in'}
                    onChange={() => setSyncBasis('all_in')}
                    className="mt-1 text-[#964B5B]"
                  />
                  <div className="text-sm tabular-nums">
                    <p className="font-semibold text-[#2C2623]">
                      ยอดรวมสุทธิทั้งหมด — {formatBaht(econ.trueAllInTotal)}
                    </p>
                    <p className="text-xs text-[#6B6058] mt-0.5">
                      รวมแพ็กเกจ ภาษี ++ แขกเพิ่ม ของต้องจ่ายเพิ่ม/หาเอง และค่านำเข้าแล้ว
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3.5 rounded-xl border border-[#DDD3C5] bg-white cursor-pointer">
                  <input
                    type="radio"
                    name="venue-sync-basis"
                    checked={syncBasis === 'base_net'}
                    onChange={() => setSyncBasis('base_net')}
                    className="mt-1 text-[#964B5B]"
                  />
                  <div className="text-sm tabular-nums">
                    <p className="font-semibold text-[#2C2623]">
                      เฉพาะยอดแพ็กเกจสถานที่สุทธิ — {formatBaht(econ.basePackageNet)}
                    </p>
                    <p className="text-xs text-[#6B6058] mt-0.5">
                      เหมาะเมื่อคุณแยกบันทึกรายการตกแต่ง/พิธีกรไว้ในหมวดงบอื่นต่างหากแล้ว
                    </p>
                  </div>
                </label>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSyncTarget(null)}
                  disabled={syncingBudget}
                  className={BTN_SECONDARY}
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSyncBudget}
                  disabled={syncingBudget}
                  data-testid="confirm-venue-sync-budget-btn"
                  className={BTN_PRIMARY}
                >
                  {syncingBudget ? 'กำลังบันทึก...' : existingBudget ? 'อัปเดตงบประมาณ' : 'ยืนยันส่งเข้างบประมาณ'}
                </button>
              </div>
            </div>
          );
        })()}
      </ModalDialog>

      {/* SELECT AS WEDDING VENUE CONFIRMATION MODAL */}
      <ModalDialog
        open={Boolean(selectVenueTarget)}
        title="ยืนยันตั้งเป็นสถานที่จัดงานหลัก"
        onClose={() => !selectingVenue && setSelectVenueTarget(null)}
      >
        {selectVenueTarget && (
          <div className="space-y-4">
            <p className="text-sm text-[#4F4742] leading-relaxed">
              ต้องการตั้ง <strong>{selectVenueTarget.name}</strong>
              {selectVenueTarget.location ? ` (${selectVenueTarget.location})` : ''} เป็นสถานที่จัดงานหลักในตั้งค่างาน
              และเปลี่ยนสถานะเป็น “เลือกสถานที่นี้” ใช่หรือไม่?
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setSelectVenueTarget(null)}
                disabled={selectingVenue}
                className={BTN_SECONDARY}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmSelectWeddingVenue}
                disabled={selectingVenue}
                className={BTN_PRIMARY}
              >
                {selectingVenue ? 'กำลังบันทึก...' : 'ยืนยันเลือกสถานที่นี้'}
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* DELETE CONFIRMATION MODAL */}
      <ModalDialog
        open={Boolean(deleteTarget)}
        title="ยืนยันลบสถานที่ออกจากรายการเปรียบเทียบ"
        onClose={() => !deleting && setDeleteTarget(null)}
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-[#4F4742]">
              ต้องการลบ <strong>{deleteTarget.name}</strong> ออกจากตารางเปรียบเทียบใช่หรือไม่?
              (รายการในงบประมาณที่เคยส่งไว้จะไม่ถูกลบตาม)
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className={BTN_SECONDARY}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#991B1B] text-white text-sm font-medium hover:bg-[#7F1D1D] disabled:opacity-50 min-h-[44px]"
              >
                {deleting ? 'กำลังลบ...' : 'ยืนยันลบ'}
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
