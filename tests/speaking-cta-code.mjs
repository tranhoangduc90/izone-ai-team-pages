import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveSpeakingCta } from '../speaking-homework/speaking-cta-code.js';

const lesson5 = '67-speaking-on_tap_lam_ro_diem_giua';
const lesson6 = '67-speaking-ly_do_hanh_vi';
const lesson7 = '67-speaking-cach_lam_mot_viec';
const lesson8 = '67-speaking-so_sanh';
const lesson9 = '67-speaking-freestyle_on_tap';
const lesson13 = '67-speaking-ta_vat_gioi_thieu_mieu_ta';
const lesson14 = '67-speaking-ta_vat_mieu_ta_chuc_nang_what_if';
const lesson15 = '67-speaking-ta_nguoi';

test('the full CTA code determines the route and remains the assignment key', () => {
  assert.deepEqual(resolveSpeakingCta(`?assignmentCode=${lesson5}-clone&lesson=9`, 9), {
    status: 'valid', lesson: 5, code: `${lesson5}-clone`
  });
  assert.deepEqual(resolveSpeakingCta(`?assignmentCode=${lesson9}-clone&documentId=Docs9`, 5), {
    status: 'valid', lesson: 9, code: `${lesson9}-clone`
  });
  assert.deepEqual(resolveSpeakingCta(`?assignmentCode=${lesson5}`, 5), {
    status: 'valid', lesson: 5, code: lesson5
  });
});

test('ambiguous, unknown and incomplete document CTAs are rejected', () => {
  for (const search of [
    '?documentId=Docs5&lesson=5',
    `?assignmentCode=${lesson5}-clone-extra`,
    `?assignmentCode=${lesson5}&assignmentCode=${lesson5}-clone`
  ]) {
    assert.deepEqual(resolveSpeakingCta(search, 5), { status: 'invalid' });
  }
  assert.deepEqual(resolveSpeakingCta(`?assignmentCode=${lesson5}-clone-extra`, 2), { status: 'invalid' });
});

test('direct and unrelated entries keep their established routes', () => {
  assert.deepEqual(resolveSpeakingCta('', 5), { status: 'legacy' });
  assert.deepEqual(resolveSpeakingCta('?assignmentCode=67-speaking-lam_ro&documentId=Docs3', 3), { status: 'legacy' });
});

test('Lessons 6–8 and 13–15 keep each full CTA code on its canonical page', () => {
  for (const [lesson, base] of [[6, lesson6], [7, lesson7], [8, lesson8], [13, lesson13], [14, lesson14], [15, lesson15]]) {
    for (const code of [base, `${base}-clone`]) {
      assert.deepEqual(resolveSpeakingCta(`?assignmentCode=${code}&lesson=5&documentId=OtherLesson`, 5), {
        status: 'valid', lesson, code
      });
    }
    for (const search of [
      '?documentId=Fixture',
      `?assignmentCode=${base}-clone-extra`,
      `?assignmentCode=${base}&assignmentCode=${base}-clone`
    ]) {
      assert.deepEqual(resolveSpeakingCta(search, lesson), { status: 'invalid' });
    }
    assert.deepEqual(resolveSpeakingCta('', lesson), { status: 'legacy' });
  }
});
