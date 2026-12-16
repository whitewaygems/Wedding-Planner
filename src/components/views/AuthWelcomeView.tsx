import React, { useState } from 'react';
import { ArrowRight, CalendarHeart, CheckCircle2, ExternalLink, ShieldCheck, Users } from 'lucide-react';
import { ImageWithFallback, InlineAlert } from '../ui/CommonUI';
import {
  isIosBrowser,
  isSameOriginNetlifyHost,
  isStandalonePwa,
  NETLIFY_CANONICAL_URL,
} from '../../lib/firebase';

const HERO_FLORAL = '/src/assets/images/wedding_hero_floral_1797308234488.jpg';

export function AuthWelcomeView({
  onSignIn,
  loading,
  error,
}: {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
}) {
  const [signingIn, setSigningIn] = useState(false);
  const showIosCanonicalBanner = isIosBrowser() && !isSameOriginNetlifyHost;
  const showIosStandaloneHint = isIosBrowser() && isStandalonePwa();

  const handleGoogleClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#2C2623] flex flex-col">
      {/* Top Bar Contract: 3 zones */}
      <header className="w-full border-b border-[#E6DDD1] bg-[#FAF7F2]/90 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a href="/" className="font-serif text-xl font-semibold tracking-tight text-[#2C2623] whitespace-nowrap shrink-0">
            วันวิวาห์
          </a>
          <nav className="hidden md:flex items-center gap-6 text-sm text-[#6B6058]" aria-label="จุดเด่นของระบบ">
            <a href="#highlights" className="hover:text-[#2C2623] transition-colors whitespace-nowrap shrink-0">
              พิธีการไทย
            </a>
            <a href="#highlights" className="hover:text-[#2C2623] transition-colors whitespace-nowrap shrink-0">
              งบและแขก
            </a>
            <a href="#highlights" className="hover:text-[#2C2623] transition-colors whitespace-nowrap shrink-0">
              การ์ดเชิญ RSVP
            </a>
            <a href="#security" className="hover:text-[#2C2623] transition-colors whitespace-nowrap shrink-0">
              ความเป็นส่วนตัว
            </a>
          </nav>
          <button
            type="button"
            onClick={handleGoogleClick}
            disabled={loading || signingIn}
            className="px-4 py-2 rounded-xl bg-[#964B5B] text-white text-sm font-medium hover:bg-[#7F3D4B] disabled:opacity-50 transition-colors min-h-[44px] whitespace-nowrap shrink-0"
          >
            {signingIn || loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วย Google'}
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm text-[#5F7A61] font-medium mb-3">
                ระบบวางแผนงานแต่งงานไทยสำหรับคู่บ่าวสาวทุกคู่
              </p>
              <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#2C2623] leading-[1.2] tracking-tight">
                วางแผนวันสำคัญอย่างเป็นระบบ ตั้งแต่วันแรกจนจบงาน
              </h1>
              <p className="mt-5 text-base text-[#5C534C] leading-relaxed max-w-xl">
                รวบรวมเช็กลิสต์ตามช่วงเวลา ลำดับพิธีไทย งบประมาณเป็นบาท ผังโต๊ะแขก การ์ดเชิญออนไลน์พร้อม RSVP และคิวงานรายนาที ทำงานร่วมกับคู่รักและทีมผู้ช่วยได้ในที่เดียว
              </p>

              {showIosCanonicalBanner && (
                <div className="mt-5 rounded-2xl border border-[#E5C992] bg-[#FFFBEB] p-4 space-y-2.5 text-sm text-[#78350F]">
                  <p className="font-semibold">
                    ใช้งานบน iPhone / iPad กรุณาเปิดผ่านลิงก์เว็บหลักโดยตรง
                  </p>
                  <p className="text-xs leading-relaxed">
                    Safari บล็อกการล็อกอิน Google ข้ามโดเมนจากลิงก์ตัวอย่าง (missing initial state) กดปุ่มด้านล่างเพื่อเปิดเว็บหลักที่ตั้งค่า Proxy ไว้เรียบร้อยแล้ว
                  </p>
                  <a
                    href={NETLIFY_CANONICAL_URL}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#92400E] text-white text-xs font-medium hover:bg-[#78350F] min-h-[40px]"
                  >
                    <span>เปิด {NETLIFY_CANONICAL_URL.replace('https://', '')}</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              )}

              {showIosStandaloneHint && (
                <div className="mt-4 rounded-2xl border border-[#E6DDD1] bg-white p-3.5 text-xs text-[#5C534C] leading-relaxed">
                  หากกดล็อกอินจากไอคอนหน้าจอโฮมบน iPhone แล้วติดขัด แนะนำให้เปิด{' '}
                  <a href={NETLIFY_CANONICAL_URL} className="text-[#964B5B] underline font-medium">
                    {NETLIFY_CANONICAL_URL.replace('https://', '')}
                  </a>{' '}
                  ในแอป Safari โดยตรงแล้วล็อกอินครับ
                </div>
              )}

              {error && (
                <div className="mt-5 space-y-2.5">
                  <InlineAlert tone="error" message={error} />
                  <p className="text-xs text-[#6B6058] leading-relaxed">
                    หากใช้งานผ่านหน้าต่างตัวอย่าง (Preview) หรือเบราว์เซอร์บล็อกป๊อปอัป แนะนำให้{' '}
                    <a
                      href={isSameOriginNetlifyHost ? window.location.href : NETLIFY_CANONICAL_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#964B5B] underline font-medium hover:text-[#7F3D4B]"
                    >
                      เปิดเว็บหลักในแท็บใหม่โดยตรง
                    </a>{' '}
                    แล้วกดเข้าสู่ระบบด้วย Google อีกครั้ง
                  </p>
                </div>
              )}

              <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={handleGoogleClick}
                  disabled={loading || signingIn}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#964B5B] text-white text-sm font-medium hover:bg-[#7F3D4B] disabled:opacity-50 transition-colors min-h-[48px] whitespace-nowrap"
                >
                  <span>
                    {signingIn || loading ? 'กำลังเชื่อมต่อบัญชี Google...' : 'เริ่มต้นใช้งานด้วย Google'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-3 text-xs text-[#6B6058]">
                ข้อมูลบันทึกลงฐานข้อมูล Cloud Firestore โดยอัตโนมัติ แยกสิทธิ์เจ้าของงาน ผู้แก้ไข และผู้ดูอย่างเดียว
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] sm:min-h-[380px] rounded-3xl overflow-hidden border border-[#E6DDD1] bg-[#F3EDE3]">
                <ImageWithFallback
                  src={HERO_FLORAL}
                  alt="พวงมาลัยดอกมะลิ กุหลาบสีชมพูหม่น และใบยูคาลิปตัสบนผ้าลินินสีครีม"
                  className="w-full h-full object-cover"
                  fallbackTitle="วันวิวาห์ — วางแผนงานแต่งงานไทย"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Highlights Strip */}
        <section id="highlights" className="border-t border-[#E6DDD1] bg-white/70">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div>
                <CalendarHeart className="w-5 h-5 text-[#964B5B] mb-3" aria-hidden="true" />
                <h2 className="font-serif text-lg font-semibold text-[#2C2623]">
                  เทมเพลตงานแต่งงานไทยครบถ้วน
                </h2>
                <p className="mt-2 text-sm text-[#6B6058] leading-relaxed">
                  รองรับตั้งแต่ดูฤกษ์ สู่ขอ แห่ขันหมาก หมั้น พิธีสงฆ์ รดน้ำสังข์ ผูกข้อไม้ข้อมือ งานฉลอง จนถึง After party ปรับแก้ได้ทุกรายการ
                </p>
              </div>

              <div>
                <Users className="w-5 h-5 text-[#5F7A61] mb-3" aria-hidden="true" />
                <h2 className="font-serif text-lg font-semibold text-[#2C2623]">
                  ทำงานร่วมกันและรับ RSVP ออนไลน์
                </h2>
                <p className="mt-2 text-sm text-[#6B6058] leading-relaxed">
                  เชิญคู่รักหรือทีมผู้ช่วยเข้ามาแก้ไขงานเดียวกันได้ พร้อมหน้าการ์ดเชิญสาธารณะ ลิงก์และ QR Code ให้แขกตอบรับโดยไม่ต้องล็อกอิน
                </p>
              </div>

              <div id="security">
                <ShieldCheck className="w-5 h-5 text-[#964B5B] mb-3" aria-hidden="true" />
                <h2 className="font-serif text-lg font-semibold text-[#2C2623]">
                  แยกข้อมูลส่วนตัวกับหน้าสาธารณะชัดเจน
                </h2>
                <p className="mt-2 text-sm text-[#6B6058] leading-relaxed">
                  หน้าการ์ดเชิญแสดงเฉพาะกำหนดการ แผนที่ ภาพและ Dress code ไม่เปิดเผยรายชื่อแขก งบประมาณ หรือยอดเงินซอง
                </p>
              </div>
            </div>

            <div className="mt-10 pt-8 border-t border-[#E6DDD1] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#6B6058]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#5F7A61]" aria-hidden="true" />
                วันที่แบบ พ.ศ. และสกุลเงินบาท
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#5F7A61]" aria-hidden="true" />
                นำเข้าและส่งออก CSV / พิมพ์ PDF ภาษาไทยคมชัด
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#5F7A61]" aria-hidden="true" />
                ออกแบบให้ใช้งานสะดวกทั้งมือถือและคอมพิวเตอร์
              </span>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E6DDD1] pt-6 pb-28 sm:pb-6 text-center text-xs text-[#6B6058]">
        วันวิวาห์ — ระบบช่วยวางแผนงานแต่งงานไทยสำหรับคู่บ่าวสาว
      </footer>
    </div>
  );
}
