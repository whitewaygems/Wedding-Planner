import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Camera,
  CheckCircle2,
  CheckSquare,
  Download,
  Edit3,
  Plus,
  Printer,
  ShieldAlert,
  Square,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  GuestItem,
  HelperItem,
  PHOTO_SHOT_PHASES,
  PhotoPriority,
  PhotoShotItem,
  PhotoShotKind,
  PhotoShotPhase,
  PhotoShotStatus,
  WeddingDoc,
} from '../../types/wedding';
import {
  buildShotListCsvRows,
  formatPeopleListForOutput,
  getOrderedFamilySets,
  groupPhotoShotsByPhase,
  resolvePersonPhoneMap,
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

export function ShotListView({
  wedding,
  photoShots,
  guests,
  helpers,
  ceremonyOptions,
  canEdit,
  onSaveShot,
  onDeleteShot,
  onReorderShots,
  onSaveCautionNotes,
}: {
  wedding: WeddingDoc;
  photoShots: PhotoShotItem[];
  guests: GuestItem[];
  helpers: HelperItem[];
  ceremonyOptions: string[];
  canEdit: boolean;
  onSaveShot: (
    id: string | null,
    data: Omit<PhotoShotItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteShot: (id: string) => Promise<void>;
  onReorderShots: (orderedIds: string[]) => Promise<void>;
  onSaveCautionNotes: (notes: string) => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<'shots' | 'family' | 'caution'>('shots');
  const [phaseFilter, setPhaseFilter] = useState<'all' | PhotoShotPhase>('all');
  // Privacy default: NEVER show guest/helper phone numbers in print/CSV unless user explicitly opts in
  const [includePhonesInOutput, setIncludePhonesInOutput] = useState(false);

  // Caution notes state
  const [cautionDraft, setCautionDraft] = useState(wedding.photoCautionNotes || '');
  const [savingCaution, setSavingCaution] = useState(false);
  const [cautionSavedNotice, setCautionSavedNotice] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PhotoShotItem | null>(null);
  const [kind, setKind] = useState<PhotoShotKind>('shot');
  const [phase, setPhase] = useState<PhotoShotPhase>('prep');
  const [title, setTitle] = useState('');
  const [ceremonyOrTime, setCeremonyOrTime] = useState('');
  const [people, setPeople] = useState<string[]>([]);
  const [manualPerson, setManualPerson] = useState('');
  const [location, setLocation] = useState('');
  const [priority, setPriority] = useState<PhotoPriority>('must');
  const [callerName, setCallerName] = useState('');
  const [photographerNotes, setPhotographerNotes] = useState('');
  const [status, setStatus] = useState<PhotoShotStatus>('pending');
  const [saving, setSaving] = useState(false);

  const groupedByPhase = useMemo(() => groupPhotoShotsByPhase(photoShots), [photoShots]);
  const familySets = useMemo(() => getOrderedFamilySets(photoShots), [photoShots]);
  const phoneMap = useMemo(() => resolvePersonPhoneMap(guests, helpers), [guests, helpers]);

  const regularShots = useMemo(
    () => photoShots.filter((s) => s.kind === 'shot'),
    [photoShots]
  );
  const mustHaveCount = useMemo(
    () => regularShots.filter((s) => s.priority === 'must').length,
    [regularShots]
  );
  const doneCount = useMemo(
    () => photoShots.filter((s) => s.status === 'done').length,
    [photoShots]
  );

  const suggestedPeople = useMemo(() => {
    const names = new Set<string>();
    guests.forEach((g) => {
      if (g.name.trim()) names.add(g.name.trim());
    });
    helpers.forEach((h) => {
      if (h.name.trim()) names.add(h.name.trim());
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'th'));
  }, [guests, helpers]);

  const openAdd = (targetKind: PhotoShotKind) => {
    setEditing(null);
    setKind(targetKind);
    setPhase(targetKind === 'family-set' ? 'family' : phaseFilter === 'all' ? 'prep' : phaseFilter);
    setTitle('');
    setCeremonyOrTime('');
    setPeople([]);
    setManualPerson('');
    setLocation(wedding.venueName || '');
    setPriority('must');
    setCallerName('');
    setPhotographerNotes('');
    setStatus('pending');
    setModalOpen(true);
  };

  const openEdit = (item: PhotoShotItem) => {
    setEditing(item);
    setKind(item.kind);
    setPhase(item.phase);
    setTitle(item.title);
    setCeremonyOrTime(item.ceremonyOrTime);
    setPeople(item.people || []);
    setManualPerson('');
    setLocation(item.location);
    setPriority(item.priority);
    setCallerName(item.callerName || '');
    setPhotographerNotes(item.photographerNotes);
    setStatus(item.status);
    setModalOpen(true);
  };

  const addPersonTag = (raw: string) => {
    const clean = raw.trim().slice(0, 100);
    if (!clean) return;
    if (!people.includes(clean) && people.length < 40) {
      setPeople((prev) => [...prev, clean]);
    }
    setManualPerson('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const sameKindCount = photoShots.filter((s) => s.kind === kind).length;
      await onSaveShot(editing?.id ?? null, {
        kind,
        phase: kind === 'family-set' ? 'family' : phase,
        title: title.trim().slice(0, 200),
        ceremonyOrTime: ceremonyOrTime.trim().slice(0, 120),
        people: people.slice(0, 40),
        location: location.trim().slice(0, 200),
        priority,
        photographerNotes: photographerNotes.trim().slice(0, 1000),
        callerName: callerName.trim().slice(0, 120),
        status,
        order: editing ? editing.order : sameKindCount,
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const toggleDone = async (item: PhotoShotItem) => {
    if (!canEdit) return;
    await onSaveShot(item.id, {
      kind: item.kind,
      phase: item.phase,
      title: item.title,
      ceremonyOrTime: item.ceremonyOrTime,
      people: item.people || [],
      location: item.location,
      priority: item.priority,
      photographerNotes: item.photographerNotes,
      callerName: item.callerName || '',
      status: item.status === 'done' ? 'pending' : 'done',
      order: item.order,
    });
  };

  const moveFamilySet = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= familySets.length) return;
    const ids = familySets.map((s) => s.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(targetIdx, 0, moved);
    await onReorderShots(ids);
  };

  const handleExportCsv = () => {
    const { headers, rows } = buildShotListCsvRows(
      photoShots,
      guests,
      helpers,
      includePhonesInOutput
    );
    downloadCsvFile('shot-list-ช่างภาพ.csv', headers, rows);
  };

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
        <PageHeader
          title="Shot list ช่างภาพ"
          subtitle="วางแผนรายการภาพตามช่วงงาน เรียงคิวชุดภาพครอบครัว และข้อควรระวังสำหรับช่างภาพและผู้ช่วยเรียกคิว"
          action={
            <div className="flex flex-wrap items-center gap-2">
              {photoShots.length > 0 && (
                <>
                  <button type="button" onClick={handleExportCsv} className={BTN_SECONDARY}>
                    <Download className="w-4 h-4" aria-hidden="true" />
                    ส่งออก CSV
                  </button>
                  <button type="button" onClick={() => window.print()} className={BTN_SECONDARY}>
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    พิมพ์ให้ช่างภาพ (PDF)
                  </button>
                </>
              )}
              {canEdit && (
                <button
                  type="button"
                  onClick={() => openAdd(subTab === 'family' ? 'family-set' : 'shot')}
                  className={BTN_PRIMARY}
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  {subTab === 'family' ? 'เพิ่มชุดภาพครอบครัว' : 'เพิ่มรายการภาพ'}
                </button>
              )}
            </div>
          }
        />

        {/* Phone privacy opt-in toggle for print/CSV */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#E6DDD1] text-xs text-[#5C534C]">
          <span>
            ความเป็นส่วนตัวเอกสารพิมพ์/CSV: ระบบ<strong>ซ่อนเบอร์โทรแขกและผู้ช่วยเป็นค่าเริ่มต้น</strong>
          </span>
          <label className="inline-flex items-center gap-2 font-medium text-[#2C2623] cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={includePhonesInOutput}
              onChange={(e) => setIncludePhonesInOutput(e.target.checked)}
              className="accent-[#964B5B] w-4 h-4"
            />
            แสดงเบอร์โทรแขก/ผู้ช่วยในเอกสารพิมพ์และ CSV
          </label>
        </div>

        {/* Top 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#6B6058]">รายการภาพทั้งหมด</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
              {regularShots.length} ช็อต
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#6B6058]">ช็อตระดับ “ต้องมี”</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#964B5B] tabular-nums">
              {mustHaveCount} ช็อต
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#6B6058]">ชุดภาพครอบครัว</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#2C2623] tabular-nums">
              {familySets.length} ชุด
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#6B6058]">ถ่ายครบแล้ว</p>
            <p className="mt-1.5 font-serif text-2xl font-semibold text-[#5F7A61] tabular-nums">
              {doneCount} / {photoShots.length}
            </p>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#F3EDE3] rounded-xl overflow-x-auto">
          {[
            { id: 'shots' as const, label: `รายการภาพตามช่วง (${regularShots.length})`, icon: Camera },
            { id: 'family' as const, label: `ชุดภาพครอบครัว (${familySets.length})`, icon: Users },
            { id: 'caution' as const, label: 'ข้อห้าม / ข้อควรระวัง', icon: ShieldAlert },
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

        {/* Tab 1: Shots by Phase */}
        {subTab === 'shots' && (
          <div className="space-y-4">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setPhaseFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap min-h-[36px] ${
                  phaseFilter === 'all'
                    ? 'bg-[#2C2623] text-white'
                    : 'bg-white border border-[#E6DDD1] text-[#5C534C]'
                }`}
              >
                ทุกช่วง ({regularShots.length})
              </button>
              {PHOTO_SHOT_PHASES.map((p) => {
                const count = regularShots.filter((s) => s.phase === p.id).length;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPhaseFilter(p.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap min-h-[36px] ${
                      phaseFilter === p.id
                        ? 'bg-[#964B5B] text-white'
                        : 'bg-white border border-[#E6DDD1] text-[#5C534C]'
                    }`}
                  >
                    {p.label} ({count})
                  </button>
                );
              })}
            </div>

            {regularShots.length === 0 ? (
              <EmptyState
                title="ยังไม่มีรายการภาพใน Shot list"
                description="เพิ่มภาพสำคัญในแต่ละช่วง เช่น ช่วงเตรียมตัว ขบวนขันหมาก พิธีการ ครอบครัว งานเลี้ยง และปิดงาน เพื่อให้ช่างภาพไม่พลาดช็อตสำคัญ"
                actionLabel={canEdit ? 'เพิ่มรายการภาพแรก' : undefined}
                onAction={canEdit ? () => openAdd('shot') : undefined}
              />
            ) : (
              <div className="space-y-5">
                {groupedByPhase
                  .filter((g) => phaseFilter === 'all' || g.phase === phaseFilter)
                  .filter((g) => g.shots.length > 0)
                  .map((group) => (
                    <section
                      key={group.phase}
                      className="bg-white border border-[#E6DDD1] rounded-2xl overflow-hidden"
                    >
                      <div className="px-5 py-3.5 bg-[#FAF7F2] border-b border-[#EFE9DF] flex items-center justify-between">
                        <h2 className="font-serif text-base font-semibold text-[#2C2623]">
                          ช่วง{group.label}
                        </h2>
                        <span className="text-xs text-[#6B6058] tabular-nums">
                          {group.shots.length} ช็อต
                        </span>
                      </div>
                      <ul className="divide-y divide-[#EFE9DF]">
                        {group.shots.map((shot) => (
                          <li
                            key={shot.id}
                            className="px-5 py-3.5 flex items-start justify-between gap-3"
                          >
                            <button
                              type="button"
                              disabled={!canEdit}
                              onClick={() => toggleDone(shot)}
                              className="flex items-start gap-3 text-left flex-1 min-w-0"
                            >
                              {shot.status === 'done' ? (
                                <CheckSquare className="w-5 h-5 text-[#5F7A61] mt-0.5 shrink-0" />
                              ) : (
                                <Square className="w-5 h-5 text-[#B8ABA0] mt-0.5 shrink-0" />
                              )}
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`text-sm font-medium ${
                                      shot.status === 'done'
                                        ? 'line-through text-[#8C7F75]'
                                        : 'text-[#2C2623]'
                                    }`}
                                  >
                                    {shot.title}
                                  </span>
                                  <span
                                    className={`text-[11px] px-2 py-0.5 rounded-md font-medium ${
                                      shot.priority === 'must'
                                        ? 'bg-[#FDF6F7] text-[#964B5B] border border-[#EBD1D6]'
                                        : 'bg-[#F3EDE3] text-[#6B6058]'
                                    }`}
                                  >
                                    {shot.priority === 'must' ? 'ต้องมี' : 'ถ้ามีเวลา'}
                                  </span>
                                </div>
                                <p className="text-xs text-[#6B6058]">
                                  {shot.ceremonyOrTime ? `ช่วง/เวลา: ${shot.ceremonyOrTime}` : ''}
                                  {shot.ceremonyOrTime && shot.location ? ' · ' : ''}
                                  {shot.location ? `สถานที่: ${shot.location}` : ''}
                                </p>
                                {(shot.people || []).length > 0 && (
                                  <p className="text-xs text-[#4F4742]">
                                    บุคคลในภาพ: {shot.people.join(', ')}
                                  </p>
                                )}
                                {shot.photographerNotes && (
                                  <p className="text-xs text-[#8C7F75]">
                                    หมายเหตุช่างภาพ: {shot.photographerNotes}
                                  </p>
                                )}
                              </div>
                            </button>
                            {canEdit && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openEdit(shot)}
                                  aria-label={`แก้ไขภาพ ${shot.title}`}
                                  className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3]"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteShot(shot.id)}
                                  aria-label={`ลบภาพ ${shot.title}`}
                                  className="p-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2]"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Family Photo Sets (Reorderable) */}
        {subTab === 'family' && (
          <div className="space-y-4">
            {familySets.length === 0 ? (
              <EmptyState
                title="ยังไม่มีรายการชุดภาพครอบครัว"
                description="จัดลำดับชุดภาพครอบครัว ญาติผู้ใหญ่ และกลุ่มเพื่อน พร้อมระบุผู้ช่วยเรียกคิว เพื่อไม่ให้เสียเวลาและตกหล่นผู้ใหญ่คนสำคัญ"
                actionLabel={canEdit ? 'เพิ่มชุดภาพครอบครัวชุดแรก' : undefined}
                onAction={canEdit ? () => openAdd('family-set') : undefined}
              />
            ) : (
              <div className="space-y-3">
                {familySets.map((set, idx) => (
                  <article
                    key={set.id}
                    className="bg-white border border-[#E6DDD1] rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-[#F5EFE6] text-[#964B5B] font-serif text-sm font-semibold flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => toggleDone(set)}
                            className="inline-flex items-center gap-1.5 text-left"
                          >
                            {set.status === 'done' ? (
                              <CheckSquare className="w-4 h-4 text-[#5F7A61] shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-[#B8ABA0] shrink-0" />
                            )}
                            <h3
                              className={`font-serif text-base font-semibold ${
                                set.status === 'done'
                                  ? 'line-through text-[#8C7F75]'
                                  : 'text-[#2C2623]'
                              }`}
                            >
                              {set.title}
                            </h3>
                          </button>
                        </div>
                        {(set.people || []).length > 0 && (
                          <p className="text-xs text-[#4F4742]">
                            รายชื่อที่ต้องเรียกขึ้นถ่าย: <strong>{set.people.join(', ')}</strong>
                          </p>
                        )}
                        <p className="text-xs text-[#6B6058]">
                          {set.callerName ? `ผู้ช่วยเรียกคิว: ${set.callerName}` : 'ยังไม่ระบุผู้ช่วยเรียกคิว'}
                          {set.ceremonyOrTime ? ` · ช่วงเวลา: ${set.ceremonyOrTime}` : ''}
                          {set.location ? ` · จุดถ่าย: ${set.location}` : ''}
                        </p>
                        {set.photographerNotes && (
                          <p className="text-xs text-[#8C7F75]">หมายเหตุ: {set.photographerNotes}</p>
                        )}
                      </div>
                    </div>

                    {canEdit && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveFamilySet(idx, -1)}
                          aria-label={`เลื่อนคิวขึ้น ${set.title}`}
                          className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3] disabled:opacity-30"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === familySets.length - 1}
                          onClick={() => moveFamilySet(idx, 1)}
                          aria-label={`เลื่อนคิวลง ${set.title}`}
                          className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3] disabled:opacity-30"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(set)}
                          aria-label={`แก้ไขชุดภาพ ${set.title}`}
                          className="p-2 rounded-lg text-[#6B6058] hover:bg-[#F3EDE3]"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteShot(set.id)}
                          aria-label={`ลบชุดภาพ ${set.title}`}
                          className="p-2 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Do-Not-Photograph / Caution Notes */}
        {subTab === 'caution' && (
          <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#964B5B] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#2C2623]">
                  ข้อห้ามและข้อควรระวังสำหรับช่างภาพ
                </h2>
                <p className="text-xs text-[#6B6058] mt-1 leading-relaxed">
                  จดบันทึกบุคคลที่ไม่สะดวกให้ถ่ายภาพ ญาติที่ไม่ควรจัดให้อยู่เฟรมเดียวกัน หรือข้อควรระวังพิเศษในสถานที่จัดงาน (จะแสดงด้านบนของใบพิมพ์สำหรับช่างภาพ)
                </p>
              </div>
            </div>

            <textarea
              rows={6}
              disabled={!canEdit}
              value={cautionDraft}
              onChange={(e) => {
                setCautionDraft(e.target.value);
                setCautionSavedNotice(false);
              }}
              maxLength={1500}
              placeholder="เช่น ญาติท่านใดไม่สะดวกให้ถ่ายใกล้ / ครอบครัวที่ไม่ควรเรียกขึ้นเวทีพร้อมกัน / ข้อจำกัดเรื่องแฟลชในพิธีสงฆ์..."
              aria-label="ข้อห้ามและข้อควรระวังสำหรับช่างภาพ"
              className={INPUT_CLASS}
            />

            {canEdit && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-[#5F7A61]">
                  {cautionSavedNotice ? 'บันทึกข้อควรระวังเรียบร้อยแล้ว' : ''}
                </span>
                <button
                  type="button"
                  disabled={savingCaution}
                  onClick={async () => {
                    setSavingCaution(true);
                    try {
                      await onSaveCautionNotes(cautionDraft.trim().slice(0, 1500));
                      setCautionSavedNotice(true);
                    } finally {
                      setSavingCaution(false);
                    }
                  }}
                  className={BTN_PRIMARY}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  {savingCaution ? 'กำลังบันทึก...' : 'บันทึกข้อควรระวัง'}
                </button>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Print / PDF Sheet for Photographer & Queue Callers */}
      <div className="hidden print-only space-y-5">
        <div className="border-b-2 border-[#2C2623] pb-3">
          <h1 className="font-serif text-xl font-bold">
            Shot List ช่างภาพและคิวภาพครอบครัว — {wedding.coupleNames}
          </h1>
          <p className="text-xs mt-1">
            วันงาน: {wedding.weddingDateTBD ? 'ยังไม่กำหนดวัน' : formatThaiDate(wedding.weddingDate, true)} ·
            สถานที่: {wedding.venueName || '-'} ·
            {includePhonesInOutput ? ' (แสดงเบอร์โทรตามที่เลือก)' : ' (ซ่อนเบอร์โทรส่วนบุคคล)'}
          </p>
        </div>

        {(wedding.photoCautionNotes || '').trim() && (
          <div className="border-2 border-gray-700 p-3 bg-gray-50">
            <p className="font-bold text-sm">ข้อห้าม / ข้อควรระวังสำคัญ:</p>
            <p className="text-xs whitespace-pre-wrap mt-1">{wedding.photoCautionNotes}</p>
          </div>
        )}

        {familySets.length > 0 && (
          <div className="space-y-2">
            <h2 className="font-serif text-base font-bold">
              ลำดับชุดภาพครอบครัว ({familySets.length} ชุด)
            </h2>
            <table className="w-full text-xs border-collapse border border-gray-300">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 p-2 w-10 text-center">คิว</th>
                  <th className="border border-gray-300 p-2 text-left">ชื่อชุดภาพ</th>
                  <th className="border border-gray-300 p-2 text-left">รายชื่อคนที่ต้องเรียก</th>
                  <th className="border border-gray-300 p-2 text-left">ผู้ช่วยเรียกคิว</th>
                  <th className="border border-gray-300 p-2 w-12 text-center">ถ่ายแล้ว</th>
                </tr>
              </thead>
              <tbody>
                {familySets.map((s, idx) => (
                  <tr key={s.id}>
                    <td className="border border-gray-300 p-2 text-center tabular-nums">{idx + 1}</td>
                    <td className="border border-gray-300 p-2 font-medium">{s.title}</td>
                    <td className="border border-gray-300 p-2">
                      {formatPeopleListForOutput(s.people || [], phoneMap, includePhonesInOutput) || '-'}
                    </td>
                    <td className="border border-gray-300 p-2">{s.callerName || '-'}</td>
                    <td className="border border-gray-300 p-2 text-center">
                      {s.status === 'done' ? '☑' : '☐'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {groupedByPhase
          .filter((g) => g.shots.length > 0)
          .map((group) => (
            <div key={group.phase} className="print-break-inside-avoid space-y-1.5">
              <h2 className="font-serif text-base font-bold">ช่วง{group.label}</h2>
              <table className="w-full text-xs border-collapse border border-gray-300">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-300 p-2 w-10 text-center">เช็ก</th>
                    <th className="border border-gray-300 p-2 text-left">ช็อตที่ต้องการ / เวลา</th>
                    <th className="border border-gray-300 p-2 text-left">บุคคลในภาพ</th>
                    <th className="border border-gray-300 p-2 text-left">สถานที่ / หมายเหตุ</th>
                    <th className="border border-gray-300 p-2 w-16 text-center">ระดับ</th>
                  </tr>
                </thead>
                <tbody>
                  {group.shots.map((shot) => (
                    <tr key={shot.id}>
                      <td className="border border-gray-300 p-2 text-center">
                        {shot.status === 'done' ? '☑' : '☐'}
                      </td>
                      <td className="border border-gray-300 p-2">
                        <div className="font-medium">{shot.title}</div>
                        <div className="text-[11px] text-gray-600">{shot.ceremonyOrTime || ''}</div>
                      </td>
                      <td className="border border-gray-300 p-2">
                        {formatPeopleListForOutput(shot.people || [], phoneMap, includePhonesInOutput) || '-'}
                      </td>
                      <td className="border border-gray-300 p-2">
                        <div>{shot.location || '-'}</div>
                        <div className="text-[11px] text-gray-600">{shot.photographerNotes || ''}</div>
                      </td>
                      <td className="border border-gray-300 p-2 text-center">
                        {shot.priority === 'must' ? 'ต้องมี' : 'ถ้ามีเวลา'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
      </div>

      {/* Add/Edit Shot or Family Set Modal */}
      <ModalDialog
        open={modalOpen}
        title={
          editing
            ? kind === 'family-set'
              ? 'แก้ไขชุดภาพครอบครัว'
              : 'แก้ไขรายการภาพ'
            : kind === 'family-set'
            ? 'เพิ่มชุดภาพครอบครัว'
            : 'เพิ่มรายการภาพ (Shot list)'
        }
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="shot-title" className={LABEL_CLASS}>
                {kind === 'family-set' ? 'ชื่อชุดภาพครอบครัว' : 'ชื่อช็อต / ภาพที่ต้องการ'}{' '}
                <span className="text-[#964B5B]">*</span>
              </label>
              <input
                id="shot-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={200}
                placeholder={
                  kind === 'family-set'
                    ? 'เช่น คู่บ่าวสาวกับครอบครัวฝ่ายที่ 1 / กลุ่มเพื่อนมหาวิทยาลัย'
                    : 'เช่น ภาพสวมแหวนมุมใกล้ / ภาพเปิดตัวเข้างานเลี้ยง'
                }
                className={INPUT_CLASS}
              />
            </div>

            {kind === 'shot' && (
              <div>
                <label htmlFor="shot-phase" className={LABEL_CLASS}>ช่วงงาน</label>
                <select
                  id="shot-phase"
                  value={phase}
                  onChange={(e) => setPhase(e.target.value as PhotoShotPhase)}
                  className={INPUT_CLASS}
                >
                  {PHOTO_SHOT_PHASES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="shot-time" className={LABEL_CLASS}>ช่วงเวลา / พิธี</label>
              <input
                id="shot-time"
                type="text"
                list="shot-ceremony-options"
                value={ceremonyOrTime}
                onChange={(e) => setCeremonyOrTime(e.target.value)}
                maxLength={120}
                placeholder="เช่น 09:09 น. / พิธีรดน้ำสังข์"
                className={INPUT_CLASS}
              />
              <datalist id="shot-ceremony-options">
                {ceremonyOptions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="shot-location" className={LABEL_CLASS}>สถานที่ / จุดถ่าย</label>
              <input
                id="shot-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                maxLength={200}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="shot-priority" className={LABEL_CLASS}>ระดับความสำคัญ</label>
              <select
                id="shot-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as PhotoPriority)}
                className={INPUT_CLASS}
              >
                <option value="must">ต้องมี</option>
                <option value="nice">ถ้ามีเวลา</option>
              </select>
            </div>

            {kind === 'family-set' && (
              <div className="sm:col-span-2">
                <label htmlFor="shot-caller" className={LABEL_CLASS}>
                  ผู้ช่วยเรียกคิว (เลือกจากทีมผู้ช่วยหรือพิมพ์ชื่อ)
                </label>
                <input
                  id="shot-caller"
                  type="text"
                  list="shot-helpers-datalist"
                  value={callerName}
                  onChange={(e) => setCallerName(e.target.value)}
                  maxLength={120}
                  placeholder="ชื่อผู้ช่วยที่จะช่วยเรียกแขกขึ้นถ่ายภาพ"
                  className={INPUT_CLASS}
                />
                <datalist id="shot-helpers-datalist">
                  {helpers.map((h) => (
                    <option key={h.id} value={h.name} />
                  ))}
                </datalist>
              </div>
            )}
          </div>

          {/* People Picker (from Guests/Helpers or Manual) */}
          <div className="space-y-2">
            <label htmlFor="shot-person-input" className={LABEL_CLASS}>
              บุคคลในภาพ (พิมพ์ชื่อหรือเลือกจากรายชื่อแขก/ผู้ช่วย)
            </label>
            <div className="flex gap-2">
              <input
                id="shot-person-input"
                type="text"
                list="shot-people-suggestions"
                value={manualPerson}
                onChange={(e) => setManualPerson(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addPersonTag(manualPerson);
                  }
                }}
                placeholder="พิมพ์ชื่อแล้วกดเพิ่ม"
                className={INPUT_CLASS}
              />
              <datalist id="shot-people-suggestions">
                {suggestedPeople.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
              <button
                type="button"
                onClick={() => addPersonTag(manualPerson)}
                className={BTN_SECONDARY}
              >
                เพิ่มชื่อ
              </button>
            </div>
            {people.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {people.map((person) => (
                  <span
                    key={person}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5EFE6] border border-[#E6DDD1] text-xs text-[#2C2623]"
                  >
                    {person}
                    <button
                      type="button"
                      onClick={() => setPeople((prev) => prev.filter((p) => p !== person))}
                      aria-label={`ลบ ${person}`}
                      className="text-[#6B6058] hover:text-[#991B1B]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="shot-notes" className={LABEL_CLASS}>หมายเหตุสำหรับช่างภาพ</label>
            <textarea
              id="shot-notes"
              rows={2}
              value={photographerNotes}
              onChange={(e) => setPhotographerNotes(e.target.value)}
              maxLength={1000}
              placeholder="เช่น มุมกว้างเห็นแบ็กดรอป / ถ่ายคู่ของชำร่วย"
              className={INPUT_CLASS}
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            {editing ? (
              <button
                type="button"
                onClick={async () => {
                  await onDeleteShot(editing.id);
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
                {saving ? 'กำลังบันทึก...' : 'บันทึก'}
              </button>
            </div>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
