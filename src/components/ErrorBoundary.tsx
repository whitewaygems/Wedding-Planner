import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = 'เกิดข้อผิดพลาดที่ไม่คาดคิด กรุณารีเฟรชหน้าจอเพื่อลองใหม่อีกครั้ง';
    if (error.message.includes('Missing or insufficient permissions') || error.message.includes('permission-denied')) {
      message = 'คุณไม่มีสิทธิ์เข้าถึงหรือแก้ไขข้อมูลส่วนนี้ กรุณาตรวจสอบสิทธิ์สมาชิกกับเจ้าของงาน';
    } else if (error.message.includes('Quota exceeded')) {
      message = 'ใช้งานเกินโควตาฐานข้อมูลรายวัน ระบบจะรีเซ็ตโควตาในวันถัดไป';
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E6DDD1] rounded-2xl p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-[#FBECEE] text-[#964B5B] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-semibold text-[#2C2623] mb-2">ไม่สามารถแสดงหน้านี้ได้ชั่วคราว</h1>
            <p className="text-sm text-[#6B6058] leading-relaxed mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#964B5B] text-white text-sm font-medium hover:bg-[#7F3D4B] transition-colors min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              โหลดหน้าใหม่
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
