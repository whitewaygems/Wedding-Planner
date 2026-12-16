import React, { useEffect, useRef } from 'react';
import {
  BedDouble,
  Briefcase,
  CalendarClock,
  Camera,
  CheckSquare,
  Clock,
  FileCheck2,
  Flower2,
  LayoutDashboard,
  LogOut,
  MailOpen,
  Scale,
  Settings,
  Sunrise,
  UserCheck,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import { MemberRole, NavSection, UserMembership, WeddingDoc } from '../types/wedding';
import { computeCenteredScrollLeft } from '../utils/mobileNavScroll';

const NAV_ITEMS: { id: NavSection; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'ภาพรวมงานแต่ง', shortLabel: 'ภาพรวม', icon: LayoutDashboard },
  { id: 'checklist', label: 'เช็กลิสต์เตรียมงาน', shortLabel: 'เช็กลิสต์', icon: CheckSquare },
  { id: 'ceremonies', label: 'พิธีการและสินสอด', shortLabel: 'พิธีการ', icon: Flower2 },
  { id: 'auspicious', label: 'ตารางฤกษ์', shortLabel: 'ตารางฤกษ์', icon: Clock },
  { id: 'budget', label: 'งบประมาณ', shortLabel: 'งบประมาณ', icon: Wallet },
  { id: 'guests', label: 'แขก ผังโต๊ะ เงินซอง', shortLabel: 'แขก', icon: Users },
  { id: 'travel-lodging', label: 'ที่พักและเดินทางญาติ', shortLabel: 'ที่พักญาติ', icon: BedDouble },
  { id: 'invitation', label: 'การ์ดเชิญออนไลน์', shortLabel: 'การ์ดเชิญ', icon: MailOpen },
  { id: 'vendors', label: 'ผู้ให้บริการ', shortLabel: 'ผู้ให้บริการ', icon: Briefcase },
  { id: 'helpers', label: 'ทีมผู้ช่วยงาน', shortLabel: 'ผู้ช่วย', icon: UserCheck },
  { id: 'morning-prep', label: 'เตรียมตัวเช้าวันงาน', shortLabel: 'เตรียมเช้า', icon: Sunrise },
  { id: 'wedding-day', label: 'คิววันงาน', shortLabel: 'วันงาน', icon: CalendarClock },
  { id: 'shot-list', label: 'Shot list ช่างภาพ', shortLabel: 'Shot list', icon: Camera },
  { id: 'registration', label: 'จดทะเบียนสมรส', shortLabel: 'จดทะเบียน', icon: Scale },
  { id: 'post-wedding', label: 'หลังงานและรายงาน', shortLabel: 'หลังงาน', icon: FileCheck2 },
  { id: 'team', label: 'ทีมงานและสิทธิ์', shortLabel: 'ทีมงาน', icon: UserCog },
  { id: 'settings', label: 'ตั้งค่างาน', shortLabel: 'ตั้งค่า', icon: Settings },
];

const ROLE_TEXT: Record<MemberRole, string> = {
  owner: 'เจ้าของงาน',
  editor: 'ผู้แก้ไข',
  viewer: 'ดูอย่างเดียว',
};

export function AppShell({
  wedding,
  memberships,
  activeSection,
  role,
  userDisplayName,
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
  onSelectSection: (section: NavSection) => void;
  onSwitchWedding: (weddingId: string) => void;
  onSignOut: () => void;
  children: React.ReactNode;
}) {
  const mobileNavRef = useRef<HTMLElement | null>(null);
  const mobileNavItemRefs = useRef<Partial<Record<NavSection, HTMLButtonElement | null>>>({});
  const hasMountedRef = useRef(false);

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
  }, [activeSection]);

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#2C2623] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#F5EFE6] border-r border-[#E6DDD1] no-print">
        <div className="px-5 py-5 border-b border-[#E6DDD1]">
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

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="เมนูหลัก">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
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

        <div className="px-4 py-4 border-t border-[#E6DDD1] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#2C2623] truncate">{userDisplayName}</p>
            <p className="text-[11px] text-[#6B6058]">ซิงก์ฐานข้อมูลอัตโนมัติ</p>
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
      </aside>

      {/* Mobile Top Header + Horizontal Scrollable Primary Menu */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E6DDD1] no-print">
        <div className="min-h-[52px] px-4 py-1.5 flex items-center justify-between gap-2 border-b border-[#EFE8DC]">
          <div className="min-w-0 flex-1">
            {memberships.length > 1 ? (
              <select
                aria-label="สลับงานแต่งงานบนมือถือ"
                value={wedding.id}
                onChange={(e) => onSwitchWedding(e.target.value)}
                className="w-full max-w-[210px] rounded-xl border border-[#DDD3C5] bg-white px-2.5 min-h-[44px] text-xs font-medium text-[#2C2623] truncate"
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
            <span className="text-xs text-[#5F7A61] whitespace-nowrap">{ROLE_TEXT[role]}</span>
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

        <div className="relative">
          <nav
            ref={mobileNavRef}
            aria-label="เมนูหลักบนมือถือ"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-3 py-2"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    mobileNavItemRefs.current[item.id] = el;
                  }}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] min-w-[44px] rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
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

