import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  Globe,
  Heart,
  MapPin,
  MessageSquareHeart,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { GuestbookWishDoc, InvitationTheme, PublicInvitationDoc } from '../../types/wedding';
import { SubmitRsvpInput } from '../../lib/weddingService';
import {
  daysUntilDate,
  formatEnglishDate,
  formatThaiDate,
  formatThaiDateWithWeekday,
} from '../../utils/thaiFormat';
import {
  BTN_SECONDARY,
  ImageWithFallback,
  InlineAlert,
  INPUT_CLASS,
  LABEL_CLASS,
} from '../ui/CommonUI';

const DEFAULT_WREATH = '/src/assets/images/wedding_invitation_wreath_1797308236746.jpg';

const THEME_STYLES: Record<
  InvitationTheme,
  { pageBg: string; accent: string; accentHover: string; secondary: string; softBg: string }
> = {
  'rose-cream': {
    pageBg: 'bg-[#FAF7F2]',
    accent: 'text-[#964B5B]',
    accentHover: 'bg-[#964B5B] hover:bg-[#7F3D4B]',
    secondary: 'text-[#5F7A61]',
    softBg: 'bg-[#FDF6F7]',
  },
  'sage-linen': {
    pageBg: 'bg-[#F4F7F3]',
    accent: 'text-[#4A6B53]',
    accentHover: 'bg-[#4A6B53] hover:bg-[#3A5642]',
    secondary: 'text-[#8B6D5C]',
    softBg: 'bg-[#EEF3EE]',
  },
  'champagne-ivory': {
    pageBg: 'bg-[#FBF9F4]',
    accent: 'text-[#8E6F47]',
    accentHover: 'bg-[#8E6F47] hover:bg-[#755A38]',
    secondary: 'text-[#5F6F65]',
    softBg: 'bg-[#F7F2E8]',
  },
  'warm-earth': {
    pageBg: 'bg-[#F8F4EE]',
    accent: 'text-[#7D4F3E]',
    accentHover: 'bg-[#7D4F3E] hover:bg-[#663F30]',
    secondary: 'text-[#6A7058]',
    softBg: 'bg-[#F4ECE4]',
  },
};

interface SavedRsvpRecord {
  rsvpId: string;
  editToken: string;
  data: SubmitRsvpInput;
}

export function PublicInvitationPage({
  invitation,
  guestbook,
  loading,
  error,
  isPreview = false,
  onSubmitRsvp,
  onUpdateRsvp,
  onPostGuestbookWish,
  onBackToApp,
}: {
  invitation: PublicInvitationDoc | null;
  guestbook: GuestbookWishDoc[];
  loading: boolean;
  error: string | null;
  isPreview?: boolean;
  onSubmitRsvp: (weddingId: string, input: SubmitRsvpInput) => Promise<{ rsvpId: string; editToken: string }>;
  onUpdateRsvp: (
    weddingId: string,
    rsvpId: string,
    editToken: string,
    input: SubmitRsvpInput
  ) => Promise<{ editToken: string }>;
  onPostGuestbookWish: (weddingId: string, authorName: string, message: string) => Promise<void>;
  onBackToApp?: () => void;
}) {
  const [lang, setLang] = useState<'th' | 'en'>('th');
  const [familyParam, setFamilyParam] = useState('');

  // RSVP State
  const [familyName, setFamilyName] = useState('');
  const [guestName, setGuestName] = useState('');
  const [familyMembersText, setFamilyMembersText] = useState('');
  const [phone, setPhone] = useState('');
  const [attendance, setAttendance] = useState<'attending' | 'declined'>('attending');
  const [companions, setCompanions] = useState('0');
  const [childrenCount, setChildrenCount] = useState('0');
  const [attendingCeremonies, setAttendingCeremonies] = useState<string[]>([]);
  const [dietaryRestrictions, setDietaryRestrictions] = useState('');
  const [customAnswers, setCustomAnswers] = useState<string[]>([]);
  const [message, setMessage] = useState('');

  const [savedRecord, setSavedRecord] = useState<SavedRsvpRecord | null>(null);
  const [editingMode, setEditingMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [copiedEditLink, setCopiedEditLink] = useState(false);

  // Guestbook State
  const [wishAuthor, setWishAuthor] = useState('');
  const [wishMsg, setWishMsg] = useState('');
  const [wishSubmitting, setWishSubmitting] = useState(false);
  const [wishSuccess, setWishSuccess] = useState<string | null>(null);

  const storageKey = invitation ? `wanwiwah_rsvp_${invitation.weddingId}` : '';

  useEffect(() => {
    if (!invitation || !storageKey) return;
    const params = new URLSearchParams(window.location.search);
    const urlFamily = params.get('family') || '';
    const urlRsvpId = params.get('rsvpEdit');
    const urlToken = params.get('token');

    if (urlFamily) {
      setFamilyParam(urlFamily);
      setFamilyName(urlFamily);
    }

    const customQCount = invitation.rsvpCustomQuestions?.length ?? 0;
    setCustomAnswers(Array.from({ length: customQCount }, () => ''));

    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedRsvpRecord;
        if (parsed.rsvpId && parsed.editToken) {
          setSavedRecord(parsed);
          setFamilyName(parsed.data.familyName || urlFamily);
          setGuestName(parsed.data.guestName);
          setFamilyMembersText(parsed.data.familyMembersText || '');
          setPhone(parsed.data.phone);
          setAttendance(parsed.data.attendance);
          setCompanions(String(parsed.data.companions));
          setChildrenCount(String(parsed.data.childrenCount || 0));
          setAttendingCeremonies(parsed.data.attendingCeremonies || []);
          setDietaryRestrictions(parsed.data.dietaryRestrictions);
          setCustomAnswers(parsed.data.customAnswers || Array.from({ length: customQCount }, () => ''));
          setMessage(parsed.data.message);
          return;
        }
      }
    } catch {
      // ignore
    }

    if (urlRsvpId && urlToken) {
      setSavedRecord({
        rsvpId: urlRsvpId,
        editToken: urlToken,
        data: {
          familyKey: urlFamily,
          familyName: urlFamily,
          guestName: '',
          familyMembersText: '',
          phone: '',
          attendance: 'attending',
          companions: 0,
          childrenCount: 0,
          attendingCeremonies: [],
          dietaryRestrictions: '',
          customAnswers: Array.from({ length: customQCount }, () => ''),
          message: '',
        },
      });
      setEditingMode(true);
    }
  }, [invitation, storageKey]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6">
        <p className="font-serif text-lg text-[#6B6058]">กำลังเปิดการ์ดเชิญ...</p>
      </div>
    );
  }

  if (error || !invitation || (!invitation.published && !isPreview)) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E6DDD1] rounded-3xl p-8 text-center">
          <h1 className="font-serif text-xl font-semibold text-[#2C2623]">ไม่พบการ์ดเชิญนี้</h1>
          <p className="mt-2 text-sm text-[#6B6058]">
            {error || 'ลิงก์การ์ดเชิญอาจไม่ถูกต้อง หรือคู่บ่าวสาวยังไม่ได้เปิดเผยแพร่หน้าการ์ดเชิญ'}
          </p>
          {onBackToApp && (
            <button type="button" onClick={onBackToApp} className={`${BTN_SECONDARY} mt-6`}>
              <ArrowLeft className="w-4 h-4" /> กลับสู่ระบบวางแผนงาน
            </button>
          )}
        </div>
      </div>
    );
  }

  const themeStyle = THEME_STYLES[invitation.theme] ?? THEME_STYLES['rose-cream'];
  const primaryBtn = `inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-medium transition-colors min-h-[44px] disabled:opacity-50 ${themeStyle.accentHover}`;

  const isEn = lang === 'en';
  const displayHeadline = isEn
    ? invitation.saveTheDateHeadlineEn || invitation.saveTheDateHeadline || 'Save the Date'
    : invitation.saveTheDateHeadline || 'Save the Date · ขอเรียนเชิญร่วมงานมงคลสมรส';
  const displayCouple = isEn ? invitation.coupleNamesEn || invitation.coupleNames : invitation.coupleNames;
  const displayWelcome = isEn ? invitation.welcomeMessageEn || invitation.welcomeMessage : invitation.welcomeMessage;
  const displayStory = isEn ? invitation.storyEn || invitation.storyTh : invitation.storyTh;
  const displayVenue = isEn ? invitation.venueNameEn || invitation.venueName : invitation.venueName;
  const displayTravel = isEn ? invitation.travelInfoEn || invitation.travelInfoTh : invitation.travelInfoTh;
  const displayDressNote = isEn ? invitation.dressCodeNoteEn || invitation.dressCodeNote : invitation.dressCodeNote;

  const daysLeft = invitation.weddingDateTBD ? null : daysUntilDate(invitation.weddingDate);
  const deadlineDays = invitation.rsvpDeadline ? daysUntilDate(invitation.rsvpDeadline) : null;
  const isRsvpClosed = deadlineDays !== null && deadlineDays < 0;

  const handleRsvpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    if (!guestName.trim()) {
      setFormError(isEn ? 'Please enter your full name.' : 'กรุณากรอกชื่อ-นามสกุลของคุณ');
      return;
    }

    const payload: SubmitRsvpInput = {
      familyKey: familyParam || familyName.trim(),
      familyName: familyName.trim(),
      guestName: guestName.trim(),
      familyMembersText: familyMembersText.trim(),
      phone: phone.trim(),
      attendance,
      companions: attendance === 'attending' ? Math.max(0, Math.min(20, Number(companions) || 0)) : 0,
      childrenCount: attendance === 'attending' ? Math.max(0, Math.min(15, Number(childrenCount) || 0)) : 0,
      attendingCeremonies: attendance === 'attending' ? attendingCeremonies : [],
      dietaryRestrictions: dietaryRestrictions.trim(),
      customAnswers: customAnswers.map((a) => a.trim()),
      message: message.trim(),
    };

    setSubmitting(true);
    try {
      if (savedRecord) {
        const res = await onUpdateRsvp(invitation.weddingId, savedRecord.rsvpId, savedRecord.editToken, payload);
        const updated: SavedRsvpRecord = {
          ...savedRecord,
          editToken: res.editToken,
          data: payload,
        };
        setSavedRecord(updated);
        try {
          localStorage.setItem(storageKey, JSON.stringify(updated));
        } catch {
          // ignore
        }
        setEditingMode(false);
        setFormSuccess(isEn ? 'Your RSVP has been updated.' : 'อัปเดตคำตอบ RSVP ของคุณเรียบร้อยแล้ว');
      } else {
        const res = await onSubmitRsvp(invitation.weddingId, payload);
        const created: SavedRsvpRecord = {
          rsvpId: res.rsvpId,
          editToken: res.editToken,
          data: payload,
        };
        setSavedRecord(created);
        try {
          localStorage.setItem(storageKey, JSON.stringify(created));
        } catch {
          // ignore
        }
        setEditingMode(false);
        setFormSuccess(
          isEn
            ? 'Thank you! Your RSVP has been recorded.'
            : 'ส่งคำตอบ RSVP เรียบร้อยแล้ว ขอบคุณที่ร่วมแสดงความยินดี'
        );
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : isEn
          ? 'Unable to save RSVP right now. Please try again.'
          : 'ไม่สามารถบันทึกคำตอบ RSVP ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleWishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wishAuthor.trim() || !wishMsg.trim()) return;
    setWishSubmitting(true);
    setWishSuccess(null);
    try {
      await onPostGuestbookWish(invitation.weddingId, wishAuthor.trim(), wishMsg.trim());
      setWishAuthor('');
      setWishMsg('');
      setWishSuccess(isEn ? 'Thank you for your warm wishes!' : 'ส่งคำอวยพรขึ้นสมุดอวยพรเรียบร้อยแล้ว');
    } finally {
      setWishSubmitting(false);
    }
  };

  const editLink = savedRecord
    ? `${window.location.origin}/?invite=${encodeURIComponent(invitation.weddingId)}&rsvpEdit=${encodeURIComponent(
        savedRecord.rsvpId
      )}&token=${encodeURIComponent(savedRecord.editToken)}`
    : '';

  return (
    <div className={`min-h-screen ${themeStyle.pageBg} text-[#2C2623] pb-28 sm:pb-16`}>
      {/* Top bar: Preview banner / Language switcher */}
      <div className="bg-white/90 backdrop-blur-sm border-b border-[#E6DDD1] sticky top-0 z-20">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          {onBackToApp ? (
            <button
              type="button"
              onClick={onBackToApp}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5C534C] hover:text-[#2C2623] min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" />
              {isPreview ? 'กลับหน้าแก้ไขการ์ด' : 'กลับหน้าหลัก'}
            </button>
          ) : (
            <span className="font-serif text-sm font-semibold text-[#2C2623] truncate">{displayCouple}</span>
          )}

          <div className="flex items-center gap-2">
            {isPreview && !invitation.published && (
              <span className="text-xs font-medium text-[#B45309] hidden sm:inline">
                โหมดพรีวิว (ยังไม่เผยแพร่)
              </span>
            )}
            <button
              type="button"
              onClick={() => setLang(isEn ? 'th' : 'en')}
              aria-label="สลับภาษาไทยและอังกฤษ"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DDD3C5] bg-white text-xs font-medium text-[#2C2623] hover:bg-[#FAF7F2] min-h-[36px]"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              {isEn ? 'ภาษาไทย' : 'EN'}
            </button>
          </div>
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        {/* Family-specific greeting if opened via family link */}
        {familyParam && (
          <div className={`rounded-2xl border border-[#E6DDD1] ${themeStyle.softBg} px-5 py-3.5 text-center`}>
            <p className={`text-sm font-medium ${themeStyle.accent}`}>
              {isEn ? `Specially invited: ${familyParam}` : `ขอเรียนเชิญเป็นพิเศษ: ${familyParam}`}
            </p>
          </div>
        )}

        {/* Save the Date Hero Card + Countdown */}
        <article className="bg-white border border-[#E6DDD1] rounded-3xl overflow-hidden text-center">
          <div className="h-56 sm:h-72 overflow-hidden bg-[#FAF7F2]">
            <ImageWithFallback
              src={invitation.coverImageUrl || DEFAULT_WREATH}
              alt={`การ์ดเชิญงานแต่งงาน ${displayCouple}`}
              className="w-full h-full object-cover"
              fallbackTitle={displayCouple}
            />
          </div>
          <div className="px-6 py-8 sm:px-10 sm:py-10">
            <p className={`text-xs tracking-widest font-medium ${themeStyle.secondary}`}>
              {displayHeadline}
            </p>
            <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-semibold text-[#2C2623]">
              {displayCouple}
            </h1>
            {displayWelcome && (
              <p className="mt-4 text-sm sm:text-base text-[#5C534C] leading-relaxed max-w-xl mx-auto">
                {displayWelcome}
              </p>
            )}

            {/* Live Countdown */}
            {daysLeft !== null && daysLeft >= 0 && (
              <div className={`mt-6 inline-block px-6 py-3 rounded-2xl border border-[#E6DDD1] ${themeStyle.softBg}`}>
                <p className="text-xs text-[#6B6058]">
                  {isEn ? 'Counting down to our day' : 'นับถอยหลังสู่วันสำคัญ'}
                </p>
                <p className={`font-serif text-2xl font-semibold tabular-nums mt-0.5 ${themeStyle.accent}`}>
                  {daysLeft === 0
                    ? isEn
                      ? 'Today is the day!'
                      : 'วันนี้คือวันงาน!'
                    : isEn
                    ? `${daysLeft} Days`
                    : `อีก ${daysLeft} วัน`}
                </p>
              </div>
            )}

            <div className="mt-8 pt-6 border-t border-[#EFE9DF] grid grid-cols-1 sm:grid-cols-2 gap-6 text-left">
              <div className="flex items-start gap-3">
                <Calendar className={`w-5 h-5 mt-0.5 shrink-0 ${themeStyle.accent}`} aria-hidden="true" />
                <div>
                  <p className="text-xs text-[#6B6058]">{isEn ? 'Date' : 'วันจัดงาน'}</p>
                  <p className="text-sm font-semibold text-[#2C2623] mt-0.5">
                    {invitation.weddingDateTBD
                      ? isEn
                        ? 'Date to be announced'
                        : 'จะแจ้งวันจัดงานให้ทราบอีกครั้ง'
                      : isEn
                      ? formatEnglishDate(invitation.weddingDate)
                      : formatThaiDateWithWeekday(invitation.weddingDate)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className={`w-5 h-5 mt-0.5 shrink-0 ${themeStyle.accent}`} aria-hidden="true" />
                <div>
                  <p className="text-xs text-[#6B6058]">{isEn ? 'Venue' : 'สถานที่จัดงาน'}</p>
                  <p className="text-sm font-semibold text-[#2C2623] mt-0.5">
                    {displayVenue || (isEn ? 'To be announced' : 'รอประกาศสถานที่')}
                  </p>
                  {invitation.venueAddress && (
                    <p className="text-xs text-[#6B6058] mt-1">{invitation.venueAddress}</p>
                  )}
                  {invitation.mapUrl && (
                    <a
                      href={invitation.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-block mt-2 text-xs font-medium underline underline-offset-2 ${themeStyle.accent}`}
                    >
                      {isEn ? 'Open Google Maps' : 'เปิดแผนที่นำทาง (Google Maps)'}
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </article>

        {/* Our Story */}
        {displayStory && (
          <section className="bg-white border border-[#E6DDD1] rounded-3xl p-6 sm:p-8 text-center">
            <Heart className={`w-5 h-5 mx-auto mb-2 ${themeStyle.accent}`} aria-hidden="true" />
            <h2 className="font-serif text-xl font-semibold text-[#2C2623]">
              {isEn ? 'Our Story' : 'เรื่องราวของเรา'}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#5C534C] leading-relaxed max-w-2xl mx-auto whitespace-pre-line">
              {displayStory}
            </p>
          </section>
        )}

        {/* Schedule */}
        {invitation.schedule.length > 0 && (
          <section className="bg-white border border-[#E6DDD1] rounded-3xl p-6 sm:p-8">
            <div className="flex items-center gap-2 mb-5">
              <Clock className={`w-5 h-5 ${themeStyle.secondary}`} aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold text-[#2C2623]">
                {isEn ? 'Wedding Schedule' : 'กำหนดการ'}
              </h2>
            </div>
            <ol className="divide-y divide-[#EFE9DF]">
              {invitation.schedule.map((item, idx) => (
                <li key={idx} className="py-3.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-6">
                  <span className={`text-sm font-semibold tabular-nums w-28 shrink-0 ${themeStyle.accent}`}>
                    {item.time}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-[#2C2623]">
                      {isEn ? item.titleEn || item.title : item.title}
                    </p>
                    {!isEn && item.note && <p className="text-xs text-[#6B6058] mt-0.5">{item.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Accommodation & Travel */}
        {displayTravel && (
          <section className="bg-white border border-[#E6DDD1] rounded-3xl p-6 sm:p-8">
            <h2 className="font-serif text-xl font-semibold text-[#2C2623]">
              {isEn ? 'Accommodation & Travel' : 'การเดินทาง ที่จอดรถ และที่พักแนะนำ'}
            </h2>
            <p className="mt-3 text-sm text-[#5C534C] leading-relaxed whitespace-pre-line">
              {displayTravel}
            </p>
          </section>
        )}

        {/* Dress Code */}
        {(invitation.dressCodeTitle || displayDressNote || invitation.dressCodeColors.length > 0) && (
          <section className="bg-white border border-[#E6DDD1] rounded-3xl p-6 sm:p-8 text-center">
            <h2 className="font-serif text-xl font-semibold text-[#2C2623]">
              {isEn ? 'Dress Code' : invitation.dressCodeTitle || 'Dress Code'}
            </h2>
            {displayDressNote && <p className="mt-2 text-sm text-[#6B6058]">{displayDressNote}</p>}
            {invitation.dressCodeColors.length > 0 && (
              <div className="mt-5 flex items-center justify-center gap-3 flex-wrap">
                {invitation.dressCodeColors.map((hex, i) => (
                  <div
                    key={i}
                    className="w-11 h-11 rounded-full border border-[#DDD3C5] shadow-xs"
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Gallery */}
        {invitation.galleryUrls.length > 0 && (
          <section className="bg-white border border-[#E6DDD1] rounded-3xl p-6 sm:p-8">
            <h2 className="font-serif text-xl font-semibold text-[#2C2623] mb-5 text-center">
              {isEn ? 'Photo Gallery' : 'แกลเลอรีภาพความทรงจำ'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {invitation.galleryUrls.map((url, idx) => (
                <div key={idx} className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#EFE9DF]">
                  <ImageWithFallback
                    src={url}
                    alt={`ภาพคู่บ่าวสาวลำดับที่ ${idx + 1}`}
                    className="w-full h-full object-cover"
                    fallbackTitle={`ภาพที่ ${idx + 1}`}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Optional Gift QR (only when enabled) */}
        {invitation.giftQrEnabled && (invitation.giftQrImageUrl || invitation.giftAccountNote) && (
          <section className="bg-white border border-[#E6DDD1] rounded-3xl p-6 sm:p-8 text-center">
            <Gift className={`w-5 h-5 mx-auto mb-2 ${themeStyle.accent}`} aria-hidden="true" />
            <h2 className="font-serif text-xl font-semibold text-[#2C2623]">
              {isEn ? 'Wedding Gift / E-Envelope' : 'ร่วมแสดงความยินดีออนไลน์'}
            </h2>
            {invitation.giftQrImageUrl && (
              <div className="mt-4 max-w-[220px] mx-auto rounded-2xl overflow-hidden border border-[#E6DDD1] p-2 bg-white">
                <ImageWithFallback
                  src={invitation.giftQrImageUrl}
                  alt="QR Code ร่วมแสดงความยินดี"
                  className="w-full h-auto rounded-xl"
                />
              </div>
            )}
            {invitation.giftAccountNote && (
              <p className="mt-3 text-sm text-[#5C534C]">{invitation.giftAccountNote}</p>
            )}
          </section>
        )}

        {/* Public RSVP Form (No Login Required) */}
        {invitation.rsvpEnabled && (
          <section id="rsvp" className="bg-white border border-[#E6DDD1] rounded-3xl p-6 sm:p-8">
            <div className="text-center mb-6">
              <h2 className="font-serif text-2xl font-semibold text-[#2C2623]">
                {isEn ? 'RSVP' : 'ตอบรับการเข้าร่วมงาน (RSVP)'}
              </h2>
              <p className="mt-1 text-sm text-[#6B6058]">
                {isEn
                  ? 'No sign-in required. Respond for yourself or your family.'
                  : 'กรอกข้อมูลได้ทันทีโดยไม่ต้องเข้าสู่ระบบ สามารถตอบรับแทนสมาชิกในครอบครัวได้'}
                {invitation.rsvpDeadline
                  ? isEn
                    ? ` · Please respond by ${formatEnglishDate(invitation.rsvpDeadline)}`
                    : ` · ภายในวันที่ ${formatThaiDate(invitation.rsvpDeadline, true)}`
                  : ''}
              </p>
            </div>

            {formError && (
              <div className="mb-4">
                <InlineAlert tone="error" message={formError} onDismiss={() => setFormError(null)} />
              </div>
            )}
            {formSuccess && (
              <div className="mb-4">
                <InlineAlert tone="success" message={formSuccess} onDismiss={() => setFormSuccess(null)} />
              </div>
            )}

            {isRsvpClosed && !savedRecord ? (
              <div className="bg-[#FAF7F2] border border-[#E6DDD1] rounded-2xl p-6 text-center text-sm text-[#6B6058]">
                {isEn
                  ? 'RSVP deadline has passed. Please contact the couple directly.'
                  : 'หมดเขตการตอบรับ RSVP ออนไลน์แล้ว กรุณาติดต่อคู่บ่าวสาวโดยตรง'}
              </div>
            ) : savedRecord && !editingMode ? (
              <div className="bg-[#FAF7F2] border border-[#E6DDD1] rounded-2xl p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#5F7A61] mt-0.5 shrink-0" />
                  <div className="text-sm space-y-1">
                    <p className="font-semibold text-[#2C2623]">
                      {isEn
                        ? `RSVP Recorded for ${savedRecord.data.guestName}`
                        : `บันทึกคำตอบของคุณ ${savedRecord.data.guestName} แล้ว`}
                    </p>
                    <p className="text-[#5C534C]">
                      {savedRecord.data.attendance === 'attending'
                        ? isEn
                          ? `Attending (${1 + savedRecord.data.companions + savedRecord.data.childrenCount} guests)`
                          : `ยินดีร่วมงาน (${1 + savedRecord.data.companions + savedRecord.data.childrenCount} ท่าน)`
                        : isEn
                        ? 'Unable to attend'
                        : 'ไม่สะดวกเข้าร่วมงาน'}
                    </p>
                    {savedRecord.data.attendingCeremonies.length > 0 && (
                      <p className="text-xs text-[#5F7A61]">
                        {isEn ? 'Ceremonies: ' : 'พิธีที่เข้าร่วม: '}
                        {savedRecord.data.attendingCeremonies.join(', ')}
                      </p>
                    )}
                    {savedRecord.data.dietaryRestrictions && (
                      <p className="text-xs text-[#6B6058]">
                        {isEn ? 'Dietary: ' : 'อาหารที่แพ้: '}
                        {savedRecord.data.dietaryRestrictions}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E6DDD1] flex flex-wrap items-center gap-2.5">
                  <button type="button" onClick={() => setEditingMode(true)} className={primaryBtn}>
                    {isEn ? 'Edit my RSVP' : 'แก้ไขคำตอบของฉัน'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(editLink);
                        setCopiedEditLink(true);
                        setTimeout(() => setCopiedEditLink(false), 2000);
                      } catch {
                        // ignore
                      }
                    }}
                    className={BTN_SECONDARY}
                  >
                    <Copy className="w-4 h-4" />
                    {copiedEditLink
                      ? isEn
                        ? 'Copied edit link'
                        : 'คัดลอกลิงก์แก้ไขแล้ว'
                      : isEn
                      ? 'Copy private edit link'
                      : 'คัดลอกลิงก์ส่วนตัวสำหรับกลับมาแก้ไข'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRsvpSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="rsvp-name" className={LABEL_CLASS}>
                      {isEn ? 'Full Name *' : 'ชื่อ-นามสกุล *'}
                    </label>
                    <input
                      id="rsvp-name"
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      maxLength={160}
                      required
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="rsvp-family" className={LABEL_CLASS}>
                      {isEn ? 'Family / Group Name (Optional)' : 'ชื่อครอบครัว / กลุ่ม (ไม่บังคับ)'}
                    </label>
                    <input
                      id="rsvp-family"
                      type="text"
                      value={familyName}
                      onChange={(e) => setFamilyName(e.target.value)}
                      maxLength={120}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="rsvp-phone" className={LABEL_CLASS}>
                    {isEn ? 'Phone Number' : 'เบอร์โทรศัพท์ติดต่อ'}
                  </label>
                  <input
                    id="rsvp-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    maxLength={40}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <p className={LABEL_CLASS}>{isEn ? 'Will you attend?' : 'การเข้าร่วมงาน'}</p>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setAttendance('attending')}
                      className={`p-3.5 rounded-xl border text-sm font-medium min-h-[48px] ${
                        attendance === 'attending'
                          ? 'bg-[#EEF3EE] border-[#5F7A61] text-[#2F4F32]'
                          : 'bg-white border-[#DDD3C5] text-[#5C534C]'
                      }`}
                    >
                      {isEn ? 'Joyfully Accepts' : 'ยินดีร่วมงาน'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAttendance('declined')}
                      className={`p-3.5 rounded-xl border text-sm font-medium min-h-[48px] ${
                        attendance === 'declined'
                          ? 'bg-[#FDF6F7] border-[#964B5B] text-[#7F3D4B]'
                          : 'bg-white border-[#DDD3C5] text-[#5C534C]'
                      }`}
                    >
                      {isEn ? 'Regretfully Declines' : 'ไม่สะดวกเข้าร่วม'}
                    </button>
                  </div>
                </div>

                {attendance === 'attending' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="rsvp-comp" className={LABEL_CLASS}>
                          {isEn ? 'Additional Adult Guests' : 'ผู้ติดตาม (ผู้ใหญ่เพิ่มเติม)'}
                        </label>
                        <input
                          id="rsvp-comp"
                          type="number"
                          min={0}
                          max={20}
                          value={companions}
                          onChange={(e) => setCompanions(e.target.value)}
                          className={`${INPUT_CLASS} tabular-nums`}
                        />
                      </div>
                      <div>
                        <label htmlFor="rsvp-children" className={LABEL_CLASS}>
                          {isEn ? 'Children Count' : 'จำนวนเด็กที่ร่วมงาน'}
                        </label>
                        <input
                          id="rsvp-children"
                          type="number"
                          min={0}
                          max={15}
                          value={childrenCount}
                          onChange={(e) => setChildrenCount(e.target.value)}
                          className={`${INPUT_CLASS} tabular-nums`}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="rsvp-members" className={LABEL_CLASS}>
                        {isEn ? 'Family Members Attending (Optional)' : 'รายชื่อสมาชิกในครอบครัวที่มาร่วมงาน (ไม่บังคับ)'}
                      </label>
                      <input
                        id="rsvp-members"
                        type="text"
                        value={familyMembersText}
                        onChange={(e) => setFamilyMembersText(e.target.value)}
                        placeholder={isEn ? 'Names of accompanying family members' : 'ระบุชื่อสมาชิกที่จะมาด้วยกัน'}
                        maxLength={400}
                        className={INPUT_CLASS}
                      />
                    </div>

                    {invitation.rsvpCeremonyOptions && invitation.rsvpCeremonyOptions.length > 0 && (
                      <div>
                        <p className={LABEL_CLASS}>
                          {isEn ? 'Which ceremonies will you attend?' : 'เลือกพิธีที่จะเข้าร่วม (เลือกได้มากกว่า 1 พิธี)'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {invitation.rsvpCeremonyOptions.map((cer) => {
                            const checked = attendingCeremonies.includes(cer);
                            return (
                              <label
                                key={cer}
                                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#DDD3C5] bg-[#FAF7F2] text-xs font-medium cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    setAttendingCeremonies((prev) =>
                                      e.target.checked ? [...prev, cer] : prev.filter((x) => x !== cer)
                                    )
                                  }
                                  className="accent-[#964B5B]"
                                />
                                {cer}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div>
                      <label htmlFor="rsvp-diet" className={LABEL_CLASS}>
                        {isEn ? 'Dietary Restrictions / Allergies' : 'อาหารที่แพ้ / มังสวิรัติ / ฮาลาล'}
                      </label>
                      <input
                        id="rsvp-diet"
                        type="text"
                        value={dietaryRestrictions}
                        onChange={(e) => setDietaryRestrictions(e.target.value)}
                        maxLength={300}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </>
                )}

                {/* Custom RSVP Questions */}
                {invitation.rsvpCustomQuestions &&
                  invitation.rsvpCustomQuestions.map((q, idx) => (
                    <div key={idx}>
                      <label htmlFor={`rsvp-cq-${idx}`} className={LABEL_CLASS}>
                        {q}
                      </label>
                      <input
                        id={`rsvp-cq-${idx}`}
                        type="text"
                        value={customAnswers[idx] ?? ''}
                        onChange={(e) =>
                          setCustomAnswers((prev) => {
                            const next = [...prev];
                            next[idx] = e.target.value.slice(0, 240);
                            return next;
                          })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  ))}

                <div>
                  <label htmlFor="rsvp-msg" className={LABEL_CLASS}>
                    {isEn ? 'Message for the Couple' : 'คำอวยพรถึงคู่บ่าวสาว'}
                  </label>
                  <textarea
                    id="rsvp-msg"
                    rows={2}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    maxLength={600}
                    className={INPUT_CLASS}
                  />
                </div>

                {/* Privacy Notice */}
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EFE9DF] text-xs text-[#6B6058]">
                  <ShieldCheck className="w-4 h-4 text-[#5F7A61] mt-0.5 shrink-0" aria-hidden="true" />
                  <p className="leading-relaxed">
                    {isEn
                      ? 'Privacy Notice: Your name, phone number, and dietary details are shared privately with the couple and their planning team solely for seating and catering preparation, and are never displayed publicly. You may request the couple to delete your RSVP data at any time.'
                      : 'ประกาศความเป็นส่วนตัว: ข้อมูลชื่อ เบอร์โทร และข้อจำกัดอาหารของคุณจะถูกเก็บเป็นส่วนตัวสำหรับคู่บ่าวสาวและทีมจัดงานเพื่อใช้จัดที่นั่งและอาหารเท่านั้น จะไม่แสดงต่อสาธารณะ และเจ้าของงานสามารถลบข้อมูลของคุณออกได้ทุกเมื่อหากแจ้งขอ'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  {savedRecord && (
                    <button type="button" onClick={() => setEditingMode(false)} className={BTN_SECONDARY}>
                      {isEn ? 'Cancel' : 'ยกเลิกการแก้ไข'}
                    </button>
                  )}
                  <button type="submit" disabled={submitting} className={primaryBtn}>
                    <Send className="w-4 h-4" aria-hidden="true" />
                    {submitting
                      ? isEn
                        ? 'Saving...'
                        : 'กำลังบันทึก...'
                      : savedRecord
                      ? isEn
                        ? 'Update RSVP'
                        : 'บันทึกการแก้ไข RSVP'
                      : isEn
                      ? 'Confirm RSVP'
                      : 'ยืนยันการตอบรับ RSVP'}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {/* Public Guestbook */}
        {invitation.guestbookEnabled && (
          <section className="bg-white border border-[#E6DDD1] rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="text-center">
              <MessageSquareHeart className={`w-5 h-5 mx-auto mb-2 ${themeStyle.accent}`} aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold text-[#2C2623]">
                {isEn ? 'Wedding Guestbook' : 'สมุดอวยพรออนไลน์'}
              </h2>
              <p className="text-xs text-[#6B6058] mt-1">
                {isEn
                  ? 'Leave a public blessing message for the couple'
                  : 'ร่วมเขียนคำอวยพรถึงคู่บ่าวสาว (ข้อความในส่วนนี้จะแสดงบนหน้าการ์ดเชิญ)'}
              </p>
            </div>

            {wishSuccess && <InlineAlert tone="success" message={wishSuccess} onDismiss={() => setWishSuccess(null)} />}

            <form onSubmit={handleWishSubmit} className="space-y-3 bg-[#FAF7F2] p-4 rounded-2xl border border-[#EFE9DF]">
              <input
                type="text"
                value={wishAuthor}
                onChange={(e) => setWishAuthor(e.target.value)}
                placeholder={isEn ? 'Your name' : 'ชื่อของคุณ'}
                aria-label="ชื่อผู้เขียนคำอวยพร"
                maxLength={120}
                required
                className={INPUT_CLASS}
              />
              <textarea
                rows={2}
                value={wishMsg}
                onChange={(e) => setWishMsg(e.target.value)}
                placeholder={isEn ? 'Write your wishes...' : 'เขียนคำอวยพรถึงคู่บ่าวสาว...'}
                aria-label="ข้อความอวยพร"
                maxLength={600}
                required
                className={INPUT_CLASS}
              />
              <div className="flex justify-end">
                <button type="submit" disabled={wishSubmitting} className={primaryBtn}>
                  {wishSubmitting ? (isEn ? 'Posting...' : 'กำลังส่ง...') : isEn ? 'Post Wish' : 'ส่งคำอวยพร'}
                </button>
              </div>
            </form>

            {guestbook.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {guestbook.map((w) => (
                  <div key={w.id} className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EFE9DF]">
                    <p className="text-sm text-[#2C2623] leading-relaxed">“{w.message}”</p>
                    <p className={`text-xs font-medium mt-2 ${themeStyle.accent}`}>— {w.authorName}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
