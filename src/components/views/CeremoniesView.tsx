import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Eye,
  EyeOff,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import { CeremonyItem } from '../../types/wedding';
import { THAI_CEREMONY_TEMPLATES } from '../../data/thaiTemplates';
import { generateSecureId } from '../../utils/thaiFormat';
import {
  BTN_GHOST_DANGER,
  BTN_PRIMARY,
  BTN_SECONDARY,
  EmptyState,
  ImageWithFallback,
  INPUT_CLASS,
  LABEL_CLASS,
  ModalDialog,
  PageHeader,
} from '../ui/CommonUI';

const CEREMONY_PHOTO = '/src/assets/images/wedding_ceremony_water_1797308235865.jpg';

export function CeremoniesView({
  ceremonies,
  venueName,
  canEdit,
  onSaveCeremony,
  onDeleteCeremony,
  onReorderCeremonies,
}: {
  ceremonies: CeremonyItem[];
  venueName: string;
  canEdit: boolean;
  onSaveCeremony: (
    id: string | null,
    data: Omit<CeremonyItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteCeremony: (id: string) => Promise<void>;
  onReorderCeremonies: (orderedIds: string[]) => Promise<void>;
}) {
  const sorted = useMemo(() => [...ceremonies].sort((a, b) => a.order - b.order), [ceremonies]);
  const [activeId, setActiveId] = useState<string>(sorted[0]?.id ?? '');
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Add new ceremony form
  const [templateChoice, setTemplateChoice] = useState('custom');
  const [customTitle, setCustomTitle] = useState('');
  const [customStart, setCustomStart] = useState('09:00');
  const [customEnd, setCustomEnd] = useState('10:00');

  // Inline quick add inputs for active ceremony
  const [newStep, setNewStep] = useState('');
  const [newPrepName, setNewPrepName] = useState('');
  const [newPrepResp, setNewPrepResp] = useState('');
  const [newPartRole, setNewPartRole] = useState('');
  const [newPartName, setNewPartName] = useState('');
  const [newSinsodName, setNewSinsodName] = useState('');
  const [newSinsodDetail, setNewSinsodDetail] = useState('');
  const [newElderName, setNewElderName] = useState('');
  const [newElderGift, setNewElderGift] = useState('');
  const [newElderOffering, setNewElderOffering] = useState('พานธูปเทียนแพ');

  const active = sorted.find((c) => c.id === activeId) ?? sorted[0] ?? null;

  const thaiTemplates = THAI_CEREMONY_TEMPLATES.filter((t) => t.category === 'thai');
  const optionalTemplates = THAI_CEREMONY_TEMPLATES.filter((t) => t.category === 'optional');

  const persistActive = async (updated: CeremonyItem) => {
    await onSaveCeremony(updated.id, {
      type: updated.type,
      title: updated.title,
      enabled: updated.enabled ?? true,
      timeStart: updated.timeStart,
      timeEnd: updated.timeEnd,
      location: updated.location,
      gateEnvelopeCount: Math.max(0, Math.floor(Number(updated.gateEnvelopeCount) || 0)),
      steps: updated.steps.slice(0, 30),
      itemsToPrepare: updated.itemsToPrepare.slice(0, 30),
      participants: updated.participants.slice(0, 30),
      sinsodItems: updated.sinsodItems.slice(0, 30),
      elderGifts: (updated.elderGifts ?? []).slice(0, 30),
      notes: updated.notes.slice(0, 2000),
      order: updated.order,
    });
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= sorted.length) return;
    const ids = sorted.map((c) => c.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    await onReorderCeremonies(ids);
  };

  const handleAddCeremony = async (e: React.FormEvent) => {
    e.preventDefault();
    const tpl = THAI_CEREMONY_TEMPLATES.find((t) => t.id === templateChoice);
    const title = tpl ? tpl.label : customTitle.trim();
    if (!title) return;

    await onSaveCeremony(null, {
      type: tpl ? tpl.id : 'custom',
      title: title.slice(0, 160),
      enabled: true,
      timeStart: tpl ? tpl.defaultTimeStart : customStart,
      timeEnd: tpl ? tpl.defaultTimeEnd : customEnd,
      location: venueName || '',
      gateEnvelopeCount: 0,
      steps: tpl
        ? tpl.steps.map((s) => ({ id: generateSecureId(8), title: s, done: false }))
        : [],
      itemsToPrepare: tpl
        ? tpl.itemsToPrepare.map((name) => ({
            id: generateSecureId(8),
            name,
            responsible: '',
            done: false,
          }))
        : [],
      participants: tpl
        ? tpl.participants.map((role) => ({ id: generateSecureId(8), role, name: '' }))
        : [],
      sinsodItems:
        tpl?.hasSinsod && tpl.sinsodDefaults
          ? tpl.sinsodDefaults.map((name) => ({
              id: generateSecureId(8),
              name,
              amountOrDetail: '',
              prepared: false,
            }))
          : [],
      elderGifts: tpl?.hasElderGifts
        ? [
            {
              id: generateSecureId(8),
              elderName: '',
              giftItem: '',
              offeringItem: 'พานธูปเทียนแพ',
              prepared: false,
            },
          ]
        : [],
      notes: tpl ? tpl.summary : '',
      order: sorted.length,
    });
    setAddModalOpen(false);
    setCustomTitle('');
  };

  const activeElderGifts = active?.elderGifts ?? [];
  const showGateEnvelopeBox =
    active && (active.type === 'gate-ceremony' || active.gateEnvelopeCount > 0);
  const showElderGiftsBox =
    active &&
    (active.type === 'rab-wai' || active.type === 'chinese-tea' || activeElderGifts.length > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="พิธีการและรายการสินสอด"
        subtitle="เปิด-ปิด เรียงลำดับ และเพิ่มพิธีไทย จีน คริสต์ อิสลาม พร้อมรายการขันหมาก ซองกั้นประตู สินสอด และของรับไหว้"
        action={
          canEdit && (
            <button type="button" onClick={() => setAddModalOpen(true)} className={BTN_PRIMARY}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              เพิ่มพิธีการ
            </button>
          )
        }
      />

      {sorted.length === 0 ? (
        <EmptyState
          title="ยังไม่มีพิธีการในแผนงาน"
          description="เลือกเพิ่มพิธีมาตรฐานแบบไทย (แห่ขันหมาก กั้นประตู สินสอด รดน้ำสังข์ รับไหว้ ส่งตัว) พิธีเสริม จีน/คริสต์/อิสลาม หรือสร้างพิธีเองได้"
          actionLabel={canEdit ? 'เพิ่มพิธีการแรก' : undefined}
          onAction={canEdit ? () => setAddModalOpen(true) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Ceremony Selector List */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl overflow-hidden border border-[#E6DDD1] bg-white">
              <div className="h-36 overflow-hidden">
                <ImageWithFallback
                  src={CEREMONY_PHOTO}
                  alt="ชุดสังข์รดน้ำและพวงมาลัยดอกมะลิในพิธีแต่งงานไทย"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-2 divide-y divide-[#EFE9DF]">
                {sorted.map((c, idx) => {
                  const isActive = active?.id === c.id;
                  const isEnabled = c.enabled !== false;
                  const stepsDone = c.steps.filter((s) => s.done).length;
                  return (
                    <div
                      key={c.id}
                      className={`px-2.5 py-2 rounded-xl transition-colors flex items-center gap-1.5 ${
                        isActive ? 'bg-[#FDF6F7]' : 'hover:bg-[#FAF7F2]'
                      } ${!isEnabled ? 'opacity-60' : ''}`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveId(c.id)}
                        className="flex-1 text-left min-w-0 py-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-sm font-medium truncate ${
                              isActive ? 'text-[#964B5B]' : 'text-[#2C2623]'
                            } ${!isEnabled ? 'line-through' : ''}`}
                          >
                            {idx + 1}. {c.title}
                          </span>
                          <span className="text-xs text-[#6B6058] tabular-nums shrink-0">
                            {c.timeStart || '--:--'}
                          </span>
                        </div>
                        <p className="text-xs text-[#8C7F75] mt-0.5 tabular-nums">
                          {isEnabled ? 'เปิดใช้งาน' : 'ปิดไว้ชั่วคราว'} · ขั้นตอน {stepsDone}/{c.steps.length}
                        </p>
                      </button>

                      {canEdit && (
                        <div className="flex items-center shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMove(idx, -1)}
                            aria-label={`เลื่อนพิธี ${c.title} ขึ้น`}
                            className="p-1.5 rounded-lg text-[#6B6058] hover:bg-[#EDE6DC] disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sorted.length - 1}
                            onClick={() => handleMove(idx, 1)}
                            aria-label={`เลื่อนพิธี ${c.title} ลง`}
                            className="p-1.5 rounded-lg text-[#6B6058] hover:bg-[#EDE6DC] disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active Ceremony Detail */}
          {active && (
            <div className="lg:col-span-8 space-y-5">
              {/* Ceremony Header & Basic Info */}
              <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-[#2C2623]">{active.title}</h2>
                    <p className="text-xs text-[#6B6058] mt-1">
                      {active.enabled === false ? 'ปิดใช้งานชั่วคราว · ' : ''}
                      เวลา {active.timeStart || '-'} – {active.timeEnd || '-'} น. · สถานที่:{' '}
                      {active.location || 'ยังไม่ระบุ'}
                    </p>
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          persistActive({ ...active, enabled: active.enabled === false ? true : false })
                        }
                        className={BTN_SECONDARY}
                      >
                        {active.enabled === false ? (
                          <>
                            <Eye className="w-4 h-4 text-[#5F7A61]" aria-hidden="true" />
                            เปิดใช้พิธีนี้
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-4 h-4 text-[#6B6058]" aria-hidden="true" />
                            ปิดไว้ชั่วคราว
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCeremony(active.id)}
                        className={BTN_GHOST_DANGER}
                        aria-label={`ลบพิธี ${active.title}`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        ลบพิธี
                      </button>
                    </div>
                  )}
                </div>

                {canEdit && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <div>
                      <label htmlFor="cer-start" className={LABEL_CLASS}>เวลาเริ่ม</label>
                      <input
                        id="cer-start"
                        type="time"
                        defaultValue={active.timeStart}
                        key={`${active.id}-start`}
                        onBlur={(e) => {
                          if (e.target.value !== active.timeStart) {
                            persistActive({ ...active, timeStart: e.target.value });
                          }
                        }}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="cer-end" className={LABEL_CLASS}>เวลาสิ้นสุด</label>
                      <input
                        id="cer-end"
                        type="time"
                        defaultValue={active.timeEnd}
                        key={`${active.id}-end`}
                        onBlur={(e) => {
                          if (e.target.value !== active.timeEnd) {
                            persistActive({ ...active, timeEnd: e.target.value });
                          }
                        }}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="cer-loc" className={LABEL_CLASS}>ห้อง / พื้นที่จัดพิธี</label>
                      <input
                        id="cer-loc"
                        type="text"
                        defaultValue={active.location}
                        key={`${active.id}-loc`}
                        onBlur={(e) => {
                          if (e.target.value !== active.location) {
                            persistActive({ ...active, location: e.target.value.slice(0, 200) });
                          }
                        }}
                        placeholder="เช่น ห้องพิธีไทย ชั้น 2"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                )}

                {/* Gate Envelopes Count */}
                {showGateEnvelopeBox && (
                  <div className="pt-3 border-t border-[#EFE9DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <label htmlFor="cer-gate-env" className="text-sm font-medium text-[#2C2623]">
                        จำนวนซองกั้นประตูเงินประตูทอง (ซอง)
                      </label>
                      <p className="text-xs text-[#6B6058]">
                        แนะนำเตรียมเผื่อด่านพิเศษและแยกซองใหญ่สำหรับญาติผู้ใหญ่
                      </p>
                    </div>
                    <input
                      id="cer-gate-env"
                      type="number"
                      min={0}
                      max={200}
                      disabled={!canEdit}
                      defaultValue={active.gateEnvelopeCount ?? 0}
                      key={`${active.id}-gate-${active.gateEnvelopeCount}`}
                      onBlur={(e) => {
                        const val = Math.max(0, Math.min(200, Math.floor(Number(e.target.value) || 0)));
                        if (val !== (active.gateEnvelopeCount ?? 0)) {
                          persistActive({ ...active, gateEnvelopeCount: val });
                        }
                      }}
                      className={`${INPUT_CLASS} sm:w-32 tabular-nums text-right`}
                    />
                  </div>
                )}
              </div>

              {/* Steps */}
              <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6">
                <h3 className="font-serif text-base font-semibold text-[#2C2623] mb-3">ลำดับขั้นตอนพิธี</h3>
                <ul className="divide-y divide-[#EFE9DF]">
                  {active.steps.map((step, idx) => (
                    <li key={step.id} className="py-2.5 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() =>
                          persistActive({
                            ...active,
                            steps: active.steps.map((s) =>
                              s.id === step.id ? { ...s, done: !s.done } : s
                            ),
                          })
                        }
                        className="flex items-start gap-2.5 text-left flex-1 min-h-[40px] py-1"
                      >
                        {step.done ? (
                          <CheckSquare className="w-4 h-4 text-[#5F7A61] mt-0.5 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-[#B8ABA0] mt-0.5 shrink-0" />
                        )}
                        <span className={`text-sm ${step.done ? 'line-through text-[#8C7F75]' : 'text-[#2C2623]'}`}>
                          {idx + 1}. {step.title}
                        </span>
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          aria-label={`ลบขั้นตอน ${step.title}`}
                          onClick={() =>
                            persistActive({
                              ...active,
                              steps: active.steps.filter((s) => s.id !== step.id),
                            })
                          }
                          className="p-2 text-[#8C7F75] hover:text-[#991B1B]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {canEdit && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newStep.trim()) return;
                      persistActive({
                        ...active,
                        steps: [
                          ...active.steps,
                          { id: generateSecureId(8), title: newStep.trim().slice(0, 200), done: false },
                        ],
                      });
                      setNewStep('');
                    }}
                    className="mt-3 flex gap-2"
                  >
                    <input
                      type="text"
                      value={newStep}
                      onChange={(e) => setNewStep(e.target.value)}
                      placeholder="เพิ่มขั้นตอนพิธี..."
                      aria-label="เพิ่มขั้นตอนพิธี"
                      className={INPUT_CLASS}
                    />
                    <button type="submit" className={BTN_SECONDARY}>
                      เพิ่ม
                    </button>
                  </form>
                )}
              </section>

              {/* Items to Prepare */}
              <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6">
                <h3 className="font-serif text-base font-semibold text-[#2C2623] mb-3">ของที่ต้องเตรียม</h3>
                <ul className="divide-y divide-[#EFE9DF]">
                  {active.itemsToPrepare.map((item) => (
                    <li key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() =>
                          persistActive({
                            ...active,
                            itemsToPrepare: active.itemsToPrepare.map((i) =>
                              i.id === item.id ? { ...i, done: !i.done } : i
                            ),
                          })
                        }
                        className="flex items-start gap-2.5 text-left flex-1 min-h-[40px] py-1"
                      >
                        {item.done ? (
                          <CheckSquare className="w-4 h-4 text-[#5F7A61] mt-0.5 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-[#B8ABA0] mt-0.5 shrink-0" />
                        )}
                        <div className="text-sm">
                          <span className={item.done ? 'line-through text-[#8C7F75]' : 'text-[#2C2623]'}>
                            {item.name}
                          </span>
                          {item.responsible && (
                            <span className="ml-2 text-xs text-[#6B6058]">· ผู้เตรียม: {item.responsible}</span>
                          )}
                        </div>
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          aria-label={`ลบรายการเตรียมของ ${item.name}`}
                          onClick={() =>
                            persistActive({
                              ...active,
                              itemsToPrepare: active.itemsToPrepare.filter((i) => i.id !== item.id),
                            })
                          }
                          className="p-2 text-[#8C7F75] hover:text-[#991B1B]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {canEdit && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newPrepName.trim()) return;
                      persistActive({
                        ...active,
                        itemsToPrepare: [
                          ...active.itemsToPrepare,
                          {
                            id: generateSecureId(8),
                            name: newPrepName.trim().slice(0, 200),
                            responsible: newPrepResp.trim().slice(0, 100),
                            done: false,
                          },
                        ],
                      });
                      setNewPrepName('');
                      setNewPrepResp('');
                    }}
                    className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-2"
                  >
                    <input
                      type="text"
                      value={newPrepName}
                      onChange={(e) => setNewPrepName(e.target.value)}
                      placeholder="รายการของที่ต้องเตรียม"
                      aria-label="รายการของที่ต้องเตรียม"
                      className={`${INPUT_CLASS} sm:col-span-6`}
                    />
                    <input
                      type="text"
                      value={newPrepResp}
                      onChange={(e) => setNewPrepResp(e.target.value)}
                      placeholder="ผู้รับผิดชอบ"
                      aria-label="ผู้รับผิดชอบเตรียมของ"
                      className={`${INPUT_CLASS} sm:col-span-4`}
                    />
                    <button type="submit" className={`${BTN_SECONDARY} sm:col-span-2`}>
                      เพิ่ม
                    </button>
                  </form>
                )}
              </section>

              {/* Elder Gifts Section (for Rab Wai / Chinese Tea / custom) */}
              {showElderGiftsBox && (
                <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6">
                  <h3 className="font-serif text-base font-semibold text-[#2C2623]">
                    รายชื่อผู้ใหญ่ ของรับไหว้ และของไหว้
                  </h3>
                  <p className="text-xs text-[#6B6058] mt-0.5 mb-3">
                    จดลำดับรายชื่อญาติผู้ใหญ่ ของรับไหว้ที่คู่บ่าวสาวมอบ และของไหว้ที่ใช้ในพิธี
                  </p>
                  <div className="space-y-2.5">
                    {activeElderGifts.map((row) => (
                      <div
                        key={row.id}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE9DF]"
                      >
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() =>
                            persistActive({
                              ...active,
                              elderGifts: activeElderGifts.map((x) =>
                                x.id === row.id ? { ...x, prepared: !x.prepared } : x
                              ),
                            })
                          }
                          aria-label={`สถานะเตรียมของรับไหว้ ${row.elderName || 'ผู้ใหญ่'}`}
                          className="sm:col-span-1 flex items-center gap-1.5 text-xs text-[#5C534C]"
                        >
                          {row.prepared ? (
                            <CheckSquare className="w-4 h-4 text-[#5F7A61]" />
                          ) : (
                            <Square className="w-4 h-4 text-[#B8ABA0]" />
                          )}
                          <span className="sm:hidden">เตรียมแล้ว</span>
                        </button>
                        <input
                          type="text"
                          disabled={!canEdit}
                          defaultValue={row.elderName}
                          key={`${active.id}-el-name-${row.id}`}
                          onBlur={(e) => {
                            if (e.target.value !== row.elderName) {
                              persistActive({
                                ...active,
                                elderGifts: activeElderGifts.map((x) =>
                                  x.id === row.id ? { ...x, elderName: e.target.value.slice(0, 120) } : x
                                ),
                              });
                            }
                          }}
                          placeholder="ชื่อญาติผู้ใหญ่ / ลำดับ"
                          aria-label="ชื่อญาติผู้ใหญ่"
                          className={`${INPUT_CLASS} sm:col-span-4`}
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          defaultValue={row.giftItem}
                          key={`${active.id}-el-gift-${row.id}`}
                          onBlur={(e) => {
                            if (e.target.value !== row.giftItem) {
                              persistActive({
                                ...active,
                                elderGifts: activeElderGifts.map((x) =>
                                  x.id === row.id ? { ...x, giftItem: e.target.value.slice(0, 120) } : x
                                ),
                              });
                            }
                          }}
                          placeholder="ของรับไหว้ (เช่น ผ้าไหม/ผ้าขนหนู)"
                          aria-label="ของรับไหว้"
                          className={`${INPUT_CLASS} sm:col-span-3`}
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          defaultValue={row.offeringItem}
                          key={`${active.id}-el-off-${row.id}`}
                          onBlur={(e) => {
                            if (e.target.value !== row.offeringItem) {
                              persistActive({
                                ...active,
                                elderGifts: activeElderGifts.map((x) =>
                                  x.id === row.id ? { ...x, offeringItem: e.target.value.slice(0, 120) } : x
                                ),
                              });
                            }
                          }}
                          placeholder="ของไหว้ (เช่น พานธูปเทียนแพ)"
                          aria-label="ของไหว้"
                          className={`${INPUT_CLASS} sm:col-span-3`}
                        />
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              persistActive({
                                ...active,
                                elderGifts: activeElderGifts.filter((x) => x.id !== row.id),
                              })
                            }
                            aria-label={`ลบรายชื่อผู้ใหญ่ ${row.elderName}`}
                            className="sm:col-span-1 p-2 text-[#8C7F75] hover:text-[#991B1B] justify-self-end"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {canEdit && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!newElderName.trim()) return;
                        persistActive({
                          ...active,
                          elderGifts: [
                            ...activeElderGifts,
                            {
                              id: generateSecureId(8),
                              elderName: newElderName.trim().slice(0, 120),
                              giftItem: newElderGift.trim().slice(0, 120),
                              offeringItem: newElderOffering.trim().slice(0, 120),
                              prepared: false,
                            },
                          ],
                        });
                        setNewElderName('');
                        setNewElderGift('');
                      }}
                      className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-2"
                    >
                      <input
                        type="text"
                        value={newElderName}
                        onChange={(e) => setNewElderName(e.target.value)}
                        placeholder="ชื่อญาติผู้ใหญ่"
                        aria-label="เพิ่มชื่อญาติผู้ใหญ่"
                        className={`${INPUT_CLASS} sm:col-span-4`}
                      />
                      <input
                        type="text"
                        value={newElderGift}
                        onChange={(e) => setNewElderGift(e.target.value)}
                        placeholder="ของรับไหว้"
                        aria-label="เพิ่มของรับไหว้"
                        className={`${INPUT_CLASS} sm:col-span-3`}
                      />
                      <input
                        type="text"
                        value={newElderOffering}
                        onChange={(e) => setNewElderOffering(e.target.value)}
                        placeholder="ของไหว้"
                        aria-label="เพิ่มของไหว้"
                        className={`${INPUT_CLASS} sm:col-span-3`}
                      />
                      <button type="submit" className={`${BTN_SECONDARY} sm:col-span-2`}>
                        เพิ่ม
                      </button>
                    </form>
                  )}
                </section>
              )}

              {/* Participants */}
              <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6">
                <h3 className="font-serif text-base font-semibold text-[#2C2623] mb-3">ผู้เกี่ยวข้องในพิธี</h3>
                <div className="space-y-2.5">
                  {active.participants.map((p) => (
                    <div key={p.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <span className="sm:col-span-5 text-sm font-medium text-[#3E3632]">{p.role}</span>
                      <input
                        type="text"
                        disabled={!canEdit}
                        defaultValue={p.name}
                        key={`${active.id}-part-${p.id}`}
                        onBlur={(e) => {
                          if (e.target.value !== p.name) {
                            persistActive({
                              ...active,
                              participants: active.participants.map((x) =>
                                x.id === p.id ? { ...x, name: e.target.value.slice(0, 120) } : x
                              ),
                            });
                          }
                        }}
                        placeholder="ระบุชื่อผู้รับหน้าที่"
                        aria-label={`ชื่อผู้รับหน้าที่ ${p.role}`}
                        className={`${INPUT_CLASS} sm:col-span-6`}
                      />
                      {canEdit && (
                        <button
                          type="button"
                          aria-label={`ลบผู้เกี่ยวข้อง ${p.role}`}
                          onClick={() =>
                            persistActive({
                              ...active,
                              participants: active.participants.filter((x) => x.id !== p.id),
                            })
                          }
                          className="sm:col-span-1 p-2 text-[#8C7F75] hover:text-[#991B1B] justify-self-end"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {canEdit && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newPartRole.trim()) return;
                      persistActive({
                        ...active,
                        participants: [
                          ...active.participants,
                          {
                            id: generateSecureId(8),
                            role: newPartRole.trim().slice(0, 100),
                            name: newPartName.trim().slice(0, 120),
                          },
                        ],
                      });
                      setNewPartRole('');
                      setNewPartName('');
                    }}
                    className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-2"
                  >
                    <input
                      type="text"
                      value={newPartRole}
                      onChange={(e) => setNewPartRole(e.target.value)}
                      placeholder="บทบาท เช่น เถ้าแก่ / ผู้ถือพาน"
                      aria-label="บทบาทผู้เกี่ยวข้อง"
                      className={`${INPUT_CLASS} sm:col-span-5`}
                    />
                    <input
                      type="text"
                      value={newPartName}
                      onChange={(e) => setNewPartName(e.target.value)}
                      placeholder="ชื่อ-นามสกุล"
                      aria-label="ชื่อผู้เกี่ยวข้อง"
                      className={`${INPUT_CLASS} sm:col-span-5`}
                    />
                    <button type="submit" className={`${BTN_SECONDARY} sm:col-span-2`}>
                      เพิ่ม
                    </button>
                  </form>
                )}
              </section>

              {/* Sinsod List */}
              <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6">
                <h3 className="font-serif text-base font-semibold text-[#2C2623]">รายการสินสอด / ของหมั้น</h3>
                <p className="text-xs text-[#6B6058] mt-0.5 mb-3">
                  บันทึกเงินสด ทองคำ เครื่องประดับ หรือทรัพย์สินสำหรับพิธีนี้ (เห็นเฉพาะสมาชิกในงาน)
                </p>

                {active.sinsodItems.length === 0 ? (
                  <p className="text-sm text-[#8C7F75] py-2">ยังไม่มีรายการสินสอดในพิธีนี้</p>
                ) : (
                  <ul className="divide-y divide-[#EFE9DF]">
                    {active.sinsodItems.map((item) => (
                      <li key={item.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center gap-2.5">
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() =>
                            persistActive({
                              ...active,
                              sinsodItems: active.sinsodItems.map((x) =>
                                x.id === item.id ? { ...x, prepared: !x.prepared } : x
                              ),
                            })
                          }
                          className="flex items-center gap-2.5 text-left min-w-[180px]"
                        >
                          {item.prepared ? (
                            <CheckSquare className="w-4 h-4 text-[#5F7A61] shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-[#B8ABA0] shrink-0" />
                          )}
                          <span className={`text-sm ${item.prepared ? 'line-through text-[#8C7F75]' : 'text-[#2C2623]'}`}>
                            {item.name}
                          </span>
                        </button>
                        <input
                          type="text"
                          disabled={!canEdit}
                          defaultValue={item.amountOrDetail}
                          key={`${active.id}-sinsod-${item.id}`}
                          onBlur={(e) => {
                            if (e.target.value !== item.amountOrDetail) {
                              persistActive({
                                ...active,
                                sinsodItems: active.sinsodItems.map((x) =>
                                  x.id === item.id
                                    ? { ...x, amountOrDetail: e.target.value.slice(0, 160) }
                                    : x
                                ),
                              });
                            }
                          }}
                          placeholder="ระบุจำนวนเงิน น้ำหนักทอง หรือรายละเอียด"
                          aria-label={`รายละเอียดสินสอด ${item.name}`}
                          className={`${INPUT_CLASS} flex-1`}
                        />
                        {canEdit && (
                          <button
                            type="button"
                            aria-label={`ลบรายการสินสอด ${item.name}`}
                            onClick={() =>
                              persistActive({
                                ...active,
                                sinsodItems: active.sinsodItems.filter((x) => x.id !== item.id),
                              })
                            }
                            className="p-2 text-[#8C7F75] hover:text-[#991B1B] self-end sm:self-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {canEdit && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newSinsodName.trim()) return;
                      persistActive({
                        ...active,
                        sinsodItems: [
                          ...active.sinsodItems,
                          {
                            id: generateSecureId(8),
                            name: newSinsodName.trim().slice(0, 120),
                            amountOrDetail: newSinsodDetail.trim().slice(0, 160),
                            prepared: false,
                          },
                        ],
                      });
                      setNewSinsodName('');
                      setNewSinsodDetail('');
                    }}
                    className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-2"
                  >
                    <input
                      type="text"
                      value={newSinsodName}
                      onChange={(e) => setNewSinsodName(e.target.value)}
                      placeholder="รายการสินสอด เช่น ทองคำแท่ง"
                      aria-label="ชื่อรายการสินสอด"
                      className={`${INPUT_CLASS} sm:col-span-5`}
                    />
                    <input
                      type="text"
                      value={newSinsodDetail}
                      onChange={(e) => setNewSinsodDetail(e.target.value)}
                      placeholder="จำนวน / รายละเอียด"
                      aria-label="จำนวนหรือรายละเอียดสินสอด"
                      className={`${INPUT_CLASS} sm:col-span-5`}
                    />
                    <button type="submit" className={`${BTN_SECONDARY} sm:col-span-2`}>
                      เพิ่ม
                    </button>
                  </form>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* Add Ceremony Modal */}
      <ModalDialog open={addModalOpen} title="เพิ่มพิธีการใหม่" onClose={() => setAddModalOpen(false)}>
        <form onSubmit={handleAddCeremony} className="space-y-4">
          <div>
            <label htmlFor="cer-template" className={LABEL_CLASS}>
              เลือกจากเทมเพลตพิธี หรือกำหนดเอง
            </label>
            <select
              id="cer-template"
              value={templateChoice}
              onChange={(e) => setTemplateChoice(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="custom">สร้างพิธีเอง</option>
              <optgroup label="พิธีไทยมาตรฐาน">
                {thaiTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="เทมเพลตเสริม (จีน / คริสต์ / อิสลาม)">
                {optionalTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {templateChoice === 'custom' && (
            <>
              <div>
                <label htmlFor="cer-custom-title" className={LABEL_CLASS}>
                  ชื่อพิธีการ <span className="text-[#964B5B]">*</span>
                </label>
                <input
                  id="cer-custom-title"
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="เช่น พิธีบายศรีสู่ขวัญ / พิธีแลกคำปฏิญาณ"
                  maxLength={160}
                  className={INPUT_CLASS}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cer-custom-start" className={LABEL_CLASS}>เวลาเริ่ม</label>
                  <input
                    id="cer-custom-start"
                    type="time"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="cer-custom-end" className={LABEL_CLASS}>เวลาสิ้นสุด</label>
                  <input
                    id="cer-custom-end"
                    type="time"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddModalOpen(false)} className={BTN_SECONDARY}>
              ยกเลิก
            </button>
            <button type="submit" className={BTN_PRIMARY}>
              เพิ่มพิธีการ
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
