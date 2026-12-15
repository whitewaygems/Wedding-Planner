import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BedDouble,
  Bus,
  CalendarDays,
  CheckCircle2,
  Download,
  Edit3,
  Plus,
  Printer,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  BudgetItem,
  GuestItem,
  HelperItem,
  LodgingPayer,
  ShuttleItem,
  SPECIAL_NEEDS_OPTIONS,
  TravelGroupItem,
  WeddingDoc,
} from '../../types/wedding';
import {
  computeCoupleTravelBudgetCandidates,
  computeShuttleOccupancy,
  getTravelGroupHeadcount,
  summarizeTravelByDate,
  TravelBudgetCandidate,
} from '../../utils/operationsLogic';
import { downloadCsvFile, formatBaht, formatThaiDate } from '../../utils/thaiFormat';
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

const PAYER_LABEL: Record<LodgingPayer, string> = {
  couple: 'คู่บ่าวสาวจ่าย',
  guest: 'แขกจ่ายเอง',
  family: 'ครอบครัว/ผู้ใหญ่จ่าย',
};

export function TravelLodgingView({
  wedding,
  guests,
  helpers,
  travelGroups,
  shuttles,
  budgetItems,
  canEdit,
  onSaveGroup,
  onDeleteGroup,
  onSaveShuttle,
  onDeleteShuttle,
  onSyncCandidatesToBudget,
}: {
  wedding: WeddingDoc;
  guests: GuestItem[];
  helpers: HelperItem[];
  travelGroups: TravelGroupItem[];
  shuttles: ShuttleItem[];
  budgetItems: BudgetItem[];
  canEdit: boolean;
  onSaveGroup: (
    id: string | null,
    data: Omit<TravelGroupItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteGroup: (id: string) => Promise<void>;
  onSaveShuttle: (
    id: string | null,
    data: Omit<ShuttleItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteShuttle: (id: string) => Promise<void>;
  onSyncCandidatesToBudget: (candidates: TravelBudgetCandidate[]) => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<'groups' | 'shuttles' | 'daily'>('groups');

  // Group Modal state
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<TravelGroupItem | null>(null);
  const [guestSearch, setGuestSearch] = useState('');
  const [groupName, setGroupName] = useState('');
  const [linkedGuestIds, setLinkedGuestIds] = useState<string[]>([]);
  const [adultsCount, setAdultsCount] = useState('1');
  const [childrenCount, setChildrenCount] = useState('0');
  const [needsLodging, setNeedsLodging] = useState(true);
  const [hotelName, setHotelName] = useState('');
  const [roomDetail, setRoomDetail] = useState('');
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [lodgingCost, setLodgingCost] = useState('0');
  const [lodgingPayer, setLodgingPayer] = useState<LodgingPayer>('couple');
  const [travelMethod, setTravelMethod] = useState('');
  const [arrivalDate, setArrivalDate] = useState('');
  const [arrivalTime, setArrivalTime] = useState('');
  const [arrivalLocation, setArrivalLocation] = useState('');
  const [needsShuttle, setNeedsShuttle] = useState(false);
  const [vehiclePlateParking, setVehiclePlateParking] = useState('');
  const [caretakerHelperId, setCaretakerHelperId] = useState('');
  const [caretakerName, setCaretakerName] = useState('');
  const [specialNeeds, setSpecialNeeds] = useState<string[]>([]);
  const [customSpecialNeed, setCustomSpecialNeed] = useState('');
  const [groupNotes, setGroupNotes] = useState('');
  const [savingGroup, setSavingGroup] = useState(false);

  // Shuttle Modal state
  const [shuttleModalOpen, setShuttleModalOpen] = useState(false);
  const [editingShuttle, setEditingShuttle] = useState<ShuttleItem | null>(null);
  const [shDate, setShDate] = useState('');
  const [shTime, setShTime] = useState('08:00');
  const [shOrigin, setShOrigin] = useState('');
  const [shDest, setShDest] = useState('');
  const [shCapacity, setShCapacity] = useState('10');
  const [shDriver, setShDriver] = useState('');
  const [shPhone, setShPhone] = useState('');
  const [shCost, setShCost] = useState('0');
  const [shPayer, setShPayer] = useState<'couple' | 'other'>('couple');
  const [shAssignedGroupIds, setShAssignedGroupIds] = useState<string[]>([]);
  const [shNotes, setShNotes] = useState('');
  const [savingShuttle, setSavingShuttle] = useState(false);

  // Budget sync confirmation modal
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncingBudget, setSyncingBudget] = useState(false);
  const [syncDoneNotice, setSyncDoneNotice] = useState<string | null>(null);

  const dailySummary = useMemo(() => summarizeTravelByDate(travelGroups), [travelGroups]);
  const budgetCandidates = useMemo(
    () => computeCoupleTravelBudgetCandidates(travelGroups, shuttles, budgetItems),
    [travelGroups, shuttles, budgetItems]
  );
  const pendingCandidates = useMemo(
    () => budgetCandidates.filter((c) => !c.alreadySynced),
    [budgetCandidates]
  );

  const totalTravelPeople = useMemo(
    () => travelGroups.reduce((sum, g) => sum + getTravelGroupHeadcount(g), 0),
    [travelGroups]
  );
  const lodgingGroupCount = useMemo(
    () => travelGroups.filter((g) => g.needsLodging).length,
    [travelGroups]
  );
  const coupleTotalCost = useMemo(
    () => budgetCandidates.reduce((sum, c) => sum + c.amount, 0),
    [budgetCandidates]
  );

  const overCapacityShuttles = useMemo(
    () =>
      shuttles
        .map((s) => ({ shuttle: s, occ: computeShuttleOccupancy(s, travelGroups) }))
        .filter((x) => x.occ.isOverCapacity),
    [shuttles, travelGroups]
  );

  const filteredGuestPicker = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    return guests
      .filter((g) => {
        if (!q) return true;
        return `${g.name} ${g.familyName} ${g.group}`.toLowerCase().includes(q);
      })
      .slice(0, 40);
  }, [guests, guestSearch]);

  const openAddGroup = () => {
    setEditingGroup(null);
    setGuestSearch('');
    setGroupName('');
    setLinkedGuestIds([]);
    setAdultsCount('1');
    setChildrenCount('0');
    setNeedsLodging(true);
    setHotelName('');
    setRoomDetail('');
    setCheckInDate(wedding.weddingDate || '');
    setCheckOutDate('');
    setLodgingCost('0');
    setLodgingPayer('couple');
    setTravelMethod('');
    setArrivalDate(wedding.weddingDate || '');
    setArrivalTime('');
    setArrivalLocation('');
    setNeedsShuttle(false);
    setVehiclePlateParking('');
    setCaretakerHelperId('');
    setCaretakerName('');
    setSpecialNeeds([]);
    setCustomSpecialNeed('');
    setGroupNotes('');
    setGroupModalOpen(true);
  };

  const openEditGroup = (g: TravelGroupItem) => {
    setEditingGroup(g);
    setGuestSearch('');
    setGroupName(g.groupName);
    setLinkedGuestIds(g.linkedGuestIds || []);
    setAdultsCount(String(g.adultsCount));
    setChildrenCount(String(g.childrenCount));
    setNeedsLodging(g.needsLodging);
    setHotelName(g.hotelName);
    setRoomDetail(g.roomDetail);
    setCheckInDate(g.checkInDate);
    setCheckOutDate(g.checkOutDate);
    setLodgingCost(String(g.lodgingCost));
    setLodgingPayer(g.lodgingPayer);
    setTravelMethod(g.travelMethod);
    setArrivalDate(g.arrivalDate);
    setArrivalTime(g.arrivalTime);
    setArrivalLocation(g.arrivalLocation);
    setNeedsShuttle(g.needsShuttle);
    setVehiclePlateParking(g.vehiclePlateParking);
    setCaretakerHelperId(g.caretakerHelperId);
    setCaretakerName(g.caretakerName);
    setSpecialNeeds(g.specialNeeds || []);
    setCustomSpecialNeed('');
    setGroupNotes(g.notes);
    setGroupModalOpen(true);
  };

  const toggleLinkedGuest = (guest: GuestItem) => {
    const exists = linkedGuestIds.includes(guest.id);
    const nextIds = exists
      ? linkedGuestIds.filter((id) => id !== guest.id)
      : [...linkedGuestIds, guest.id].slice(0, 30);
    setLinkedGuestIds(nextIds);

    const selectedGuests = guests.filter((g) => nextIds.includes(g.id));
    if (selectedGuests.length > 0) {
      if (!groupName.trim() || (!editingGroup && selectedGuests.length === 1 && !exists)) {
        const first = selectedGuests[0];
        setGroupName(first.familyName ? `ครอบครัว${first.familyName}` : first.name);
      }
      const totalAdults = selectedGuests.reduce((s, g) => s + 1 + (g.companions || 0), 0);
      const totalKids = selectedGuests.reduce((s, g) => s + (g.childrenCount || 0), 0);
      setAdultsCount(String(totalAdults));
      setChildrenCount(String(totalKids));
    }
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    setSavingGroup(true);
    try {
      const mergedNeeds = customSpecialNeed.trim()
        ? Array.from(new Set([...specialNeeds, customSpecialNeed.trim().slice(0, 80)])).slice(0, 15)
        : specialNeeds.slice(0, 15);
      await onSaveGroup(editingGroup?.id ?? null, {
        groupName: groupName.trim().slice(0, 160),
        linkedGuestIds,
        adultsCount: Math.max(0, Math.min(100, Math.floor(Number(adultsCount) || 0))),
        childrenCount: Math.max(0, Math.min(100, Math.floor(Number(childrenCount) || 0))),
        needsLodging,
        hotelName: needsLodging ? hotelName.trim().slice(0, 200) : '',
        roomDetail: needsLodging ? roomDetail.trim().slice(0, 200) : '',
        checkInDate: needsLodging ? checkInDate : '',
        checkOutDate: needsLodging ? checkOutDate : '',
        lodgingCost: needsLodging ? Math.max(0, Number(lodgingCost) || 0) : 0,
        lodgingPayer,
        travelMethod: travelMethod.trim().slice(0, 120),
        arrivalDate,
        arrivalTime: arrivalTime.trim().slice(0, 16),
        arrivalLocation: arrivalLocation.trim().slice(0, 200),
        needsShuttle,
        vehiclePlateParking: vehiclePlateParking.trim().slice(0, 160),
        caretakerHelperId,
        caretakerName: caretakerName.trim().slice(0, 120),
        specialNeeds: mergedNeeds,
        notes: groupNotes.trim().slice(0, 1000),
        budgetSyncedLodgingId: editingGroup?.budgetSyncedLodgingId || '',
      });
      setGroupModalOpen(false);
    } finally {
      setSavingGroup(false);
    }
  };

  const openAddShuttle = () => {
    setEditingShuttle(null);
    setShDate(wedding.weddingDate || '');
    setShTime('08:00');
    setShOrigin('');
    setShDest(wedding.venueName || '');
    setShCapacity('10');
    setShDriver('');
    setShPhone('');
    setShCost('0');
    setShPayer('couple');
    setShAssignedGroupIds([]);
    setShNotes('');
    setShuttleModalOpen(true);
  };

  const openEditShuttle = (s: ShuttleItem) => {
    setEditingShuttle(s);
    setShDate(s.date);
    setShTime(s.time);
    setShOrigin(s.origin);
    setShDest(s.destination);
    setShCapacity(String(s.seatCapacity));
    setShDriver(s.driverOrCompany);
    setShPhone(s.driverPhone);
    setShCost(String(s.cost));
    setShPayer(s.payer);
    setShAssignedGroupIds(s.assignedGroupIds || []);
    setShNotes(s.notes);
    setShuttleModalOpen(true);
  };

  const handleSaveShuttle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shOrigin.trim() || !shDest.trim() || !shTime.trim()) return;
    setSavingShuttle(true);
    try {
      await onSaveShuttle(editingShuttle?.id ?? null, {
        date: shDate,
        time: shTime.trim().slice(0, 16),
        origin: shOrigin.trim().slice(0, 200),
        destination: shDest.trim().slice(0, 200),
        seatCapacity: Math.max(1, Math.min(500, Math.floor(Number(shCapacity) || 1))),
        driverOrCompany: shDriver.trim().slice(0, 160),
        driverPhone: shPhone.trim().slice(0, 40),
        cost: Math.max(0, Number(shCost) || 0),
        payer: shPayer,
        assignedGroupIds: shAssignedGroupIds.slice(0, 50),
        notes: shNotes.trim().slice(0, 1000),
        budgetSyncedId: editingShuttle?.budgetSyncedId || '',
      });
      setShuttleModalOpen(false);
    } finally {
      setSavingShuttle(false);
    }
  };

  const draftShuttlePeople = useMemo(() => {
    return travelGroups
      .filter((g) => shAssignedGroupIds.includes(g.id))
      .reduce((sum, g) => sum + getTravelGroupHeadcount(g), 0);
  }, [travelGroups, shAssignedGroupIds]);

  const handleExportCsv = () => {
    downloadCsvFile(
      'ที่พักและการเดินทางญาติต่างจังหวัด.csv',
      [
        'กลุ่ม/ครอบครัว',
        'ผู้ใหญ่',
        'เด็ก',
        'รวม (คน)',
        'พักโรงแรม',
        'โรงแรม',
        'ห้อง/ประเภท',
        'เช็กอิน',
        'เช็กเอาต์',
        'ค่าที่พัก (บาท)',
        'ผู้รับผิดชอบค่าที่พัก',
        'วิธีเดินทาง',
        'วันถึง',
        'เวลาถึง',
        'จุดถึง',
        'ต้องการรถรับส่ง',
        'ทะเบียนรถ/ที่จอด',
        'ผู้ดูแลจากทีมผู้ช่วย',
        'ความต้องการพิเศษ',
        'หมายเหตุ',
      ],
      travelGroups.map((g) => [
        g.groupName,
        g.adultsCount,
        g.childrenCount,
        getTravelGroupHeadcount(g),
        g.needsLodging ? 'ใช่' : 'ไม่',
        g.hotelName,
        g.roomDetail,
        g.checkInDate ? formatThaiDate(g.checkInDate) : '',
        g.checkOutDate ? formatThaiDate(g.checkOutDate) : '',
        g.lodgingCost,
        PAYER_LABEL[g.lodgingPayer],
        g.travelMethod,
        g.arrivalDate ? formatThaiDate(g.arrivalDate) : '',
        g.arrivalTime,
        g.arrivalLocation,
        g.needsShuttle ? 'ต้องการ' : 'ไม่ต้องการ',
        g.vehiclePlateParking,
        g.caretakerName,
        (g.specialNeeds || []).join(', '),
        g.notes,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
        <PageHeader
          title="ที่พักและการเดินทางของญาติต่างจังหวัด"
          subtitle="ข้อมูลส่วนตัวภายในสำหรับจัดการห้องพัก รอบรถรับส่ง ผู้ดูแลญาติ และส่งค่าใช้จ่ายเข้างบประมาณ (ไม่แสดงในหน้าสาธารณะ/RSVP)"
          action={
            <div className="flex flex-wrap items-center gap-2">
              {(travelGroups.length > 0 || shuttles.length > 0) && (
                <>
                  <button type="button" onClick={handleExportCsv} className={BTN_SECONDARY}>
                    <Download className="w-4 h-4" aria-hidden="true" />
                    ส่งออก CSV
                  </button>
                  <button type="button" onClick={() => window.print()} className={BTN_SECONDARY}>
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    พิมพ์ตาราง
                  </button>
                </>
              )}
              {canEdit && subTab === 'shuttles' ? (
                <button type="button" onClick={openAddShuttle} className={BTN_PRIMARY}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  เพิ่มรอบรถรับส่ง
                </button>
              ) : canEdit ? (
                <button type="button" onClick={openAddGroup} className={BTN_PRIMARY}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  เพิ่มกลุ่มญาติ/ที่พัก
                </button>
              ) : null}
            </div>
          }
        />

        {overCapacityShuttles.length > 0 && (
          <div
            role="alert"
            className="flex items-start gap-3 px-5 py-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]"
          >
            <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="text-sm space-y-1">
              <p className="font-semibold">
                แจ้งเตือนจำนวนคนเกินความจุรถรับส่ง ({overCapacityShuttles.length} รอบ)
              </p>
              <ul className="text-xs list-disc list-inside text-[#7F1D1D]">
                {overCapacityShuttles.map(({ shuttle, occ }) => (
                  <li key={shuttle.id}>
                    รอบ {shuttle.time} ({shuttle.origin} → {shuttle.destination}): จัดคนขึ้นรถ{' '}
                    {occ.assignedPeople} คน แต่รถจุ {occ.seatCapacity} ที่นั่ง (เกิน {occ.overflowCount} คน)
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {syncDoneNotice && (
          <div className="px-4 py-3 rounded-xl bg-[#EEF3EE] border border-[#C9DBC9] text-sm text-[#2F4F32]">
            {syncDoneNotice}
          </div>
        )}

        {/* Top 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#6B6058]">กลุ่มญาติต่างจังหวัด</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
              {travelGroups.length} กลุ่ม
            </p>
            <p className="text-xs text-[#6B6058] mt-0.5 tabular-nums">รวม {totalTravelPeople} คน</p>
          </div>
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#6B6058]">ต้องจัดหาที่พัก</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#964B5B] tabular-nums">
              {lodgingGroupCount} กลุ่ม
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#6B6058]">รอบรถรับส่ง</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#5F7A61] tabular-nums">
              {shuttles.length} รอบ
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#6B6058]">ยอดที่บ่าวสาวรับผิดชอบ</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
              {formatBaht(coupleTotalCost)}
            </p>
            <p className="text-xs text-[#6B6058] mt-0.5 tabular-nums">
              รอส่งเข้างบ {pendingCandidates.length} รายการ
            </p>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#F3EDE3] rounded-xl overflow-x-auto">
          {[
            { id: 'groups' as const, label: `กลุ่มญาติและที่พัก (${travelGroups.length})`, icon: BedDouble },
            { id: 'shuttles' as const, label: `ตารางรถรับส่ง (${shuttles.length})`, icon: Bus },
            { id: 'daily' as const, label: 'สรุปรายวันและส่งเข้างบ', icon: CalendarDays },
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

        {/* Tab 1: Groups & Lodging */}
        {subTab === 'groups' &&
          (travelGroups.length === 0 ? (
            <EmptyState
              title="ยังไม่มีรายการที่พักและการเดินทางของญาติ"
              description="เลือกแขกจากรายชื่อที่มีอยู่แล้วหรือเพิ่มกลุ่มญาติใหม่ เพื่อบันทึกโรงแรม ห้องพัก เวลาเดินทางมาถึง รถรับส่ง และผู้ดูแล"
              actionLabel={canEdit ? 'เพิ่มกลุ่มญาติกลุ่มแรก' : undefined}
              onAction={canEdit ? openAddGroup : undefined}
            />
          ) : (
            <div className="space-y-3">
              {travelGroups.map((g) => (
                <article
                  key={g.id}
                  className="bg-white border border-[#E6DDD1] rounded-2xl p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif text-base font-semibold text-[#2C2623]">
                          {g.groupName}
                        </h3>
                        <span className="text-xs px-2.5 py-0.5 rounded-lg bg-[#F5EFE6] text-[#5C534C] tabular-nums">
                          ผู้ใหญ่ {g.adultsCount} · เด็ก {g.childrenCount} (รวม {getTravelGroupHeadcount(g)} คน)
                        </span>
                        {g.needsShuttle && (
                          <span className="text-xs px-2.5 py-0.5 rounded-lg bg-[#EEF3EE] text-[#2F4F32]">
                            ต้องการรถรับส่ง
                          </span>
                        )}
                      </div>
                      {(g.specialNeeds || []).length > 0 && (
                        <p className="text-xs text-[#964B5B] font-medium mt-1">
                          ความต้องการพิเศษ: {g.specialNeeds.join(', ')}
                        </p>
                      )}
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditGroup(g)}
                          aria-label={`แก้ไขกลุ่ม ${g.groupName}`}
                          className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3]"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteGroup(g.id)}
                          aria-label={`ลบกลุ่ม ${g.groupName}`}
                          className="p-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#4F4742] pt-2 border-t border-[#EFE9DF]">
                    <div className="space-y-1">
                      <p className="font-semibold text-[#2C2623]">ที่พัก</p>
                      {g.needsLodging ? (
                        <>
                          <p>
                            {g.hotelName || 'ยังไม่ระบุโรงแรม'}
                            {g.roomDetail ? ` · ${g.roomDetail}` : ''}
                          </p>
                          <p className="tabular-nums text-[#6B6058]">
                            เช็กอิน: {g.checkInDate ? formatThaiDate(g.checkInDate) : '-'} ·
                            เช็กเอาต์: {g.checkOutDate ? formatThaiDate(g.checkOutDate) : '-'}
                          </p>
                          <p className="tabular-nums">
                            ค่าใช้จ่าย: <strong>{formatBaht(g.lodgingCost)}</strong> ({PAYER_LABEL[g.lodgingPayer]})
                          </p>
                        </>
                      ) : (
                        <p className="text-[#8C7F75]">ไม่ต้องการที่พัก</p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <p className="font-semibold text-[#2C2623]">การเดินทางและการดูแล</p>
                      <p>
                        วิธีเดินทาง: {g.travelMethod || '-'}
                        {g.arrivalDate ? ` · ถึง ${formatThaiDate(g.arrivalDate)}` : ''}
                        {g.arrivalTime ? ` เวลา ${g.arrivalTime} น.` : ''}
                      </p>
                      {g.arrivalLocation && <p>จุดที่เดินทางมาถึง: {g.arrivalLocation}</p>}
                      {g.vehiclePlateParking && <p>ทะเบียนรถ/ที่จอด: {g.vehiclePlateParking}</p>}
                      {g.caretakerName && (
                        <p className="text-[#5F7A61] font-medium">
                          ผู้ดูแล (ทีมผู้ช่วย): {g.caretakerName}
                        </p>
                      )}
                      {g.notes && <p className="text-[#8C7F75]">หมายเหตุ: {g.notes}</p>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ))}

        {/* Tab 2: Shuttles */}
        {subTab === 'shuttles' &&
          (shuttles.length === 0 ? (
            <EmptyState
              title="ยังไม่มีตารางรถรับส่ง"
              description="เพิ่มรอบรถรับส่งจากสนามบิน สถานี หรือโรงแรม พร้อมจำนวนที่นั่งและรายชื่อกลุ่มญาติที่ขึ้นรถ เพื่อให้ระบบช่วยตรวจเมื่อคนเกินที่นั่ง"
              actionLabel={canEdit ? 'เพิ่มรอบรถรับส่งรอบแรก' : undefined}
              onAction={canEdit ? openAddShuttle : undefined}
            />
          ) : (
            <div className="space-y-3">
              {shuttles.map((s) => {
                const occ = computeShuttleOccupancy(s, travelGroups);
                return (
                  <article
                    key={s.id}
                    className={`bg-white border rounded-2xl p-4 sm:p-5 space-y-3 ${
                      occ.isOverCapacity ? 'border-[#FECACA]' : 'border-[#E6DDD1]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif text-base font-semibold text-[#964B5B] tabular-nums">
                            {s.time} น.
                          </span>
                          {s.date && (
                            <span className="text-xs text-[#6B6058]">
                              ({formatThaiDate(s.date)})
                            </span>
                          )}
                          <h3 className="font-serif text-base font-semibold text-[#2C2623]">
                            {s.origin} → {s.destination}
                          </h3>
                        </div>
                        <p className="text-xs text-[#6B6058] mt-1">
                          {s.driverOrCompany ? `คนขับ/บริษัท: ${s.driverOrCompany}` : 'ยังไม่ระบุคนขับ'}
                          {s.driverPhone ? ` · โทร ${s.driverPhone}` : ''}
                          {s.cost > 0
                            ? ` · ค่าใช้จ่าย ${formatBaht(s.cost)} (${s.payer === 'couple' ? 'คู่บ่าวสาวจ่าย' : 'อื่น ๆ'})`
                            : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-3 py-1 rounded-lg text-xs font-semibold tabular-nums ${
                            occ.isOverCapacity
                              ? 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                              : 'bg-[#EEF3EE] text-[#2F4F32] border border-[#C9DBC9]'
                          }`}
                        >
                          ผู้โดยสาร {occ.assignedPeople} / {occ.seatCapacity} ที่นั่ง
                          {occ.isOverCapacity ? ` (เกิน ${occ.overflowCount} คน!)` : ''}
                        </span>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditShuttle(s)}
                              aria-label={`แก้ไขรถรับส่ง ${s.origin}`}
                              className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3]"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteShuttle(s.id)}
                              aria-label={`ลบรถรับส่ง ${s.origin}`}
                              className="p-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#EFE9DF] text-xs text-[#4F4742]">
                      <span className="font-medium text-[#2C2623]">กลุ่มที่ขึ้นรอบนี้: </span>
                      {occ.assignedGroups.length === 0
                        ? 'ยังไม่ได้เลือกกลุ่มผู้โดยสาร'
                        : occ.assignedGroups
                            .map((g) => `${g.groupName} (${getTravelGroupHeadcount(g)} คน)`)
                            .join(' · ')}
                      {s.notes && <p className="text-[#8C7F75] mt-1">หมายเหตุ: {s.notes}</p>}
                    </div>
                  </article>
                );
              })}
            </div>
          ))}

        {/* Tab 3: Daily Summary & Budget Sync */}
        {subTab === 'daily' && (
          <div className="space-y-6">
            {/* Couple-paid Budget Sync Panel */}
            <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-[#2C2623]">
                    ส่งค่าที่พักและรถรับส่งที่คู่บ่าวสาวจ่ายเข้างบประมาณ
                  </h2>
                  <p className="text-xs text-[#6B6058] mt-1">
                    ระบบจะไม่เพิ่มเข้างบอัตโนมัติ คุณต้องกดยืนยันเอง และจะตรวจไม่ให้นับซ้ำกับรายการที่ส่งไปแล้ว
                  </p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    disabled={pendingCandidates.length === 0}
                    onClick={() => setSyncModalOpen(true)}
                    className={BTN_PRIMARY}
                  >
                    <Wallet className="w-4 h-4" aria-hidden="true" />
                    ส่งเข้างบประมาณ ({pendingCandidates.length} รายการ)
                  </button>
                )}
              </div>

              {budgetCandidates.length === 0 ? (
                <p className="text-sm text-[#8C7F75]">
                  ยังไม่มีรายการค่าที่พักหรือรถรับส่งที่ระบุว่าคู่บ่าวสาวเป็นผู้จ่าย
                </p>
              ) : (
                <div className="divide-y divide-[#EFE9DF] text-sm">
                  {budgetCandidates.map((c) => (
                    <div
                      key={`${c.sourceType}-${c.sourceId}`}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#2C2623] truncate">{c.title}</p>
                        <p className="text-xs text-[#6B6058]">
                          หมวดงบ: {c.category} ·{' '}
                          {c.alreadySynced ? (
                            <span className="text-[#5F7A61] font-medium">ส่งเข้างบแล้ว (ไม่นับซ้ำ)</span>
                          ) : (
                            <span className="text-[#964B5B] font-medium">พร้อมส่งเข้างบ</span>
                          )}
                        </p>
                      </div>
                      <span className="font-semibold tabular-nums shrink-0">
                        {formatBaht(c.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Daily Summary */}
            <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6 space-y-4">
              <h2 className="font-serif text-lg font-semibold text-[#2C2623]">
                สรุปรายวัน (ยอดค้างคืน ห้องพัก และกำหนดการมาถึง)
              </h2>
              {dailySummary.length === 0 ? (
                <p className="text-sm text-[#8C7F75] py-6 text-center">
                  กรอกวันที่เช็กอินหรือวันที่เดินทางมาถึงในแต่ละกลุ่มเพื่อดูสรุปรายวัน
                </p>
              ) : (
                <div className="space-y-4">
                  {dailySummary.map((day) => (
                    <div
                      key={day.date}
                      className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E6DDD1] space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-serif text-base font-semibold text-[#2C2623]">
                          {formatThaiDate(day.date, true)}
                        </h3>
                        <span className="text-xs font-medium text-[#964B5B] tabular-nums">
                          ค้างคืน {day.stayingPeople} คน ({day.stayingGroupsCount} กลุ่ม) · มาถึง {day.arrivals.length} กลุ่ม
                        </span>
                      </div>

                      {day.roomEntries.length > 0 && (
                        <div className="text-xs text-[#4F4742]">
                          <p className="font-semibold text-[#2C2623] mb-1">ห้องพักที่ต้องใช้:</p>
                          <ul className="list-disc list-inside space-y-0.5">
                            {day.roomEntries.map((r, i) => (
                              <li key={i}>
                                {r.groupName} ({r.headcount} คน) — {r.hotelName} ({r.roomDetail})
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {day.arrivals.length > 0 && (
                        <div className="text-xs text-[#4F4742]">
                          <p className="font-semibold text-[#2C2623] mb-1">กำหนดเดินทางมาถึง:</p>
                          <ul className="list-disc list-inside space-y-0.5">
                            {day.arrivals.map((a) => (
                              <li key={a.groupId}>
                                <span className="tabular-nums font-medium">
                                  {a.arrivalTime ? `${a.arrivalTime} น.` : 'ยังไม่ระบุเวลา'}
                                </span>{' '}
                                — {a.groupName} ({a.headcount} คน)
                                {a.travelMethod ? ` · ${a.travelMethod}` : ''}
                                {a.arrivalLocation ? ` · ${a.arrivalLocation}` : ''}
                                {a.needsShuttle ? ' · [ต้องการรถรับส่ง]' : ''}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Print View */}
      <div className="hidden print-only space-y-5">
        <div className="border-b-2 border-[#2C2623] pb-3">
          <h1 className="font-serif text-xl font-bold">
            ที่พักและการเดินทางของญาติต่างจังหวัด — {wedding.coupleNames}
          </h1>
          <p className="text-xs mt-1">
            รวม {travelGroups.length} กลุ่ม ({totalTravelPeople} คน) · รถรับส่ง {shuttles.length} รอบ
          </p>
        </div>

        <table className="w-full text-xs border-collapse border border-gray-300">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 p-2 text-left">กลุ่ม (คน)</th>
              <th className="border border-gray-300 p-2 text-left">ที่พัก / เช็กอิน-เช็กเอาต์</th>
              <th className="border border-gray-300 p-2 text-left">การเดินทาง / เวลาถึง</th>
              <th className="border border-gray-300 p-2 text-left">ผู้ดูแล / ความต้องการพิเศษ</th>
            </tr>
          </thead>
          <tbody>
            {travelGroups.map((g) => (
              <tr key={g.id}>
                <td className="border border-gray-300 p-2">
                  <div className="font-medium">{g.groupName}</div>
                  <div>ผู้ใหญ่ {g.adultsCount} เด็ก {g.childrenCount}</div>
                </td>
                <td className="border border-gray-300 p-2">
                  {g.needsLodging
                    ? `${g.hotelName || '-'} (${g.roomDetail || '-'}) · ${g.checkInDate ? formatThaiDate(g.checkInDate) : '-'} ถึง ${g.checkOutDate ? formatThaiDate(g.checkOutDate) : '-'}`
                    : 'ไม่ต้องการที่พัก'}
                </td>
                <td className="border border-gray-300 p-2">
                  {g.travelMethod || '-'} {g.arrivalDate ? formatThaiDate(g.arrivalDate) : ''} {g.arrivalTime} {g.arrivalLocation}
                </td>
                <td className="border border-gray-300 p-2">
                  <div>{g.caretakerName || '-'}</div>
                  <div>{(g.specialNeeds || []).join(', ')}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {shuttles.length > 0 && (
          <div className="space-y-2">
            <h2 className="font-serif text-base font-bold">ตารางรถรับส่ง</h2>
            <table className="w-full text-xs border-collapse border border-gray-300">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 p-2 text-left">วัน/เวลา</th>
                  <th className="border border-gray-300 p-2 text-left">เส้นทาง</th>
                  <th className="border border-gray-300 p-2 text-left">คนขับ/เบอร์</th>
                  <th className="border border-gray-300 p-2 text-left">ผู้โดยสาร/ความจุ</th>
                </tr>
              </thead>
              <tbody>
                {shuttles.map((s) => {
                  const occ = computeShuttleOccupancy(s, travelGroups);
                  return (
                    <tr key={s.id}>
                      <td className="border border-gray-300 p-2 tabular-nums">
                        {s.date ? `${formatThaiDate(s.date)} ` : ''}{s.time} น.
                      </td>
                      <td className="border border-gray-300 p-2">{s.origin} → {s.destination}</td>
                      <td className="border border-gray-300 p-2">{s.driverOrCompany || '-'} {s.driverPhone}</td>
                      <td className="border border-gray-300 p-2">
                        {occ.assignedPeople}/{occ.seatCapacity} คน ({occ.assignedGroups.map((g) => g.groupName).join(', ') || '-'})
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Travel Group Modal */}
      <ModalDialog
        open={groupModalOpen}
        title={editingGroup ? 'แก้ไขข้อมูลที่พัก/เดินทาง' : 'เพิ่มกลุ่มญาติต่างจังหวัด'}
        onClose={() => setGroupModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveGroup} className="space-y-4">
          {/* Pick from existing guests */}
          {guests.length > 0 && (
            <div className="p-3.5 rounded-xl bg-white border border-[#E6DDD1] space-y-2">
              <p className="text-xs font-semibold text-[#2C2623]">
                ดึงจากรายชื่อแขกที่มีอยู่แล้ว (ไม่บังคับ · เลือกเพื่อกรอกจำนวนคนอัตโนมัติ)
              </p>
              <input
                type="text"
                value={guestSearch}
                onChange={(e) => setGuestSearch(e.target.value)}
                placeholder="ค้นหาชื่อแขกหรือครอบครัว..."
                className={`${INPUT_CLASS} text-xs`}
              />
              <div className="max-h-28 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                {filteredGuestPicker.map((g) => (
                  <label key={g.id} className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={linkedGuestIds.includes(g.id)}
                      onChange={() => toggleLinkedGuest(g)}
                      className="accent-[#964B5B]"
                    />
                    <span className="truncate">
                      {g.name}
                      {g.familyName ? ` (${g.familyName})` : ''}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-3">
              <label htmlFor="tg-name" className={LABEL_CLASS}>
                ชื่อกลุ่ม / ครอบครัว <span className="text-[#964B5B]">*</span>
              </label>
              <input
                id="tg-name"
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                required
                maxLength={160}
                placeholder="เช่น บ้านคุณลุงเชียงใหม่ / ญาติฝ่ายที่ 1"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="tg-adults" className={LABEL_CLASS}>ผู้ใหญ่ (คน)</label>
              <input
                id="tg-adults"
                type="number"
                min={0}
                max={100}
                value={adultsCount}
                onChange={(e) => setAdultsCount(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="tg-children" className={LABEL_CLASS}>เด็ก (คน)</label>
              <input
                id="tg-children"
                type="number"
                min={0}
                max={100}
                value={childrenCount}
                onChange={(e) => setChildrenCount(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm font-medium text-[#2C2623] cursor-pointer">
                <input
                  type="checkbox"
                  checked={needsLodging}
                  onChange={(e) => setNeedsLodging(e.target.checked)}
                  className="accent-[#964B5B] w-4 h-4"
                />
                ต้องการที่พัก
              </label>
            </div>
          </div>

          {needsLodging && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-white border border-[#E6DDD1]">
              <div>
                <label htmlFor="tg-hotel" className={LABEL_CLASS}>โรงแรม / ที่พัก</label>
                <input
                  id="tg-hotel"
                  type="text"
                  value={hotelName}
                  onChange={(e) => setHotelName(e.target.value)}
                  maxLength={200}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="tg-room" className={LABEL_CLASS}>ประเภทและจำนวนห้อง</label>
                <input
                  id="tg-room"
                  type="text"
                  value={roomDetail}
                  onChange={(e) => setRoomDetail(e.target.value)}
                  maxLength={200}
                  placeholder="เช่น เตียงคู่ 2 ห้อง"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="tg-checkin" className={LABEL_CLASS}>วันเช็กอิน</label>
                <input
                  id="tg-checkin"
                  type="date"
                  value={checkInDate}
                  onChange={(e) => setCheckInDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="tg-checkout" className={LABEL_CLASS}>วันเช็กเอาต์</label>
                <input
                  id="tg-checkout"
                  type="date"
                  value={checkOutDate}
                  onChange={(e) => setCheckOutDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="tg-cost" className={LABEL_CLASS}>ค่าที่พักรวม (บาท)</label>
                <input
                  id="tg-cost"
                  type="number"
                  min={0}
                  value={lodgingCost}
                  onChange={(e) => setLodgingCost(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="tg-payer" className={LABEL_CLASS}>ผู้รับผิดชอบค่าที่พัก</label>
                <select
                  id="tg-payer"
                  value={lodgingPayer}
                  onChange={(e) => setLodgingPayer(e.target.value as LodgingPayer)}
                  className={INPUT_CLASS}
                >
                  <option value="couple">คู่บ่าวสาวจ่าย</option>
                  <option value="guest">แขกจ่ายเอง</option>
                  <option value="family">ครอบครัวหรือผู้ใหญ่จ่าย</option>
                </select>
              </div>
            </div>
          )}

          {/* Travel & Caretaker */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tg-method" className={LABEL_CLASS}>วิธีเดินทาง</label>
              <input
                id="tg-method"
                type="text"
                value={travelMethod}
                onChange={(e) => setTravelMethod(e.target.value)}
                maxLength={120}
                placeholder="เช่น เครื่องบิน / รถยนต์ส่วนตัว / รถไฟ"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="tg-arr-loc" className={LABEL_CLASS}>จุดที่เดินทางมาถึง</label>
              <input
                id="tg-arr-loc"
                type="text"
                value={arrivalLocation}
                onChange={(e) => setArrivalLocation(e.target.value)}
                maxLength={200}
                placeholder="เช่น สนามบินดอนเมือง / โรงแรม"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="tg-arr-date" className={LABEL_CLASS}>วันที่เดินทางมาถึง</label>
              <input
                id="tg-arr-date"
                type="date"
                value={arrivalDate}
                onChange={(e) => setArrivalDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="tg-arr-time" className={LABEL_CLASS}>เวลาที่มาถึง</label>
              <input
                id="tg-arr-time"
                type="time"
                value={arrivalTime}
                onChange={(e) => setArrivalTime(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="tg-plate" className={LABEL_CLASS}>ทะเบียนรถ / ที่จอดรถ</label>
              <input
                id="tg-plate"
                type="text"
                value={vehiclePlateParking}
                onChange={(e) => setVehiclePlateParking(e.target.value)}
                maxLength={160}
                placeholder="เช่น กข 1234 (จองที่จอด VIP)"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="tg-caretaker" className={LABEL_CLASS}>
                ผู้รับผิดชอบดูแล (เลือกจากทีมผู้ช่วยงาน)
              </label>
              <select
                id="tg-caretaker"
                value={caretakerHelperId}
                onChange={(e) => {
                  const id = e.target.value;
                  setCaretakerHelperId(id);
                  const found = helpers.find((h) => h.id === id);
                  if (found) setCaretakerName(found.name);
                }}
                className={INPUT_CLASS}
              >
                <option value="">-- เลือกจากทีมผู้ช่วย หรือพิมพ์ชื่อด้านล่าง --</option>
                {helpers.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.role})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={caretakerName}
                onChange={(e) => {
                  setCaretakerName(e.target.value);
                  if (!e.target.value) setCaretakerHelperId('');
                }}
                placeholder="หรือพิมพ์ชื่อผู้ดูแลเอง"
                aria-label="ชื่อผู้ดูแลญาติ"
                maxLength={120}
                className={`${INPUT_CLASS} mt-2`}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm font-medium text-[#2C2623] cursor-pointer">
            <input
              type="checkbox"
              checked={needsShuttle}
              onChange={(e) => setNeedsShuttle(e.target.checked)}
              className="accent-[#964B5B] w-4 h-4"
            />
            ต้องการรถรับส่ง
          </label>

          {/* Special Needs */}
          <div className="space-y-2">
            <p className={LABEL_CLASS}>ความต้องการพิเศษ</p>
            <div className="flex flex-wrap gap-2">
              {SPECIAL_NEEDS_OPTIONS.map((opt) => {
                const active = specialNeeds.includes(opt);
                return (
                  <label
                    key={opt}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                      active
                        ? 'bg-[#FDF6F7] border-[#964B5B] text-[#964B5B]'
                        : 'bg-white border-[#DDD3C5] text-[#4F4742]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() =>
                        setSpecialNeeds((prev) =>
                          active ? prev.filter((x) => x !== opt) : [...prev, opt]
                        )
                      }
                      className="accent-[#964B5B]"
                    />
                    {opt}
                  </label>
                );
              })}
            </div>
            <input
              type="text"
              value={customSpecialNeed}
              onChange={(e) => setCustomSpecialNeed(e.target.value)}
              placeholder="ความต้องการพิเศษเพิ่มเติม (ไม่บังคับ)"
              maxLength={80}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="tg-notes" className={LABEL_CLASS}>หมายเหตุ</label>
            <textarea
              id="tg-notes"
              rows={2}
              value={groupNotes}
              onChange={(e) => setGroupNotes(e.target.value)}
              maxLength={1000}
              className={INPUT_CLASS}
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            {editingGroup ? (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteGroup(editingGroup.id);
                  setGroupModalOpen(false);
                }}
                className={BTN_GHOST_DANGER}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                ลบกลุ่ม
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => setGroupModalOpen(false)} className={BTN_SECONDARY}>
                ยกเลิก
              </button>
              <button type="submit" disabled={savingGroup} className={BTN_PRIMARY}>
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                {savingGroup ? 'กำลังบันทึก...' : 'บันทึก'}
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>

      {/* Add/Edit Shuttle Modal */}
      <ModalDialog
        open={shuttleModalOpen}
        title={editingShuttle ? 'แก้ไขรอบรถรับส่ง' : 'เพิ่มรอบรถรับส่ง'}
        onClose={() => setShuttleModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveShuttle} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sh-date" className={LABEL_CLASS}>วันที่</label>
              <input
                id="sh-date"
                type="date"
                value={shDate}
                onChange={(e) => setShDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="sh-time" className={LABEL_CLASS}>
                เวลาออกรถ <span className="text-[#964B5B]">*</span>
              </label>
              <input
                id="sh-time"
                type="time"
                value={shTime}
                onChange={(e) => setShTime(e.target.value)}
                required
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="sh-origin" className={LABEL_CLASS}>
                จุดรับ <span className="text-[#964B5B]">*</span>
              </label>
              <input
                id="sh-origin"
                type="text"
                value={shOrigin}
                onChange={(e) => setShOrigin(e.target.value)}
                required
                maxLength={200}
                placeholder="เช่น สนามบินดอนเมือง / โรงแรม"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="sh-dest" className={LABEL_CLASS}>
                จุดส่ง <span className="text-[#964B5B]">*</span>
              </label>
              <input
                id="sh-dest"
                type="text"
                value={shDest}
                onChange={(e) => setShDest(e.target.value)}
                required
                maxLength={200}
                placeholder="เช่น สถานที่จัดงาน"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="sh-cap" className={LABEL_CLASS}>จำนวนที่นั่งของรถ</label>
              <input
                id="sh-cap"
                type="number"
                min={1}
                max={500}
                value={shCapacity}
                onChange={(e) => setShCapacity(e.target.value)}
                required
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="sh-driver" className={LABEL_CLASS}>คนขับ / บริษัท</label>
              <input
                id="sh-driver"
                type="text"
                value={shDriver}
                onChange={(e) => setShDriver(e.target.value)}
                maxLength={160}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="sh-phone" className={LABEL_CLASS}>เบอร์โทรคนขับ</label>
              <input
                id="sh-phone"
                type="tel"
                value={shPhone}
                onChange={(e) => setShPhone(e.target.value)}
                maxLength={40}
                className={INPUT_CLASS}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="sh-cost" className={LABEL_CLASS}>ค่ารถ (บาท)</label>
                <input
                  id="sh-cost"
                  type="number"
                  min={0}
                  value={shCost}
                  onChange={(e) => setShCost(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="sh-payer" className={LABEL_CLASS}>ผู้จ่าย</label>
                <select
                  id="sh-payer"
                  value={shPayer}
                  onChange={(e) => setShPayer(e.target.value as 'couple' | 'other')}
                  className={INPUT_CLASS}
                >
                  <option value="couple">คู่บ่าวสาว</option>
                  <option value="other">อื่น ๆ</option>
                </select>
              </div>
            </div>
          </div>

          {/* Assign travel groups */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className={LABEL_CLASS}>เลือกกลุ่มญาติที่จะขึ้นรถรอบนี้</p>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  draftShuttlePeople > Math.max(1, Number(shCapacity) || 1)
                    ? 'text-[#991B1B]'
                    : 'text-[#5F7A61]'
                }`}
              >
                รวม {draftShuttlePeople} / {Math.max(1, Number(shCapacity) || 1)} ที่นั่ง
              </span>
            </div>
            {travelGroups.length === 0 ? (
              <p className="text-xs text-[#8C7F75]">ยังไม่มีกลุ่มญาติในระบบ</p>
            ) : (
              <div className="max-h-36 overflow-y-auto p-3 rounded-xl bg-white border border-[#DDD3C5] space-y-1.5">
                {travelGroups.map((g) => {
                  const checked = shAssignedGroupIds.includes(g.id);
                  return (
                    <label key={g.id} className="flex items-center justify-between text-xs cursor-pointer">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setShAssignedGroupIds((prev) =>
                              checked ? prev.filter((id) => id !== g.id) : [...prev, g.id]
                            )
                          }
                          className="accent-[#964B5B]"
                        />
                        {g.groupName}
                      </span>
                      <span className="text-[#6B6058] tabular-nums">
                        {getTravelGroupHeadcount(g)} คน
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="sh-notes" className={LABEL_CLASS}>หมายเหตุ</label>
            <textarea
              id="sh-notes"
              rows={2}
              value={shNotes}
              onChange={(e) => setShNotes(e.target.value)}
              maxLength={1000}
              className={INPUT_CLASS}
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setShuttleModalOpen(false)} className={BTN_SECONDARY}>
              ยกเลิก
            </button>
            <button type="submit" disabled={savingShuttle} className={BTN_PRIMARY}>
              {savingShuttle ? 'กำลังบันทึก...' : 'บันทึก'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Budget Sync Confirmation Modal (Never auto-add) */}
      <ModalDialog
        open={syncModalOpen}
        title="ยืนยันการส่งค่าที่พักและรถรับส่งเข้างบประมาณ"
        onClose={() => setSyncModalOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#4F4742]">
            ระบบจะเพิ่มรายการต่อไปนี้เข้าหน้า “งบประมาณ” ในหมวด <strong>ที่พัก</strong> และ{' '}
            <strong>เดินทาง</strong> เฉพาะรายการที่ยังไม่ได้ส่ง (ไม่นับซ้ำ):
          </p>
          <ul className="divide-y divide-[#EFE9DF] bg-white border border-[#E6DDD1] rounded-xl px-4">
            {pendingCandidates.map((c) => (
              <li
                key={`${c.sourceType}-${c.sourceId}`}
                className="py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-medium text-[#2C2623]">{c.title}</p>
                  <p className="text-[#6B6058]">หมวด: {c.category}</p>
                </div>
                <span className="font-semibold tabular-nums">{formatBaht(c.amount)}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSyncModalOpen(false)} className={BTN_SECONDARY}>
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={syncingBudget || pendingCandidates.length === 0}
              onClick={async () => {
                setSyncingBudget(true);
                try {
                  await onSyncCandidatesToBudget(pendingCandidates);
                  setSyncDoneNotice(
                    `ส่งค่าที่พักและรถรับส่งเข้างบประมาณเรียบร้อยแล้ว (${pendingCandidates.length} รายการ)`
                  );
                  setSyncModalOpen(false);
                } finally {
                  setSyncingBudget(false);
                }
              }}
              className={BTN_PRIMARY}
            >
              {syncingBudget ? 'กำลังส่งเข้างบ...' : 'ยืนยันส่งเข้างบประมาณ'}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
