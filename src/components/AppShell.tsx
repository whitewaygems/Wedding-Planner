import React, { useState } from 'react';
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
  Menu,
  Scale,
  Settings,
  Sunrise,
  UserCheck,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { MemberRole, NavSection, UserMembership, WeddingDoc } from '../types/wedding';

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

const MOBILE_PRIMARY: NavSection[] = ['dashboard', 'checklist', 'budget', 'guests'];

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
  const [moreOpen, setMoreOpen] = useState(false);
  const moreItems = NAV_ITEMS.filter((n) => !MOBILE_PRIMARY.includes(n.id));
  const isMoreActive = moreItems.some((n) => n.id === activeSection);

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

      {/* Mobile Top Bar (56px compact) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E6DDD1] px-4 flex items-center justify-between gap-3 no-print">
        <div className="min-w-0">
          <p className="font-serif text-base font-semibold text-[#2C2623] truncate">
            {wedding.coupleNames}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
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
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {role === 'viewer' && (
            <div className="mb-5 px-4 py-2.5 rounded-xl bg-[#F3EDE3] border border-[#E6DDD1] text-xs text-[#5C534C] no-print">
              คุณกำลังเข้าชมด้วยสิทธิ์ “ดูอย่างเดียว” หากต้องการแก้ไขข้อมูลกรุณาติดต่อเจ้าของงาน
            </div>
          )}
          {children}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar (64px) */}
      <nav
        aria-label="เมนูล่างบนมือถือ"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E6DDD1] pb-safe no-print"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {MOBILE_PRIMARY.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const active = activeSection === id && !moreOpen;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onSelectSection(id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                  active ? 'text-[#964B5B]' : 'text-[#6B6058]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium mt-1 whitespace-nowrap">{item.shortLabel}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
              moreOpen || isMoreActive ? 'text-[#964B5B]' : 'text-[#6B6058]'
            }`}
          >
            {moreOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            <span className="text-[11px] font-medium mt-1 whitespace-nowrap">เพิ่มเติม</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-[#2C2623]/40 backdrop-blur-[1px] flex items-end pb-16 no-print"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full bg-[#FAF7F2] rounded-t-3xl border-t border-[#E6DDD1] p-5 space-y-2 shadow-xl max-h-[75vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#D8CEC0] mx-auto mb-3" />
            <p className="font-serif text-base font-semibold text-[#2C2623] px-1 mb-2">เมนูวางแผนงานแต่งงาน</p>
            <div className="grid grid-cols-2 gap-2.5">
              {moreItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id);
                      setMoreOpen(false);
                    }}
                    className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-left min-h-[48px] transition-colors ${
                      active
                        ? 'bg-[#FDF6F7] border-[#964B5B] text-[#964B5B]'
                        : 'bg-white border-[#E6DDD1] text-[#2C2623]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-medium leading-tight">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
