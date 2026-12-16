import React, { useState } from 'react';
import { Download, Share, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../../utils/usePWAInstall';
import { BTN_SECONDARY, ModalDialog } from './CommonUI';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { canPromptInstall, isIOS, isInstalled, promptInstall } = usePWAInstall();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  if (isInstalled) return null;
  if (!canPromptInstall && !isIOS) return null;

  const handleClick = async () => {
    if (canPromptInstall) {
      await promptInstall();
    } else if (isIOS) {
      setIosGuideOpen(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DDD3C5] bg-white text-[#2C2623] text-xs font-medium hover:bg-[#F3EDE3] min-h-[44px] whitespace-nowrap shrink-0'
            : BTN_SECONDARY
        }
        data-testid="pwa-install-btn"
      >
        {canPromptInstall ? (
          <Download className="w-4 h-4 text-[#964B5B]" aria-hidden="true" />
        ) : (
          <Smartphone className="w-4 h-4 text-[#964B5B]" aria-hidden="true" />
        )}
        <span>{canPromptInstall ? 'ติดตั้งแอป' : 'เพิ่มลงหน้าจอหลัก'}</span>
      </button>

      <ModalDialog
        open={iosGuideOpen}
        title="เพิ่มแอปลงหน้าจอหลัก (iPhone / iPad)"
        onClose={() => setIosGuideOpen(false)}
      >
        <div className="space-y-4 text-sm text-[#2C2623]">
          <p className="text-[#6B6058]">
            ติดตั้งแอปวันวิวาห์ไว้บนหน้าจอหลักเพื่อเปิดใช้งานได้รวดเร็วในวันงานเหมือนแอปทั่วไป:
          </p>
          <ol className="space-y-3 list-decimal pl-5">
            <li>
              เปิดหน้านี้ด้วย <strong>Safari</strong> แล้วแตะปุ่ม{' '}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F3EDE3] font-medium">
                <Share className="w-3.5 h-3.5" aria-hidden="true" />
                แชร์ (Share)
              </span>{' '}
              ที่แถบด้านล่าง
            </li>
            <li>
              เลื่อนลงแล้วเลือก <strong>"เพิ่มไปยังหน้าจอโฮม" (Add to Home Screen)</strong>
            </li>
            <li>
              แตะปุ่ม <strong>"เพิ่ม" (Add)</strong> มุมขวาบน จากนั้นเปิดแอปจากไอคอนบนหน้าจอหลักได้เลย
            </li>
          </ol>
        </div>
      </ModalDialog>
    </>
  );
}
