import React, { useEffect, useMemo, useRef } from 'react';
import {
  BedDouble,
  Briefcase,
  BriefcaseMedical,
  Building2,
  CalendarClock,
  Camera,
  CheckSquare,
  Clock,
  CloudOff,
  FileCheck2,
  Flower2,
  Gift,
  HardDriveDownload,
  HelpCircle,
  History,
  LayoutDashboard,
  LogOut,
  MailOpen,
  Printer,
  RefreshCw,
  Scale,
  Settings,
  Sparkles,
  Sunrise,
  Type,
  UserCheck,
  UserCog,
  Users,
  Wallet,
  Wifi,
} from 'lucide-react';
import { FontScale, MemberRole, NavSection, UserMembership, WeddingDoc } from '../types/wedding';
import { computeCenteredScrollLeft } from '../utils/mobileNavScroll';
import { FONT_SCALE_OPTIONS } from '../utils/weddingUpgradesV3';
import { PWAInstallButton } from './ui/PWAInstallButton';

interface NavItemDef {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: MemberRole[];
}

const NAV_ITEMS: NavItemDef[] = [
  { id: 'dashboard', label: 'ภาพรวมงานแต่ง', shortLabel: 'ภาพรวม', icon: LayoutDashboard },
  { id: 'checklist', label: 'เช็กลิสต์เตรียมงาน', shortLabel: 'เช็กลิสต์', icon: CheckSquare },
  { id: 'decisions', label: 'รอตัดสินใจ', shortLabel: 'รอตัดสินใจ', icon: HelpCircle },
  { id: 'ceremonies', label: 'พิธีการและสินสอด', shortLabel: 'พิธีการ', icon: Flower2 },
  { id: 'auspicious', label: 'ตารางฤกษ์', shortLabel: 'ตารางฤกษ์', icon: Clock },
  { id: 'budget', label: 'งบประมาณ', shortLabel: 'งบประมาณ', icon: Wallet },
  { id: 'guests', label: 'แขก ผังโต๊ะ เงินซอง', shortLabel: 'แขก', icon: Users },
  { id: 'gifts-cards', label: 'การ์ดและของชำร่วย', shortLabel: 'การ์ด/ชำร่วย', icon: Gift },
  { id: 'travel-lodging', label: 'ที่พักและเดินทางญาติ', shortLabel: 'ที่พักญาติ', icon: BedDouble },
  { id: 'invitation', label: 'การ์ดเชิญออนไลน์', shortLabel: 'การ์ดเชิญ', icon: MailOpen },
  { id: 'venue-compare', label: 'เปรียบเทียบสถานที่', shortLabel: 'เทียบสถานที่', icon: Building2 },
  { id: 'vendors', label: 'ผู้ให้บริการ', shortLabel: 'ผู้ให้บริการ', icon: Briefcase },
  { id: 'helpers', label: 'ทีมผู้ช่วยงาน', shortLabel: 'ผู้ช่วย', icon: UserCheck },
  { id: 'morning-prep', label: 'เตรียมตัวเช้าวันงาน', shortLabel: 'เตรียมเช้า', icon: Sunrise },
  { id: 'wedding-day', label: 'คิววันงาน', shortLabel: 'วันงาน', icon: CalendarClock },
  { id: 'emergency-kit', label: 'ชุดฉุกเฉินวันงาน', shortLabel: 'ชุดฉุกเฉิน', icon: BriefcaseMedical },
  { id: 'shot-list', label: 'Shot list ช่างภาพ', shortLabel: 'Shot list', icon: Camera },
  { id: 'registration', label: 'จดทะเบียนสมรส', shortLabel: 'จดทะเบียน', icon: Scale },
  { id: 'post-wedding', label: 'หลังงานและรายงาน', shortLabel: 'หลังงาน', icon: FileCheck2 },
  { id: 'team', label: 'ทีมงานและสิทธิ์', shortLabel: 'ทีมงาน', icon: UserCog },
  {
    id: 'audit-log',
    label: 'ประวัติการแก้ไข',
    shortLabel: 'ประวัติแก้',
    icon: History,
    roles: ['owner', 'editor'],
  },
  {
    id: 'backup',
    label: 'สำรองข้อมูล',
    shortLabel: 'สำรองข้อมูล',
    icon: HardDriveDownload,
    roles: ['owner'],
  },
  { id: 'settings', label: 'ตั้งค่างาน', shortLabel: 'ตั้งค่า', icon: Settings },
];

const WEDDING_DAY_ITEMS: {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  openEnvelopesTab?: boolean;
}[] = [
  { id: 'wedding-day', label: 'คิววันงาน', shortLabel: 'คิววันงาน', icon: CalendarClock },
  { id: 'auspicious', label: 'ตารางฤกษ์', shortLabel: 'ตารางฤกษ์', icon: Clock },
  { id: 'morning-prep', label: 'ตารางเตรียมตัว', shortLabel: 'เตรียมตัว', icon: Sunrise },
  { id: 'helpers', label: 'ผู้ช่วยและเบอร์โทร', shortLabel: 'ผู้ช่วย/โทร', icon: UserCheck },
  { id: 'emergency-kit', label: 'ชุดฉุกเฉินวันงาน', shortLabel: 'ชุดฉุกเฉิน', icon: BriefcaseMedical },
  {
    id: 'budget',
    label: 'ซองที่ต้องจ่าย',
    shortLabel: 'ซองที่จ่าย',
    icon: Wallet,
    openEnvelopesTab: true,
  },
];

const ROLE_TEXT: Record<MemberRole, string> = {
  owner: 'เจ้าของงาน',
  editor: 'ผู้แก้ไข',
  viewer: 'ดูอย่างเดียว',
};

function formatSyncClock(ms: number | null): string {
  if (!ms) return '';
  return new Date(ms).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
}

export function AppShell({
  wedding,
  memberships,
  activeSection,
  role,
  userDisplayName,
  fontScale,
  weddingDayMode,
  isOnline,
  hasPendingWrites,
  lastSyncedAt,
  onChangeFontScale,
  onToggleWeddingDayMode,
  onPrintWeddingDayPack,
  onSelectSection,
  onSwitchWedding,
  onSignOut,
  children,
}: {
  wedding: WeddingDoc;
  memberships: UserMembership[];
  activeSection: NavSection;
  role: MemberRole;
  userDisplayName: string;
  fontScale: FontScale;
  weddingDayMode: boolean;
  isOnline: boolean;
  hasPendingWrites: boolean;
  lastSyncedAt: number | null;
  onChangeFontScale: (scale: FontScale) => void;
  onToggleWeddingDayMode: () => void;
  onPrintWeddingDayPack: () => void;
  onSelectSection: (section: NavSection, options?: { openEnvelopesTab?: boolean }) => void;
  onSwitchWedding: (weddingId: string) => void;
  onSignOut: () => void;
  children: React.ReactNode;
}) {
  const mobileNavRef = useRef<HTMLElement | null>(null);
  const mobileNavItemRefs = useRef<Partial<Record<NavSection, HTMLButtonElement | null>>>({});
  const hasMountedRef = useRef(false);

  const visibleNormalItems = useMemo(
    () => NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(role)),
    [role]
  );

  const activeNavList = weddingDayMode ? WEDDING_DAY_ITEMS : visibleNormalItems;

  useEffect(() => {
    const scrollActiveIntoView = (instant: boolean) => {
      const container = mobileNavRef.current;
      const activeEl = mobileNavItemRefs.current[activeSection];
      if (!container || !activeEl) return;

      const targetLeft = computeCenteredScrollLeft({
        itemOffsetLeft: activeEl.offsetLeft,
        itemWidth: activeEl.clientWidth,
        containerWidth: container.clientWidth,
        scrollWidth: container.scrollWidth,
      });

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      container.scrollTo({
        left: targetLeft,
        behavior: instant || prefersReducedMotion ? 'auto' : 'smooth',
      });
    };

    scrollActiveIntoView(!hasMountedRef.current);
    hasMountedRef.current = true;

    const handleResize = () => scrollActiveIntoView(true);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [activeSection, weddingDayMode]);

  const syncText = !isOnline
    ? 'ออฟไลน์ · ใช้ข้อมูลในเครื่อง'
    : hasPendingWrites
    ? 'รอซิงก์ข้อมูล...'
    : lastSyncedAt
    ? `ซิงก์ล่าสุด ${formatSyncClock(lastSyncedAt)} น.`
    : 'พร้อมใช้งาน';

  return (
    <div className="app-screen-shell min-h-screen bg-[#FAF7F2] text-[#2C2623] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#F5EFE6] border-r border-[#E6DDD1] no-print">
        <div className="px-5 py-5 border-b border-[#E6DDD1] space-y-2.5">
          <div>
            <p className="font-serif text-xl font-semibold text-[#2C2623]">วันวิวาห์</p>
            {memberships.length > 1 ? (
              <select
                aria-label="สลับงานแต่งงาน"
                value={wedding.id}
                onChange={(e) => onSwitchWedding(e.target.value)}
                className="mt-2 w-full rounded-xl border border-[#DDD3C5] bg-white px-2.5 py-1.5 text-xs text-[#2C2623]"
              >
                {memberships.map((m) => (
                  <option key={m.weddingId} value={m.weddingId}>
                    {m.coupleNames}
                  </option>
                ))}
              </select>
            ) : (
              <p className="mt-1 text-xs text-[#6B6058] truncate">{wedding.coupleNames}</p>
            )}
            <p className="mt-1 text-xs text-[#5F7A61]">สิทธิ์ของคุณ: {ROLE_TEXT[role]}</p>
          </div>

          <button
            type="button"
            onClick={onToggleWeddingDayMode}
            data-testid="desktop-wedding-day-mode-btn"
            className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold min-h-[40px] transition-colors ${
              weddingDayMode
                ? 'bg-[#964B5B] text-white border-[#964B5B]'
                : 'bg-white text-[#964B5B] border-[#DFC9CE] hover:bg-[#FDF6F7]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {weddingDayMode ? 'กำลังใช้โหมดวันงาน (คลิกเพื่อออก)' : 'เปิดโหมดวันงาน'}
          </button>

          {weddingDayMode && (
            <button
              type="button"
              onClick={onPrintWeddingDayPack}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDD3C5] bg-white text-[#2C2623] text-xs font-medium hover:bg-[#F3EDE3] min-h-[40px]"
            >
              <Printer className="w-3.5 h-3.5 text-[#964B5B]" aria-hidden="true" />
              พิมพ์ / บันทึก PDF ชุดวันงาน
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="เมนูหลัก">
          {activeNavList.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const openEnvelopesTab =
              'openEnvelopesTab' in item ? Boolean(item.openEnvelopesTab) : false;
            return (
              <button
                key={`${weddingDayMode ? 'wd' : 'all'}-${item.id}`}
                type="button"
                onClick={() => onSelectSection(item.id, { openEnvelopesTab })}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[42px] whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#964B5B] shadow-xs border border-[#E6DDD1]'
                    : 'text-[#4F4742] hover:bg-[#ECE4D9] hover:text-[#2C2623]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#964B5B]' : 'text-[#7C7067]'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-4 py-3 border-t border-[#E6DDD1] space-y-2.5">
          {/* Font Scale Switcher (Desktop) */}
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] text-[#6B6058]">
              <Type className="w-3.5 h-3.5" aria-hidden="true" />
              ขนาดอักษร
            </span>
            <div className="grid grid-cols-4 gap-0.5 bg-white border border-[#E6DDD1] rounded-lg p-0.5">
              {FONT_SCALE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeFontScale(opt.id)}
                  className={`px-1 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    fontScale === opt.id
                      ? 'bg-[#964B5B] text-white'
                      : 'text-[#6B6058] hover:bg-[#F3EDE3]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <PWAInstallButton compact />

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E6DDD1]">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#2C2623] truncate">{userDisplayName}</p>
              <p className="text-[11px] text-[#6B6058] flex items-center gap-1 truncate">
                {!isOnline ? (
                  <CloudOff className="w-3 h-3 text-[#B45309] shrink-0" aria-hidden="true" />
                ) : hasPendingWrites ? (
                  <RefreshCw className="w-3 h-3 text-[#B45309] animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <Wifi className="w-3 h-3 text-[#5F7A61] shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">{syncText}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="ออกจากระบบ"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#6B6058] hover:bg-[#E6DDD1] hover:text-[#2C2623]"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header + Horizontal Scrollable Primary Menu */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E6DDD1] no-print">
        <div className="min-h-[52px] px-3 py-1.5 flex items-center justify-between gap-2 border-b border-[#EFE8DC]">
          <div className="min-w-0 flex-1">
            {memberships.length > 1 ? (
              <select
                aria-label="สลับงานแต่งงานบนมือถือ"
                value={wedding.id}
                onChange={(e) => onSwitchWedding(e.target.value)}
                className="w-full max-w-[180px] rounded-xl border border-[#DDD3C5] bg-white px-2.5 min-h-[44px] text-xs font-medium text-[#2C2623] truncate"
              >
                {memberships.map((m) => (
                  <option key={m.weddingId} value={m.weddingId}>
                    {m.coupleNames}
                  </option>
                ))}
              </select>
            ) : (
              <p className="font-serif text-base font-semibold text-[#2C2623] truncate">
                {wedding.coupleNames}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleWeddingDayMode}
              data-testid="mobile-wedding-day-mode-btn"
              className={`inline-flex items-center gap-1 px-2.5 min-h-[44px] rounded-xl border text-xs font-semibold whitespace-nowrap ${
                weddingDayMode
                  ? 'bg-[#964B5B] text-white border-[#964B5B]'
                  : 'bg-white text-[#964B5B] border-[#DFC9CE]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{weddingDayMode ? 'ออกโหมดวันงาน' : 'โหมดวันงาน'}</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="ออกจากระบบ"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6B6058] hover:bg-[#EDE6DC]"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Secondary Utility Strip: Sync status + Font Size + PDF Print / Install */}
        <div className="px-3 py-1.5 flex items-center justify-between gap-2 border-b border-[#EFE8DC] bg-[#F5EFE6]/70 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 text-[11px] text-[#5C534C] whitespace-nowrap shrink-0">
            {!isOnline ? (
              <CloudOff className="w-3.5 h-3.5 text-[#B45309] shrink-0" aria-hidden="true" />
            ) : hasPendingWrites ? (
              <RefreshCw className="w-3.5 h-3.5 text-[#B45309] animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Wifi className="w-3.5 h-3.5 text-[#5F7A61] shrink-0" aria-hidden="true" />
            )}
            <span>{syncText}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div
              className="inline-flex items-center gap-0.5 bg-white border border-[#E6DDD1] rounded-xl p-0.5"
              role="group"
              aria-label="ปรับขนาดตัวอักษร"
            >
              {FONT_SCALE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeFontScale(opt.id)}
                  className={`px-2 min-h-[34px] rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                    fontScale === opt.id
                      ? 'bg-[#964B5B] text-white'
                      : 'text-[#6B6058] hover:bg-[#F3EDE3]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <PWAInstallButton compact />
          </div>
        </div>

        {/* Horizontal Scrollable Primary Menu */}
        <div className="relative">
          <nav
            ref={mobileNavRef}
            aria-label={weddingDayMode ? 'เมนูโหมดวันงานบนมือถือ' : 'เมนูหลักบนมือถือ'}
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-3 py-2"
          >
            {activeNavList.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              const openEnvelopesTab =
                'openEnvelopesTab' in item ? Boolean(item.openEnvelopesTab) : false;
              return (
                <button
                  key={`${weddingDayMode ? 'wd' : 'all'}-${item.id}`}
                  ref={(el) => {
                    mobileNavItemRefs.current[item.id] = el;
                  }}
                  type="button"
                  onClick={() => onSelectSection(item.id, { openEnvelopesTab })}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    weddingDayMode
                      ? 'px-4 min-h-[48px] text-sm'
                      : 'px-3 min-h-[44px] min-w-[44px] text-xs'
                  } ${
                    active
                      ? 'bg-[#964B5B] text-white border-[#964B5B] shadow-xs'
                      : 'bg-white text-[#4F4742] border-[#E6DDD1] hover:bg-[#F3EDE3] hover:text-[#2C2623]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#7C7067]'}`}
                    aria-hidden="true"
                  />
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-[#FAF7F2] to-transparent"
          />
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 lg:pl-64 pb-[max(7rem,calc(6rem+env(safe-area-inset-bottom,0px)))] lg:pb-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {weddingDayMode && (
            <div
              data-testid="wedding-day-mode-banner"
              className="mb-5 px-4 py-3 rounded-2xl bg-[#FDF6F7] border border-[#E7C6CE] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6B2F3C] no-print"
            >
              <div className="flex items-center gap-2 font-medium">
                <Sparkles className="w-4 h-4 text-[#964B5B] shrink-0" aria-hidden="true" />
                <span>
                  โหมดวันงานเปิดอยู่ — แสดงเฉพาะ 6 เมนูจำเป็น (คิววันงาน ฤกษ์ เตรียมตัว ผู้ช่วย ชุดฉุกเฉิน ซองที่จ่าย)
                </span>
              </div>
              <button
                type="button"
                onClick={onPrintWeddingDayPack}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#DFC9CE] text-[#964B5B] font-semibold hover:bg-[#FAF0F2] min-h-[40px] self-start sm:self-center whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                พิมพ์ / บันทึกเป็น PDF ชุดวันงาน
              </button>
            </div>
          )}

          {!isOnline && (
            <div
              data-testid="offline-banner"
              className="mb-4 px-4 py-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] flex items-center gap-2 no-print"
            >
              <CloudOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                ขณะนี้ไม่มีสัญญาณอินเทอร์เน็ต กำลังแสดงข้อมูลที่บันทึกไว้ในเครื่อง การแก้ไขจะถูกเก็บไว้ในคิวและซิงก์ให้อัตโนมัติเมื่อกลับมาออนไลน์
              </span>
            </div>
          )}

          {role === 'viewer' && (
            <div className="mb-5 px-4 py-2.5 rounded-xl bg-[#F3EDE3] border border-[#E6DDD1] text-xs text-[#5C534C] no-print">
              คุณกำลังเข้าชมด้วยสิทธิ์ “ดูอย่างเดียว” หากต้องการแก้ไขข้อมูลกรุณาติดต่อเจ้าของงาน
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}
