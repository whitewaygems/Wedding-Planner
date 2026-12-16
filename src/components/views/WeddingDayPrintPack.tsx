import React from 'react';
import { WorkspaceState } from '../../lib/weddingService';
import { formatBaht, formatThaiDate } from '../../utils/thaiFormat';
import { calculateReverseMorningSchedule } from '../../utils/operationsLogic';
import { derivePartyNames } from '../../utils/planningLogic';

interface WeddingDayPrintPackProps {
  workspace: WorkspaceState;
  active: boolean;
}

export function WeddingDayPrintPack({ workspace, active }: WeddingDayPrintPackProps) {
  if (!active || !workspace.wedding) return null;

  const wedding = workspace.wedding;
  const { party1Name, party2Name } = derivePartyNames(wedding);
  const sortedSchedule = [...workspace.scheduleItems].sort((a, b) =>
    (a.timeStart || '').localeCompare(b.timeStart || '')
  );
  const sortedAuspicious = [...workspace.auspiciousItems].sort((a, b) =>
    `${a.date} ${a.timeStart}`.localeCompare(`${b.date} ${b.timeStart}`)
  );

  const morningTarget = wedding.morningTargetTime || '08:09';
  const party1Steps = calculateReverseMorningSchedule(
    workspace.morningPrepItems,
    morningTarget,
    'party1'
  );
  const party2Steps = calculateReverseMorningSchedule(
    workspace.morningPrepItems,
    morningTarget,
    'party2'
  );
  const allMorningSteps = [
    ...party1Steps.map((s) => ({ ...s, partyLabel: party1Name })),
    ...party2Steps.map((s) => ({ ...s, partyLabel: party2Name })),
  ].sort((a, b) => a.startMinutes - b.startMinutes);

  // Group outbound envelopes by holder
  const envelopesByHolder = new Map<string, typeof workspace.outboundEnvelopes>();
  for (const env of workspace.outboundEnvelopes) {
    const holder = env.holder.trim() || 'ยังไม่ระบุผู้ถือ';
    const arr = envelopesByHolder.get(holder) || [];
    arr.push(env);
    envelopesByHolder.set(holder, arr);
  }

  // Group emergency kit by category
  const kitByCat = new Map<string, typeof workspace.emergencyKitItems>();
  for (const k of workspace.emergencyKitItems) {
    const cat = k.category || 'ของใช้ทั่วไป';
    const arr = kitByCat.get(cat) || [];
    arr.push(k);
    kitByCat.set(cat, arr);
  }

  const emergencyContacts = workspace.dayOps.filter(
    (d) => d.kind === 'emergency' || d.kind === 'crew'
  );

  return (
    <div className="wedding-day-print-pack hidden print:block text-[#1E1A18] bg-white p-4 space-y-6 text-xs">
      <header className="border-b-2 border-[#2C2623] pb-3">
        <h1 className="text-xl font-bold">ชุดเอกสารสำรองวันงาน — {wedding.coupleNames}</h1>
        <p className="mt-1 text-sm">
          วันงาน:{' '}
          {wedding.weddingDateTBD ? 'ยังไม่กำหนดวัน' : formatThaiDate(wedding.weddingDate, true)} ·
          สถานที่: {wedding.venueName || 'ยังไม่ระบุ'}
        </p>
        {wedding.venueAddress && <p className="text-xs text-[#555]">{wedding.venueAddress}</p>}
      </header>

      {/* 1. คิววันงาน */}
      <section className="space-y-2 break-inside-avoid">
        <h2 className="text-base font-bold border-b border-[#CCC] pb-1">
          1. คิววันงาน ({sortedSchedule.length} รายการ)
        </h2>
        {sortedSchedule.length === 0 ? (
          <p className="text-[#666]">ยังไม่มีรายการคิววันงาน</p>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-[#999] text-left">
                <th className="py-1 pr-2 w-24">เวลา</th>
                <th className="py-1 pr-2">กิจกรรม</th>
                <th className="py-1 pr-2">สถานที่</th>
                <th className="py-1">ผู้รับผิดชอบ</th>
              </tr>
            </thead>
            <tbody>
              {sortedSchedule.map((s) => (
                <tr key={s.id} className="border-b border-[#E5E5E5]">
                  <td className="py-1 pr-2 font-medium">
                    {s.timeStart}
                    {s.timeEnd ? `-${s.timeEnd}` : ''}
                  </td>
                  <td className="py-1 pr-2">
                    {s.title}
                    {s.notes ? ` (${s.notes})` : ''}
                  </td>
                  <td className="py-1 pr-2">{s.location || '—'}</td>
                  <td className="py-1">{s.owner || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* 2. ตารางฤกษ์ */}
      <section className="space-y-2 break-inside-avoid">
        <h2 className="text-base font-bold border-b border-[#CCC] pb-1">
          2. ตารางฤกษ์ ({sortedAuspicious.length} รายการ)
        </h2>
        {sortedAuspicious.length === 0 ? (
          <p className="text-[#666]">ยังไม่มีรายการฤกษ์</p>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-[#999] text-left">
                <th className="py-1 pr-2">เวลา</th>
                <th className="py-1 pr-2">พิธี</th>
                <th className="py-1 pr-2">ประเภท</th>
                <th className="py-1">สถานที่ / หมายเหตุ</th>
              </tr>
            </thead>
            <tbody>
              {sortedAuspicious.map((a) => (
                <tr key={a.id} className="border-b border-[#E5E5E5]">
                  <td className="py-1 pr-2 font-medium">
                    {a.date ? `${formatThaiDate(a.date)} ` : ''}
                    {a.timeStart}
                    {a.timeEnd ? `-${a.timeEnd}` : ''}
                  </td>
                  <td className="py-1 pr-2 font-semibold">{a.ceremonyTitle}</td>
                  <td className="py-1 pr-2">{a.kind === 'auspicious' ? 'ฤกษ์ดี' : 'ฤกษ์สะดวก'}</td>
                  <td className="py-1">{[a.location, a.notes].filter(Boolean).join(' · ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* 3. ตารางเตรียมตัวเช้าวันงาน */}
      <section className="space-y-2 break-inside-avoid">
        <h2 className="text-base font-bold border-b border-[#CCC] pb-1">
          3. ตารางเตรียมตัวเช้าวันงาน (เวลาเป้าหมาย {morningTarget} น.)
        </h2>
        {allMorningSteps.length === 0 ? (
          <p className="text-[#666]">ยังไม่มีรายการเตรียมตัวเช้าวันงาน</p>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-[#999] text-left">
                <th className="py-1 pr-2 w-24">เวลา</th>
                <th className="py-1 pr-2">กิจกรรม</th>
                <th className="py-1 pr-2">ฝ่าย</th>
                <th className="py-1">ผู้ดูแล / สถานที่</th>
              </tr>
            </thead>
            <tbody>
              {allMorningSteps.map((entry) => (
                <tr key={entry.item.id} className="border-b border-[#E5E5E5]">
                  <td className="py-1 pr-2 font-medium">
                    {entry.startTime}-{entry.endTime}
                  </td>
                  <td className="py-1 pr-2">{entry.item.title}</td>
                  <td className="py-1 pr-2">{entry.partyLabel}</td>
                  <td className="py-1">
                    {[entry.item.owner, entry.item.location].filter(Boolean).join(' · ') || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* 4. ทีมผู้ช่วยและเบอร์โทรฉุกเฉิน */}
      <section className="space-y-2 break-inside-avoid">
        <h2 className="text-base font-bold border-b border-[#CCC] pb-1">
          4. ทีมผู้ช่วยงานและเบอร์โทรสำคัญ ({workspace.helpers.length + emergencyContacts.length})
        </h2>
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[#999] text-left">
              <th className="py-1 pr-2">ชื่อ</th>
              <th className="py-1 pr-2">บทบาท / หน้าที่</th>
              <th className="py-1 pr-2">เบอร์โทร</th>
              <th className="py-1">เวลานัด / จุดนัด</th>
            </tr>
          </thead>
          <tbody>
            {workspace.helpers.map((h) => (
              <tr key={h.id} className="border-b border-[#E5E5E5]">
                <td className="py-1 pr-2 font-medium">{h.name}</td>
                <td className="py-1 pr-2">{[h.role, h.duties].filter(Boolean).join(' — ')}</td>
                <td className="py-1 pr-2 font-semibold">{h.phone || '—'}</td>
                <td className="py-1">
                  {[h.meetingTime, h.meetingPoint].filter(Boolean).join(' · ') || '—'}
                </td>
              </tr>
            ))}
            {emergencyContacts.map((c) => (
              <tr key={c.id} className="border-b border-[#E5E5E5]">
                <td className="py-1 pr-2 font-medium">{c.title}</td>
                <td className="py-1 pr-2">{c.detail || 'เบอร์ติดต่อสำคัญวันงาน'}</td>
                <td className="py-1 pr-2 font-semibold">{c.phone || '—'}</td>
                <td className="py-1">—</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* 5. ชุดฉุกเฉินวันงาน */}
      <section className="space-y-2 break-inside-avoid">
        <h2 className="text-base font-bold border-b border-[#CCC] pb-1">
          5. ชุดฉุกเฉินวันงาน ({workspace.emergencyKitItems.length} รายการ)
        </h2>
        {kitByCat.size === 0 ? (
          <p className="text-[#666]">ยังไม่มีรายการชุดฉุกเฉิน</p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {Array.from(kitByCat.entries()).map(([cat, list]) => (
              <div key={cat} className="border border-[#DDD] rounded p-2">
                <p className="font-bold mb-1">{cat}</p>
                <ul className="space-y-0.5">
                  {list.map((item) => (
                    <li key={item.id}>
                      [{item.prepared ? '✓' : ' '}] {item.name}
                      {item.holder ? ` (${item.holder})` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 6. ซองที่ต้องจ่ายวันงาน */}
      <section className="space-y-2 break-inside-avoid">
        <h2 className="text-base font-bold border-b border-[#CCC] pb-1">
          6. ซองที่ต้องจ่ายวันงาน (แยกตามผู้ถือ)
        </h2>
        {envelopesByHolder.size === 0 ? (
          <p className="text-[#666]">ยังไม่มีรายการซองที่ต้องจ่าย</p>
        ) : (
          Array.from(envelopesByHolder.entries()).map(([holder, envs]) => {
            const totalAmt = envs.reduce((s, e) => s + e.quantity * e.amountPerEnvelope, 0);
            const totalQty = envs.reduce((s, e) => s + e.quantity, 0);
            return (
              <div key={holder} className="border border-[#DDD] rounded p-2 space-y-1">
                <p className="font-bold">
                  ผู้ถือ: {holder} — รวม {totalQty} ซอง ({formatBaht(totalAmt)})
                </p>
                <table className="w-full border-collapse">
                  <tbody>
                    {envs.map((e) => (
                      <tr key={e.id} className="border-t border-[#EEE]">
                        <td className="py-0.5 pr-2">
                          {e.recipient} ({e.category})
                        </td>
                        <td className="py-0.5 pr-2">{e.ceremonyPhase || '—'}</td>
                        <td className="py-0.5 pr-2 text-right">
                          {e.quantity} × {formatBaht(e.amountPerEnvelope)}
                        </td>
                        <td className="py-0.5 text-right font-semibold">
                          {formatBaht(e.quantity * e.amountPerEnvelope)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
