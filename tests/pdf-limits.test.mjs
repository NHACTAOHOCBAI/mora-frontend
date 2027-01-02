import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultPdfBytes, pdfCount, pdfUsage, planName } from '../src/features/billing/pdf-limits.ts';

test('plan labels and PDF size', () => {
  assert.deepEqual(Object.values(planName), ['Free', 'Pro', 'Team']);
  assert.equal(defaultPdfBytes, 15728640);
});

test('warn at 80 percent and disable uploads at capacity', () => {
  for (const limit of [10, 15, 20]) {
    assert.equal(pdfUsage(0, limit).warning, false);
    assert.equal(pdfUsage(limit * 0.8, limit).warning, true);
    assert.equal(pdfUsage(limit - 1, limit).full, false);
    assert.equal(pdfUsage(limit, limit).full, true);
  }
});

test('show actual count after downgrade and no cap for admin spaces', () => {
  assert.equal(pdfCount({ documentCount: 18, maxDocumentsPerSpace: 10 }), '18/10');
  assert.equal(pdfUsage(18, 10).percent, 100);
  assert.equal(pdfUsage(30, null).full, false);
  assert.equal(pdfCount({ documentCount: 30, maxDocumentsPerSpace: null }), '30');
});
