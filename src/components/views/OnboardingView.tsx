import React, { useState } from 'react';
import { Check, KeyRound, LogOut, Sparkles } from 'lucide-react';
import { THAI_CEREMONY_TEMPLATES } from '../../data/thaiTemplates';
import { CreateWeddingInput } from '../../lib/weddingService';
import { SpouseNationality } from '../../types/wedding';
import { formatThaiDate } from '../../utils/thaiFormat';
import { BTN_PRIMARY, BTN_SECONDARY, InlineAlert, INPUT_CLASS, LABEL_CLASS } from '../ui/CommonUI';

const NATIONALITY_OPTIONS: { value: SpouseNationality; label: string; desc: string }[] = [
  { value: 'thai-thai', label: 'ไทย – ไทย', desc: 'ใช้บัตรประชาชนและทะเบียนบ้านทั้งสองฝ่าย' },
  { value: 'thai-foreign', label: 'ไทย – ต่างชาติ', desc: 'มีขั้นตอนหนังสือรับรองโสด แปลไทย และรับรองกงสุล' },
  { value: 'foreign-foreign', label: 'ต่างชาติ – ต่างชาติ', desc: 'ต้องเตรียมเอกสารรับรองจากสถานทูตและแปลทั้งสองฝ่าย' },
];

export function OnboardingView({
  userDisplayName,
  onCreateWedding,
  onJoinByCode,
  onSignOut,
  hasExistingWorkspaces,
  onCancel,
}: {
  userDisplayName: string;
  onCreateWedding: (input: CreateWeddingInput) => Promise<void>;
  onJoinByCode: (code: string) => Promise<void>;
  onSignOut: () => void;
  hasExistingWorkspaces?: boolean;
  onCancel?: () => void;
}) {
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [coupleNames, setCoupleNames] = useState('');
  const [weddingDate, setWeddingDate] = useState('');
  const [weddingDateTBD, setWeddingDateTBD] = useState(false);
  const [venueName, setVenueName] = useState('');
  const [venueAddress, setVenueAddress] = useState('');
  const [totalBudget, setTotalBudget] = useState('');
  const [estimatedGuests, setEstimatedGuests] = useState('');
  const [spouseNationality, setSpouseNationality] = useState<SpouseNationality>('thai-thai');
  const [selectedCeremonies, setSelectedCeremonies] = useState<string[]>([
    'khan-maak',
    'gate-ceremony',
    'engagement',
    'sinsod-counting',
    'rab-wai',
    'rod-nam-sang',
    'reception',
  ]);
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const thaiTemplates = THAI_CEREMONY_TEMPLATES.filter((c) => c.category === 'thai');
  const optionalTemplates = THAI_CEREMONY_TEMPLATES.filter((c) => c.category === 'optional');

  const toggleCeremony = (id: string) => {
    setSelectedCeremonies((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!coupleNames.trim()) {
      setError('กรุณากรอกชื่อคู่บ่าวสาวก่อนเริ่มต้นใช้งาน');
      return;
    }
    if (!weddingDateTBD && !weddingDate) {
      setError('กรุณาเลือกวันแต่งงาน หรือติ๊ก "ยังไม่กำหนดวัน"');
      return;
    }
    if (selectedCeremonies.length === 0) {
      setError('กรุณาเลือกอย่างน้อย 1 พิธีการเพื่อสร้างเทมเพลตเช็กลิสต์และกำหนดการ');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateWedding({
        coupleNames: coupleNames.trim(),
        weddingDate: weddingDateTBD ? '' : weddingDate,
        weddingDateTBD,
        venueName: venueName.trim(),
        venueAddress: venueAddress.trim(),
        totalBudget: Number(totalBudget) || 0,
        estimatedGuests: Number(estimatedGuests) || 0,
        spouseNationality,
        selectedCeremonies,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถสร้างแผนงานแต่งงานได้ กรุณาลองใหม่');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!inviteCode.trim()) {
      setError('กรุณากรอกรหัสคำเชิญที่ได้รับจากเจ้าของงาน');
      return;
    }
    setSubmitting(true);
    try {
      await onJoinByCode(inviteCode.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถเข้าร่วมงานได้ กรุณาตรวจสอบรหัสคำเชิญ');
    } finally {
      setSubmitting(false);
    }
  };

  const renderCeremonyButton = (tpl: (typeof THAI_CEREMONY_TEMPLATES)[number]) => {
    const selected = selectedCeremonies.includes(tpl.id);
    return (
      <button
        key={tpl.id}
        type="button"
        onClick={() => toggleCeremony(tpl.id)}
        aria-pressed={selected}
        className={`text-left p-3.5 rounded-xl border transition-colors min-h-[56px] ${
          selected
            ? 'bg-[#FDF6F7] border-[#964B5B] text-[#2C2623]'
            : 'bg-white border-[#E6DDD1] text-[#5C534C] hover:bg-[#FAF7F2]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium">{tpl.label}</span>
          <span
            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
              selected ? 'bg-[#964B5B] text-white' : 'border border-[#D5C9BC]'
            }`}
          >
            {selected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
          </span>
        </div>
        <p className="mt-1 text-xs text-[#6B6058] line-clamp-2">{tpl.summary}</p>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] pt-8 pb-28 sm:pb-12 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <p className="font-serif text-xl font-semibold text-[#2C2623]">วันวิวาห์</p>
            <p className="text-xs text-[#6B6058]">เข้าสู่ระบบในชื่อ {userDisplayName}</p>
          </div>
          <div className="flex items-center gap-2">
            {hasExistingWorkspaces && onCancel && (
              <button type="button" onClick={onCancel} className={BTN_SECONDARY}>
                กลับไปงานเดิม
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-[#6B6058] hover:text-[#2C2623] rounded-xl hover:bg-[#EDE6DC] min-h-[44px]"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              ออกจากระบบ
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#E6DDD1] rounded-3xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E6DDD1]">
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#2C2623]">
                เริ่มต้นวางแผนงานแต่งงาน
              </h1>
              <p className="mt-1 text-sm text-[#6B6058]">
                กรอกข้อมูลเบื้องต้นเพื่อสร้างเช็กลิสต์ งบประมาณ พิธีการ เอกสารจดทะเบียนสมรส และกำหนดการจากเทมเพลตอัตโนมัติ
              </p>
            </div>
            <div className="inline-flex p-1 bg-[#F3EDE3] rounded-xl shrink-0 self-start">
              <button
                type="button"
                onClick={() => {
                  setMode('create');
                  setError(null);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'create' ? 'bg-white text-[#2C2623] shadow-sm' : 'text-[#6B6058]'
                }`}
              >
                สร้างงานใหม่
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('join');
                  setError(null);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'join' ? 'bg-white text-[#2C2623] shadow-sm' : 'text-[#6B6058]'
                }`}
              >
                เข้าร่วมด้วยรหัสเชิญ
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-5">
              <InlineAlert tone="error" message={error} onDismiss={() => setError(null)} />
            </div>
          )}

          {mode === 'join' ? (
            <form onSubmit={handleJoinSubmit} className="mt-6 space-y-5">
              <div>
                <label htmlFor="join-invite-code" className={LABEL_CLASS}>
                  รหัสคำเชิญจากเจ้าของงาน
                </label>
                <input
                  id="join-invite-code"
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="วางรหัสคำเชิญที่ได้รับ เช่น AbC123xYz789"
                  className={INPUT_CLASS}
                />
                <p className="mt-1.5 text-xs text-[#6B6058]">
                  เจ้าของงานสามารถสร้างรหัสคำเชิญและกำหนดสิทธิ์ (แก้ไข / ดูอย่างเดียว) ได้จากหน้า "ทีมงานและสิทธิ์"
                </p>
              </div>
              <button type="submit" disabled={submitting} className={BTN_PRIMARY}>
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                {submitting ? 'กำลังเข้าร่วมงาน...' : 'เข้าร่วมวางแผนงานนี้'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleCreateSubmit} className="mt-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="sm:col-span-2">
                  <label htmlFor="ob-couple-names" className={LABEL_CLASS}>
                    ชื่อคู่บ่าวสาว <span className="text-[#964B5B]">*</span>
                  </label>
                  <input
                    id="ob-couple-names"
                    type="text"
                    value={coupleNames}
                    onChange={(e) => setCoupleNames(e.target.value)}
                    placeholder="เช่น คุณพลอย & คุณนนท์"
                    maxLength={160}
                    className={INPUT_CLASS}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="ob-wedding-date" className={LABEL_CLASS}>
                    วันแต่งงาน {!weddingDateTBD && <span className="text-[#964B5B]">*</span>}
                  </label>
                  <input
                    id="ob-wedding-date"
                    type="date"
                    value={weddingDate}
                    onChange={(e) => setWeddingDate(e.target.value)}
                    disabled={weddingDateTBD}
                    className={`${INPUT_CLASS} disabled:bg-[#F3EDE3] disabled:text-[#9E9287]`}
                  />
                  {!weddingDateTBD && weddingDate && (
                    <p className="mt-1 text-xs text-[#5F7A61]">
                      ตรงกับวันที่ {formatThaiDate(weddingDate, true)}
                    </p>
                  )}
                  <label className="mt-2.5 inline-flex items-center gap-2 text-sm text-[#5C534C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={weddingDateTBD}
                      onChange={(e) => setWeddingDateTBD(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#964B5B]"
                    />
                    ยังไม่กำหนดวันแต่งงาน
                  </label>
                </div>

                <div>
                  <label htmlFor="ob-venue-name" className={LABEL_CLASS}>
                    สถานที่จัดงาน (ถ้าทราบแล้ว)
                  </label>
                  <input
                    id="ob-venue-name"
                    type="text"
                    value={venueName}
                    onChange={(e) => setVenueName(e.target.value)}
                    placeholder="เช่น เรือนไทย / โรงแรม / สวนอาหาร"
                    maxLength={200}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="ob-total-budget" className={LABEL_CLASS}>
                    งบประมาณรวมที่ตั้งไว้ (บาท)
                  </label>
                  <input
                    id="ob-total-budget"
                    type="number"
                    min={0}
                    step={1000}
                    value={totalBudget}
                    onChange={(e) => setTotalBudget(e.target.value)}
                    placeholder="เช่น 350000 (เว้นว่างได้)"
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>

                <div>
                  <label htmlFor="ob-guests" className={LABEL_CLASS}>
                    จำนวนแขกโดยประมาณ (ท่าน)
                  </label>
                  <input
                    id="ob-guests"
                    type="number"
                    min={0}
                    step={10}
                    value={estimatedGuests}
                    onChange={(e) => setEstimatedGuests(e.target.value)}
                    placeholder="เช่น 150 (เว้นว่างได้)"
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="ob-venue-address" className={LABEL_CLASS}>
                    ที่อยู่สถานที่จัดงาน (ไม่บังคับ)
                  </label>
                  <input
                    id="ob-venue-address"
                    type="text"
                    value={venueAddress}
                    onChange={(e) => setVenueAddress(e.target.value)}
                    placeholder="เขต จังหวัด หรือจุดสังเกตสำหรับแขก"
                    maxLength={400}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Spouse Nationality */}
              <div className="pt-2">
                <p className={LABEL_CLASS}>สัญชาติของคู่สมรส (สำหรับเช็กลิสต์จดทะเบียนสมรส)</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {NATIONALITY_OPTIONS.map((opt) => {
                    const active = spouseNationality === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setSpouseNationality(opt.value)}
                        aria-pressed={active}
                        className={`text-left p-3.5 rounded-xl border transition-colors ${
                          active
                            ? 'bg-[#FDF6F7] border-[#964B5B] text-[#2C2623]'
                            : 'bg-white border-[#E6DDD1] text-[#5C534C] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <p className="text-sm font-medium">{opt.label}</p>
                        <p className="mt-0.5 text-xs text-[#6B6058]">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ceremony Selection */}
              <div className="pt-2 space-y-4">
                <div>
                  <p className={LABEL_CLASS}>
                    เลือกพิธีการที่จะจัด ({selectedCeremonies.length} พิธีที่เลือก)
                  </p>
                  <p className="text-xs text-[#6B6058] mb-3">
                    ระบบจะสร้างลำดับพิธี ของที่ต้องเตรียม ซองกั้นประตู ของรับไหว้ เช็กลิสต์ และกำหนดการให้ตามพิธีที่เลือก สามารถเปิด-ปิด เรียงลำดับ หรือเพิ่มพิธีเองภายหลังได้ทั้งหมด
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {thaiTemplates.map(renderCeremonyButton)}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#6B6058] mb-2">
                    เทมเพลตพิธีเสริม (จีน / คริสต์ / อิสลาม)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {optionalTemplates.map(renderCeremonyButton)}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E6DDD1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#6B6058]">
                  ระบบจะไม่ใส่รายชื่อแขก ร้านค้า หรือราคาสมมติ เพื่อให้คุณกรอกข้อมูลจริงของงานได้ทันที
                </p>
                <button type="submit" disabled={submitting} className={BTN_PRIMARY}>
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  {submitting ? 'กำลังสร้างแผนงาน...' : 'สร้างแผนงานแต่งงาน'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
