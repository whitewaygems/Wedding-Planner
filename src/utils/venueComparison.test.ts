import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVenueComparisonCsv,
  calculateVenueEconomics,
  compareVenues,
  createStandardVenueInclusions,
  STANDARD_VENUE_INCLUSION_TEMPLATE,
} from './venueComparison';
import { VENUE_INCLUSION_CATEGORIES, VenueComparisonItem } from '../types/wedding';

function makeVenue(overrides: Partial<VenueComparisonItem>): VenueComparisonItem {
  return {
    id: overrides.id || 'v1',
    name: overrides.name || 'สถานที่ทดสอบ',
    packageName: overrides.packageName || 'แพ็กเกจมาตรฐาน',
    location: overrides.location || 'กรุงเทพฯ',
    status: overrides.status || 'considering',
    contactName: '',
    phone: '',
    websiteUrl: '',
    maxCapacity: overrides.maxCapacity ?? 250,
    parkingSpaces: '',
    timeSlotLabel: overrides.timeSlotLabel || 'พิธีเช้า + เลี้ยงเที่ยง',
    setupTime: '05:30',
    eventStartTime: '07:00',
    eventEndTime: '14:30',
    includedHours: 7,
    overtimeRatePerHour: overrides.overtimeRatePerHour ?? 0,
    estimatedOvertimeHours: overrides.estimatedOvertimeHours ?? 0,
    foodStyle: overrides.foodStyle || 'โต๊ะจีน',
    foodSummary: '',
    basePrice: overrides.basePrice ?? 200000,
    priceIsPlusPlus: overrides.priceIsPlusPlus ?? false,
    serviceChargePct: overrides.serviceChargePct ?? 10,
    vatPct: overrides.vatPct ?? 7,
    includedGuests: overrides.includedGuests ?? 200,
    extraGuestPrice: overrides.extraGuestPrice ?? 1000,
    depositAmount: 50000,
    inclusions: overrides.inclusions || [],
    extraFees: overrides.extraFees || [],
    pros: '',
    cons: '',
    notes: '',
    budgetSyncedId: '',
  };
}

describe('venueComparison calculator', () => {
  it('calculates Thai hotel ++ compounding (10% SC then 7% VAT = 17.7%) accurately', () => {
    const venue = makeVenue({
      basePrice: 200000,
      priceIsPlusPlus: true,
      serviceChargePct: 10,
      vatPct: 7,
      includedGuests: 200,
    });
    const econ = calculateVenueEconomics(venue, 200);
    assert.equal(econ.serviceChargeAmount, 20000);
    assert.equal(econ.vatAmount, 15400);
    assert.equal(econ.basePackageNet, 235400);
    assert.equal(econ.trueAllInTotal, 235400);
    assert.equal(econ.costPerGuest, 1177);
  });

  it('adds extra guests, overtime, add-on items, missing self-sourced items, and bring-in fees into True All-In Cost', () => {
    const venue = makeVenue({
      basePrice: 180000,
      priceIsPlusPlus: false,
      includedGuests: 150,
      extraGuestPrice: 1000,
      overtimeRatePerHour: 5000,
      estimatedOvertimeHours: 2,
      inclusions: [
        { id: '1', category: 'food', name: 'อาหารหลัก', status: 'included', extraCost: 0, note: '' },
        { id: '2', category: 'mc_av', name: 'พิธีกร MC', status: 'missing', extraCost: 12000, note: '' },
        { id: '3', category: 'decor', name: 'Backdrop', status: 'addon', extraCost: 25000, note: '' },
        { id: '4', category: 'ceremony_steps', name: 'พิธีส่งตัว', status: 'not_needed', extraCost: 99999, note: '' },
      ],
      extraFees: [
        { id: 'f1', label: 'ค่านำเข้าตกแต่งภายนอก', amount: 15000 },
        { id: 'f2', label: 'ค่าเปิดขวด', amount: 5000 },
      ],
    });

    // Target 180 guests => 30 extra guests * 1,000 = 30,000
    const econ = calculateVenueEconomics(venue, 180);
    assert.equal(econ.extraGuestsCount, 30);
    assert.equal(econ.extraGuestCostNet, 30000);
    assert.equal(econ.overtimeCost, 10000);
    assert.equal(econ.addonItemsTotal, 25000);
    assert.equal(econ.missingSelfSourceTotal, 12000);
    assert.equal(econ.extraFeesTotal, 20000);
    // not_needed item cost (99999) MUST be excluded
    assert.equal(econ.trueAllInTotal, 180000 + 30000 + 10000 + 25000 + 12000 + 20000);
    assert.equal(econ.requiredCount, 3);
    assert.equal(econ.includedCount, 1);
    assert.equal(econ.coveragePct, 33);
  });

  it('detects hiddenCostTrap when cheaper base price ends up MORE expensive all-in than an all-inclusive venue', () => {
    const cheapBaseVenue = makeVenue({
      id: 'cheap-base',
      name: 'สถานที่ A (ราคาตั้งต้นถูก)',
      basePrice: 180000,
      priceIsPlusPlus: true, // +31,860 => 211,860
      includedGuests: 200,
      inclusions: [
        { id: '1', category: 'food', name: 'อาหาร', status: 'included', extraCost: 0, note: '' },
        { id: '2', category: 'decor', name: 'ตกแต่ง', status: 'missing', extraCost: 45000, note: '' },
        { id: '3', category: 'mc_av', name: 'พิธีกร+รันคิว', status: 'missing', extraCost: 18000, note: '' },
        { id: '4', category: 'ceremony_items', name: 'อุปกรณ์พิธีเช้า', status: 'addon', extraCost: 15000, note: '' },
      ],
      extraFees: [{ id: 'e1', label: 'ค่านำเข้าตกแต่ง', amount: 20000 }],
    });

    const allInclusiveVenue = makeVenue({
      id: 'all-in',
      name: 'สถานที่ B (แพ็กเกจครบ Net)',
      basePrice: 250000,
      priceIsPlusPlus: false,
      includedGuests: 200,
      inclusions: [
        { id: '1', category: 'food', name: 'อาหาร', status: 'included', extraCost: 0, note: '' },
        { id: '2', category: 'decor', name: 'ตกแต่ง', status: 'included', extraCost: 0, note: '' },
        { id: '3', category: 'mc_av', name: 'พิธีกร+รันคิว', status: 'included', extraCost: 0, note: '' },
        { id: '4', category: 'ceremony_items', name: 'อุปกรณ์พิธีเช้า', status: 'included', extraCost: 0, note: '' },
      ],
    });

    const summary = compareVenues([cheapBaseVenue, allInclusiveVenue], 200);
    assert.equal(summary.cheapestBaseId, 'cheap-base');
    assert.equal(summary.cheapestAllInId, 'all-in');
    assert.equal(summary.highestCoverageId, 'all-in');
    assert.equal(summary.hiddenCostTrap, true);
    assert.ok(summary.hiddenCostTrapDetail);
    // Cheap base all-in = 211,860 + 45,000 + 18,000 + 15,000 + 20,000 = 309,860
    assert.equal(summary.hiddenCostTrapDetail.cheapestBaseAllIn, 309860);
    assert.equal(summary.hiddenCostTrapDetail.cheapestAllInTotal, 250000);
    assert.equal(summary.hiddenCostTrapDetail.savings, 59860);
  });

  it('standard template covers all 6 categories with zero fake prices and stays within Firestore 60-item cap', () => {
    const items = createStandardVenueInclusions();
    assert.equal(items.length, STANDARD_VENUE_INCLUSION_TEMPLATE.length);
    assert.ok(items.length <= 60);
    for (const cat of VENUE_INCLUSION_CATEGORIES) {
      assert.ok(
        items.some((i) => i.category === cat.id),
        `Missing standard items for category ${cat.id}`
      );
    }
    assert.ok(items.every((i) => i.extraCost === 0));
  });

  it('builds CSV export with BOM and calculated totals', () => {
    const v = makeVenue({ name: 'เรือนไทยริมน้ำ', basePrice: 220000 });
    const csv = buildVenueComparisonCsv([v], 200);
    assert.ok(csv.includes('เรือนไทยริมน้ำ'));
    assert.ok(csv.includes('220000'));
    assert.ok(csv.includes('1100'));
  });
});
