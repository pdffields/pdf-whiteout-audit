import test from 'node:test';
import assert from 'node:assert/strict';
import { auditPdfForWhiteout } from './cli.mjs';

test('detects white rectangle overlay over live selectable text and multi-EOF history', () => {
	const risky = Buffer.from(
		'%PDF-1.7\n1 0 obj\n<< /Type /Page >>\nstream\n1 1 1 rg 10 10 100 20 re f BT (Secret SSN) Tj ET\nendstream\nendobj\n%%EOF\n%%EOF\n',
		'latin1'
	);
	const r = auditPdfForWhiteout(risky);
	assert.equal(r.hasWhiteFillOps, true);
	assert.equal(r.hasTextOperators, true);
	assert.equal(r.eofCount, 2);
	assert.equal(r.safeSingleRevision, false);
	assert.ok(r.findings.length >= 2);
});

test('passes clean single-revision PDF without whiteout overlap or annotations', () => {
	const clean = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Page >>\nstream\n0 0 0 rg 10 10 50 50 re f\nendstream\nendobj\n%%EOF\n', 'latin1');
	const r = auditPdfForWhiteout(clean);
	assert.equal(r.safeSingleRevision, true);
	assert.equal(r.findings.length, 0);
});

test('rejects invalid non-PDF files cleanly', () => {
	assert.throws(() => auditPdfForWhiteout(Buffer.from('plain text')), /Not a valid PDF/);
});
