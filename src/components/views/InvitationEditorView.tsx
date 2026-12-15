import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Plus,
  QrCode,
  Save,
  Trash2,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  GuestbookWishDoc,
  InvitationTheme,
  PublicInvitationDoc,
  PublicScheduleEntry,
  WeddingDoc,
} from '../../types/wedding';
import { formatThaiDate } from '../../utils/thaiFormat';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  InlineAlert,
  INPUT_CLASS,
  LABEL_CLASS,
  PageHeader,
} from '../ui/CommonUI';

const THEME_OPTIONS: { id: InvitationTheme; label: string; bg: string; accent: string; sub: string }[] = [
  { id: 'rose-cream', label: 'ครีม-กุหลาบ (Rose Cream)', bg: '#FAF7F2', accent: '#964B5B', sub: '#5F7A61' },
  { id: 'sage-linen', label: 'เขียวเสจ-ลินิน (Sage Linen)', bg: '#F4F7F3', accent: '#4A6B53', sub: '#8B6D5C' },
  { id: 'champagne-ivory', label: 'แชมเปญ-งาช้าง (Champagne)', bg: '#FBF9F4', accent: '#8E6F47', sub: '#5F6F65' },
  { id: 'warm-earth', label: 'เอิร์ธโทนอบอุ่น (Warm Earth)', bg: '#F8F4EE', accent: '#7D4F3E', sub: '#6A7058' },
];

export function InvitationEditorView({
  wedding,
  invitation,
  guestbook,
  canEdit,
  onSaveInvitation,
  onDeleteGuestbookWish,
  onOpenPublicPreview,
}: {
  wedding: WeddingDoc;
  invitation: PublicInvitationDoc | null;
  guestbook: GuestbookWishDoc[];
  canEdit: boolean;
  onSaveInvitation: (data: Omit<PublicInvitationDoc, 'weddingId' | 'updatedAt'>) => Promise<void>;
  onDeleteGuestbookWish: (wishId: string) => Promise<void>;
  onOpenPublicPreview: () => void;
}) {
  const [editLang, setEditLang] = useState<'th' | 'en'>('th');

  const [theme, setTheme] = useState<InvitationTheme>(invitation?.theme ?? 'rose-cream');
  const [coupleNames, setCoupleNames] = useState(invitation?.coupleNames ?? wedding.coupleNames);
  const [coupleNamesEn, setCoupleNamesEn] = useState(invitation?.coupleNamesEn ?? '');
  const [saveTheDateHeadline, setSaveTheDateHeadline] = useState(
    invitation?.saveTheDateHeadline ?? 'Save the Date · ขอเรียนเชิญร่วมงานมงคลสมรส'
  );
  const [saveTheDateHeadlineEn, setSaveTheDateHeadlineEn] = useState(
    invitation?.saveTheDateHeadlineEn ?? 'Save the Date · Wedding Invitation'
  );
  const [weddingDate, setWeddingDate] = useState(invitation?.weddingDate ?? wedding.weddingDate);
  const [weddingDateTBD, setWeddingDateTBD] = useState(invitation?.weddingDateTBD ?? wedding.weddingDateTBD);
  const [venueName, setVenueName] = useState(invitation?.venueName ?? wedding.venueName);
  const [venueNameEn, setVenueNameEn] = useState(invitation?.venueNameEn ?? '');
  const [venueAddress, setVenueAddress] = useState(invitation?.venueAddress ?? wedding.venueAddress);
  const [mapUrl, setMapUrl] = useState(invitation?.mapUrl ?? '');
  const [travelInfoTh, setTravelInfoTh] = useState(invitation?.travelInfoTh ?? '');
  const [travelInfoEn, setTravelInfoEn] = useState(invitation?.travelInfoEn ?? '');
  const [storyTh, setStoryTh] = useState(invitation?.storyTh ?? '');
  const [storyEn, setStoryEn] = useState(invitation?.storyEn ?? '');
  const [welcomeMessage, setWelcomeMessage] = useState(
    invitation?.welcomeMessage ?? 'ขอเรียนเชิญทุกท่านร่วมเป็นเกียรติและแสดงความยินดีในวันสำคัญของเรา'
  );
  const [welcomeMessageEn, setWelcomeMessageEn] = useState(
    invitation?.welcomeMessageEn ?? 'With joyful hearts, we invite you to celebrate our wedding day.'
  );
  const [dressCodeTitle, setDressCodeTitle] = useState(invitation?.dressCodeTitle ?? 'โทนสีงานแต่งงาน / Dress Code');
  const [dressCodeNote, setDressCodeNote] = useState(
    invitation?.dressCodeNote ?? 'ครีม ชมพูกุหลาบ เขียวเสจ หรือโทนสุภาพ'
  );
  const [dressCodeNoteEn, setDressCodeNoteEn] = useState(
    invitation?.dressCodeNoteEn ?? 'Cream, dusty rose, sage green, or soft neutral tones'
  );
  const [dressCodeColors, setDressCodeColors] = useState<string[]>(
    invitation?.dressCodeColors ?? ['#F4EFE6', '#D8A7B1', '#8FA992', '#C5B49A']
  );
  const [coverImageUrl, setCoverImageUrl] = useState(invitation?.coverImageUrl ?? '');
  const [galleryUrls, setGalleryUrls] = useState<string[]>(invitation?.galleryUrls ?? []);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [schedule, setSchedule] = useState<PublicScheduleEntry[]>(invitation?.schedule ?? []);
  const [rsvpCeremonyOptions, setRsvpCeremonyOptions] = useState<string[]>(
    invitation?.rsvpCeremonyOptions ?? ['พิธีเช้า', 'งานฉลองมงคลสมรส']
  );
  const [newCeremonyOpt, setNewCeremonyOpt] = useState('');
  const [rsvpCustomQuestions, setRsvpCustomQuestions] = useState<string[]>(
    invitation?.rsvpCustomQuestions ?? []
  );
  const [newCustomQ, setNewCustomQ] = useState('');
  const [rsvpDeadline, setRsvpDeadline] = useState(invitation?.rsvpDeadline ?? '');
  const [rsvpEnabled, setRsvpEnabled] = useState(invitation?.rsvpEnabled ?? true);
  const [guestbookEnabled, setGuestbookEnabled] = useState(invitation?.guestbookEnabled ?? true);
  const [giftQrEnabled, setGiftQrEnabled] = useState(invitation?.giftQrEnabled ?? false);
  const [giftQrImageUrl, setGiftQrImageUrl] = useState(invitation?.giftQrImageUrl ?? '');
  const [giftAccountNote, setGiftAccountNote] = useState(invitation?.giftAccountNote ?? '');
  const [published, setPublished] = useState(invitation?.published ?? false);

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedLine, setCopiedLine] = useState(false);

  useEffect(() => {
    if (!invitation) return;
    setTheme(invitation.theme ?? 'rose-cream');
    setCoupleNames(invitation.coupleNames);
    setCoupleNamesEn(invitation.coupleNamesEn ?? '');
    setSaveTheDateHeadline(invitation.saveTheDateHeadline ?? 'Save the Date · ขอเรียนเชิญร่วมงานมงคลสมรส');
    setSaveTheDateHeadlineEn(invitation.saveTheDateHeadlineEn ?? 'Save the Date · Wedding Invitation');
    setWeddingDate(invitation.weddingDate);
    setWeddingDateTBD(invitation.weddingDateTBD);
    setVenueName(invitation.venueName);
    setVenueNameEn(invitation.venueNameEn ?? '');
    setVenueAddress(invitation.venueAddress);
    setMapUrl(invitation.mapUrl);
    setTravelInfoTh(invitation.travelInfoTh ?? '');
    setTravelInfoEn(invitation.travelInfoEn ?? '');
    setStoryTh(invitation.storyTh ?? '');
    setStoryEn(invitation.storyEn ?? '');
    setWelcomeMessage(invitation.welcomeMessage);
    setWelcomeMessageEn(invitation.welcomeMessageEn ?? '');
    setDressCodeTitle(invitation.dressCodeTitle);
    setDressCodeNote(invitation.dressCodeNote);
    setDressCodeNoteEn(invitation.dressCodeNoteEn ?? '');
    setDressCodeColors(invitation.dressCodeColors);
    setCoverImageUrl(invitation.coverImageUrl);
    setGalleryUrls(invitation.galleryUrls);
    setSchedule(invitation.schedule);
    setRsvpCeremonyOptions(invitation.rsvpCeremonyOptions ?? []);
    setRsvpCustomQuestions(invitation.rsvpCustomQuestions ?? []);
    setRsvpDeadline(invitation.rsvpDeadline);
    setRsvpEnabled(invitation.rsvpEnabled);
    setGuestbookEnabled(invitation.guestbookEnabled ?? true);
    setGiftQrEnabled(invitation.giftQrEnabled ?? false);
    setGiftQrImageUrl(invitation.giftQrImageUrl ?? '');
    setGiftAccountNote(invitation.giftAccountNote ?? '');
    setPublished(invitation.published);
  }, [invitation]);

  const publicUrl = `${window.location.origin}/?invite=${encodeURIComponent(wedding.id)}`;

  const lineShareMessage = `ขอเรียนเชิญร่วมเป็นเกียรติในงานมงคลสมรสของ ${coupleNames}\n📅 ${
    weddingDateTBD ? 'จะแจ้งวันจัดงานให้ทราบอีกครั้ง' : formatThaiDate(weddingDate, true)
  }${venueName ? `\n📍 ${venueName}` : ''}\n\nดูรายละเอียด กำหนดการ แผนที่ และตอบรับการเข้าร่วมงาน (RSVP) ได้ที่ลิงก์นี้:\n${publicUrl}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleCopyLineMessage = async () => {
    try {
      await navigator.clipboard.writeText(lineShareMessage);
      setCopiedLine(true);
      setTimeout(() => setCopiedLine(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadQr = () => {
    const svg = document.getElementById('invitation-qr-svg');
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qr-invitation-${wedding.id}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const buildPayload = (overridePublished?: boolean): Omit<PublicInvitationDoc, 'weddingId' | 'updatedAt'> => ({
    theme,
    coupleNames,
    coupleNamesEn,
    saveTheDateHeadline,
    saveTheDateHeadlineEn,
    weddingDate,
    weddingDateTBD,
    venueName,
    venueNameEn,
    venueAddress,
    mapUrl,
    travelInfoTh,
    travelInfoEn,
    storyTh,
    storyEn,
    welcomeMessage,
    welcomeMessageEn,
    dressCodeTitle,
    dressCodeNote,
    dressCodeNoteEn,
    dressCodeColors,
    coverImageUrl,
    galleryUrls,
    schedule,
    rsvpCeremonyOptions,
    rsvpCustomQuestions,
    rsvpDeadline,
    rsvpEnabled,
    guestbookEnabled,
    giftQrEnabled,
    giftQrImageUrl,
    giftAccountNote,
    published: overridePublished !== undefined ? overridePublished : published,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await onSaveInvitation(buildPayload());
      setSavedMsg('บันทึกและอัปเดตหน้าการ์ดเชิญออนไลน์เรียบร้อยแล้ว');
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewClick = async () => {
    if (canEdit) {
      await onSaveInvitation(buildPayload());
    }
    onOpenPublicPreview();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="เว็บการ์ดเชิญออนไลน์และ RSVP"
        subtitle="รองรับ 2 ภาษา (TH/EN), เลือกธีมสี, สมุดอวยพร, QR ใส่ซอง (เปิด/ปิดได้), พรีวิวก่อนเผยแพร่ และ RSVP แบบรายครอบครัวไม่ต้องล็อกอิน"
        action={
          <button type="button" onClick={handlePreviewClick} className={BTN_PRIMARY}>
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            {published ? 'ดูหน้าการ์ดเชิญสาธารณะ' : 'พรีวิวก่อนเผยแพร่'}
          </button>
        }
      />

      {savedMsg && <InlineAlert tone="success" message={savedMsg} onDismiss={() => setSavedMsg(null)} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Share Link, LINE Template & QR Code Card */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5 text-center space-y-4">
            <div className="flex items-center justify-center gap-2 text-sm font-medium text-[#2C2623]">
              <QrCode className="w-4 h-4 text-[#964B5B]" aria-hidden="true" />
              <span>QR Code และแชร์การ์ดเชิญ</span>
            </div>
            <div className="inline-block p-4 bg-[#FAF7F2] border border-[#E6DDD1] rounded-2xl">
              <QRCodeSVG
                id="invitation-qr-svg"
                value={publicUrl}
                size={172}
                bgColor="#FAF7F2"
                fgColor="#2C2623"
                level="M"
              />
            </div>
            <p className="text-xs text-[#6B6058] break-all bg-[#FAF7F2] p-2.5 rounded-xl border border-[#EFE9DF]">
              {publicUrl}
            </p>
            <div className="flex flex-col gap-2">
              <button type="button" onClick={handleCopyLink} className={`${BTN_PRIMARY} w-full`}>
                {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedLink ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกลิงก์การ์ดเชิญ'}
              </button>
              <button type="button" onClick={handleCopyLineMessage} className={`${BTN_SECONDARY} w-full`}>
                {copiedLine ? <Check className="w-4 h-4 text-[#5F7A61]" /> : <MessageCircle className="w-4 h-4 text-[#5F7A61]" />}
                {copiedLine ? 'คัดลอกข้อความ LINE แล้ว' : 'คัดลอกข้อความชวนส่งทาง LINE'}
              </button>
              <button type="button" onClick={handleDownloadQr} className={`${BTN_SECONDARY} w-full`}>
                ดาวน์โหลด QR Code (SVG)
              </button>
            </div>
            <div className="pt-2 border-t border-[#EFE9DF] text-xs">
              <p className={published ? 'text-[#5F7A61] font-medium' : 'text-[#B45309] font-medium'}>
                สถานะ: {published ? 'เผยแพร่สาธารณะแล้ว' : 'ฉบับร่าง (ยังไม่เผยแพร่)'}
              </p>
              <p className="text-[#8C7F75] mt-1">
                แขกสามารถเปิดดูและตอบ RSVP ได้โดยไม่ต้องล็อกอิน และจะไม่เห็นข้อมูลแขก งบ หรือเงินซอง
              </p>
            </div>
          </div>

          {/* Guestbook Moderation Box */}
          <div className="bg-white border border-[#E6DDD1] rounded-2xl p-5 space-y-3">
            <h2 className="font-serif text-base font-semibold text-[#2C2623]">
              คำอวยพรในสมุดอวยพร ({guestbook.length})
            </h2>
            {guestbook.length === 0 ? (
              <p className="text-xs text-[#8C7F75]">ยังไม่มีคำอวยพรจากแขกบนหน้าการ์ดเชิญ</p>
            ) : (
              <ul className="divide-y divide-[#EFE9DF] max-h-64 overflow-y-auto">
                {guestbook.map((w) => (
                  <li key={w.id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                    <div>
                      <p className="font-medium text-[#2C2623]">{w.authorName}</p>
                      <p className="text-[#6B6058] mt-0.5">{w.message}</p>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onDeleteGuestbookWish(w.id)}
                        aria-label={`ลบคำอวยพรจาก ${w.authorName}`}
                        className="p-1 text-[#991B1B] hover:bg-[#FEF2F2] rounded-lg shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Editor Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-8 bg-white border border-[#E6DDD1] rounded-2xl p-5 sm:p-6 space-y-6">
          {/* Publish & Feature Toggles */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pb-4 border-b border-[#EFE9DF]">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-[#2C2623] cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="w-4 h-4 accent-[#5F7A61]"
              />
              เผยแพร่หน้าการ์ดเชิญสาธารณะ
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-medium text-[#2C2623] cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={rsvpEnabled}
                onChange={(e) => setRsvpEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#964B5B]"
              />
              เปิดรับ RSVP ออนไลน์
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-medium text-[#2C2623] cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={guestbookEnabled}
                onChange={(e) => setGuestbookEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#964B5B]"
              />
              เปิดสมุดอวยพรสาธารณะ
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-medium text-[#2C2623] cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={giftQrEnabled}
                onChange={(e) => setGiftQrEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#964B5B]"
              />
              แสดง QR ใส่ซองออนไลน์
            </label>
          </div>

          {/* Theme Color Picker */}
          <div className="space-y-2.5">
            <p className={LABEL_CLASS}>เลือกธีมสีหน้าการ์ดเชิญ</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {THEME_OPTIONS.map((t) => {
                const selected = theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => setTheme(t.id)}
                    aria-pressed={selected}
                    className={`flex items-center justify-between p-3 rounded-xl border text-left transition-colors ${
                      selected ? 'border-[#964B5B] bg-[#FDF6F7]' : 'border-[#E6DDD1] bg-white hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <span className="text-xs font-medium text-[#2C2623]">{t.label}</span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: t.bg }} />
                      <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: t.accent }} />
                      <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: t.sub }} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bilingual Content Switcher */}
          <div className="pt-4 border-t border-[#EFE9DF] space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-serif text-base font-semibold text-[#2C2623]">เนื้อหาการ์ดเชิญ (2 ภาษา TH / EN)</h2>
              <div className="inline-flex p-1 bg-[#F3EDE3] rounded-xl">
                <button
                  type="button"
                  onClick={() => setEditLang('th')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                    editLang === 'th' ? 'bg-white text-[#2C2623] shadow-xs' : 'text-[#6B6058]'
                  }`}
                >
                  ภาษาไทย
                </button>
                <button
                  type="button"
                  onClick={() => setEditLang('en')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                    editLang === 'en' ? 'bg-white text-[#2C2623] shadow-xs' : 'text-[#6B6058]'
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            {editLang === 'th' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="inv-headline-th" className={LABEL_CLASS}>หัวข้อ Save the Date (ไทย)</label>
                  <input
                    id="inv-headline-th"
                    type="text"
                    disabled={!canEdit}
                    value={saveTheDateHeadline}
                    onChange={(e) => setSaveTheDateHeadline(e.target.value)}
                    maxLength={160}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="inv-couple" className={LABEL_CLASS}>ชื่อคู่บ่าวสาวบนการ์ด (ไทย)</label>
                  <input
                    id="inv-couple"
                    type="text"
                    disabled={!canEdit}
                    value={coupleNames}
                    onChange={(e) => setCoupleNames(e.target.value)}
                    maxLength={160}
                    className={INPUT_CLASS}
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="inv-welcome" className={LABEL_CLASS}>ข้อความเรียนเชิญ (ไทย)</label>
                  <textarea
                    id="inv-welcome"
                    rows={2}
                    disabled={!canEdit}
                    value={welcomeMessage}
                    onChange={(e) => setWelcomeMessage(e.target.value)}
                    maxLength={1500}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="inv-story-th" className={LABEL_CLASS}>เรื่องราวของเรา (Our Story - ไทย)</label>
                  <textarea
                    id="inv-story-th"
                    rows={3}
                    disabled={!canEdit}
                    value={storyTh}
                    onChange={(e) => setStoryTh(e.target.value)}
                    placeholder="เล่าจุดเริ่มต้นหรือความทรงจำดี ๆ ของคู่บ่าวสาว (ไม่บังคับ)"
                    maxLength={2000}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="inv-venue" className={LABEL_CLASS}>ชื่อสถานที่ (ไทย)</label>
                  <input
                    id="inv-venue"
                    type="text"
                    disabled={!canEdit}
                    value={venueName}
                    onChange={(e) => setVenueName(e.target.value)}
                    maxLength={200}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="inv-map" className={LABEL_CLASS}>ลิงก์แผนที่ Google Maps</label>
                  <input
                    id="inv-map"
                    type="url"
                    disabled={!canEdit}
                    value={mapUrl}
                    onChange={(e) => setMapUrl(e.target.value)}
                    placeholder="https://maps.google.com/..."
                    maxLength={600}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="inv-addr" className={LABEL_CLASS}>ที่อยู่สถานที่</label>
                  <input
                    id="inv-addr"
                    type="text"
                    disabled={!canEdit}
                    value={venueAddress}
                    onChange={(e) => setVenueAddress(e.target.value)}
                    maxLength={400}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="inv-travel-th" className={LABEL_CLASS}>ข้อมูลการเดินทาง ที่จอดรถ และที่พักแนะนำ (ไทย)</label>
                  <textarea
                    id="inv-travel-th"
                    rows={2}
                    disabled={!canEdit}
                    value={travelInfoTh}
                    onChange={(e) => setTravelInfoTh(e.target.value)}
                    placeholder="เช่น รถไฟฟ้าสถานีใกล้เคียง อาคารจอดรถ หรือโรงแรมสำหรับแขกต่างจังหวัด"
                    maxLength={1500}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label htmlFor="inv-headline-en" className={LABEL_CLASS}>Save the Date Headline (EN)</label>
                  <input
                    id="inv-headline-en"
                    type="text"
                    disabled={!canEdit}
                    value={saveTheDateHeadlineEn}
                    onChange={(e) => setSaveTheDateHeadlineEn(e.target.value)}
                    maxLength={160}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="inv-couple-en" className={LABEL_CLASS}>Couple Names (EN)</label>
                  <input
                    id="inv-couple-en"
                    type="text"
                    disabled={!canEdit}
                    value={coupleNamesEn}
                    onChange={(e) => setCoupleNamesEn(e.target.value)}
                    placeholder="Optional English names"
                    maxLength={160}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="inv-welcome-en" className={LABEL_CLASS}>Welcome Message (EN)</label>
                  <textarea
                    id="inv-welcome-en"
                    rows={2}
                    disabled={!canEdit}
                    value={welcomeMessageEn}
                    onChange={(e) => setWelcomeMessageEn(e.target.value)}
                    maxLength={1500}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="inv-story-en" className={LABEL_CLASS}>Our Story (EN)</label>
                  <textarea
                    id="inv-story-en"
                    rows={3}
                    disabled={!canEdit}
                    value={storyEn}
                    onChange={(e) => setStoryEn(e.target.value)}
                    maxLength={2000}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="inv-venue-en" className={LABEL_CLASS}>Venue Name (EN)</label>
                  <input
                    id="inv-venue-en"
                    type="text"
                    disabled={!canEdit}
                    value={venueNameEn}
                    onChange={(e) => setVenueNameEn(e.target.value)}
                    maxLength={200}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="inv-travel-en" className={LABEL_CLASS}>Accommodation & Travel Guide (EN)</label>
                  <textarea
                    id="inv-travel-en"
                    rows={2}
                    disabled={!canEdit}
                    value={travelInfoEn}
                    onChange={(e) => setTravelInfoEn(e.target.value)}
                    maxLength={1500}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label htmlFor="inv-date" className={LABEL_CLASS}>วันจัดงาน</label>
                <input
                  id="inv-date"
                  type="date"
                  disabled={!canEdit || weddingDateTBD}
                  value={weddingDate}
                  onChange={(e) => setWeddingDate(e.target.value)}
                  className={INPUT_CLASS}
                />
                <label className="mt-2 inline-flex items-center gap-2 text-xs text-[#6B6058]">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={weddingDateTBD}
                    onChange={(e) => setWeddingDateTBD(e.target.checked)}
                    className="accent-[#964B5B]"
                  />
                  ยังไม่กำหนดวัน
                </label>
              </div>
              <div>
                <label htmlFor="inv-deadline" className={LABEL_CLASS}>วันปิดรับ RSVP (ไม่บังคับ)</label>
                <input
                  id="inv-deadline"
                  type="date"
                  disabled={!canEdit}
                  value={rsvpDeadline}
                  onChange={(e) => setRsvpDeadline(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          {/* Dress Code */}
          <div className="pt-4 border-t border-[#EFE9DF] space-y-3">
            <h2 className="font-serif text-base font-semibold text-[#2C2623]">Dress Code และโทนสี</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="inv-dc-note" className={LABEL_CLASS}>คำอธิบายการแต่งกาย (ไทย)</label>
                <input
                  id="inv-dc-note"
                  type="text"
                  disabled={!canEdit}
                  value={dressCodeNote}
                  onChange={(e) => setDressCodeNote(e.target.value)}
                  maxLength={400}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="inv-dc-note-en" className={LABEL_CLASS}>Dress Code Note (EN)</label>
                <input
                  id="inv-dc-note-en"
                  type="text"
                  disabled={!canEdit}
                  value={dressCodeNoteEn}
                  onChange={(e) => setDressCodeNoteEn(e.target.value)}
                  maxLength={400}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {dressCodeColors.map((hex, idx) => (
                <div key={idx} className="flex items-center gap-1.5 bg-[#FAF7F2] px-2.5 py-1.5 rounded-xl border border-[#E6DDD1]">
                  <input
                    type="color"
                    disabled={!canEdit}
                    value={hex}
                    aria-label={`โทนสีที่ ${idx + 1}`}
                    onChange={(e) =>
                      setDressCodeColors((prev) => prev.map((c, i) => (i === idx ? e.target.value : c)))
                    }
                    className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                  />
                  {canEdit && dressCodeColors.length > 1 && (
                    <button
                      type="button"
                      aria-label={`ลบโทนสีที่ ${idx + 1}`}
                      onClick={() => setDressCodeColors((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-[#8C7F75] hover:text-[#991B1B]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {canEdit && dressCodeColors.length < 6 && (
                <button
                  type="button"
                  onClick={() => setDressCodeColors((prev) => [...prev, '#C9A9A6'])}
                  className="text-xs font-medium text-[#964B5B] hover:underline px-2 py-1"
                >
                  + เพิ่มสี
                </button>
              )}
            </div>
          </div>

          {/* Schedule on Invitation */}
          <div className="pt-4 border-t border-[#EFE9DF] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-semibold text-[#2C2623]">กำหนดการบนการ์ดเชิญ</h2>
              {canEdit && schedule.length < 20 && (
                <button
                  type="button"
                  onClick={() =>
                    setSchedule((prev) => [...prev, { time: '18:00 น.', title: '', titleEn: '', note: '' }])
                  }
                  className="text-xs font-medium text-[#964B5B] hover:underline inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> เพิ่มช่วงเวลา
                </button>
              )}
            </div>
            <div className="space-y-2.5">
              {schedule.map((entry, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={entry.time}
                    onChange={(e) =>
                      setSchedule((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, time: e.target.value.slice(0, 30) } : x))
                      )
                    }
                    placeholder="08:09 น."
                    aria-label={`เวลากำหนดการแถวที่ ${idx + 1}`}
                    className={`${INPUT_CLASS} col-span-3`}
                  />
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={entry.title}
                    onChange={(e) =>
                      setSchedule((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, title: e.target.value.slice(0, 120) } : x))
                      )
                    }
                    placeholder="ชื่อพิธี (ไทย)"
                    aria-label={`ชื่อกำหนดการภาษาไทยแถวที่ ${idx + 1}`}
                    className={`${INPUT_CLASS} col-span-4`}
                  />
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={entry.titleEn ?? ''}
                    onChange={(e) =>
                      setSchedule((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, titleEn: e.target.value.slice(0, 120) } : x))
                      )
                    }
                    placeholder="Title (EN)"
                    aria-label={`ชื่อกำหนดการภาษาอังกฤษแถวที่ ${idx + 1}`}
                    className={`${INPUT_CLASS} col-span-4`}
                  />
                  {canEdit && (
                    <button
                      type="button"
                      aria-label={`ลบกำหนดการแถวที่ ${idx + 1}`}
                      onClick={() => setSchedule((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 flex justify-center text-[#991B1B]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* RSVP Ceremony Choices & Custom Questions */}
          <div className="pt-4 border-t border-[#EFE9DF] space-y-4">
            <h2 className="font-serif text-base font-semibold text-[#2C2623]">ตั้งค่าฟอร์ม RSVP</h2>
            <div>
              <p className={LABEL_CLASS}>ตัวเลือกพิธีที่ให้แขกติ๊กเข้าร่วมแยกแต่ละพิธี</p>
              <div className="flex flex-wrap gap-2 mb-2">
                {rsvpCeremonyOptions.map((opt, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 text-xs bg-[#FAF7F2] border border-[#E6DDD1] px-3 py-1.5 rounded-lg"
                  >
                    {opt}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => setRsvpCeremonyOptions((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`ลบตัวเลือกพิธี ${opt}`}
                        className="text-[#991B1B]"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
              {canEdit && rsvpCeremonyOptions.length < 12 && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCeremonyOpt}
                    onChange={(e) => setNewCeremonyOpt(e.target.value)}
                    placeholder="เช่น พิธีเช้า / งานเลี้ยงกลางวัน / งานฉลองเย็น"
                    className={INPUT_CLASS}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCeremonyOpt.trim()) return;
                      setRsvpCeremonyOptions((prev) => [...prev, newCeremonyOpt.trim().slice(0, 80)]);
                      setNewCeremonyOpt('');
                    }}
                    className={BTN_SECONDARY}
                  >
                    เพิ่มพิธี
                  </button>
                </div>
              )}
            </div>

            <div>
              <p className={LABEL_CLASS}>คำถามเพิ่มเติมในฟอร์ม RSVP (สูงสุด 6 ข้อ)</p>
              <div className="space-y-2 mb-2">
                {rsvpCustomQuestions.map((q, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 text-xs bg-[#FAF7F2] px-3 py-2 rounded-xl border border-[#E6DDD1]">
                    <span>{idx + 1}. {q}</span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => setRsvpCustomQuestions((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-[#991B1B]"
                      >
                        ลบ
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {canEdit && rsvpCustomQuestions.length < 6 && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCustomQ}
                    onChange={(e) => setNewCustomQ(e.target.value)}
                    placeholder="เช่น ต้องการรถรับ-ส่งหรือไม่ / เพลงที่อยากขอในงาน"
                    className={INPUT_CLASS}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCustomQ.trim()) return;
                      setRsvpCustomQuestions((prev) => [...prev, newCustomQ.trim().slice(0, 160)]);
                      setNewCustomQ('');
                    }}
                    className={BTN_SECONDARY}
                  >
                    เพิ่มคำถาม
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Gift QR Section (Optional, toggleable) */}
          {giftQrEnabled && (
            <div className="pt-4 border-t border-[#EFE9DF] space-y-3">
              <h2 className="font-serif text-base font-semibold text-[#2C2623]">QR ใส่ซองออนไลน์ (แสดงบนการ์ดเมื่อเปิดใช้งาน)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="inv-gift-qr" className={LABEL_CLASS}>ลิงก์รูปภาพ QR พร้อมเพย์ / ธนาคาร</label>
                  <input
                    id="inv-gift-qr"
                    type="url"
                    disabled={!canEdit}
                    value={giftQrImageUrl}
                    onChange={(e) => setGiftQrImageUrl(e.target.value)}
                    placeholder="https://..."
                    maxLength={600}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="inv-gift-note" className={LABEL_CLASS}>ชื่อบัญชี / ข้อความประกอบ</label>
                  <input
                    id="inv-gift-note"
                    type="text"
                    disabled={!canEdit}
                    value={giftAccountNote}
                    onChange={(e) => setGiftAccountNote(e.target.value)}
                    placeholder="เช่น ชื่อบัญชีคู่บ่าวสาว (ไม่บังคับ)"
                    maxLength={300}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Cover & Gallery URLs */}
          <div className="pt-4 border-t border-[#EFE9DF] space-y-3">
            <h2 className="font-serif text-base font-semibold text-[#2C2623]">ภาพหน้าปกและแกลเลอรี (URL รูปภาพ)</h2>
            <div>
              <label htmlFor="inv-cover" className={LABEL_CLASS}>ลิงก์ภาพหน้าปกการ์ด (เว้นว่างเพื่อใช้ภาพพฤกษศาสตร์มาตรฐาน)</label>
              <input
                id="inv-cover"
                type="url"
                disabled={!canEdit}
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
                placeholder="https://..."
                maxLength={600}
                className={INPUT_CLASS}
              />
            </div>

            {galleryUrls.length > 0 && (
              <ul className="space-y-2">
                {galleryUrls.map((url, idx) => (
                  <li key={idx} className="flex items-center justify-between gap-2 text-xs bg-[#FAF7F2] px-3 py-2 rounded-xl border border-[#E6DDD1]">
                    <span className="truncate text-[#5C534C]">{url}</span>
                    {canEdit && (
                      <button
                        type="button"
                        aria-label={`ลบรูปแกลเลอรีที่ ${idx + 1}`}
                        onClick={() => setGalleryUrls((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-[#991B1B] shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {canEdit && galleryUrls.length < 12 && (
              <div className="flex gap-2">
                <input
                  type="url"
                  value={newGalleryUrl}
                  onChange={(e) => setNewGalleryUrl(e.target.value)}
                  placeholder="วางลิงก์รูปพรีเวดดิ้ง (https://...)"
                  aria-label="ลิงก์รูปภาพแกลเลอรีใหม่"
                  className={INPUT_CLASS}
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = newGalleryUrl.trim();
                    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) return;
                    setGalleryUrls((prev) => [...prev, trimmed.slice(0, 600)]);
                    setNewGalleryUrl('');
                  }}
                  className={BTN_SECONDARY}
                >
                  เพิ่มรูป
                </button>
              </div>
            )}
          </div>

          {canEdit && (
            <div className="pt-3 border-t border-[#EFE9DF] flex flex-wrap items-center justify-end gap-2.5">
              <button type="button" onClick={handlePreviewClick} className={BTN_SECONDARY}>
                พรีวิวก่อนเผยแพร่
              </button>
              <button type="submit" disabled={saving} className={BTN_PRIMARY}>
                <Save className="w-4 h-4" aria-hidden="true" />
                {saving ? 'กำลังบันทึก...' : 'บันทึกการ์ดเชิญออนไลน์'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
