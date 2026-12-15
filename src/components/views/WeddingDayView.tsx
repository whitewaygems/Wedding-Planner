import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Edit3,
  Eye,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  Square,
  Trash2,
} from 'lucide-react';
import { AuspiciousItem, DayOpItem, DayOpKind, ScheduleItem } from '../../types/wedding';
import { findAuspiciousSyncDrifts } from '../../utils/planningLogic';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  ModalDialog,
  PageHeader,
} from '../ui/CommonUI';

const OP_SECTIONS: { kind: DayOpKind; title: string; subtitle: string; addLabel: string }[] = [
  { kind: 'crew', title: 'ทีมงานและหน้าที่', subtitle: 'รายชื่อผู้ช่วยรันคิว พิธีกร และผู้ดูแลแต่ละจุด', addLabel: 'เพิ่มทีมงาน' },
  { kind: 'emergency', title: 'เบอร์ติดต่อฉุกเฉิน', subtitle: 'สถานที่ โรงพยาบาล รถรับส่ง และผู้ประสานงานสำคัญ', addLabel: 'เพิ่มเบอร์ฉุกเฉิน' },
  { kind: 'packing', title: 'ของที่ต้องนำไปวันงาน', subtitle: 'เช็กลิสต์ของใช้สำคัญที่ต้องเตรียมไปสถานที่จัดงาน', addLabel: 'เพิ่มรายการของ' },
  { kind: 'backup', title: 'แผนสำรอง (Plan B)', subtitle: 'รับมือฝนตก ไฟล์เปิดไม่ได้ หรือเหตุสุดวิสัยหน้างาน', addLabel: 'เพิ่มแผนสำรอง' },
];

export function WeddingDayView({
  scheduleItems,
  dayOps,
  auspiciousItems = [],
  canEdit,
  onSaveSchedule,
  onDeleteSchedule,
  onSyncAuspiciousDrift,
  onSaveDayOp,
  onDeleteDayOp,
}: {
  scheduleItems: ScheduleItem[];
  dayOps: DayOpItem[];
  auspiciousItems?: AuspiciousItem[];
  canEdit: boolean;
  onSaveSchedule: (
    id: string | null,
    data: Omit<ScheduleItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteSchedule: (id: string) => Promise<void>;
  onSyncAuspiciousDrift?: (
    scheduleItem: ScheduleItem,
    auspiciousItem: AuspiciousItem
  ) => Promise<void>;
  onSaveDayOp: (
    id: string | null,
    data: Omit<DayOpItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteDayOp: (id: string) => Promise<void>;
}) {
  const [tab, setTab] = useState<'queue' | DayOpKind>('queue');
  const [crewReadOnly, setCrewReadOnly] = useState(false);

  // Schedule Modal
  const [schModal, setSchModal] = useState(false);
  const [editingSch, setEditingSch] = useState<ScheduleItem | null>(null);
  const [timeStart, setTimeStart] = useState('07:00');
  const [timeEnd, setTimeEnd] = useState('07:30');
  const [schTitle, setSchTitle] = useState('');
  const [schLoc, setSchLoc] = useState('');
  const [schOwner, setSchOwner] = useState('');
  const [schNotes, setSchNotes] = useState('');

  // DayOp Modal
  const [opModal, setOpModal] = useState(false);
  const [opKind, setOpKind] = useState<DayOpKind>('crew');
  const [opTitle, setOpTitle] = useState('');
  const [opDetail, setOpDetail] = useState('');
  const [opPhone, setOpPhone] = useState('');

  const sortedSchedule = useMemo(
    () => [...scheduleItems].sort((a, b) => a.timeStart.localeCompare(b.timeStart)),
    [scheduleItems]
  );

  const auspiciousDrifts = useMemo(
    () => findAuspiciousSyncDrifts(auspiciousItems, scheduleItems),
    [auspiciousItems, scheduleItems]
  );

  const driftByScheduleId = useMemo(
    () => new Map(auspiciousDrifts.map((d) => [d.scheduleItem.id, d])),
    [auspiciousDrifts]
  );

  const openAddSchedule = () => {
    setEditingSch(null);
    setTimeStart('08:00');
    setTimeEnd('08:30');
    setSchTitle('');
    setSchLoc('');
    setSchOwner('');
    setSchNotes('');
    setSchModal(true);
  };

  const openEditSchedule = (item: ScheduleItem) => {
    setEditingSch(item);
    setTimeStart(item.timeStart);
    setTimeEnd(item.timeEnd);
    setSchTitle(item.title);
    setSchLoc(item.location);
    setSchOwner(item.owner);
    setSchNotes(item.notes);
    setSchModal(true);
  };

  const openAddOp = (kind: DayOpKind) => {
    setOpKind(kind);
    setOpTitle('');
    setOpDetail('');
    setOpPhone('');
    setOpModal(true);
  };

  const currentOpMeta = OP_SECTIONS.find((s) => s.kind === tab);

  return (
    <div className="space-y-6">
      <PageHeader
        title="คู่มือและคิววันงาน"
        subtitle="รวบรวมคิวงานรายนาที ทีมงาน เบอร์ฉุกเฉิน ของที่ต้องนำไป และแผนสำรองในหน้าเดียว"
        action={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => setCrewReadOnly((v) => !v)}
              className={BTN_SECONDARY}
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              {crewReadOnly ? 'กลับโหมดแก้ไข' : 'โหมดทีมงาน (ดูอย่างเดียว)'}
            </button>
            {crewReadOnly && (
              <button type="button" onClick={() => window.print()} className={BTN_PRIMARY}>
                <Printer className="w-4 h-4" aria-hidden="true" />
                พิมพ์ใบคิวทีมงาน
              </button>
            )}
            {!crewReadOnly &&
              canEdit &&
              (tab === 'queue' ? (
                <button type="button" onClick={openAddSchedule} className={BTN_PRIMARY}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  เพิ่มคิวเวลา
                </button>
              ) : (
                currentOpMeta && (
                  <button type="button" onClick={() => openAddOp(currentOpMeta.kind)} className={BTN_PRIMARY}>
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    {currentOpMeta.addLabel}
                  </button>
                )
              ))}
          </div>
        }
      />

      {crewReadOnly && (
        <div className="space-y-6">
          <div className="px-4 py-3 rounded-xl bg-[#EEF3EE] border border-[#C9DBC9] text-sm text-[#2F4F32] no-print">
            โหมดดูอย่างเดียวสำหรับทีมงานวันงาน — ป้องกันการกดแก้ไขโดยไม่ได้ตั้งใจ และพร้อมพิมพ์หรือดูบนมือถือได้ทันที
          </div>

          <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6">
            <h2 className="font-serif text-lg font-semibold text-[#2C2623] mb-3">
              คิวงานรายนาที ({sortedSchedule.length})
            </h2>
            {sortedSchedule.length === 0 ? (
              <p className="text-sm text-[#8C7F75]">ยังไม่มีคิวงาน</p>
            ) : (
              <div className="divide-y divide-[#EFE9DF]">
                {sortedSchedule.map((item) => (
                  <div key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-5">
                    <span className="text-sm font-semibold text-[#964B5B] tabular-nums w-32 shrink-0">
                      {item.timeStart}
                      {item.timeEnd ? ` – ${item.timeEnd}` : ''} น.
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#2C2623]">{item.title}</p>
                      <p className="text-xs text-[#6B6058]">
                        {item.location ? `จุด: ${item.location}` : ''}
                        {item.location && item.owner ? ' · ' : ''}
                        {item.owner ? `ผู้รับผิดชอบ: ${item.owner}` : ''}
                      </p>
                      {item.notes && <p className="text-xs text-[#5C534C] mt-0.5">{item.notes}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {OP_SECTIONS.map((sec) => {
              const items = dayOps.filter((o) => o.kind === sec.kind);
              return (
                <section key={sec.kind} className="bg-white border border-[#E6DDD1] rounded-2xl p-5">
                  <h3 className="font-serif text-base font-semibold text-[#2C2623] mb-3">
                    {sec.title} ({items.length})
                  </h3>
                  {items.length === 0 ? (
                    <p className="text-xs text-[#8C7F75]">ไม่มีรายการ</p>
                  ) : (
                    <ul className="divide-y divide-[#EFE9DF] text-sm">
                      {items.map((op) => (
                        <li key={op.id} className="py-2.5">
                          <p className="font-medium text-[#2C2623]">
                            {sec.kind === 'packing' ? (op.checked ? '✓ ' : '☐ ') : ''}
                            {op.title}
                          </p>
                          {op.detail && <p className="text-xs text-[#6B6058] mt-0.5">{op.detail}</p>}
                          {op.phone && (
                            <a
                              href={`tel:${op.phone}`}
                              className="inline-flex items-center gap-1 mt-1 text-xs font-semibold text-[#964B5B] underline"
                            >
                              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                              {op.phone}
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {!crewReadOnly && (
        <>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#F3EDE3] rounded-xl overflow-x-auto" role="tablist">
        <button
          role="tab"
          type="button"
          aria-selected={tab === 'queue'}
          onClick={() => setTab('queue')}
          className={`px-3.5 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${
            tab === 'queue' ? 'bg-white text-[#2C2623] shadow-sm' : 'text-[#6B6058]'
          }`}
        >
          คิวงานรายนาที ({scheduleItems.length})
        </button>
        {OP_SECTIONS.map((s) => (
          <button
            key={s.kind}
            role="tab"
            type="button"
            aria-selected={tab === s.kind}
            onClick={() => setTab(s.kind)}
            className={`px-3.5 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${
              tab === s.kind ? 'bg-white text-[#2C2623] shadow-sm' : 'text-[#6B6058]'
            }`}
          >
            {s.title} ({dayOps.filter((o) => o.kind === s.kind).length})
          </button>
        ))}
      </div>

      {/* Minute-by-Minute Queue */}
      {tab === 'queue' ? (
        <div className="space-y-4">
          {auspiciousDrifts.length > 0 && (
            <div
              role="alert"
              className="px-5 py-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] space-y-2"
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>เวลาฤกษ์เปลี่ยนจากที่นำเข้า ({auspiciousDrifts.length} รายการ)</span>
              </div>
              <p className="text-xs text-[#78350F]">
                คุณสามารถกดอัปเดตคิวที่เกี่ยวข้องด้านล่างให้ตรงกับเวลาในตารางฤกษ์ได้ทันที
              </p>
            </div>
          )}

          {sortedSchedule.length === 0 ? (
            <EmptyState
              title="ยังไม่มีคิวงานรายนาที"
              description="เพิ่มลำดับเวลาตั้งแต่แต่งหน้า พิธีเช้า จนถึงงานฉลองเพื่อให้ทีมรันคิวทำงานตรงกัน"
              actionLabel={canEdit ? 'เพิ่มคิวแรก' : undefined}
              onAction={canEdit ? openAddSchedule : undefined}
            />
          ) : (
            <div className="bg-white border border-[#E6DDD1] rounded-2xl divide-y divide-[#EFE9DF]">
              {sortedSchedule.map((item) => {
                const drift = driftByScheduleId.get(item.id);
                return (
                  <div
                    key={item.id}
                    className={`p-4 sm:px-6 flex flex-col sm:flex-row sm:items-start gap-3 justify-between ${
                      drift ? 'bg-[#FFFBEB]/60' : ''
                    }`}
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="w-28 shrink-0">
                        <p className="text-sm font-semibold text-[#964B5B] tabular-nums">
                          {item.timeStart}
                          {item.timeEnd ? ` – ${item.timeEnd}` : ''}
                        </p>
                        <p className="text-xs text-[#8C7F75]">น.</p>
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm sm:text-base font-medium text-[#2C2623]">{item.title}</p>
                          {drift && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                              เวลาฤกษ์เปลี่ยนจากที่นำเข้า (ใหม่: {drift.auspiciousItem.timeStart}
                              {drift.auspiciousItem.timeEnd ? `–${drift.auspiciousItem.timeEnd}` : ''} น.)
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#6B6058] mt-1">
                          {item.location ? `สถานที่: ${item.location}` : ''}
                          {item.location && item.owner ? ' · ' : ''}
                          {item.owner ? `ผู้รับผิดชอบ: ${item.owner}` : ''}
                        </p>
                        {item.notes && <p className="text-xs text-[#5C534C] mt-1">{item.notes}</p>}
                        {drift && canEdit && onSyncAuspiciousDrift && (
                          <button
                            type="button"
                            onClick={() => onSyncAuspiciousDrift(item, drift.auspiciousItem)}
                            className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#964B5B] text-white text-xs font-medium hover:bg-[#7F3D4B]"
                          >
                            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                            อัปเดตตามฤกษ์ใหม่ ({drift.auspiciousItem.timeStart} น.)
                          </button>
                        )}
                      </div>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                        <button
                          type="button"
                          onClick={() => openEditSchedule(item)}
                          aria-label={`แก้ไขคิว ${item.title}`}
                          className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3]"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSchedule(item.id)}
                          aria-label={`ลบคิว ${item.title}`}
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
      ) : (
        /* Day Ops List (Crew / Emergency / Packing / Backup) */
        <div className="space-y-4">
          {dayOps.filter((o) => o.kind === tab).length === 0 ? (
            <EmptyState
              title={`ยังไม่มีข้อมูล${currentOpMeta?.title ?? ''}`}
              description={currentOpMeta?.subtitle ?? ''}
              actionLabel={canEdit ? currentOpMeta?.addLabel : undefined}
              onAction={canEdit && currentOpMeta ? () => openAddOp(currentOpMeta.kind) : undefined}
            />
          ) : (
            <div className="bg-white border border-[#E6DDD1] rounded-2xl divide-y divide-[#EFE9DF]">
              {dayOps
                .filter((o) => o.kind === tab)
                .map((op) => (
                  <div key={op.id} className="p-4 sm:px-5 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {tab === 'packing' && (
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() =>
                            onSaveDayOp(op.id, {
                              kind: op.kind,
                              title: op.title,
                              detail: op.detail,
                              phone: op.phone,
                              checked: !op.checked,
                            })
                          }
                          aria-label={`เช็กจัดเตรียม ${op.title}`}
                          className="mt-0.5 text-[#5F7A61]"
                        >
                          {op.checked ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 text-[#B8ABA0]" />}
                        </button>
                      )}
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            tab === 'packing' && op.checked ? 'line-through text-[#8C7F75]' : 'text-[#2C2623]'
                          }`}
                        >
                          {op.title}
                        </p>
                        {op.detail && <p className="text-xs text-[#6B6058] mt-1 leading-relaxed">{op.detail}</p>}
                        {op.phone && (
                          <a
                            href={`tel:${op.phone}`}
                            className="inline-flex items-center gap-1.5 mt-1.5 text-xs font-medium text-[#964B5B] underline"
                          >
                            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                            {op.phone}
                          </a>
                        )}
                      </div>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        aria-label={`ลบรายการ ${op.title}`}
                        onClick={() => onDeleteDayOp(op.id)}
                        className="p-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2] shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
        </>
      )}

      {/* Schedule Modal */}
      <ModalDialog
        open={schModal}
        title={editingSch ? 'แก้ไขคิวงาน' : 'เพิ่มคิวงานรายนาที'}
        onClose={() => setSchModal(false)}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!schTitle.trim()) return;
            await onSaveSchedule(editingSch?.id ?? null, {
              timeStart,
              timeEnd,
              title: schTitle.trim().slice(0, 200),
              location: schLoc.trim().slice(0, 160),
              owner: schOwner.trim().slice(0, 120),
              notes: schNotes.trim().slice(0, 1000),
              order: editingSch?.order ?? scheduleItems.length,
              ...(editingSch?.sourceAuspiciousId
                ? {
                    sourceAuspiciousId: editingSch.sourceAuspiciousId,
                    importedTimeStart: editingSch.importedTimeStart ?? editingSch.timeStart,
                    importedTimeEnd: editingSch.importedTimeEnd ?? editingSch.timeEnd,
                  }
                : {}),
            });
            setSchModal(false);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sch-start" className={LABEL_CLASS}>เวลาเริ่ม</label>
              <input
                id="sch-start"
                type="time"
                value={timeStart}
                onChange={(e) => setTimeStart(e.target.value)}
                required
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="sch-end" className={LABEL_CLASS}>เวลาสิ้นสุด</label>
              <input
                id="sch-end"
                type="time"
                value={timeEnd}
                onChange={(e) => setTimeEnd(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label htmlFor="sch-title" className={LABEL_CLASS}>กิจกรรม / คิวงาน</label>
            <input
              id="sch-title"
              type="text"
              value={schTitle}
              onChange={(e) => setSchTitle(e.target.value)}
              required
              maxLength={200}
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="sch-loc" className={LABEL_CLASS}>สถานที่ / ห้อง</label>
              <input
                id="sch-loc"
                type="text"
                value={schLoc}
                onChange={(e) => setSchLoc(e.target.value)}
                maxLength={160}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="sch-owner" className={LABEL_CLASS}>ผู้รับผิดชอบคิว</label>
              <input
                id="sch-owner"
                type="text"
                value={schOwner}
                onChange={(e) => setSchOwner(e.target.value)}
                maxLength={120}
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <div>
            <label htmlFor="sch-notes" className={LABEL_CLASS}>รายละเอียดเพิ่มเติม</label>
            <textarea
              id="sch-notes"
              rows={2}
              value={schNotes}
              onChange={(e) => setSchNotes(e.target.value)}
              maxLength={1000}
              className={INPUT_CLASS}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSchModal(false)} className={BTN_SECONDARY}>
              ยกเลิก
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              บันทึก
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* DayOp Modal */}
      <ModalDialog
        open={opModal}
        title={OP_SECTIONS.find((s) => s.kind === opKind)?.addLabel ?? 'เพิ่มรายการ'}
        onClose={() => setOpModal(false)}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!opTitle.trim()) return;
            await onSaveDayOp(null, {
              kind: opKind,
              title: opTitle.trim().slice(0, 200),
              detail: opDetail.trim().slice(0, 1000),
              phone: opPhone.trim().slice(0, 40),
              checked: false,
            });
            setOpModal(false);
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="op-title" className={LABEL_CLASS}>หัวข้อ / ชื่อ</label>
            <input
              id="op-title"
              type="text"
              value={opTitle}
              onChange={(e) => setOpTitle(e.target.value)}
              required
              maxLength={200}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="op-detail" className={LABEL_CLASS}>หน้าที่ / รายละเอียด</label>
            <textarea
              id="op-detail"
              rows={2}
              value={opDetail}
              onChange={(e) => setOpDetail(e.target.value)}
              maxLength={1000}
              className={INPUT_CLASS}
            />
          </div>
          {(opKind === 'crew' || opKind === 'emergency') && (
            <div>
              <label htmlFor="op-phone" className={LABEL_CLASS}>เบอร์โทรศัพท์</label>
              <input
                id="op-phone"
                type="tel"
                value={opPhone}
                onChange={(e) => setOpPhone(e.target.value)}
                maxLength={40}
                className={INPUT_CLASS}
              />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpModal(false)} className={BTN_SECONDARY}>
              ยกเลิก
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              บันทึก
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
