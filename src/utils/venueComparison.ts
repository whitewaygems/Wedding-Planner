import {
  VENUE_INCLUSION_CATEGORIES,
  VenueComparisonItem,
  VenueComparisonStatus,
  VenueInclusionCategory,
  VenueInclusionEntry,
  VenueInclusionStatus,
} from '../types/wedding';
import { buildCsvContent, generateSecureId } from './thaiFormat';

export const VENUE_STATUS_LABELS: Record<VenueComparisonStatus, string> = {
  considering: 'กำลังพิจารณา',
  visited: 'ไปดูสถานที่แล้ว',
  shortlisted: 'เข้ารอบสุดท้าย',
  selected: 'เลือกสถานที่นี้',
  rejected: 'ตัดออก',
};

export const VENUE_INCLUSION_STATUS_LABELS: Record<VenueInclusionStatus, string> = {
  included: 'รวมในแพ็กเกจ',
  addon: 'จ่ายเพิ่มกับสถานที่',
  missing: 'ไม่มี/หาจ้างเอง',
  not_needed: 'ไม่ใช้ในงานนี้',
};

export const FOOD_STYLE_PRESETS = [
  'โต๊ะจีน',
  'บุฟเฟต์นานาชาติ/ไทย',
  'ค็อกเทล (Cocktail)',
  'เซ็ตเมนู (Sit-down)',
  'บุฟเฟต์ + ซุ้มอาหาร',
  'ค็อกเทล + ซุ้มอาหาร',
  'จัดเลี้ยงภายนอก (Outside Catering)',
] as const;

export const TIME_SLOT_PRESETS = [
  'พิธีเช้า + เลี้ยงเที่ยง',
  'พิธีเช้า + เลี้ยงเย็น (เต็มวัน)',
  'พิธีเช้าเท่านั้น',
  'งานเลี้ยงเย็นเท่านั้น',
  'เหมาสถานที่เต็มวัน',
] as const;

export interface StandardInclusionTemplateItem {
  category: VenueInclusionCategory;
  name: string;
  defaultStatus: VenueInclusionStatus;
}

export const STANDARD_VENUE_INCLUSION_TEMPLATE: StandardInclusionTemplateItem[] = [
  // 1. อาหารและเครื่องดื่ม
  { category: 'food', name: 'อาหารหลักสำหรับแขก (โต๊ะจีน/บุฟเฟต์/ค็อกเทล)', defaultStatus: 'included' },
  { category: 'food', name: 'คอฟฟี่เบรก / ข้าวต้มช่วงพิธีเช้า', defaultStatus: 'missing' },
  { category: 'food', name: 'อาหารเลี้ยงพระสงฆ์ (ภัตตาหารเช้า/เพล)', defaultStatus: 'missing' },
  { category: 'food', name: 'อาหารสำหรับทีมงานและผู้ช่วยงาน', defaultStatus: 'missing' },
  { category: 'food', name: 'น้ำดื่ม น้ำอัดลม และน้ำแข็งไม่จำกัด', defaultStatus: 'included' },
  { category: 'food', name: 'เครื่องดื่มแอลกอฮอล์ / บาร์เครื่องดื่ม', defaultStatus: 'missing' },
  { category: 'food', name: 'ฟรีค่าเปิดขวด / นำเข้าเครื่องดื่มเอง', defaultStatus: 'missing' },

  // 2. พิธีกร นายพิธี และเครื่องเสียง
  { category: 'mc_av', name: 'พิธีกรงานเลี้ยง (MC)', defaultStatus: 'missing' },
  { category: 'mc_av', name: 'นายพิธีไทย / ผู้นำประกอบพิธีเช้า', defaultStatus: 'missing' },
  { category: 'mc_av', name: 'ทีมรันคิวงานแต่ง (Wedding Coordinator)', defaultStatus: 'missing' },
  { category: 'mc_av', name: 'เครื่องเสียง ไมโครโฟน และลำโพงครบชุด', defaultStatus: 'included' },
  { category: 'mc_av', name: 'จอโปรเจกเตอร์ / จอ LED และระบบไฟแสงสี', defaultStatus: 'included' },

  // 3. ขั้นตอนพิธีการที่รองรับ
  { category: 'ceremony_steps', name: 'พิธีสงฆ์ / ตักบาตร / เจริญพระพุทธมนต์', defaultStatus: 'included' },
  { category: 'ceremony_steps', name: 'พิธีแห่ขันหมากและกั้นประตูเงินประตูทอง', defaultStatus: 'included' },
  { category: 'ceremony_steps', name: 'พิธีสู่ขอ หมั้น สวมแหวน และนับสินสอด', defaultStatus: 'included' },
  { category: 'ceremony_steps', name: 'พิธีหลั่งน้ำพระพุทธมนต์ (รดน้ำสังข์)', defaultStatus: 'included' },
  { category: 'ceremony_steps', name: 'พิธียกน้ำชา / รับไหว้ผู้ใหญ่', defaultStatus: 'included' },
  { category: 'ceremony_steps', name: 'พิธีส่งตัวเข้าหอ', defaultStatus: 'missing' },
  { category: 'ceremony_steps', name: 'งานฉลองมงคลสมรส / เปิดตัว / ตัดเค้ก', defaultStatus: 'included' },

  // 4. สิ่งของที่ต้องใช้ในทุกพิธีการ
  { category: 'ceremony_items', name: 'ชุดตั่งรดน้ำสังข์ หอยสังข์ มงคลแฝด และแป้งเจิม', defaultStatus: 'missing' },
  { category: 'ceremony_items', name: 'พานขันหมากเอก-โท พานสินสอด และพานแหวนหมั้น', defaultStatus: 'missing' },
  { category: 'ceremony_items', name: 'ชุดอาสนะพระ โต๊ะหมู่บูชา และอุปกรณ์พิธีสงฆ์', defaultStatus: 'missing' },
  { category: 'ceremony_items', name: 'ชุดยกน้ำชา หมอนรองกราบ และพานรับไหว้', defaultStatus: 'missing' },
  { category: 'ceremony_items', name: 'ป้ายชื่อบ่าวสาว / โลโก้หน้าเวที', defaultStatus: 'missing' },
  { category: 'ceremony_items', name: 'กล่องรับซอง สมุดอวยพร ปากกา และขาตั้งรูป', defaultStatus: 'missing' },
  { category: 'ceremony_items', name: 'เค้กแต่งงาน / แชมเปญทาวเวอร์ / ดรายไอซ์', defaultStatus: 'missing' },

  // 5. การตกแต่งสถานที่และดอกไม้
  { category: 'decor', name: 'Backdrop ถ่ายรูปหน้างาน', defaultStatus: 'missing' },
  { category: 'decor', name: 'ตกแต่งเวทีพิธีเช้าและเวทีงานเลี้ยง', defaultStatus: 'missing' },
  { category: 'decor', name: 'แกลเลอรีรูปภาพและซุ้มทางเดินเข้างาน', defaultStatus: 'missing' },
  { category: 'decor', name: 'ดอกไม้ประดับโต๊ะอาหารแขกและโต๊ะ VIP', defaultStatus: 'missing' },
  { category: 'decor', name: 'ช่อดอกไม้เจ้าสาว พวงมาลัยบ่าวสาว และเข็มกลัด', defaultStatus: 'missing' },
  { category: 'decor', name: 'ป้าย Welcome Sign และไฟประดับบรรยากาศ', defaultStatus: 'missing' },

  // 6. ห้องพัก สิ่งอำนวยความสะดวก และสิทธิ์เสริม
  { category: 'facilities', name: 'ห้องพักบ่าวสาว / ห้องส่งตัว', defaultStatus: 'missing' },
  { category: 'facilities', name: 'ห้องแต่งตัวและห้องพักรับรองญาติ', defaultStatus: 'missing' },
  { category: 'facilities', name: 'ที่จอดรถและบัตรจอดรถฟรีสำหรับแขก', defaultStatus: 'included' },
  { category: 'facilities', name: 'อาหารลองชิมก่อนวันงาน (Food Tasting)', defaultStatus: 'missing' },
  { category: 'facilities', name: 'สิทธิ์ถ่ายภาพพรีเวดดิ้งภายในสถานที่', defaultStatus: 'missing' },
  { category: 'facilities', name: 'ห้องเก็บของและเวลาเข้าเซ็ตอัปล่วงหน้า', defaultStatus: 'missing' },
];

export function createStandardVenueInclusions(): VenueInclusionEntry[] {
  return STANDARD_VENUE_INCLUSION_TEMPLATE.map((item) => ({
    id: generateSecureId(10),
    category: item.category,
    name: item.name,
    status: item.defaultStatus,
    extraCost: 0,
    note: '',
  }));
}

export interface CategoryBreakdown {
  category: VenueInclusionCategory;
  included: number;
  addon: number;
  missing: number;
  notNeeded: number;
  required: number;
  extraCost: number;
}

export interface VenueEconomics {
  effectiveGuestCount: number;
  basePriceRaw: number;
  serviceChargeAmount: number;
  vatAmount: number;
  basePackageNet: number;
  extraGuestsCount: number;
  extraGuestCostNet: number;
  overtimeCost: number;
  addonItemsTotal: number;
  missingSelfSourceTotal: number;
  extraFeesTotal: number;
  additionalCostsTotal: number;
  trueAllInTotal: number;
  costPerGuest: number;
  includedCount: number;
  addonCount: number;
  missingCount: number;
  notNeededCount: number;
  requiredCount: number;
  coveragePct: number;
  unpricedGapCount: number;
  overCapacity: boolean;
  byCategory: Record<VenueInclusionCategory, CategoryBreakdown>;
}

function applyPlusPlusMultiplier(
  amount: number,
  priceIsPlusPlus: boolean,
  serviceChargePct: number,
  vatPct: number
): { serviceCharge: number; vat: number; net: number } {
  const safeBase = Math.max(0, Number(amount) || 0);
  if (!priceIsPlusPlus) {
    return { serviceCharge: 0, vat: 0, net: Math.round(safeBase) };
  }
  const scRate = Math.max(0, Number(serviceChargePct) || 0) / 100;
  const vatRate = Math.max(0, Number(vatPct) || 0) / 100;
  const serviceCharge = Math.round(safeBase * scRate);
  const vat = Math.round((safeBase + serviceCharge) * vatRate);
  return {
    serviceCharge,
    vat,
    net: Math.round(safeBase + serviceCharge + vat),
  };
}

export function calculateVenueEconomics(
  venue: VenueComparisonItem,
  targetGuestCount: number
): VenueEconomics {
  const effectiveGuestCount =
    targetGuestCount > 0 ? Math.round(targetGuestCount) : Math.max(0, Math.round(venue.includedGuests || 0));

  const baseTax = applyPlusPlusMultiplier(
    venue.basePrice,
    Boolean(venue.priceIsPlusPlus),
    venue.serviceChargePct ?? 10,
    venue.vatPct ?? 7
  );

  const includedGuests = Math.max(0, Math.round(Number(venue.includedGuests) || 0));
  const extraGuestsCount =
    includedGuests > 0 && effectiveGuestCount > includedGuests
      ? effectiveGuestCount - includedGuests
      : 0;
  const extraGuestRaw = extraGuestsCount * Math.max(0, Number(venue.extraGuestPrice) || 0);
  const extraGuestTax = applyPlusPlusMultiplier(
    extraGuestRaw,
    Boolean(venue.priceIsPlusPlus),
    venue.serviceChargePct ?? 10,
    venue.vatPct ?? 7
  );

  const overtimeCost = Math.round(
    Math.max(0, Number(venue.overtimeRatePerHour) || 0) *
      Math.max(0, Number(venue.estimatedOvertimeHours) || 0)
  );

  const byCategory = {} as Record<VenueInclusionCategory, CategoryBreakdown>;
  for (const cat of VENUE_INCLUSION_CATEGORIES) {
    byCategory[cat.id] = {
      category: cat.id,
      included: 0,
      addon: 0,
      missing: 0,
      notNeeded: 0,
      required: 0,
      extraCost: 0,
    };
  }

  let includedCount = 0;
  let addonCount = 0;
  let missingCount = 0;
  let notNeededCount = 0;
  let addonItemsTotal = 0;
  let missingSelfSourceTotal = 0;
  let unpricedGapCount = 0;

  for (const entry of venue.inclusions || []) {
    const bucket = byCategory[entry.category] || byCategory.facilities;
    const cost = Math.max(0, Math.round(Number(entry.extraCost) || 0));
    if (entry.status === 'included') {
      includedCount += 1;
      bucket.included += 1;
      bucket.required += 1;
    } else if (entry.status === 'addon') {
      addonCount += 1;
      addonItemsTotal += cost;
      bucket.addon += 1;
      bucket.required += 1;
      bucket.extraCost += cost;
      if (cost === 0) unpricedGapCount += 1;
    } else if (entry.status === 'missing') {
      missingCount += 1;
      missingSelfSourceTotal += cost;
      bucket.missing += 1;
      bucket.required += 1;
      bucket.extraCost += cost;
      if (cost === 0) unpricedGapCount += 1;
    } else {
      notNeededCount += 1;
      bucket.notNeeded += 1;
    }
  }

  const extraFeesTotal = (venue.extraFees || []).reduce(
    (sum, fee) => sum + Math.max(0, Math.round(Number(fee.amount) || 0)),
    0
  );

  const additionalCostsTotal =
    extraGuestTax.net + overtimeCost + addonItemsTotal + missingSelfSourceTotal + extraFeesTotal;
  const trueAllInTotal = baseTax.net + additionalCostsTotal;
  const costPerGuest = effectiveGuestCount > 0 ? Math.round(trueAllInTotal / effectiveGuestCount) : 0;
  const requiredCount = includedCount + addonCount + missingCount;
  const coveragePct = requiredCount > 0 ? Math.round((includedCount / requiredCount) * 100) : 0;
  const overCapacity =
    Number(venue.maxCapacity) > 0 && effectiveGuestCount > Number(venue.maxCapacity);

  return {
    effectiveGuestCount,
    basePriceRaw: Math.max(0, Math.round(Number(venue.basePrice) || 0)),
    serviceChargeAmount: baseTax.serviceCharge,
    vatAmount: baseTax.vat,
    basePackageNet: baseTax.net,
    extraGuestsCount,
    extraGuestCostNet: extraGuestTax.net,
    overtimeCost,
    addonItemsTotal,
    missingSelfSourceTotal,
    extraFeesTotal,
    additionalCostsTotal,
    trueAllInTotal,
    costPerGuest,
    includedCount,
    addonCount,
    missingCount,
    notNeededCount,
    requiredCount,
    coveragePct,
    unpricedGapCount,
    overCapacity,
    byCategory,
  };
}

export interface VenueComparisonEntry {
  venue: VenueComparisonItem;
  economics: VenueEconomics;
  savingsVsMostExpensive: number;
  deltaVsCheapestAllIn: number;
}

export interface VenueComparisonSummary {
  entries: VenueComparisonEntry[];
  cheapestAllInId: string | null;
  cheapestBaseId: string | null;
  lowestPerGuestId: string | null;
  highestCoverageId: string | null;
  mostExpensiveAllInTotal: number;
  cheapestAllInTotal: number;
  hiddenCostTrap: boolean;
  hiddenCostTrapDetail: {
    cheapestBaseName: string;
    cheapestBasePrice: number;
    cheapestBaseAllIn: number;
    cheapestAllInName: string;
    cheapestAllInTotal: number;
    savings: number;
  } | null;
}

export function compareVenues(
  venues: VenueComparisonItem[],
  targetGuestCount: number
): VenueComparisonSummary {
  const rawEntries = venues.map((venue) => ({
    venue,
    economics: calculateVenueEconomics(venue, targetGuestCount),
  }));

  const activePool = rawEntries.filter((e) => e.venue.status !== 'rejected');
  const pool = activePool.length > 0 ? activePool : rawEntries;

  if (pool.length === 0) {
    return {
      entries: [],
      cheapestAllInId: null,
      cheapestBaseId: null,
      lowestPerGuestId: null,
      highestCoverageId: null,
      mostExpensiveAllInTotal: 0,
      cheapestAllInTotal: 0,
      hiddenCostTrap: false,
      hiddenCostTrapDetail: null,
    };
  }

  const pricedPool = pool.filter((e) => e.economics.trueAllInTotal > 0);
  const costPool = pricedPool.length > 0 ? pricedPool : pool;

  const cheapestAllIn = [...costPool].sort(
    (a, b) => a.economics.trueAllInTotal - b.economics.trueAllInTotal
  )[0];
  const mostExpensiveAllIn = [...costPool].sort(
    (a, b) => b.economics.trueAllInTotal - a.economics.trueAllInTotal
  )[0];

  const basePricedPool = pool.filter((e) => e.economics.basePriceRaw > 0);
  const cheapestBase =
    basePricedPool.length > 0
      ? [...basePricedPool].sort((a, b) => a.economics.basePriceRaw - b.economics.basePriceRaw)[0]
      : cheapestAllIn;

  const perGuestPool = pool.filter((e) => e.economics.costPerGuest > 0);
  const lowestPerGuest =
    perGuestPool.length > 0
      ? [...perGuestPool].sort((a, b) => a.economics.costPerGuest - b.economics.costPerGuest)[0]
      : null;

  const coveragePool = pool.filter((e) => e.economics.requiredCount > 0);
  const highestCoverage =
    coveragePool.length > 0
      ? [...coveragePool].sort((a, b) => {
          if (b.economics.coveragePct !== a.economics.coveragePct) {
            return b.economics.coveragePct - a.economics.coveragePct;
          }
          return a.economics.trueAllInTotal - b.economics.trueAllInTotal;
        })[0]
      : null;

  const entries: VenueComparisonEntry[] = rawEntries.map((item) => ({
    ...item,
    savingsVsMostExpensive: Math.max(
      0,
      mostExpensiveAllIn.economics.trueAllInTotal - item.economics.trueAllInTotal
    ),
    deltaVsCheapestAllIn: Math.max(
      0,
      item.economics.trueAllInTotal - cheapestAllIn.economics.trueAllInTotal
    ),
  }));

  const hiddenCostTrap =
    pool.length >= 2 &&
    Boolean(cheapestBase && cheapestAllIn) &&
    cheapestBase.venue.id !== cheapestAllIn.venue.id &&
    cheapestBase.economics.trueAllInTotal > cheapestAllIn.economics.trueAllInTotal;

  const hiddenCostTrapDetail = hiddenCostTrap
    ? {
        cheapestBaseName: cheapestBase.venue.name,
        cheapestBasePrice: cheapestBase.economics.basePriceRaw,
        cheapestBaseAllIn: cheapestBase.economics.trueAllInTotal,
        cheapestAllInName: cheapestAllIn.venue.name,
        cheapestAllInTotal: cheapestAllIn.economics.trueAllInTotal,
        savings: cheapestBase.economics.trueAllInTotal - cheapestAllIn.economics.trueAllInTotal,
      }
    : null;

  return {
    entries,
    cheapestAllInId: pricedPool.length > 0 ? cheapestAllIn.venue.id : null,
    cheapestBaseId: basePricedPool.length > 0 ? cheapestBase.venue.id : null,
    lowestPerGuestId: lowestPerGuest ? lowestPerGuest.venue.id : null,
    highestCoverageId: highestCoverage ? highestCoverage.venue.id : null,
    mostExpensiveAllInTotal: mostExpensiveAllIn.economics.trueAllInTotal,
    cheapestAllInTotal: cheapestAllIn.economics.trueAllInTotal,
    hiddenCostTrap,
    hiddenCostTrapDetail,
  };
}

export function buildVenueComparisonCsv(
  venues: VenueComparisonItem[],
  targetGuestCount: number
): string {
  const summary = compareVenues(venues, targetGuestCount);
  return buildCsvContent(
    [
      'ชื่อสถานที่',
      'แพ็กเกจ',
      'ทำเล',
      'สถานะ',
      'ช่วงเวลาจัดงาน',
      'เวลาเริ่ม-จบ',
      'จำนวนแขกที่ใช้เทียบ',
      'ราคาตั้งต้น (บาท)',
      'SC+VAT (บาท)',
      'ราคาแพ็กเกจสุทธิ (บาท)',
      'ค่าแขกเพิ่ม (บาท)',
      'ค่าล่วงเวลา (บาท)',
      'จ่ายเพิ่มกับสถานที่ (บาท)',
      'ต้องหาจ้างเองภายนอก (บาท)',
      'ค่านำเข้า/ค่าอื่น ๆ (บาท)',
      'ราคารวมสุทธิทั้งหมด (บาท)',
      'เฉลี่ยต่อแขก (บาท/ท่าน)',
      'รวมในแพ็กเกจ (รายการ)',
      'ต้องจ่ายเพิ่ม/หาเอง (รายการ)',
      'ความครบของแพ็กเกจ (%)',
      'รูปแบบอาหาร',
      'ที่จอดรถ',
      'จุดเด่น',
      'ข้อควรระวัง',
    ],
    summary.entries.map(({ venue, economics }) => [
      venue.name,
      venue.packageName,
      venue.location,
      VENUE_STATUS_LABELS[venue.status],
      venue.timeSlotLabel,
      venue.eventStartTime || venue.eventEndTime
        ? `${venue.eventStartTime || '-'} - ${venue.eventEndTime || '-'}`
        : '',
      economics.effectiveGuestCount,
      economics.basePriceRaw,
      economics.serviceChargeAmount + economics.vatAmount,
      economics.basePackageNet,
      economics.extraGuestCostNet,
      economics.overtimeCost,
      economics.addonItemsTotal,
      economics.missingSelfSourceTotal,
      economics.extraFeesTotal,
      economics.trueAllInTotal,
      economics.costPerGuest,
      economics.includedCount,
      economics.addonCount + economics.missingCount,
      economics.coveragePct,
      venue.foodStyle,
      venue.parkingSpaces,
      venue.pros,
      venue.cons,
    ])
  );
}
