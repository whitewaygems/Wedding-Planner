import React, { useState } from 'react';
import { Check, Copy, KeyRound, Save, Shield, Trash2, UserPlus } from 'lucide-react';
import { InviteCodeDoc, MemberRole, SpouseNationality, WeddingDoc, WeddingMember } from '../../types/wedding';
import { formatThaiDate } from '../../utils/thaiFormat';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  InlineAlert,
  INPUT_CLASS,
  LABEL_CLASS,
  PageHeader,
} from '../ui/CommonUI';

const ROLE_LABEL: Record<MemberRole, string> = {
  owner: 'เจ้าของงาน',
  editor: 'แก้ไขข้อมูลได้',
  viewer: 'ดูอย่างเดียว',
};

export function TeamView({
  members,
  currentUserId,
  isOwner,
  activeInvites,
  onCreateInvite,
  onRevokeInvite,
  onUpdateRole,
  onRemoveMember,
}: {
  members: WeddingMember[];
  currentUserId: string;
  isOwner: boolean;
  activeInvites: InviteCodeDoc[];
  onCreateInvite: (role: 'editor' | 'viewer', label: string) => Promise<void>;
  onRevokeInvite: (code: string) => Promise<void>;
  onUpdateRole: (userId: string, role: MemberRole) => Promise<void>;
  onRemoveMember: (userId: string) => Promise<void>;
}) {
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor');
  const [inviteLabel, setInviteLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="ทีมงานและสิทธิ์การเข้าถึง"
        subtitle="ให้คู่รักและผู้ช่วยงานแก้ไขข้อมูลเดียวกันได้ พร้อมกำหนดสิทธิ์ เจ้าของงาน / แก้ไข / ดูอย่างเดียว"
      />

      {/* Invite Creator (Owner Only) */}
      {isOwner && (
        <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-[#964B5B]" aria-hidden="true" />
            <h2 className="font-serif text-lg font-semibold text-[#2C2623]">เชิญคู่รักหรือผู้ช่วยร่วมวางแผน</h2>
          </div>
          <p className="text-xs text-[#6B6058]">
            สร้างรหัสคำเชิญแล้วส่งให้ผู้ร่วมงานนำไปกรอกที่หน้า "เข้าร่วมด้วยรหัสเชิญ" หลังล็อกอินด้วย Google
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setCreating(true);
              try {
                await onCreateInvite(inviteRole, inviteLabel);
                setInviteLabel('');
              } finally {
                setCreating(false);
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3"
          >
            <input
              type="text"
              value={inviteLabel}
              onChange={(e) => setInviteLabel(e.target.value)}
              placeholder="คำอธิบาย เช่น สำหรับคู่รัก / เพื่อนช่วยรันคิว"
              aria-label="คำอธิบายรหัสคำเชิญ"
              maxLength={100}
              className={`${INPUT_CLASS} sm:col-span-5`}
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as 'editor' | 'viewer')}
              aria-label="สิทธิ์ของรหัสคำเชิญ"
              className={`${INPUT_CLASS} sm:col-span-4`}
            >
              <option value="editor">สิทธิ์: แก้ไขข้อมูลได้</option>
              <option value="viewer">สิทธิ์: ดูอย่างเดียว</option>
            </select>
            <button type="submit" disabled={creating} className={`${BTN_PRIMARY} sm:col-span-3`}>
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              {creating ? 'กำลังสร้าง...' : 'สร้างรหัสเชิญ'}
            </button>
          </form>

          {activeInvites.length > 0 && (
            <div className="pt-3 border-t border-[#EFE9DF] space-y-2">
              <p className="text-xs font-medium text-[#6B6058]">รหัสคำเชิญที่สร้างไว้ในเซสชันนี้</p>
              {activeInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF7F2] px-4 py-3 rounded-xl border border-[#E6DDD1]"
                >
                  <div>
                    <p className="text-sm font-mono font-semibold text-[#2C2623]">{inv.id}</p>
                    <p className="text-xs text-[#6B6058]">
                      {inv.label} · {ROLE_LABEL[inv.role]}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => handleCopy(inv.id)} className={BTN_SECONDARY}>
                      {copiedCode === inv.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      {copiedCode === inv.id ? 'คัดลอกแล้ว' : 'คัดลอกรหัส'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRevokeInvite(inv.id)}
                      aria-label={`ยกเลิกรหัสเชิญ ${inv.id}`}
                      className="p-2 text-[#991B1B] hover:bg-[#FEF2F2] rounded-xl"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Member List */}
      <section className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-5 h-5 text-[#5F7A61]" aria-hidden="true" />
          <h2 className="font-serif text-lg font-semibold text-[#2C2623]">สมาชิกในงาน ({members.length})</h2>
        </div>
        <div className="divide-y divide-[#EFE9DF]">
          {members.map((m) => {
            const isSelf = m.userId === currentUserId;
            return (
              <div key={m.userId} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[#2C2623]">
                    {m.displayName} {isSelf ? '(คุณ)' : ''}
                  </p>
                  <p className="text-xs text-[#6B6058]">{m.email || 'สมาชิกงานแต่งงาน'}</p>
                </div>
                <div className="flex items-center gap-2">
                  {isOwner && !isSelf ? (
                    <>
                      <select
                        aria-label={`เปลี่ยนสิทธิ์ของ ${m.displayName}`}
                        value={m.role}
                        onChange={(e) => onUpdateRole(m.userId, e.target.value as MemberRole)}
                        className="rounded-xl border border-[#DDD3C5] bg-white px-3 py-2 text-xs min-h-[40px]"
                      >
                        <option value="owner">เจ้าของงาน</option>
                        <option value="editor">แก้ไขข้อมูลได้</option>
                        <option value="viewer">ดูอย่างเดียว</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => onRemoveMember(m.userId)}
                        aria-label={`ลบสมาชิก ${m.displayName}`}
                        className="p-2 text-[#991B1B] hover:bg-[#FEF2F2] rounded-xl"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <span className="text-xs font-medium text-[#5F7A61]">{ROLE_LABEL[m.role]}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function WeddingSettingsView({
  wedding,
  canEdit,
  onSaveSettings,
  onOpenNewWedding,
}: {
  wedding: WeddingDoc;
  canEdit: boolean;
  onSaveSettings: (
    updates: Partial<
      Pick<
        WeddingDoc,
        | 'coupleNames'
        | 'party1Name'
        | 'party2Name'
        | 'weddingDate'
        | 'weddingDateTBD'
        | 'venueName'
        | 'venueAddress'
        | 'totalBudget'
        | 'estimatedGuests'
        | 'spouseNationality'
      >
    >
  ) => Promise<void>;
  onOpenNewWedding: () => void;
}) {
  const [coupleNames, setCoupleNames] = useState(wedding.coupleNames);
  const [party1Name, setParty1Name] = useState(wedding.party1Name || '');
  const [party2Name, setParty2Name] = useState(wedding.party2Name || '');
  const [weddingDate, setWeddingDate] = useState(wedding.weddingDate);
  const [weddingDateTBD, setWeddingDateTBD] = useState(wedding.weddingDateTBD);
  const [venueName, setVenueName] = useState(wedding.venueName);
  const [venueAddress, setVenueAddress] = useState(wedding.venueAddress);
  const [totalBudget, setTotalBudget] = useState(String(wedding.totalBudget || 0));
  const [estimatedGuests, setEstimatedGuests] = useState(String(wedding.estimatedGuests || 0));
  const [spouseNationality, setSpouseNationality] = useState<SpouseNationality>(
    wedding.spouseNationality || 'thai-thai'
  );
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coupleNames.trim()) return;
    await onSaveSettings({
      coupleNames: coupleNames.trim().slice(0, 160),
      party1Name: party1Name.trim().slice(0, 80),
      party2Name: party2Name.trim().slice(0, 80),
      weddingDate: weddingDateTBD ? '' : weddingDate,
      weddingDateTBD,
      venueName: venueName.trim().slice(0, 200),
      venueAddress: venueAddress.trim().slice(0, 400),
      totalBudget: Math.max(0, Number(totalBudget) || 0),
      estimatedGuests: Math.max(0, Number(estimatedGuests) || 0),
      spouseNationality,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="ตั้งค่าข้อมูลงานแต่งงาน"
        subtitle="แก้ไขชื่อคู่บ่าวสาว วันแต่งงาน สถานที่ งบประมาณรวม และจำนวนแขกเป้าหมาย"
        action={
          <button type="button" onClick={onOpenNewWedding} className={BTN_SECONDARY}>
            สร้างงานใหม่ / เข้าร่วมงานอื่น
          </button>
        }
      />

      {saved && <InlineAlert tone="success" message="บันทึกการตั้งค่างานเรียบร้อยแล้ว" />}

      <form onSubmit={handleSubmit} className="bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6 space-y-5 max-w-2xl">
        <div>
          <label htmlFor="set-couple" className={LABEL_CLASS}>ชื่อคู่บ่าวสาว</label>
          <input
            id="set-couple"
            type="text"
            disabled={!canEdit}
            value={coupleNames}
            onChange={(e) => setCoupleNames(e.target.value)}
            required
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-p1" className={LABEL_CLASS}>ชื่อฝ่ายที่ 1 (สำหรับสรุปค่าใช้จ่ายสองฝ่าย)</label>
            <input
              id="set-p1"
              type="text"
              disabled={!canEdit}
              value={party1Name}
              onChange={(e) => setParty1Name(e.target.value)}
              placeholder="เว้นว่างเพื่อดึงจากชื่อคู่บ่าวสาวอัตโนมัติ"
              maxLength={80}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="set-p2" className={LABEL_CLASS}>ชื่อฝ่ายที่ 2 (สำหรับสรุปค่าใช้จ่ายสองฝ่าย)</label>
            <input
              id="set-p2"
              type="text"
              disabled={!canEdit}
              value={party2Name}
              onChange={(e) => setParty2Name(e.target.value)}
              placeholder="เว้นว่างเพื่อดึงจากชื่อคู่บ่าวสาวอัตโนมัติ"
              maxLength={80}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-date" className={LABEL_CLASS}>วันแต่งงาน</label>
            <input
              id="set-date"
              type="date"
              disabled={!canEdit || weddingDateTBD}
              value={weddingDate}
              onChange={(e) => setWeddingDate(e.target.value)}
              className={INPUT_CLASS}
            />
            {!weddingDateTBD && weddingDate && (
              <p className="mt-1 text-xs text-[#5F7A61]">{formatThaiDate(weddingDate, true)}</p>
            )}
            <label className="mt-2 inline-flex items-center gap-2 text-xs text-[#5C534C]">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={weddingDateTBD}
                onChange={(e) => setWeddingDateTBD(e.target.checked)}
                className="accent-[#964B5B]"
              />
              ยังไม่กำหนดวันแต่งงาน
            </label>
          </div>
          <div>
            <label htmlFor="set-venue" className={LABEL_CLASS}>สถานที่จัดงาน</label>
            <input
              id="set-venue"
              type="text"
              disabled={!canEdit}
              value={venueName}
              onChange={(e) => setVenueName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="set-budget" className={LABEL_CLASS}>งบประมาณรวม (บาท)</label>
            <input
              id="set-budget"
              type="number"
              min={0}
              disabled={!canEdit}
              value={totalBudget}
              onChange={(e) => setTotalBudget(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="set-guests" className={LABEL_CLASS}>จำนวนแขกเป้าหมาย (ท่าน)</label>
            <input
              id="set-guests"
              type="number"
              min={0}
              disabled={!canEdit}
              value={estimatedGuests}
              onChange={(e) => setEstimatedGuests(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="set-nat" className={LABEL_CLASS}>สัญชาติของคู่สมรส</label>
          <select
            id="set-nat"
            disabled={!canEdit}
            value={spouseNationality}
            onChange={(e) => setSpouseNationality(e.target.value as SpouseNationality)}
            className={INPUT_CLASS}
          >
            <option value="thai-thai">ไทย – ไทย</option>
            <option value="thai-foreign">ไทย – ต่างชาติ</option>
            <option value="foreign-foreign">ต่างชาติ – ต่างชาติ</option>
          </select>
        </div>

        <div>
          <label htmlFor="set-addr" className={LABEL_CLASS}>ที่อยู่สถานที่</label>
          <input
            id="set-addr"
            type="text"
            disabled={!canEdit}
            value={venueAddress}
            onChange={(e) => setVenueAddress(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        {canEdit && (
          <div className="pt-2 flex justify-end">
            <button type="submit" className={BTN_PRIMARY}>
              <Save className="w-4 h-4" aria-hidden="true" />
              บันทึกการตั้งค่า
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
