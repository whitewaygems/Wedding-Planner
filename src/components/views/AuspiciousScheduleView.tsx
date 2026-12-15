import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit3,
  Info,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  AuspiciousItem,
  AuspiciousKind,
  CeremonyItem,
  ScheduleItem,
  WeddingDoc,
} from '../../types/wedding';
import {
  analyzeAuspiciousConflicts,
  buildScheduleCuesFromAuspicious,
  findAuspiciousSyncDrifts,
  sortAuspiciousItems,
} from '../../utils/planningLogic';
import { formatThaiDate } from '../../utils/thaiFormat';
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

const KIND_LABEL: Record<AuspiciousKind, string> = {
  auspicious: 'ฤกษ์ดี',
  convenient: 'ฤกษ์สะดวก',
};

export function AuspiciousScheduleView({
  wedding,
  auspiciousItems,
  ceremonies,
  scheduleItems,
  canEdit,
  onSaveAuspicious,
  onDeleteAuspicious,
  onImportToSchedule,
  onSyncDriftScheduleItem,
}: {
  wedding: WeddingDoc;
  auspiciousItems: AuspiciousItem[];
  ceremonies: CeremonyItem[];
  scheduleItems: ScheduleItem[];
  canEdit: boolean;
  onSaveAuspicious: (
    id: string | null,
    data: Omit<AuspiciousItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteAuspicious: (id: string) => Promise<void>;
  onImportToSchedule: (
    cues: Omit<ScheduleItem, 'id' | 'createdAt' | 'updatedAt'>[]
  ) => Promise<void>;
  onSyncDriftScheduleItem: (
    scheduleItem: ScheduleItem,
    auspiciousItem: AuspiciousItem
  ) => Promise<void>;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AuspiciousItem | null>(null);
  const [ceremonySelect, setCeremonySelect] = useState<string>('');
  const [customTitle, setCustomTitle] = useState('');
  const [date, setDate] = useState(wedding.weddingDate || '');
  const [timeStart, setTimeStart] = useState('07:09');
  const [timeEnd, setTimeEnd] = useState('');
  const [kind, setKind] = useState<AuspiciousKind>('auspicious');
  const [location, setLocation] = useState(wedding.venueName || '');
  const [advisor, setAdvisor] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Import to Wedding Day Confirmation Modal
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Formal print preview mode
  const [elderPreview, setElderPreview] = useState(false);

  const enabledCeremonies = useMemo(
    () =>
      [...ceremonies]
        .filter((c) => c.enabled !== false)
        .sort((a, b) => a.order - b.order),
    [ceremonies]
  );

  const sortedItems = useMemo(() => sortAuspiciousItems(auspiciousItems), [auspiciousItems]);
  const warnings = useMemo(
    () => analyzeAuspiciousConflicts(auspiciousItems, ceremonies),
    [auspiciousItems, ceremonies]
  );
  const drifts = useMemo(
    () => findAuspiciousSyncDrifts(auspiciousItems, scheduleItems),
    [auspiciousItems, scheduleItems]
  );
  const importPlan = useMemo(
    () => buildScheduleCuesFromAuspicious(auspiciousItems, scheduleItems),
    [auspiciousItems, scheduleItems]
  );

  const importedIdSet = useMemo(
    () =>
      new Set(
        scheduleItems.map((s) => s.sourceAuspiciousId).filter((id): id is string => Boolean(id))
      ),
    [scheduleItems]
  );

  const driftByAuspiciousId = useMemo(
    () => new Map(drifts.map((d) => [d.auspiciousItem.id, d])),
    [drifts]
  );

  const openAdd = () => {
    setEditing(null);
    const firstCer = enabledCeremonies[0];
    setCeremonySelect(firstCer ? firstCer.id : '__custom__');
    setCustomTitle('');
    setDate(wedding.weddingDate || '');
    setTimeStart('07:09');
    setTimeEnd('');
    setKind('auspicious');
    setLocation(firstCer?.location || wedding.venueName || '');
    setAdvisor('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (item: AuspiciousItem) => {
    setEditing(item);
    const matchedCer = enabledCeremonies.find((c) => c.id === item.ceremonyId);
    if (matchedCer) {
      setCeremonySelect(matchedCer.id);
      setCustomTitle('');
    } else {
      setCeremonySelect('__custom__');
      setCustomTitle(item.ceremonyTitle);
    }
    setDate(item.date);
    setTimeStart(item.timeStart);
    setTimeEnd(item.timeEnd);
    setKind(item.kind);
    setLocation(item.location);
    setAdvisor(item.advisor);
    setNotes(item.notes);
    setModalOpen(true);
  };

  const handleSelectCeremonyChange = (val: string) => {
    setCeremonySelect(val);
    const found = enabledCeremonies.find((c) => c.id === val);
    if (found && !location.trim()) {
      setLocation(found.location || wedding.venueName || '');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const matchedCer = enabledCeremonies.find((c) => c.id === ceremonySelect);
    const finalTitle =
      ceremonySelect === '__custom__' ? customTitle.trim() : matchedCer?.title || customTitle.trim();
    if (!finalTitle || !timeStart.trim()) return;

    setSaving(true);
    try {
      await onSaveAuspicious(editing?.id ?? null, {
        ceremonyId: matchedCer ? matchedCer.id : '',
        ceremonyTitle: finalTitle.slice(0, 160),
        date,
        timeStart: timeStart.trim(),
        timeEnd: timeEnd.trim(),
        kind,
        location: location.trim().slice(0, 160),
        advisor: advisor.trim().slice(0, 120),
        notes: notes.trim().slice(0, 1000),
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!canEdit || importPlan.toAdd.length === 0) return;
    setImporting(true);
    try {
      await onImportToSchedule(importPlan.toAdd);
      setImportModalOpen(false);
      setStatusMessage(
        `เพิ่มคิวงานจากตารางฤกษ์จำนวน ${importPlan.toAdd.length} รายการเข้าสู่หน้าคิววันงานเรียบร้อยแล้ว (ไม่ได้ทับคิวเดิมที่มีอยู่)`
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
        <PageHeader
          title="ตารางฤกษ์งานแต่งงาน"
          subtitle="บันทึกเวลาฤกษ์พิธีต่าง ๆ ที่ได้รับจากผู้ให้ฤกษ์หรือผู้ใหญ่ พร้อมตรวจสอบเวลาชนกันและส่งเข้าคิววันงานได้ทันที"
          action={
            <div className="flex flex-wrap items-center gap-2">
              {sortedItems.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setElderPreview((v) => !v)}
                    className={BTN_SECONDARY}
                  >
                    {elderPreview ? 'กลับมุมมองแก้ไข' : 'มุมมองสำหรับผู้ใหญ่'}
                  </button>
                  <button type="button" onClick={() => window.print()} className={BTN_SECONDARY}>
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    พิมพ์ตารางฤกษ์
                  </button>
                </>
              )}
              {canEdit && sortedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setImportModalOpen(true)}
                  className={BTN_SECONDARY}
                >
                  <CalendarClock className="w-4 h-4" aria-hidden="true" />
                  สร้างคิววันงานจากตารางฤกษ์
                </button>
              )}
              {canEdit && (
                <button type="button" onClick={openAdd} className={BTN_PRIMARY}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  เพิ่มรายการฤกษ์
                </button>
              )}
            </div>
          }
        />

        {/* Manual-only Policy Notice */}
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#F5EFE6] border border-[#E6DDD1] text-xs text-[#5C534C]">
          <Info className="w-4 h-4 text-[#964B5B] mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            ตารางนี้สำหรับกรอกเวลาฤกษ์ตามที่หมอดู พระอาจารย์ หรือผู้ใหญ่กำหนดเท่านั้น — แอปจะไม่คำนวณหรือแนะนำฤกษ์ให้โดยอัตโนมัติ
          </span>
        </div>

        {statusMessage && (
          <InlineAlert
            tone="success"
            message={statusMessage}
            onDismiss={() => setStatusMessage(null)}
          />
        )}

        {/* Drift Detection Alert */}
        {drifts.length > 0 && (
          <div
            role="alert"
            className="px-5 py-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] space-y-2.5"
          >
            <div className="flex items-center gap-2 font-semibold text-sm">
              <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>เวลาฤกษ์เปลี่ยนจากที่นำเข้าสู่คิววันงาน ({drifts.length} รายการ)</span>
            </div>
            <div className="space-y-2">
              {drifts.map(({ auspiciousItem, scheduleItem }) => (
                <div
                  key={scheduleItem.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white/80 border border-[#FDE68A] rounded-xl px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#2C2623]">{auspiciousItem.ceremonyTitle}</p>
                    <p className="text-[#78350F] tabular-nums">
                      เวลาในคิววันงานเดิม: {scheduleItem.timeStart}
                      {scheduleItem.timeEnd ? `–${scheduleItem.timeEnd}` : ''} น. → เวลาฤกษ์ใหม่:{' '}
                      <strong>
                        {auspiciousItem.timeStart}
                        {auspiciousItem.timeEnd ? `–${auspiciousItem.timeEnd}` : ''} น.
                      </strong>
                    </p>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={async () => {
                        await onSyncDriftScheduleItem(scheduleItem, auspiciousItem);
                        setStatusMessage(
                          `อัปเดตคิววันงาน "${auspiciousItem.ceremonyTitle}" เป็นเวลา ${auspiciousItem.timeStart} น. เรียบร้อยแล้ว`
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#964B5B] text-white font-medium hover:bg-[#7F3D4B] shrink-0 self-start sm:self-center"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      อัปเดตคิววันงาน
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Collision & Order Reversal Warnings */}
        {warnings.length > 0 && (
          <div
            role="alert"
            className="px-5 py-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] space-y-1.5"
          >
            <div className="flex items-center gap-2 font-semibold text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>พบจุดที่ควรตรวจสอบในตารางฤกษ์ ({warnings.length} รายการ)</span>
            </div>
            <ul className="text-xs space-y-1 list-disc list-inside text-[#7F1D1D]">
              {warnings.map((w, idx) => (
                <li key={`${w.type}-${idx}`}>{w.message}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Main Content: Empty / Formal Elder Preview / Editable Table */}
        {sortedItems.length === 0 ? (
          <EmptyState
            title="ยังไม่มีรายการในตารางฤกษ์"
            description="เพิ่มเวลาฤกษ์พิธีต่าง ๆ ที่ได้รับจากผู้ใหญ่หรือผู้ให้ฤกษ์ เพื่อเรียงลำดับเวลา ตรวจเวลาชนกัน และส่งไปสร้างคิววันงานได้ทันที"
            actionLabel={canEdit ? 'เพิ่มรายการฤกษ์แรก' : undefined}
            onAction={canEdit ? openAdd : undefined}
          />
        ) : elderPreview ? (
          <section className="bg-white border border-[#E6DDD1] rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="text-center border-b border-[#E6DDD1] pb-4">
              <p className="text-xs uppercase tracking-widest text-[#964B5B]">กำหนดการฤกษ์มงคลสมรส</p>
              <h2 className="font-serif text-2xl font-semibold text-[#2C2623] mt-1">
                {wedding.coupleNames}
              </h2>
              <p className="text-sm text-[#6B6058] mt-1">
                {wedding.weddingDateTBD ? 'ยังไม่กำหนดวันงาน' : formatThaiDate(wedding.weddingDate, true)}
                {wedding.venueName ? ` · ${wedding.venueName}` : ''}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-[#E6DDD1] text-xs font-semibold text-[#6B6058]">
                    <th className="py-3 px-3">วันที่ (พ.ศ.)</th>
                    <th className="py-3 px-3">เวลาฤกษ์</th>
                    <th className="py-3 px-3">พิธีการ</th>
                    <th className="py-3 px-3">ประเภท</th>
                    <th className="py-3 px-3">สถานที่</th>
                    <th className="py-3 px-3">ผู้ให้ฤกษ์ / หมายเหตุ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DF]">
                  {sortedItems.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {item.date ? formatThaiDate(item.date) : '-'}
                      </td>
                      <td className="py-3.5 px-3 font-semibold text-[#964B5B] tabular-nums whitespace-nowrap">
                        {item.timeStart}
                        {item.timeEnd ? ` – ${item.timeEnd}` : ''} น.
                      </td>
                      <td className="py-3.5 px-3 font-medium text-[#2C2623]">{item.ceremonyTitle}</td>
                      <td className="py-3.5 px-3 whitespace-nowrap">{KIND_LABEL[item.kind]}</td>
                      <td className="py-3.5 px-3">{item.location || '-'}</td>
                      <td className="py-3.5 px-3 text-xs text-[#5C534C]">
                        {item.advisor ? `ผู้ให้ฤกษ์: ${item.advisor}` : ''}
                        {item.advisor && item.notes ? ' · ' : ''}
                        {item.notes || (!item.advisor ? '-' : '')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <div className="bg-white border border-[#E6DDD1] rounded-2xl divide-y divide-[#EFE9DF]">
            {sortedItems.map((item) => {
              const isImported = importedIdSet.has(item.id);
              const drift = driftByAuspiciousId.get(item.id);
              const hasWarning = warnings.some((w) => w.itemIds.includes(item.id));
              return (
                <div
                  key={item.id}
                  className={`p-4 sm:px-6 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                    hasWarning ? 'bg-[#FEF2F2]/40' : ''
                  }`}
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-32 shrink-0">
                      <p className="text-sm font-semibold text-[#964B5B] tabular-nums">
                        {item.timeStart}
                        {item.timeEnd ? ` – ${item.timeEnd}` : ''} น.
                      </p>
                      <p className="text-xs text-[#6B6058] mt-0.5">
                        {item.date ? formatThaiDate(item.date) : 'ไม่ระบุวันที่'}
                      </p>
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm sm:text-base font-semibold text-[#2C2623]">
                          {item.ceremonyTitle}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                            item.kind === 'auspicious'
                              ? 'bg-[#FDF6F7] text-[#964B5B] border-[#E7CFD4]'
                              : 'bg-[#F5EFE6] text-[#5C534C] border-[#DDD3C5]'
                          }`}
                        >
                          {KIND_LABEL[item.kind]}
                        </span>
                        {drift ? (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                            เวลาฤกษ์เปลี่ยนจากที่นำเข้า
                          </span>
                        ) : isImported ? (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#EEF3EE] text-[#2F4F32] border border-[#C9DBC9]">
                            นำเข้าคิววันงานแล้ว
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-[#6B6058]">
                        {item.location ? `สถานที่: ${item.location}` : ''}
                        {item.location && item.advisor ? ' · ' : ''}
                        {item.advisor ? `ผู้ให้ฤกษ์: ${item.advisor}` : ''}
                      </p>
                      {item.notes && <p className="text-xs text-[#5C534C]">{item.notes}</p>}
                    </div>
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        aria-label={`แก้ไขฤกษ์ ${item.ceremonyTitle}`}
                        className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3]"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAuspicious(item.id)}
                        aria-label={`ลบฤกษ์ ${item.ceremonyTitle}`}
                        className="p-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Printable Formal Table for Elders (Print Only) */}
      <div className="hidden print-only space-y-5">
        <div className="border-b-2 border-[#2C2623] pb-3 text-center">
          <h1 className="font-serif text-2xl font-bold">ตารางฤกษ์มงคลสมรส — {wedding.coupleNames}</h1>
          <p className="text-sm mt-1">
            วันงาน: {wedding.weddingDateTBD ? 'ยังไม่กำหนดวัน' : formatThaiDate(wedding.weddingDate, true)} · สถานที่:{' '}
            {wedding.venueName || '-'}
          </p>
        </div>
        <table className="w-full text-xs border-collapse border border-gray-400">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-400 p-2 text-left">วันที่ (พ.ศ.)</th>
              <th className="border border-gray-400 p-2 text-left">เวลาฤกษ์</th>
              <th className="border border-gray-400 p-2 text-left">พิธีการ</th>
              <th className="border border-gray-400 p-2 text-left">ประเภท</th>
              <th className="border border-gray-400 p-2 text-left">สถานที่</th>
              <th className="border border-gray-400 p-2 text-left">ผู้ให้ฤกษ์</th>
              <th className="border border-gray-400 p-2 text-left">หมายเหตุ</th>
            </tr>
          </thead>
          <tbody>
            {sortedItems.map((item) => (
              <tr key={item.id}>
                <td className="border border-gray-400 p-2 whitespace-nowrap">
                  {item.date ? formatThaiDate(item.date) : '-'}
                </td>
                <td className="border border-gray-400 p-2 font-semibold tabular-nums whitespace-nowrap">
                  {item.timeStart}
                  {item.timeEnd ? ` – ${item.timeEnd}` : ''} น.
                </td>
                <td className="border border-gray-400 p-2 font-medium">{item.ceremonyTitle}</td>
                <td className="border border-gray-400 p-2 whitespace-nowrap">{KIND_LABEL[item.kind]}</td>
                <td className="border border-gray-400 p-2">{item.location || '-'}</td>
                <td className="border border-gray-400 p-2">{item.advisor || '-'}</td>
                <td className="border border-gray-400 p-2">{item.notes || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Auspicious Modal */}
      <ModalDialog
        open={modalOpen}
        title={editing ? 'แก้ไขรายการฤกษ์' : 'เพิ่มรายการในตารางฤกษ์'}
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="aus-cer" className={LABEL_CLASS}>
              เลือกพิธี (จากพิธีที่เปิดใช้งานในงาน) <span className="text-[#964B5B]">*</span>
            </label>
            <select
              id="aus-cer"
              value={ceremonySelect}
              onChange={(e) => handleSelectCeremonyChange(e.target.value)}
              className={INPUT_CLASS}
            >
              {enabledCeremonies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
              <option value="__custom__">กำหนดชื่อพิธีเอง...</option>
            </select>
          </div>

          {ceremonySelect === '__custom__' && (
            <div>
              <label htmlFor="aus-custom" className={LABEL_CLASS}>
                ชื่อพิธี <span className="text-[#964B5B]">*</span>
              </label>
              <input
                id="aus-custom"
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="เช่น พิธีปูเตียง / ฤกษ์รับตัว"
                required
                maxLength={160}
                className={INPUT_CLASS}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="aus-date" className={LABEL_CLASS}>วันที่</label>
              <input
                id="aus-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={INPUT_CLASS}
              />
              {date && <p className="mt-1 text-[11px] text-[#5F7A61]">{formatThaiDate(date)}</p>}
            </div>
            <div>
              <label htmlFor="aus-start" className={LABEL_CLASS}>
                เวลาเริ่ม <span className="text-[#964B5B]">*</span>
              </label>
              <input
                id="aus-start"
                type="time"
                value={timeStart}
                onChange={(e) => setTimeStart(e.target.value)}
                required
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="aus-end" className={LABEL_CLASS}>เวลาสิ้นสุด (ไม่บังคับ)</label>
              <input
                id="aus-end"
                type="time"
                value={timeEnd}
                onChange={(e) => setTimeEnd(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="aus-kind" className={LABEL_CLASS}>ประเภทฤกษ์</label>
              <select
                id="aus-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as AuspiciousKind)}
                className={INPUT_CLASS}
              >
                <option value="auspicious">ฤกษ์ดี</option>
                <option value="convenient">ฤกษ์สะดวก</option>
              </select>
            </div>
            <div>
              <label htmlFor="aus-advisor" className={LABEL_CLASS}>ผู้ให้ฤกษ์ (ไม่บังคับ)</label>
              <input
                id="aus-advisor"
                type="text"
                value={advisor}
                onChange={(e) => setAdvisor(e.target.value)}
                placeholder="เช่น พระอาจารย์ / ซินแส / ผู้ใหญ่"
                maxLength={120}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="aus-loc" className={LABEL_CLASS}>สถานที่ / ห้อง</label>
            <input
              id="aus-loc"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="เช่น ห้องพิธีเช้า / เรือนไทย"
              maxLength={160}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="aus-notes" className={LABEL_CLASS}>หมายเหตุ</label>
            <textarea
              id="aus-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="เช่น ห้ามเริ่มเกิน 09:19 น. / หันหน้าไปทางทิศตะวันออก"
              maxLength={1000}
              className={INPUT_CLASS}
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            {editing ? (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteAuspicious(editing.id);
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
                <Clock className="w-4 h-4" aria-hidden="true" />
                {saving ? 'กำลังบันทึก...' : 'บันทึก'}
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>

      {/* Confirm Import to Wedding Day Schedule Modal */}
      <ModalDialog
        open={importModalOpen}
        title="สร้างคิววันงานจากตารางฤกษ์"
        onClose={() => setImportModalOpen(false)}
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#5C534C] leading-relaxed">
            ระบบจะ<strong>เพิ่มคิวใหม่ต่อท้าย</strong>ในหน้าคิววันงาน โดย<strong>ไม่ทับหรือลบคิวเดิม</strong>ที่มีอยู่แล้ว
          </p>

          {importPlan.alreadyImportedIds.length > 0 && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#F5EFE6] text-xs text-[#5C534C]">
              ข้ามรายการที่เคยนำเข้าไปแล้ว {importPlan.alreadyImportedIds.length} รายการ (หากแก้เวลาฤกษ์ภายหลัง ระบบจะแจ้งเตือนให้กดอัปเดตแยกต่างหาก)
            </div>
          )}

          {importPlan.toAdd.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#EEF3EE] border border-[#C9DBC9] text-sm text-[#2F4F32]">
              รายการฤกษ์ทั้งหมดถูกนำเข้าสู่คิววันงานเรียบร้อยแล้ว ไม่มีรายการใหม่ที่ต้องเพิ่ม
            </div>
          ) : (
            <div className="max-h-64 overflow-y-auto border border-[#E6DDD1] rounded-xl divide-y divide-[#EFE9DF] bg-white">
              {importPlan.toAdd.map((cue, idx) => (
                <div key={idx} className="px-4 py-3 flex items-start gap-3 text-sm">
                  <span className="font-semibold text-[#964B5B] tabular-nums w-28 shrink-0">
                    {cue.timeStart}
                    {cue.timeEnd ? `–${cue.timeEnd}` : ''} น.
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium text-[#2C2623]">{cue.title}</p>
                    {cue.location && <p className="text-xs text-[#6B6058]">{cue.location}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setImportModalOpen(false)}
              className={BTN_SECONDARY}
            >
              ปิด
            </button>
            {importPlan.toAdd.length > 0 && (
              <button
                type="button"
                disabled={importing}
                onClick={handleConfirmImport}
                className={BTN_PRIMARY}
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                {importing ? 'กำลังนำเข้า...' : `ยืนยันเพิ่ม ${importPlan.toAdd.length} คิวเข้าวันงาน`}
              </button>
            )}
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
