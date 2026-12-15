import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  Download,
  Edit3,
  GripVertical,
  Merge,
  Plus,
  Search,
  Sparkles,
  Square,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  GuestItem,
  GuestTier,
  InvitationStatus,
  PublicRsvpDoc,
  RsvpStatus,
  SeatingTable,
} from '../../types/wedding';
import {
  computeGuestSummary,
  downloadCsvFile,
  findDuplicateGuestGroups,
  formatBaht,
  getGuestSeatCount,
  parseGuestsCsv,
} from '../../utils/thaiFormat';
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

const INV_LABEL: Record<InvitationStatus, string> = {
  not_sent: 'ยังไม่ส่งการ์ด',
  sent: 'ส่งการ์ดแล้ว',
  delivered: 'ยืนยันได้รับแล้ว',
};

const RSVP_LABEL: Record<RsvpStatus, string> = {
  pending: 'รอตอบรับ',
  attending: 'ร่วมงาน',
  declined: 'ไม่สะดวก',
};

const TIER_LABEL: Record<GuestTier, string> = {
  primary: 'รายชื่อหลัก',
  waitlist: 'สำรอง',
};

export function GuestsView({
  weddingId,
  guests,
  tables,
  rsvps,
  ceremonyOptions,
  canEdit,
  onSaveGuest,
  onDeleteGuest,
  onBatchAddGuests,
  onSaveTable,
  onDeleteTable,
  onImportRsvp,
  onDeleteRsvp,
  onAutoAssignSeating,
  onMergeDuplicateGroup,
}: {
  weddingId: string;
  guests: GuestItem[];
  tables: SeatingTable[];
  rsvps: PublicRsvpDoc[];
  ceremonyOptions: string[];
  canEdit: boolean;
  onSaveGuest: (
    id: string | null,
    data: Omit<GuestItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteGuest: (id: string) => Promise<void>;
  onBatchAddGuests: (rows: Omit<GuestItem, 'id' | 'createdAt' | 'updatedAt'>[]) => Promise<void>;
  onSaveTable: (
    id: string | null,
    data: Omit<SeatingTable, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteTable: (id: string) => Promise<void>;
  onImportRsvp: (rsvp: PublicRsvpDoc) => Promise<void>;
  onDeleteRsvp: (rsvpId: string) => Promise<void>;
  onAutoAssignSeating: () => Promise<number>;
  onMergeDuplicateGroup: (group: GuestItem[]) => Promise<void>;
}) {
  const [activeTab, setActiveTab] = useState<'list' | 'seating' | 'envelopes' | 'rsvps'>('list');
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState<'all' | GuestTier>('all');
  const [rsvpFilter, setRsvpFilter] = useState<'all' | RsvpStatus>('all');
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [copiedGuestId, setCopiedGuestId] = useState<string | null>(null);

  // Guest Modal
  const [guestModalOpen, setGuestModalOpen] = useState(false);
  const [editingGuest, setEditingGuest] = useState<GuestItem | null>(null);
  const [gName, setGName] = useState('');
  const [gNickname, setGNickname] = useState('');
  const [gFamilyName, setGFamilyName] = useState('');
  const [gGroup, setGGroup] = useState('เพื่อน');
  const [gSide, setGSide] = useState('รวม');
  const [gTier, setGTier] = useState<GuestTier>('primary');
  const [gPhone, setGPhone] = useState('');
  const [gAddress, setGAddress] = useState('');
  const [gCompanions, setGCompanions] = useState('0');
  const [gChildren, setGChildren] = useState('0');
  const [gDietary, setGDietary] = useState('');
  const [gInvStatus, setGInvStatus] = useState<InvitationStatus>('not_sent');
  const [gRsvpStatus, setGRsvpStatus] = useState<RsvpStatus>('pending');
  const [gCeremonies, setGCeremonies] = useState<string[]>([]);
  const [gTableId, setGTableId] = useState('');
  const [gEnvelope, setGEnvelope] = useState('0');
  const [gGift, setGGift] = useState('');
  const [gThankYou, setGThankYou] = useState(false);
  const [gNotes, setGNotes] = useState('');

  // CSV Modal
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvStatus, setCsvStatus] = useState<string | null>(null);

  // Table Modal
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [tName, setTName] = useState('');
  const [tCapacity, setTCapacity] = useState('10');
  const [tZone, setTZone] = useState('โซนหลัก');

  // Drag & Drop state
  const [dragGuestId, setDragGuestId] = useState<string | null>(null);
  const [dropTargetTableId, setDropTargetTableId] = useState<string | null>(null);

  const summary = useMemo(() => computeGuestSummary(guests), [guests]);
  const duplicateGroups = useMemo(() => findDuplicateGuestGroups(guests), [guests]);
  const groups = useMemo(() => {
    const set = new Set<string>(['ครอบครัว', 'ญาติผู้ใหญ่', 'เพื่อน', 'เพื่อนร่วมงาน', 'ผู้ใหญ่ที่เคารพ']);
    guests.forEach((g) => {
      if (g.group) set.add(g.group);
    });
    return Array.from(set);
  }, [guests]);

  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (groupFilter !== 'all' && g.group !== groupFilter) return false;
      if (tierFilter !== 'all' && (g.tier || 'primary') !== tierFilter) return false;
      if (rsvpFilter !== 'all' && g.rsvpStatus !== rsvpFilter) return false;
      if (
        q &&
        !`${g.name} ${g.nickname} ${g.familyName || ''} ${g.group} ${g.phone} ${g.mailingAddress || ''} ${g.dietaryRestrictions}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [guests, search, groupFilter, tierFilter, rsvpFilter]);

  const sortedTables = useMemo(() => [...tables].sort((a, b) => a.order - b.order), [tables]);
  const unimportedRsvps = rsvps.filter((r) => !r.importedToGuests);

  const makePayloadFromGuest = (
    g: GuestItem,
    patch: Partial<Omit<GuestItem, 'id' | 'createdAt' | 'updatedAt'>>
  ): Omit<GuestItem, 'id' | 'createdAt' | 'updatedAt'> => ({
    name: g.name,
    nickname: g.nickname,
    familyName: g.familyName || '',
    group: g.group,
    side: g.side,
    tier: g.tier || 'primary',
    phone: g.phone,
    mailingAddress: g.mailingAddress || '',
    companions: g.companions,
    childrenCount: g.childrenCount || 0,
    dietaryRestrictions: g.dietaryRestrictions,
    invitationStatus: g.invitationStatus,
    rsvpStatus: g.rsvpStatus,
    attendingCeremonies: g.attendingCeremonies || [],
    tableId: g.tableId,
    envelopeAmount: g.envelopeAmount,
    giftDescription: g.giftDescription,
    thankYouSent: g.thankYouSent,
    notes: g.notes,
    ...patch,
  });

  const openAddGuest = () => {
    setEditingGuest(null);
    setGName('');
    setGNickname('');
    setGFamilyName('');
    setGGroup('เพื่อน');
    setGSide('รวม');
    setGTier('primary');
    setGPhone('');
    setGAddress('');
    setGCompanions('0');
    setGChildren('0');
    setGDietary('');
    setGInvStatus('not_sent');
    setGRsvpStatus('pending');
    setGCeremonies([]);
    setGTableId('');
    setGEnvelope('0');
    setGGift('');
    setGThankYou(false);
    setGNotes('');
    setGuestModalOpen(true);
  };

  const openEditGuest = (g: GuestItem) => {
    setEditingGuest(g);
    setGName(g.name);
    setGNickname(g.nickname);
    setGFamilyName(g.familyName || '');
    setGGroup(g.group);
    setGSide(g.side);
    setGTier(g.tier || 'primary');
    setGPhone(g.phone);
    setGAddress(g.mailingAddress || '');
    setGCompanions(String(g.companions));
    setGChildren(String(g.childrenCount || 0));
    setGDietary(g.dietaryRestrictions);
    setGInvStatus(g.invitationStatus);
    setGRsvpStatus(g.rsvpStatus);
    setGCeremonies(g.attendingCeremonies || []);
    setGTableId(g.tableId);
    setGEnvelope(String(g.envelopeAmount));
    setGGift(g.giftDescription);
    setGThankYou(g.thankYouSent);
    setGNotes(g.notes);
    setGuestModalOpen(true);
  };

  const handleSaveGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gName.trim()) return;
    await onSaveGuest(editingGuest?.id ?? null, {
      name: gName.trim().slice(0, 160),
      nickname: gNickname.trim().slice(0, 80),
      familyName: gFamilyName.trim().slice(0, 120),
      group: gGroup.trim().slice(0, 80) || 'เพื่อน',
      side: gSide.trim().slice(0, 80) || 'รวม',
      tier: gTier,
      phone: gPhone.trim().slice(0, 40),
      mailingAddress: gAddress.trim().slice(0, 300),
      companions: Math.max(0, Math.min(20, Number(gCompanions) || 0)),
      childrenCount: Math.max(0, Math.min(15, Number(gChildren) || 0)),
      dietaryRestrictions: gDietary.trim().slice(0, 300),
      invitationStatus: gInvStatus,
      rsvpStatus: gRsvpStatus,
      attendingCeremonies: gCeremonies.slice(0, 12),
      tableId: gTableId,
      envelopeAmount: Math.max(0, Number(gEnvelope) || 0),
      giftDescription: gGift.trim().slice(0, 300),
      thankYouSent: gThankYou,
      notes: gNotes.trim().slice(0, 1000),
    });
    setGuestModalOpen(false);
  };

  const assignGuestToTable = async (guestId: string, tableId: string) => {
    if (!canEdit) return;
    const guest = guests.find((g) => g.id === guestId);
    if (!guest || guest.tableId === tableId) return;
    await onSaveGuest(guest.id, makePayloadFromGuest(guest, { tableId }));
  };

  const handleCopyFamilyLink = async (g: GuestItem) => {
    const familyLabel = g.familyName.trim() || g.name.trim();
    const url = `${window.location.origin}${window.location.pathname}?rsvp=${encodeURIComponent(weddingId)}&family=${encodeURIComponent(familyLabel)}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedGuestId(g.id);
    setTimeout(() => setCopiedGuestId(null), 2000);
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleImportCsv = async () => {
    const parsed = parseGuestsCsv(csvText);
    if (parsed.length === 0) {
      setCsvStatus(
        'ไม่พบข้อมูลแขกในไฟล์ CSV กรุณาตรวจสอบรูปแบบ (ชื่อ-นามสกุล, ชื่อเล่น, กลุ่ม, ฝ่าย, เบอร์โทร, ผู้ติดตาม, อาหารที่แพ้, ครอบครัว, เด็ก, ที่อยู่)'
      );
      return;
    }
    await onBatchAddGuests(
      parsed.map((r) => ({
        name: r.name,
        nickname: r.nickname,
        familyName: r.familyName,
        group: r.group,
        side: r.side,
        tier: 'primary',
        phone: r.phone,
        mailingAddress: r.mailingAddress,
        companions: r.companions,
        childrenCount: r.childrenCount,
        dietaryRestrictions: r.dietaryRestrictions,
        invitationStatus: 'not_sent',
        rsvpStatus: 'pending',
        attendingCeremonies: [],
        tableId: '',
        envelopeAmount: 0,
        giftDescription: '',
        thankYouSent: false,
        notes: '',
      }))
    );
    setCsvStatus(null);
    setCsvText('');
    setCsvModalOpen(false);
    setBannerMsg(`นำเข้าแขกจาก CSV สำเร็จ ${parsed.length} รายชื่อ`);
  };

  const handleExportGuestsCsv = () => {
    const tableMap = new Map(tables.map((t) => [t.id, t.name]));
    downloadCsvFile(
      'รายชื่อแขกและเงินซอง.csv',
      [
        'ชื่อ-นามสกุล',
        'ชื่อเล่น',
        'ชื่อครอบครัว',
        'กลุ่ม',
        'ฝ่าย',
        'ประเภท',
        'เบอร์โทร',
        'ที่อยู่ส่งการ์ด',
        'ผู้ติดตาม',
        'จำนวนเด็ก',
        'อาหารที่แพ้',
        'สถานะการ์ด',
        'การตอบรับ',
        'โต๊ะ',
        'เงินซอง (บาท)',
        'ของขวัญ',
        'ส่งคำขอบคุณแล้ว',
      ],
      guests.map((g) => [
        g.name,
        g.nickname,
        g.familyName || '',
        g.group,
        g.side,
        TIER_LABEL[g.tier || 'primary'],
        g.phone,
        g.mailingAddress || '',
        g.companions,
        g.childrenCount || 0,
        g.dietaryRestrictions,
        INV_LABEL[g.invitationStatus],
        RSVP_LABEL[g.rsvpStatus],
        tableMap.get(g.tableId) || 'ยังไม่จัดโต๊ะ',
        g.envelopeAmount,
        g.giftDescription,
        g.thankYouSent ? 'ใช่' : 'ยัง',
      ])
    );
  };

  const handleRunAutoSeating = async () => {
    if (tables.length === 0) {
      setBannerMsg('กรุณาสร้างโต๊ะอย่างน้อย 1 โต๊ะก่อนกดจัดโต๊ะอัตโนมัติ');
      return;
    }
    const count = await onAutoAssignSeating();
    if (count === 0) {
      setBannerMsg('ไม่มีแขกที่ยืนยันร่วมงาน (ยังไม่จัดโต๊ะ) หรือโต๊ะเต็มหมดแล้ว');
    } else {
      setBannerMsg(`จัดโต๊ะอัตโนมัติให้แขกที่ยืนยันร่วมงานเรียบร้อยแล้ว ${count} รายชื่อ`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="รายชื่อแขก ผังโต๊ะ และเงินซอง"
        subtitle={`แขกรวม ${summary.totalRecords} รายชื่อ (หลัก ${summary.primaryCount} / สำรอง ${summary.waitlistCount}) · ตอบรับร่วมงาน ${summary.attendingHeads} ท่าน (รวมเด็ก ${summary.attendingChildren}) · เงินซอง ${formatBaht(summary.totalEnvelopes)}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {guests.length > 0 && (
              <button type="button" onClick={handleExportGuestsCsv} className={BTN_SECONDARY}>
                <Download className="w-4 h-4" aria-hidden="true" />
                ส่งออก CSV
              </button>
            )}
            {canEdit && (
              <>
                <button type="button" onClick={() => setCsvModalOpen(true)} className={BTN_SECONDARY}>
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  นำเข้า CSV
                </button>
                <button type="button" onClick={openAddGuest} className={BTN_PRIMARY}>
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  เพิ่มแขก
                </button>
              </>
            )}
          </div>
        }
      />

      {bannerMsg && (
        <InlineAlert tone="success" message={bannerMsg} onDismiss={() => setBannerMsg(null)} />
      )}

      {/* Duplicate Detection Banner */}
      {duplicateGroups.length > 0 && (
        <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-4 space-y-2.5">
          <p className="text-sm font-medium text-[#92400E]">
            พบรายชื่อแขกที่อาจซ้ำกัน {duplicateGroups.length} กลุ่ม (ชื่อหรือเบอร์โทรตรงกัน)
          </p>
          <div className="space-y-2">
            {duplicateGroups.map((group, idx) => (
              <div
                key={idx}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white/80 rounded-xl px-3.5 py-2.5 border border-[#FDE68A]/70"
              >
                <p className="text-xs text-[#78350F]">
                  {group.map((g) => `${g.name}${g.phone ? ` (${g.phone})` : ''}`).join('  +  ')}
                </p>
                {canEdit && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onMergeDuplicateGroup(group);
                      setBannerMsg(`รวมรายชื่อซ้ำ "${group[0].name}" เรียบร้อยแล้ว`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#92400E] text-white text-xs font-medium hover:bg-[#78350F] shrink-0 self-start sm:self-center"
                  >
                    <Merge className="w-3.5 h-3.5" aria-hidden="true" />
                    รวมรายชื่อซ้ำ ({group.length})
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#F3EDE3] rounded-xl overflow-x-auto" role="tablist">
        {(
          [
            { id: 'list', label: `รายชื่อแขก (${guests.length})` },
            { id: 'seating', label: `ผังโต๊ะ (${tables.length})` },
            { id: 'envelopes', label: 'เงินซองและของขวัญ' },
            { id: 'rsvps', label: `คำตอบ RSVP ออนไลน์ (${rsvps.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors min-h-[40px] ${
              activeTab === tab.id ? 'bg-white text-[#2C2623] shadow-sm' : 'text-[#6B6058] hover:text-[#2C2623]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Guest List */}
      {activeTab === 'list' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="relative sm:col-span-5">
              <Search className="w-4 h-4 text-[#8C7F75] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                aria-label="ค้นหารายชื่อแขก"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อ ครอบครัว เบอร์โทร ที่อยู่ หรืออาหารที่แพ้..."
                className={`${INPUT_CLASS} pl-10`}
              />
            </div>
            <select
              aria-label="กรองตามกลุ่มแขก"
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className={`${INPUT_CLASS} sm:col-span-3`}
            >
              <option value="all">ทุกกลุ่มแขก</option>
              {groups.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <select
              aria-label="กรองตามประเภทหลักหรือสำรอง"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value as 'all' | GuestTier)}
              className={`${INPUT_CLASS} sm:col-span-2`}
            >
              <option value="all">หลัก+สำรอง</option>
              <option value="primary">รายชื่อหลัก</option>
              <option value="waitlist">สำรอง</option>
            </select>
            <select
              aria-label="กรองตามสถานะการตอบรับ"
              value={rsvpFilter}
              onChange={(e) => setRsvpFilter(e.target.value as 'all' | RsvpStatus)}
              className={`${INPUT_CLASS} sm:col-span-2`}
            >
              <option value="all">ทุก RSVP</option>
              <option value="attending">ร่วมงาน</option>
              <option value="pending">รอตอบรับ</option>
              <option value="declined">ไม่สะดวก</option>
            </select>
          </div>

          {filteredGuests.length === 0 ? (
            <EmptyState
              title="ยังไม่มีรายชื่อแขก"
              description="เพิ่มรายชื่อแขกทีละคน นำเข้าจากไฟล์ CSV หรือรอรับคำตอบจากหน้าการ์ดเชิญ RSVP ออนไลน์"
              actionLabel={canEdit ? 'เพิ่มแขกคนแรก' : undefined}
              onAction={canEdit ? openAddGuest : undefined}
            />
          ) : (
            <div className="bg-white border border-[#E6DDD1] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EFE9DF] bg-[#FAF7F2] text-xs font-medium text-[#6B6058]">
                      <th className="py-3.5 px-4">ชื่อแขก / ครอบครัว / กลุ่ม</th>
                      <th className="py-3.5 px-4 text-center">จำนวนที่นั่ง</th>
                      <th className="py-3.5 px-4">อาหารที่แพ้ / ที่อยู่</th>
                      <th className="py-3.5 px-4">สถานะการ์ด / RSVP</th>
                      <th className="py-3.5 px-4">โต๊ะ</th>
                      <th className="py-3.5 px-4 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9DF] text-sm">
                    {filteredGuests.map((g) => {
                      const tableName = tables.find((t) => t.id === g.tableId)?.name;
                      const seats = getGuestSeatCount(g);
                      return (
                        <tr key={g.id} className="hover:bg-[#FAF7F2]/50">
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-[#2C2623]">
                              {g.name} {g.nickname ? `(${g.nickname})` : ''}
                              {g.tier === 'waitlist' && (
                                <span className="ml-1.5 text-xs font-normal text-[#B45309]">· สำรอง</span>
                              )}
                            </p>
                            <p className="text-xs text-[#6B6058] mt-0.5">
                              {g.familyName
                                ? `${g.familyName.startsWith('ครอบครัว') ? g.familyName : `ครอบครัว ${g.familyName}`} · `
                                : ''}
                              {g.group} · {g.side}
                              {g.phone ? ` · ${g.phone}` : ''}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-center tabular-nums">
                            {seats}
                            {(g.companions > 0 || (g.childrenCount || 0) > 0) && (
                              <span className="block text-xs text-[#6B6058]">
                                {g.companions > 0 ? `+${g.companions} ผู้ใหญ่` : ''}
                                {g.companions > 0 && (g.childrenCount || 0) > 0 ? ' ' : ''}
                                {(g.childrenCount || 0) > 0 ? `+${g.childrenCount} เด็ก` : ''}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#5C534C] max-w-[200px]">
                            <div>{g.dietaryRestrictions || '-'}</div>
                            {g.mailingAddress && (
                              <div className="text-[#8C7F75] truncate mt-0.5">{g.mailingAddress}</div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            <span className="text-[#6B6058]">{INV_LABEL[g.invitationStatus]}</span>
                            <span className="mx-1.5 text-[#C5B9AC]" aria-hidden="true">·</span>
                            <span
                              className={
                                g.rsvpStatus === 'attending'
                                  ? 'font-semibold text-[#5F7A61]'
                                  : g.rsvpStatus === 'declined'
                                  ? 'font-medium text-[#991B1B]'
                                  : 'text-[#B45309]'
                              }
                            >
                              {RSVP_LABEL[g.rsvpStatus]}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#5C534C]">
                            {tableName || 'ยังไม่จัดโต๊ะ'}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleCopyFamilyLink(g)}
                              title="คัดลอกลิงก์ RSVP เฉพาะครอบครัวนี้"
                              aria-label={`คัดลอกลิงก์ RSVP สำหรับ ${g.name}`}
                              className="p-2 rounded-lg text-[#5F7A61] hover:bg-[#EEF3EE]"
                            >
                              {copiedGuestId === g.id ? (
                                <Check className="w-4 h-4" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </button>
                            {canEdit && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditGuest(g)}
                                  aria-label={`แก้ไขข้อมูลแขก ${g.name}`}
                                  className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3]"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteGuest(g.id)}
                                  aria-label={`ลบแขก ${g.name}`}
                                  className="p-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2]"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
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
      )}

      {/* TAB 2: Drag & Drop + Auto-Assign Seating Plan */}
      {activeTab === 'seating' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[#6B6058]">
              ลากชื่อแขกไปวางบนโต๊ะ หรือกดปุ่มจัดโต๊ะอัตโนมัติสำหรับแขกที่ยืนยันร่วมงานแล้ว
            </p>
            {canEdit && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRunAutoSeating}
                  className={BTN_SECONDARY}
                >
                  <Sparkles className="w-4 h-4 text-[#964B5B]" aria-hidden="true" />
                  จัดโต๊ะอัตโนมัติ (แขกที่ยืนยันแล้ว)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTName(`โต๊ะ ${tables.length + 1}`);
                    setTCapacity('10');
                    setTZone('โซนหลัก');
                    setTableModalOpen(true);
                  }}
                  className={BTN_PRIMARY}
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  เพิ่มโต๊ะ
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Unassigned Guests Column */}
            <div
              onDragOver={(e) => {
                if (!canEdit) return;
                e.preventDefault();
                setDropTargetTableId('');
              }}
              onDragLeave={() => setDropTargetTableId(null)}
              onDrop={(e) => {
                e.preventDefault();
                const gid = e.dataTransfer.getData('text/plain') || dragGuestId;
                if (gid) assignGuestToTable(gid, '');
                setDragGuestId(null);
                setDropTargetTableId(null);
              }}
              className={`lg:col-span-4 bg-white border rounded-2xl p-4 ${
                dropTargetTableId === '' ? 'border-[#964B5B] bg-[#FDF6F7]' : 'border-[#E6DDD1]'
              }`}
            >
              <h2 className="font-serif text-base font-semibold text-[#2C2623] mb-3">
                แขกที่ยังไม่จัดโต๊ะ ({guests.filter((g) => !g.tableId && g.rsvpStatus !== 'declined').length})
              </h2>
              <div className="space-y-2 max-h-[480px] overflow-y-auto">
                {guests
                  .filter((g) => !g.tableId && g.rsvpStatus !== 'declined')
                  .map((g) => (
                    <div
                      key={g.id}
                      draggable={canEdit}
                      onDragStart={(e) => {
                        setDragGuestId(g.id);
                        e.dataTransfer.setData('text/plain', g.id);
                      }}
                      className="p-3 rounded-xl border border-[#E6DDD1] bg-[#FAF7F2] flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <GripVertical className="w-4 h-4 text-[#9E9287] shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#2C2623] truncate">{g.name}</p>
                          <p className="text-xs text-[#6B6058] tabular-nums">
                            {g.group} · {getGuestSeatCount(g)} ที่นั่ง · {RSVP_LABEL[g.rsvpStatus]}
                          </p>
                        </div>
                      </div>
                      {canEdit && sortedTables.length > 0 && (
                        <select
                          aria-label={`ย้าย ${g.name} ไปโต๊ะ`}
                          value=""
                          onChange={(e) => assignGuestToTable(g.id, e.target.value)}
                          className="rounded-lg border border-[#DDD3C5] bg-white px-2 py-1 text-xs max-w-[110px]"
                        >
                          <option value="">เลือกโต๊ะ</option>
                          {sortedTables.map((t) => (
                            <option key={t.id} value={t.id}>{t.name}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  ))}
                {guests.filter((g) => !g.tableId && g.rsvpStatus !== 'declined').length === 0 && (
                  <p className="text-xs text-[#8C7F75] py-6 text-center">จัดโต๊ะครบทุกคนแล้ว</p>
                )}
              </div>
            </div>

            {/* Tables Grid */}
            <div className="lg:col-span-8">
              {sortedTables.length === 0 ? (
                <EmptyState
                  title="ยังไม่มีโต๊ะในผังที่นั่ง"
                  description="สร้างโต๊ะ เช่น โต๊ะ VIP ผู้ใหญ่ โต๊ะครอบครัว หรือโต๊ะเพื่อน แล้วลากชื่อแขกหรือกดจัดโต๊ะอัตโนมัติได้ทันที"
                  actionLabel={canEdit ? 'เพิ่มโต๊ะแรก' : undefined}
                  onAction={
                    canEdit
                      ? () => {
                          setTName('โต๊ะ 1 (ผู้ใหญ่)');
                          setTCapacity('10');
                          setTZone('หน้าเวที');
                          setTableModalOpen(true);
                        }
                      : undefined
                  }
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {sortedTables.map((table) => {
                    const assigned = guests.filter((g) => g.tableId === table.id);
                    const seatsUsed = assigned.reduce((sum, g) => sum + getGuestSeatCount(g), 0);
                    const overCap = seatsUsed > table.capacity;
                    return (
                      <div
                        key={table.id}
                        onDragOver={(e) => {
                          if (!canEdit) return;
                          e.preventDefault();
                          setDropTargetTableId(table.id);
                        }}
                        onDragLeave={() => setDropTargetTableId(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          const gid = e.dataTransfer.getData('text/plain') || dragGuestId;
                          if (gid) assignGuestToTable(gid, table.id);
                          setDragGuestId(null);
                          setDropTargetTableId(null);
                        }}
                        className={`bg-white border rounded-2xl p-4 transition-colors ${
                          dropTargetTableId === table.id
                            ? 'border-[#964B5B] bg-[#FDF6F7]'
                            : overCap
                            ? 'border-[#FECACA]'
                            : 'border-[#E6DDD1]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#EFE9DF]">
                          <div>
                            <h3 className="font-serif text-base font-semibold text-[#2C2623]">{table.name}</h3>
                            <p className={`text-xs mt-0.5 tabular-nums ${overCap ? 'text-[#991B1B] font-medium' : 'text-[#6B6058]'}`}>
                              {table.zone ? `${table.zone} · ` : ''}
                              {seatsUsed}/{table.capacity} ที่นั่ง {overCap ? '(เกินความจุ)' : ''}
                            </p>
                          </div>
                          {canEdit && (
                            <button
                              type="button"
                              aria-label={`ลบ ${table.name}`}
                              onClick={() => onDeleteTable(table.id)}
                              className="p-1.5 text-[#8C7F75] hover:text-[#991B1B]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                        <div className="mt-3 space-y-2 min-h-[72px]">
                          {assigned.length === 0 ? (
                            <p className="text-xs text-[#9E9287] text-center py-4">ลากแขกมาวางที่โต๊ะนี้</p>
                          ) : (
                            assigned.map((g) => (
                              <div
                                key={g.id}
                                draggable={canEdit}
                                onDragStart={(e) => {
                                  setDragGuestId(g.id);
                                  e.dataTransfer.setData('text/plain', g.id);
                                }}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7F2] text-sm cursor-grab"
                              >
                                <span className="truncate text-[#2C2623]">
                                  {g.name} ({getGuestSeatCount(g)})
                                </span>
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => assignGuestToTable(g.id, '')}
                                    className="text-xs text-[#6B6058] hover:text-[#991B1B] shrink-0"
                                  >
                                    นำออก
                                  </button>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Envelopes & Gifts */}
      {activeTab === 'envelopes' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
              <p className="text-xs text-[#6B6058]">ยอดเงินซองรวมทั้งหมด</p>
              <p className="mt-2 font-serif text-2xl font-semibold text-[#5F7A61] tabular-nums">
                {formatBaht(summary.totalEnvelopes)}
              </p>
            </div>
            <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
              <p className="text-xs text-[#6B6058]">รายการของขวัญที่บันทึก</p>
              <p className="mt-2 font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
                {summary.giftCount} รายการ
              </p>
            </div>
            <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
              <p className="text-xs text-[#6B6058]">ส่งคำขอบคุณแล้ว</p>
              <p className="mt-2 font-serif text-2xl font-semibold text-[#964B5B] tabular-nums">
                {guests.filter((g) => g.thankYouSent).length}/{guests.length} ท่าน
              </p>
            </div>
          </div>

          {guests.length === 0 ? (
            <EmptyState
              title="ยังไม่มีข้อมูลแขกสำหรับบันทึกเงินซอง"
              description="เพิ่มรายชื่อแขกเพื่อบันทึกยอดเงินซอง ของขวัญ และติดตามการส่งคำขอบคุณหลังงาน"
              actionLabel={canEdit ? 'เพิ่มแขก' : undefined}
              onAction={canEdit ? openAddGuest : undefined}
            />
          ) : (
            <div className="bg-white border border-[#E6DDD1] rounded-2xl divide-y divide-[#EFE9DF]">
              {guests.map((g) => (
                <div key={g.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#2C2623]">{g.name}</p>
                    <p className="text-xs text-[#6B6058]">{g.group} · {g.side}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <label htmlFor={`env-${g.id}`} className="text-xs text-[#6B6058]">เงินซอง (฿)</label>
                      <input
                        id={`env-${g.id}`}
                        type="number"
                        min={0}
                        disabled={!canEdit}
                        defaultValue={g.envelopeAmount}
                        key={`${g.id}-env-${g.envelopeAmount}`}
                        onBlur={(e) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          if (val !== g.envelopeAmount) {
                            onSaveGuest(g.id, makePayloadFromGuest(g, { envelopeAmount: val }));
                          }
                        }}
                        className="w-28 rounded-lg border border-[#DDD3C5] bg-white px-2.5 py-1.5 text-sm tabular-nums"
                      />
                    </div>
                    <input
                      type="text"
                      disabled={!canEdit}
                      defaultValue={g.giftDescription}
                      key={`${g.id}-gift-${g.giftDescription}`}
                      onBlur={(e) => {
                        if (e.target.value !== g.giftDescription) {
                          onSaveGuest(
                            g.id,
                            makePayloadFromGuest(g, { giftDescription: e.target.value.slice(0, 300) })
                          );
                        }
                      }}
                      placeholder="ของขวัญ (ถ้ามี)"
                      aria-label={`ของขวัญจาก ${g.name}`}
                      className="w-40 rounded-lg border border-[#DDD3C5] bg-white px-2.5 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() =>
                        onSaveGuest(g.id, makePayloadFromGuest(g, { thankYouSent: !g.thankYouSent }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs text-[#5C534C] min-h-[36px] px-2"
                    >
                      {g.thankYouSent ? (
                        <CheckSquare className="w-4 h-4 text-[#5F7A61]" />
                      ) : (
                        <Square className="w-4 h-4 text-[#B8ABA0]" />
                      )}
                      ขอบคุณแล้ว
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Online RSVP Responses */}
      {activeTab === 'rsvps' && (
        <div className="space-y-4">
          {unimportedRsvps.length > 0 && (
            <InlineAlert
              tone="success"
              message={`มีคำตอบ RSVP ใหม่จากหน้าการ์ดเชิญออนไลน์ ${unimportedRsvps.length} รายการ สามารถกดนำเข้าสู่รายชื่อแขกได้ทันที`}
            />
          )}
          {rsvps.length === 0 ? (
            <EmptyState
              title="ยังไม่มีคำตอบ RSVP จากหน้าการ์ดเชิญออนไลน์"
              description="เมื่อคุณแชร์ลิงก์หรือ QR Code การ์ดเชิญให้แขก คำตอบที่แขกส่งเข้ามาจะปรากฏที่นี่โดยอัตโนมัติ"
            />
          ) : (
            <div className="bg-white border border-[#E6DDD1] rounded-2xl divide-y divide-[#EFE9DF]">
              {rsvps.map((r) => (
                <div key={r.id} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-[#2C2623]">
                      {r.guestName}
                      {r.familyName
                        ? ` (${r.familyName.startsWith('ครอบครัว') ? r.familyName : `ครอบครัว ${r.familyName}`})`
                        : ''}{' '}
                      <span className={r.attendance === 'attending' ? 'text-[#5F7A61]' : 'text-[#991B1B]'}>
                        ·{' '}
                        {r.attendance === 'attending'
                          ? `ร่วมงาน (${1 + r.companions + (r.childrenCount || 0)} ท่าน${(r.childrenCount || 0) > 0 ? ` รวมเด็ก ${r.childrenCount}` : ''})`
                          : 'ไม่สะดวกเข้าร่วม'}
                      </span>
                    </p>
                    <p className="text-xs text-[#6B6058]">
                      {r.phone ? `โทร: ${r.phone}` : 'ไม่ระบุเบอร์โทร'}
                      {r.dietaryRestrictions ? ` · อาหารที่แพ้: ${r.dietaryRestrictions}` : ''}
                    </p>
                    {r.familyMembersText && (
                      <p className="text-xs text-[#5C534C]">สมาชิกในครอบครัว: {r.familyMembersText}</p>
                    )}
                    {r.attendingCeremonies && r.attendingCeremonies.length > 0 && (
                      <p className="text-xs text-[#5F7A61]">
                        พิธีที่เข้าร่วม: {r.attendingCeremonies.join(', ')}
                      </p>
                    )}
                    {r.customAnswers && r.customAnswers.some(Boolean) && (
                      <p className="text-xs text-[#5C534C]">
                        คำตอบเพิ่มเติม: {r.customAnswers.filter(Boolean).join(' / ')}
                      </p>
                    )}
                    {r.message && <p className="text-xs text-[#5C534C] italic">“{r.message}”</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {r.importedToGuests ? (
                      <span className="text-xs text-[#5F7A61] font-medium">นำเข้าแล้ว</span>
                    ) : canEdit ? (
                      <button
                        type="button"
                        onClick={() => onImportRsvp(r)}
                        className={BTN_SECONDARY}
                      >
                        <Users className="w-4 h-4" aria-hidden="true" />
                        นำเข้าสู่รายชื่อแขก
                      </button>
                    ) : null}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onDeleteRsvp(r.id)}
                        aria-label={`ลบข้อมูล RSVP ของ ${r.guestName}`}
                        className="p-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add/Edit Guest Modal */}
      <ModalDialog
        open={guestModalOpen}
        title={editingGuest ? 'แก้ไขข้อมูลแขก' : 'เพิ่มรายชื่อแขก'}
        onClose={() => setGuestModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveGuest} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="guest-name" className={LABEL_CLASS}>
                ชื่อ-นามสกุล <span className="text-[#964B5B]">*</span>
              </label>
              <input
                id="guest-name"
                type="text"
                value={gName}
                onChange={(e) => setGName(e.target.value)}
                maxLength={160}
                className={INPUT_CLASS}
                required
              />
            </div>
            <div>
              <label htmlFor="guest-nick" className={LABEL_CLASS}>ชื่อเล่น</label>
              <input
                id="guest-nick"
                type="text"
                value={gNickname}
                onChange={(e) => setGNickname(e.target.value)}
                maxLength={80}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="guest-family" className={LABEL_CLASS}>ชื่อครอบครัว / กลุ่มเชิญร่วม</label>
              <input
                id="guest-family"
                type="text"
                value={gFamilyName}
                onChange={(e) => setGFamilyName(e.target.value)}
                placeholder="เช่น ครอบครัวคุณสมชาย"
                maxLength={120}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="guest-tier" className={LABEL_CLASS}>ประเภทแขก</label>
              <select
                id="guest-tier"
                value={gTier}
                onChange={(e) => setGTier(e.target.value as GuestTier)}
                className={INPUT_CLASS}
              >
                <option value="primary">รายชื่อหลัก</option>
                <option value="waitlist">รายชื่อสำรอง</option>
              </select>
            </div>
            <div>
              <label htmlFor="guest-group" className={LABEL_CLASS}>กลุ่มแขก</label>
              <input
                id="guest-group"
                type="text"
                list="guest-group-options"
                value={gGroup}
                onChange={(e) => setGGroup(e.target.value)}
                className={INPUT_CLASS}
              />
              <datalist id="guest-group-options">
                {groups.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="guest-side" className={LABEL_CLASS}>ฝ่าย / ความสัมพันธ์</label>
              <input
                id="guest-side"
                type="text"
                value={gSide}
                onChange={(e) => setGSide(e.target.value)}
                placeholder="เช่น รวม / ฝ่ายที่ 1 / ฝ่ายที่ 2"
                maxLength={80}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="guest-phone" className={LABEL_CLASS}>เบอร์โทรศัพท์</label>
              <input
                id="guest-phone"
                type="tel"
                value={gPhone}
                onChange={(e) => setGPhone(e.target.value)}
                maxLength={40}
                className={INPUT_CLASS}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="guest-comp" className={LABEL_CLASS}>ผู้ติดตาม (ผู้ใหญ่)</label>
                <input
                  id="guest-comp"
                  type="number"
                  min={0}
                  max={20}
                  value={gCompanions}
                  onChange={(e) => setGCompanions(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="guest-children" className={LABEL_CLASS}>จำนวนเด็ก</label>
                <input
                  id="guest-children"
                  type="number"
                  min={0}
                  max={15}
                  value={gChildren}
                  onChange={(e) => setGChildren(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="guest-address" className={LABEL_CLASS}>ที่อยู่สำหรับจัดส่งการ์ดเชิญ</label>
              <input
                id="guest-address"
                type="text"
                value={gAddress}
                onChange={(e) => setGAddress(e.target.value)}
                placeholder="บ้านเลขที่ ถนน เขต/อำเภอ จังหวัด รหัสไปรษณีย์"
                maxLength={300}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="guest-inv" className={LABEL_CLASS}>สถานะการ์ดเชิญ</label>
              <select
                id="guest-inv"
                value={gInvStatus}
                onChange={(e) => setGInvStatus(e.target.value as InvitationStatus)}
                className={INPUT_CLASS}
              >
                <option value="not_sent">ยังไม่ส่งการ์ด</option>
                <option value="sent">ส่งการ์ดแล้ว</option>
                <option value="delivered">ยืนยันได้รับแล้ว</option>
              </select>
            </div>
            <div>
              <label htmlFor="guest-rsvp" className={LABEL_CLASS}>สถานะการตอบรับ (RSVP)</label>
              <select
                id="guest-rsvp"
                value={gRsvpStatus}
                onChange={(e) => setGRsvpStatus(e.target.value as RsvpStatus)}
                className={INPUT_CLASS}
              >
                <option value="pending">รอตอบรับ</option>
                <option value="attending">ร่วมงาน</option>
                <option value="declined">ไม่สะดวก</option>
              </select>
            </div>
            <div>
              <label htmlFor="guest-table" className={LABEL_CLASS}>โต๊ะที่นั่ง</label>
              <select
                id="guest-table"
                value={gTableId}
                onChange={(e) => setGTableId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">ยังไม่จัดโต๊ะ</option>
                {sortedTables.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="guest-diet" className={LABEL_CLASS}>อาหารที่แพ้ / ข้อจำกัดอาหาร</label>
              <input
                id="guest-diet"
                type="text"
                value={gDietary}
                onChange={(e) => setGDietary(e.target.value)}
                placeholder="เช่น มังสวิรัติ ฮาลาล แพ้อาหารทะเล"
                maxLength={300}
                className={INPUT_CLASS}
              />
            </div>
            {ceremonyOptions.length > 0 && (
              <div className="sm:col-span-2">
                <p className={LABEL_CLASS}>พิธีที่เข้าร่วม</p>
                <div className="flex flex-wrap gap-2">
                  {ceremonyOptions.map((c) => {
                    const checked = gCeremonies.includes(c);
                    return (
                      <label
                        key={c}
                        className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-[#DDD3C5] bg-white cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setGCeremonies((prev) =>
                              e.target.checked ? [...prev, c] : prev.filter((x) => x !== c)
                            )
                          }
                          className="accent-[#964B5B]"
                        />
                        {c}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
            <div>
              <label htmlFor="guest-env" className={LABEL_CLASS}>เงินซอง (บาท)</label>
              <input
                id="guest-env"
                type="number"
                min={0}
                value={gEnvelope}
                onChange={(e) => setGEnvelope(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="guest-gift" className={LABEL_CLASS}>ของขวัญที่ได้รับ</label>
              <input
                id="guest-gift"
                type="text"
                value={gGift}
                onChange={(e) => setGGift(e.target.value)}
                maxLength={300}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-[#3E3632] cursor-pointer">
            <input
              type="checkbox"
              checked={gThankYou}
              onChange={(e) => setGThankYou(e.target.checked)}
              className="w-4 h-4 accent-[#5F7A61]"
            />
            ส่งคำขอบคุณให้แขกท่านนี้แล้ว
          </label>

          <div>
            <label htmlFor="guest-notes" className={LABEL_CLASS}>โน้ตเพิ่มเติม</label>
            <textarea
              id="guest-notes"
              rows={2}
              value={gNotes}
              onChange={(e) => setGNotes(e.target.value)}
              maxLength={1000}
              className={INPUT_CLASS}
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            {editingGuest ? (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteGuest(editingGuest.id);
                  setGuestModalOpen(false);
                }}
                className={BTN_GHOST_DANGER}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                ลบแขก
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => setGuestModalOpen(false)} className={BTN_SECONDARY}>
                ยกเลิก
              </button>
              <button type="submit" className={BTN_PRIMARY}>
                บันทึก
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>

      {/* CSV Import Modal */}
      <ModalDialog open={csvModalOpen} title="นำเข้ารายชื่อแขกจาก CSV" onClose={() => setCsvModalOpen(false)}>
        <div className="space-y-4">
          <p className="text-xs text-[#6B6058] leading-relaxed">
            รองรับไฟล์ CSV (UTF-8) เรียงคอลัมน์: <br />
            <code className="text-[#2C2623] bg-[#F3EDE3] px-1.5 py-0.5 rounded">
              ชื่อ-นามสกุล, ชื่อเล่น, กลุ่ม, ฝ่าย, เบอร์โทร, ผู้ติดตาม, อาหารที่แพ้, ครอบครัว, เด็ก, ที่อยู่
            </code>
          </p>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvFileUpload}
            aria-label="เลือกไฟล์ CSV รายชื่อแขก"
            className="block w-full text-sm text-[#5C534C] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[#F3EDE3] file:text-[#2C2623] file:font-medium hover:file:bg-[#E6DDD1]"
          />
          <div>
            <label htmlFor="csv-paste" className={LABEL_CLASS}>หรือวางข้อมูล CSV ที่นี่</label>
            <textarea
              id="csv-paste"
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={'ชื่อ-นามสกุล,ชื่อเล่น,กลุ่ม,ฝ่าย,เบอร์โทร,ผู้ติดตาม,อาหารที่แพ้,ครอบครัว,เด็ก,ที่อยู่'}
              className={INPUT_CLASS}
            />
          </div>
          {csvStatus && <InlineAlert tone="error" message={csvStatus} />}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCsvModalOpen(false)} className={BTN_SECONDARY}>
              ยกเลิก
            </button>
            <button type="button" onClick={handleImportCsv} className={BTN_PRIMARY}>
              นำเข้ารายชื่อ
            </button>
          </div>
        </div>
      </ModalDialog>

      {/* Add Table Modal */}
      <ModalDialog open={tableModalOpen} title="เพิ่มโต๊ะในผังที่นั่ง" onClose={() => setTableModalOpen(false)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!tName.trim()) return;
            await onSaveTable(null, {
              name: tName.trim().slice(0, 80),
              capacity: Math.max(1, Math.min(50, Number(tCapacity) || 10)),
              zone: tZone.trim().slice(0, 80),
              order: tables.length,
            });
            setTableModalOpen(false);
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="table-name" className={LABEL_CLASS}>ชื่อโต๊ะ *</label>
            <input
              id="table-name"
              type="text"
              value={tName}
              onChange={(e) => setTName(e.target.value)}
              placeholder="เช่น โต๊ะ VIP 1 / โต๊ะเพื่อนมหาวิทยาลัย"
              maxLength={80}
              className={INPUT_CLASS}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="table-cap" className={LABEL_CLASS}>จำนวนที่นั่ง</label>
              <input
                id="table-cap"
                type="number"
                min={1}
                max={50}
                value={tCapacity}
                onChange={(e) => setTCapacity(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="table-zone" className={LABEL_CLASS}>โซน</label>
              <input
                id="table-zone"
                type="text"
                value={tZone}
                onChange={(e) => setTZone(e.target.value)}
                placeholder="เช่น หน้าเวที / โซนสวน"
                maxLength={80}
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTableModalOpen(false)} className={BTN_SECONDARY}>
              ยกเลิก
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              สร้างโต๊ะ
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
