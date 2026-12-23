import assert from 'node:assert/strict';
import {
  getTodayIstDate,
  validateBookingDate,
  validateDiscountPaise,
  validateEmailAddress,
  validateGoogleReviewUrl,
  validateGstinFormat,
  validateHoursInput,
  validateIndianMobile,
  validateIntegerInput,
  validateIsoCalendarDate,
  validateMeaningfulName,
  validateMeaningfulText,
  validateMoneyRupees,
  validateOptionalNotes,
  validateStarRating,
  validateVehicleRegistration,
} from '../../../packages/validation/dist/form-validators.js';

function run() {
  // 1. Indian Mobile Numbers
  for (const good of ['9839012345', '+919839012345', '919839012345', '09839012345', '+91 98390-12345']) {
    const res = validateIndianMobile(good);
    assert.equal(res.valid, true, `Expected valid mobile for ${good}`);
    assert.equal(res.value, '9839012345');
  }
  for (const bad of ['', '   ', '1234567890', '5839012345', '98390', '98abc12345', '+1 9839012345']) {
    const res = validateIndianMobile(bad);
    assert.equal(res.valid, false, `Expected invalid mobile for ${JSON.stringify(bad)}`);
    assert.ok(res.error && res.error.length > 0);
    const resHi = validateIndianMobile(bad, { lang: 'hi' });
    assert.equal(resHi.valid, false);
    assert.ok(resHi.error && resHi.error !== res.error, 'Hindi error should differ from English');
  }
  assert.equal(validateIndianMobile('8312', { allowLast4: true }).valid, true);
  assert.equal(validateIndianMobile('', { required: false }).valid, true);

  // 2. Meaningful Names & Text (English + Hindi Devanagari, rejecting numeric-only & whitespace-only)
  for (const goodName of ['Rajesh Verma', 'राजेश वर्मा', 'O.P. Sharma', 'Prayagraj Auto Spares']) {
    assert.equal(validateMeaningfulName(goodName).valid, true, `Expected valid name: ${goodName}`);
  }
  for (const badName of ['', '   ', '\t\n', '12345', '9839012345', '---', '...', 'A', '1 2 3']) {
    const res = validateMeaningfulName(badName, { labelEn: 'Full name', labelHi: 'पूरा नाम' });
    assert.equal(res.valid, false, `Expected invalid name: ${JSON.stringify(badName)}`);
    assert.ok(res.error);
  }
  assert.equal(validateMeaningfulText('i20', { labelEn: 'Car model', minLen: 2, minLetters: 1 }).valid, true);
  assert.equal(validateMeaningfulText('Alto 800', { labelEn: 'Car model', minLen: 2, minLetters: 1 }).valid, true);
  assert.equal(validateMeaningfulText('12345', { labelEn: 'Car model', minLen: 2, minLetters: 1 }).valid, false);
  assert.equal(validateMeaningfulText('   ', { labelEn: 'Title', minLen: 2, minLetters: 1 }).valid, false);

  // 3. Vehicle Registrations (Indian State/UT + BH Series)
  for (const goodReg of ['UP70AB1234', 'UP 70 ZZ 4545', 'up-70-cd-9001', 'DL1CAA0001', '22BH1234AA', '24 BH 0001 AB']) {
    const res = validateVehicleRegistration(goodReg);
    assert.equal(res.valid, true, `Expected valid reg: ${goodReg}`);
  }
  assert.equal(validateVehicleRegistration('22 BH 1234 AA').value, '22BH1234AA');
  for (const badReg of ['', '   ', '123456', 'ABCDEF', 'UP70', 'UP70@1234', '22BH12AA']) {
    const res = validateVehicleRegistration(badReg);
    assert.equal(res.valid, false, `Expected invalid reg: ${JSON.stringify(badReg)}`);
  }

  // 4. Email Validation
  assert.equal(validateEmailAddress('owner@shreerammotors.in').valid, true);
  assert.equal(validateEmailAddress('', { required: false }).valid, true);
  for (const badEmail of ['abc@', 'not-an-email', 'a b@c.com', '@domain.com']) {
    assert.equal(validateEmailAddress(badEmail, { required: false }).valid, false);
  }

  // 5. Booking & Calendar Dates
  assert.equal(validateIsoCalendarDate('2026-02-30').valid, false, 'Impossible date must fail');
  assert.equal(validateIsoCalendarDate('2026-13-01').valid, false, 'Invalid month must fail');
  const todayIst = getTodayIstDate();
  assert.equal(validateBookingDate('2020-01-01', { allowPast: false }).valid, false, 'Past date must fail');
  assert.equal(validateBookingDate('2099-01-01', { allowPast: false }).valid, false, 'Far future date must fail');
  assert.equal(validateBookingDate(todayIst, { allowPast: false, rejectFriday: false }).valid, true);
  // Find next Friday in IST from today
  const probe = new Date(`${todayIst}T12:00:00+05:30`);
  while (probe.getUTCDay() !== 5) probe.setUTCDate(probe.getUTCDate() + 1);
  const nextFriday = probe.toISOString().slice(0, 10);
  assert.equal(validateBookingDate(nextFriday, { rejectFriday: true }).valid, false, 'Friday must fail when rejectFriday=true');
  assert.equal(validateBookingDate(nextFriday, { rejectFriday: false }).valid, true);

  // 6. Quantities, Money (Negative Prices & Decimals), Hours, Discounts, GSTIN
  assert.equal(validateIntegerInput('-1', { labelEn: 'Qty', min: 1, max: 100 }).valid, false);
  assert.equal(validateIntegerInput('1.5', { labelEn: 'Qty', min: 1, max: 100 }).valid, false);
  assert.equal(validateIntegerInput('0', { labelEn: 'Qty', min: 1, max: 100 }).valid, false);
  assert.equal(validateIntegerInput('5', { labelEn: 'Qty', min: 1, max: 100 }).value, 5);

  assert.equal(validateMoneyRupees('-10', { labelEn: 'Price', allowZero: true }).valid, false);
  assert.equal(validateMoneyRupees('0', { labelEn: 'Price', allowZero: false }).valid, false);
  assert.equal(validateMoneyRupees('0', { labelEn: 'Price', allowZero: true }).valid, true);
  assert.equal(validateMoneyRupees('10.123', { labelEn: 'Price' }).valid, false);
  assert.equal(validateMoneyRupees('250.50', { labelEn: 'Price' }).value, 25050);

  assert.equal(validateHoursInput('', { required: false }).value, undefined);
  assert.equal(validateHoursInput('0').valid, false);
  assert.equal(validateHoursInput('-2').valid, false);
  assert.equal(validateHoursInput('2.5').value, 2.5);

  assert.equal(validateDiscountPaise(-100, 50000).valid, false);
  assert.equal(validateDiscountPaise(60000, 50000).valid, false, 'Discount > subtotal must fail');
  assert.equal(
    validateDiscountPaise(20000, 100000, { role: 'SUPERVISOR', maxPercent: 10, maxPaise: 50000 }).valid,
    false,
    'Supervisor discount exceeding percent cap must fail',
  );
  assert.equal(
    validateDiscountPaise(20000, 100000, { role: 'OWNER', maxPercent: 10, maxPaise: 50000 }).valid,
    true,
  );

  assert.equal(validateGstinFormat('09ABCDE1234F1Z5').valid, true);
  assert.equal(validateGstinFormat('INVALID-GSTIN').valid, false);
  assert.equal(validateOptionalNotes('   ', { required: true }).valid, false);

  // Feedback star rating & Google Review URL
  assert.equal(validateStarRating(5).valid, true);
  assert.equal(validateStarRating(1).valid, true);
  assert.equal(validateStarRating(0).valid, false);
  assert.equal(validateStarRating(6).valid, false);
  assert.equal(validateStarRating(3.5).valid, false);
  assert.equal(validateStarRating('', { lang: 'hi' }).error?.includes('1 से 5'), true);
  assert.equal(validateGoogleReviewUrl('').valid, true);
  assert.equal(validateGoogleReviewUrl('https://g.page/r/example/review').valid, true);
  assert.equal(validateGoogleReviewUrl('http://g.page/r/example').valid, false);
  assert.equal(validateGoogleReviewUrl('not-a-url').valid, false);

  console.log('ALL @srm/validation tests passed!');
}

run();
