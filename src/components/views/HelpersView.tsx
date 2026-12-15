import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  MessageSquare,
  Plus,
  Printer,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {
  CeremonyItem,
  HELPER_ROLES,
  HelperItem,
  HelperStatus,
  WeddingDoc,
} from '../../types/wedding';
import { derivePartyNames } from '../../utils/planningLogic';
import {
  buildHelperLineMessage,
  detectHelperTimeConflicts,
  summarizeHelpers,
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

const STATUS_LABEL: Record<HelperStatus, string> = {
  invited: 'ชวนแล้ว',
  accepted: 'ตอบรับแล้ว',
  declined: 'ปฏิเสธ',
};

const STATUS_STYLE: Record<HelperStatus, string> = {
  invited: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  accepted: 'bg-[#EEF3EE] text-[#2F4F32] border-[#C9DBC9]',
  declined: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
};

export function HelpersView({
  wedding,
  helpers,
  ceremonies,
  canEdit,
  onSaveHelper,
  onDeleteHelper,
}: {
  wedding: WeddingDoc;
  helpers: HelperItem[];
  ceremonies: CeremonyItem[];
  canEdit: boolean;
  onSaveHelper: (
    id: string | null,
    data: Omit<HelperItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteHelper: (id: string) => Promise<void>;
}) {
  const { party1Name, party2Name } = useMemo(() => derivePartyNames(wedding), [wedding]);
  const enabledCeremonies = useMemo(
    () => [...ceremonies].filter((c) => c.enabled !== false).sort((a, b) => a.order - b.order),
    [ceremonies]
  );
  const ceremonyMap = useMemo(() => new Map(ceremonies.map((c) => [c.id, c])), [ceremonies]);

  const [tab, setTab] = useState<'list' | 'summary'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | HelperStatus>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  // LINE preview / copy state
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [linePreview, setLinePreview] = useState<{ helperName: string; message: string } | null>(null);

  // Modal form state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HelperItem | null>(null);
  const [name, setName] = useState('');
  const [side, setSide] = useState('');
  const [roleSelect, setRoleSelect] = useState<string>(HELPER_ROLES[0]);
  const [customRole, setCustomRole] = useState('');
  const [phone, setPhone] = useState('');
  const [duties, setDuties] = useState('');
  const [meetingTime, setMeetingTime] = useState('');
  const [meetingEndTime, setMeetingEndTime] = useState('');
  const [meetingPoint, setMeetingPoint] = useState('');
  const [dressCode, setDressCode] = useState('');
  const [status, setStatus] = useState<HelperStatus>('invited');
  const [ceremonyIds, setCeremonyIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const conflicts = useMemo(
    () => detectHelperTimeConflicts(helpers, ceremonies),
    [helpers, ceremonies]
  );
  const summary = useMemo(
    () => summarizeHelpers(helpers, ceremonies),
    [helpers, ceremonies]
  );

  const uniqueRoles = useMemo(
    () => Array.from(new Set(helpers.map((h) => h.role.trim()).filter(Boolean))),
    [helpers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return helpers
      .filter((h) => {
        if (statusFilter !== 'all' && h.status !== statusFilter) return false;
        if (roleFilter !== 'all' && h.role !== roleFilter) return false;
        if (q) {
          const hay = `${h.name} ${h.role} ${h.side} ${h.duties} ${h.meetingPoint}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.meetingTime || '99:99').localeCompare(b.meetingTime || '99:99'));
  }, [helpers, search, statusFilter, roleFilter]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setSide(party1Name);
    setRoleSelect(HELPER_ROLES[0]);
    setCustomRole('');
    setPhone('');
    setDuties('');
    setMeetingTime('');
    setMeetingEndTime('');
    setMeetingPoint('');
    setDressCode('');
    setStatus('invited');
    setCeremonyIds([]);
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (item: HelperItem) => {
    setEditing(item);
    setName(item.name);
    setSide(item.side);
    const isPreset = HELPER_ROLES.includes(item.role) && item.role !== 'บทบาทอื่น ๆ';
    if (isPreset) {
      setRoleSelect(item.role);
      setCustomRole('');
    } else {
      setRoleSelect('บทบาทอื่น ๆ');
      setCustomRole(item.role === 'บทบาทอื่น ๆ' ? '' : item.role);
    }
    setPhone(item.phone);
    setDuties(item.duties);
    setMeetingTime(item.meetingTime);
    setMeetingEndTime(item.meetingEndTime || '');
    setMeetingPoint(item.meetingPoint);
    setDressCode(item.dressCode);
    setStatus(item.status);
    setCeremonyIds(item.ceremonyIds || []);
    setNotes(item.notes);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const resolvedRole =
      roleSelect === 'บทบาทอื่น ๆ' && customRole.trim()
        ? customRole.trim().slice(0, 120)
        : roleSelect;

    setSaving(true);
    try {
      await onSaveHelper(editing?.id ?? null, {
        name: name.trim().slice(0, 160),
        side: side.trim().slice(0, 80),
        role: resolvedRole,
        phone: phone.trim().slice(0, 40),
        duties: duties.trim().slice(0, 1000),
        meetingTime: meetingTime.trim().slice(0, 16),
        meetingEndTime: meetingEndTime.trim().slice(0, 16),
        meetingPoint: meetingPoint.trim().slice(0, 200),
        dressCode: dressCode.trim().slice(0, 160),
        status,
        ceremonyIds: ceremonyIds.slice(0, 20),
        notes: notes.trim().slice(0, 1000),
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (item: HelperItem, nextStatus: HelperStatus) => {
    if (!canEdit) return;
    await onSaveHelper(item.id, {
      name: item.name,
      side: item.side,
      role: item.role,
      phone: item.phone,
      duties: item.duties,
      meetingTime: item.meetingTime,
      meetingEndTime: item.meetingEndTime || '',
      meetingPoint: item.meetingPoint,
      dressCode: item.dressCode,
      status: nextStatus,
      ceremonyIds: item.ceremonyIds || [],
      notes: item.notes,
    });
  };

  const handleCopyLine = async (item: HelperItem) => {
    const cerTitles = (item.ceremonyIds || [])
      .map((id) => ceremonyMap.get(id)?.title)
      .filter((t): t is string => Boolean(t));
    const message = buildHelperLineMessage(item, wedding, cerTitles);
    try {
      await navigator.clipboard.writeText(message);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((cur) => (cur === item.id ? null : cur)), 2000);
    } catch {
      // Fallback: show modal with selectable text
    }
    setLinePreview({ helperName: item.name, message });
  };

  const handleExportCsv = () => {
    downloadCsvFile(
      'ทีมผู้ช่วยงานแต่ง.csv',
      [
        'ชื่อ',
        'ฝ่าย',
        'บทบาท',
        'เบอร์โทร',
        'สถานะ',
        'เวลานัดหมาย',
        'เวลาสิ้นสุด',
        'จุดนัดพบ',
        'พิธีที่ผูกไว้',
        'หน้าที่',
        'ชุดที่ต้องใส่',
        'หมายเหตุ',
      ],
      helpers.map((h) => [
        h.name,
        h.side,
        h.role,
        h.phone,
        STATUS_LABEL[h.status],
        h.meetingTime,
        h.meetingEndTime || '',
        h.meetingPoint,
        (h.ceremonyIds || [])
          .map((id) => ceremonyMap.get(id)?.title)
          .filter(Boolean)
          .join(', '),
        h.duties,
        h.dressCode,
        h.notes,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
        <PageHeader
          title="ทีมผู้ช่วยงาน"
          subtitle="รายชื่อผู้ช่วยงานภายในสำหรับคู่บ่าวสาว (ผู้ช่วยไม่ต้องเข้าสู่ระบบ) · ใช้เลือกเป็นผู้ถือซอง ผู้ดูแลญาติ และผู้ช่วยเรียกคิวถ่ายภาพได้"
          action={
            <div className="flex flex-wrap items-center gap-2">
              {helpers.length > 0 && (
                <>
                  <button type="button" onClick={handleExportCsv} className={BTN_SECONDARY}>
                    <Download className="w-4 h-4" aria-hidden="true" />
                    ส่งออก CSV
                  </button>
                  <button type="button" onClick={() => window.print()} className={BTN_SECONDARY}>
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    พิมพ์รายชื่อ
                  </button>
                </>
              )}
              {canEdit && (
                <button type="button" onClick={openAdd} className={BTN_PRIMARY}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  เพิ่มผู้ช่วยงาน
                </button>
              )}
            </div>
          }
        />

        {/* Conflict Warnings */}
        {conflicts.length > 0 && (
          <div
            role="alert"
            className="flex items-start gap-3 px-5 py-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]"
          >
            <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="text-sm space-y-1">
              <p className="font-semibold">
                แจ้งเตือนคิวผู้ช่วยงานซ้อนทับกัน ({conflicts.length} รายการ)
              </p>
              <ul className="text-xs space-y-1 list-disc list-inside text-[#7F1D1D]">
                {conflicts.map((c, i) => (
                  <li key={`${c.helperIds.join('-')}-${i}`}>{c.reason}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Top 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#6B6058]">ผู้ช่วยงานทั้งหมด</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
              {summary.total} คน
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#6B6058]">ตอบรับแล้ว</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#5F7A61] tabular-nums">
              {summary.accepted} คน
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#6B6058]">ชวนแล้ว (รอตอบรับ)</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#B45309] tabular-nums">
              {summary.invited} คน
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#6B6058]">ปฏิเสธ</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#964B5B] tabular-nums">
              {summary.declined} คน
            </p>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#F3EDE3] rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setTab('list')}
            className={`px-4 py-2 rounded-lg text-sm font-medium min-h-[40px] ${
              tab === 'list' ? 'bg-white text-[#964B5B] shadow-xs' : 'text-[#6B6058]'
            }`}
          >
            รายชื่อผู้ช่วยทั้งหมด ({helpers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('summary')}
            className={`px-4 py-2 rounded-lg text-sm font-medium min-h-[40px] ${
              tab === 'summary' ? 'bg-white text-[#964B5B] shadow-xs' : 'text-[#6B6058]'
            }`}
          >
            สรุปตามบทบาทและพิธี
          </button>
        </div>

        {tab === 'summary' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 space-y-3">
              <h2 className="font-serif text-lg font-semibold text-[#2C2623]">สรุปตามบทบาท</h2>
              {summary.byRole.length === 0 ? (
                <p className="text-sm text-[#8C7F75] py-6 text-center">ยังไม่มีข้อมูลผู้ช่วยงาน</p>
              ) : (
                <div className="divide-y divide-[#EFE9DF]">
                  {summary.byRole.map((r) => (
                    <div key={r.role} className="py-3 flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium text-[#2C2623]">{r.role}</span>
                      <span className="text-xs text-[#5F7A61] tabular-nums">
                        ตอบรับ {r.accepted} / ทั้งหมด {r.total} คน
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 space-y-3">
              <h2 className="font-serif text-lg font-semibold text-[#2C2623]">สรุปตามพิธีที่จัด</h2>
              {summary.byCeremony.length === 0 ? (
                <p className="text-sm text-[#8C7F75] py-6 text-center">ยังไม่มีพิธีที่เปิดใช้งาน</p>
              ) : (
                <div className="space-y-3">
                  {summary.byCeremony.map((c) => (
                    <div
                      key={c.ceremonyId}
                      className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD1]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#2C2623]">{c.ceremonyTitle}</p>
                        <span className="text-xs text-[#964B5B] tabular-nums">
                          {c.helpers.length} คน
                        </span>
                      </div>
                      {c.helpers.length === 0 ? (
                        <p className="text-xs text-[#8C7F75] mt-1">ยังไม่ได้ระบุผู้ช่วยสำหรับพิธีนี้</p>
                      ) : (
                        <p className="text-xs text-[#5C534C] mt-1.5 leading-relaxed">
                          {c.helpers.map((h) => `${h.name} (${h.role})`).join(' · ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : (
          <>
            {/* Search & Filters */}
            {helpers.length > 0 && (
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-[#8C7F75] absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="ค้นหาชื่อ บทบาท หน้าที่ หรือจุดนัดพบ..."
                    aria-label="ค้นหาผู้ช่วยงาน"
                    className={`${INPUT_CLASS} pl-10`}
                  />
                </div>
                <select
                  aria-label="กรองตามสถานะผู้ช่วย"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | HelperStatus)}
                  className="rounded-xl border border-[#DDD3C5] bg-white px-3 py-2 text-sm text-[#2C2623] min-h-[44px]"
                >
                  <option value="all">ทุกสถานะ</option>
                  <option value="accepted">ตอบรับแล้ว</option>
                  <option value="invited">ชวนแล้ว</option>
                  <option value="declined">ปฏิเสธ</option>
                </select>
                {uniqueRoles.length > 1 && (
                  <select
                    aria-label="กรองตามบทบาทผู้ช่วย"
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="rounded-xl border border-[#DDD3C5] bg-white px-3 py-2 text-sm text-[#2C2623] min-h-[44px]"
                  >
                    <option value="all">ทุกบทบาท</option>
                    {uniqueRoles.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {/* Roster List */}
            {filtered.length === 0 ? (
              <EmptyState
                title={
                  helpers.length === 0
                    ? 'ยังไม่มีรายชื่อทีมผู้ช่วยงาน'
                    : 'ไม่พบผู้ช่วยงานตามเงื่อนไขที่ค้นหา'
                }
                description="บันทึกชื่อเพื่อนเจ้าบ่าว/เจ้าสาว ผู้ถือพานขันหมาก ผู้ช่วยครอบครัว ผู้ต้อนรับ ผู้ดูแลผู้ใหญ่ พร้อมเวลานัดและจุดนัดพบ เพื่อส่งนัดหมายทาง LINE ได้ทันที"
                actionLabel={canEdit && helpers.length === 0 ? 'เพิ่มผู้ช่วยงานคนแรก' : undefined}
                onAction={canEdit && helpers.length === 0 ? openAdd : undefined}
              />
            ) : (
              <div className="space-y-3">
                {filtered.map((item) => {
                  const linkedCeremonies = (item.ceremonyIds || [])
                    .map((id) => ceremonyMap.get(id)?.title)
                    .filter((t): t is string => Boolean(t));
                  const hasConflict = conflicts.some((c) => c.helperIds.includes(item.id));
                  return (
                    <article
                      key={item.id}
                      className={`bg-white border rounded-2xl p-4 sm:p-5 space-y-3 ${
                        hasConflict ? 'border-[#FECACA]' : 'border-[#E6DDD1]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-serif text-base font-semibold text-[#2C2623]">
                              {item.name}
                            </h3>
                            <span className="text-xs px-2.5 py-0.5 rounded-lg bg-[#F5EFE6] text-[#5C534C] font-medium">
                              {item.role}
                            </span>
                            {item.side && (
                              <span className="text-xs text-[#6B6058]">· {item.side}</span>
                            )}
                            {hasConflict && (
                              <span className="text-xs px-2 py-0.5 rounded-lg bg-[#FEF2F2] text-[#991B1B] font-medium">
                                เวลาซ้อนทับ
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#6B6058]">
                            {item.meetingTime && (
                              <span className="tabular-nums font-medium text-[#964B5B]">
                                นัดเวลา {item.meetingTime}
                                {item.meetingEndTime ? `–${item.meetingEndTime}` : ''} น.
                              </span>
                            )}
                            {item.meetingPoint && <span>จุดนัดพบ: {item.meetingPoint}</span>}
                            {item.phone && <span className="tabular-nums">โทร: {item.phone}</span>}
                            {item.dressCode && <span>ชุด: {item.dressCode}</span>}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {canEdit ? (
                            <select
                              aria-label={`สถานะผู้ช่วย ${item.name}`}
                              value={item.status}
                              onChange={(e) =>
                                handleQuickStatus(item, e.target.value as HelperStatus)
                              }
                              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[38px] ${STATUS_STYLE[item.status]}`}
                            >
                              <option value="invited">ชวนแล้ว</option>
                              <option value="accepted">ตอบรับแล้ว</option>
                              <option value="declined">ปฏิเสธ</option>
                            </select>
                          ) : (
                            <span
                              className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${STATUS_STYLE[item.status]}`}
                            >
                              {STATUS_LABEL[item.status]}
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleCopyLine(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C9DBC9] bg-[#EEF3EE] text-[#2F4F32] text-xs font-medium hover:bg-[#E1ECE1] min-h-[38px]"
                          >
                            {copiedId === item.id ? (
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            คัดลอกข้อความนัดหมายสำหรับ LINE
                          </button>

                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(item)}
                                aria-label={`แก้ไขผู้ช่วย ${item.name}`}
                                className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3]"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteHelper(item.id)}
                                aria-label={`ลบผู้ช่วย ${item.name}`}
                                className="p-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2]"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {(item.duties || linkedCeremonies.length > 0 || item.notes) && (
                        <div className="pt-2.5 border-t border-[#EFE9DF] text-xs text-[#4F4742] space-y-1">
                          {item.duties && (
                            <p>
                              <span className="font-medium text-[#2C2623]">หน้าที่:</span>{' '}
                              {item.duties}
                            </p>
                          )}
                          {linkedCeremonies.length > 0 && (
                            <p>
                              <span className="font-medium text-[#2C2623]">พิธีที่ผูกไว้:</span>{' '}
                              {linkedCeremonies.join(', ')}
                            </p>
                          )}
                          {item.notes && (
                            <p className="text-[#8C7F75]">หมายเหตุ: {item.notes}</p>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Print View */}
      <div className="hidden print-only space-y-4">
        <div className="border-b-2 border-[#2C2623] pb-3">
          <h1 className="font-serif text-xl font-bold">
            รายชื่อทีมผู้ช่วยงาน — {wedding.coupleNames}
          </h1>
          <p className="text-xs mt-1">
            วันงาน: {wedding.weddingDateTBD ? 'ยังไม่กำหนดวัน' : formatThaiDate(wedding.weddingDate, true)} ·
            สถานที่: {wedding.venueName || '-'} · รวม {helpers.length} คน (ตอบรับแล้ว {summary.accepted} คน)
          </p>
        </div>

        <table className="w-full text-xs border-collapse border border-gray-300">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 p-2 text-left">ชื่อ / ฝ่าย</th>
              <th className="border border-gray-300 p-2 text-left">บทบาท</th>
              <th className="border border-gray-300 p-2 text-left">เวลานัด / จุดนัดพบ</th>
              <th className="border border-gray-300 p-2 text-left">หน้าที่และพิธี</th>
              <th className="border border-gray-300 p-2 text-left">เบอร์โทร / ชุด</th>
              <th className="border border-gray-300 p-2 text-left">สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {helpers.map((h) => (
              <tr key={h.id}>
                <td className="border border-gray-300 p-2">
                  <div className="font-medium">{h.name}</div>
                  <div className="text-[11px] text-gray-600">{h.side || '-'}</div>
                </td>
                <td className="border border-gray-300 p-2">{h.role}</td>
                <td className="border border-gray-300 p-2 tabular-nums">
                  {h.meetingTime ? `${h.meetingTime}${h.meetingEndTime ? `–${h.meetingEndTime}` : ''} น.` : '-'}
                  {h.meetingPoint ? ` · ${h.meetingPoint}` : ''}
                </td>
                <td className="border border-gray-300 p-2">
                  <div>{h.duties || '-'}</div>
                  {(h.ceremonyIds || []).length > 0 && (
                    <div className="text-[11px] text-gray-600">
                      พิธี:{' '}
                      {(h.ceremonyIds || [])
                        .map((id) => ceremonyMap.get(id)?.title)
                        .filter(Boolean)
                        .join(', ')}
                    </div>
                  )}
                </td>
                <td className="border border-gray-300 p-2">
                  <div>{h.phone || '-'}</div>
                  <div className="text-[11px] text-gray-600">{h.dressCode || ''}</div>
                </td>
                <td className="border border-gray-300 p-2">{STATUS_LABEL[h.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Helper Modal */}
      <ModalDialog
        open={modalOpen}
        title={editing ? 'แก้ไขข้อมูลผู้ช่วยงาน' : 'เพิ่มผู้ช่วยงาน'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="hlp-name" className={LABEL_CLASS}>
                ชื่อ-ชื่อเล่น <span className="text-[#964B5B]">*</span>
              </label>
              <input
                id="hlp-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={160}
                placeholder="เช่น คุณนัท / พี่เมย์"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="hlp-side" className={LABEL_CLASS}>ฝ่าย</label>
              <input
                id="hlp-side"
                type="text"
                list="helper-side-options"
                value={side}
                onChange={(e) => setSide(e.target.value)}
                maxLength={80}
                placeholder={`เช่น ${party1Name} / ${party2Name} / ทั้งสองฝ่าย`}
                className={INPUT_CLASS}
              />
              <datalist id="helper-side-options">
                <option value={party1Name} />
                <option value={party2Name} />
                <option value="ทั้งสองฝ่าย" />
              </datalist>
            </div>

            <div>
              <label htmlFor="hlp-role" className={LABEL_CLASS}>บทบาท</label>
              <select
                id="hlp-role"
                value={roleSelect}
                onChange={(e) => setRoleSelect(e.target.value)}
                className={INPUT_CLASS}
              >
                {HELPER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="hlp-status" className={LABEL_CLASS}>สถานะการตอบรับ</label>
              <select
                id="hlp-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as HelperStatus)}
                className={INPUT_CLASS}
              >
                <option value="invited">ชวนแล้ว</option>
                <option value="accepted">ตอบรับแล้ว</option>
                <option value="declined">ปฏิเสธ</option>
              </select>
            </div>

            {roleSelect === 'บทบาทอื่น ๆ' && (
              <div className="sm:col-span-2">
                <label htmlFor="hlp-custom-role" className={LABEL_CLASS}>ระบุบทบาทเอง</label>
                <input
                  id="hlp-custom-role"
                  type="text"
                  value={customRole}
                  onChange={(e) => setCustomRole(e.target.value)}
                  maxLength={120}
                  placeholder="เช่น ผู้ดูแลคิวรถรับส่ง / ผู้ช่วยถือชุด"
                  className={INPUT_CLASS}
                />
              </div>
            )}

            <div>
              <label htmlFor="hlp-phone" className={LABEL_CLASS}>เบอร์โทร</label>
              <input
                id="hlp-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={40}
                placeholder="08x-xxx-xxxx"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="hlp-dress" className={LABEL_CLASS}>ชุดที่ต้องใส่</label>
              <input
                id="hlp-dress"
                type="text"
                value={dressCode}
                onChange={(e) => setDressCode(e.target.value)}
                maxLength={160}
                placeholder="เช่น ชุดไทยโทนครีม / สูทสีเบจ"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="hlp-time-start" className={LABEL_CLASS}>เวลานัดหมายเริ่ม</label>
              <input
                id="hlp-time-start"
                type="time"
                value={meetingTime}
                onChange={(e) => setMeetingTime(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="hlp-time-end" className={LABEL_CLASS}>
                เวลาสิ้นสุดหน้าที่ (ไม่บังคับ · ใช้ตรวจเวลาซ้อน)
              </label>
              <input
                id="hlp-time-end"
                type="time"
                value={meetingEndTime}
                onChange={(e) => setMeetingEndTime(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="hlp-point" className={LABEL_CLASS}>จุดนัดพบ</label>
              <input
                id="hlp-point"
                type="text"
                value={meetingPoint}
                onChange={(e) => setMeetingPoint(e.target.value)}
                maxLength={200}
                placeholder="เช่น ล็อบบี้โรงแรมชั้น 1 / หน้าห้องจัดพิธี"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="hlp-duties" className={LABEL_CLASS}>หน้าที่รับผิดชอบ</label>
            <textarea
              id="hlp-duties"
              rows={2}
              value={duties}
              onChange={(e) => setDuties(e.target.value)}
              maxLength={1000}
              placeholder="ระบุหน้าที่ให้ชัดเจน"
              className={INPUT_CLASS}
            />
          </div>

          {/* Link to enabled ceremonies */}
          {enabledCeremonies.length > 0 && (
            <div>
              <p className={LABEL_CLASS}>ผูกกับพิธีที่จัดในงาน (เลือกได้หลายพิธี)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-3 rounded-xl bg-white border border-[#DDD3C5]">
                {enabledCeremonies.map((c) => {
                  const checked = ceremonyIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className="flex items-center gap-2 text-xs text-[#2C2623] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setCeremonyIds((prev) =>
                            checked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                          )
                        }
                        className="rounded border-[#DDD3C5] accent-[#964B5B]"
                      />
                      <span className="truncate">
                        {c.title}
                        {c.timeStart ? ` (${c.timeStart}${c.timeEnd ? `–${c.timeEnd}` : ''})` : ''}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="hlp-notes" className={LABEL_CLASS}>หมายเหตุ</label>
            <textarea
              id="hlp-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
              className={INPUT_CLASS}
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            {editing ? (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteHelper(editing.id);
                  setModalOpen(false);
                }}
                className={BTN_GHOST_DANGER}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                ลบผู้ช่วย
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

      {/* LINE Appointment Message Preview & Copy Modal */}
      <ModalDialog
        open={Boolean(linePreview)}
        title={`ข้อความนัดหมายสำหรับ LINE — ${linePreview?.helperName || ''}`}
        onClose={() => setLinePreview(null)}
      >
        {linePreview && (
          <div className="space-y-4">
            <p className="text-xs text-[#6B6058]">
              สร้างจากข้อมูลที่คุณกรอกไว้จริงเท่านั้น สามารถคัดลอกส่งเข้า LINE ได้ทันที
            </p>
            <textarea
              readOnly
              rows={9}
              value={linePreview.message}
              aria-label="ข้อความนัดหมายสำหรับ LINE"
              className={`${INPUT_CLASS} font-sans text-xs leading-relaxed`}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLinePreview(null)}
                className={BTN_SECONDARY}
              >
                ปิด
              </button>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(linePreview.message).catch(() => {});
                  setCopiedId('modal');
                  setTimeout(() => setCopiedId(null), 2000);
                }}
                className={BTN_PRIMARY}
              >
                {copiedId === 'modal' ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    คัดลอกแล้ว
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    คัดลอกข้อความ
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
