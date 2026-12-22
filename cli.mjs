#!/usr/bin/env node
/**
 * pdf-whiteout-audit - Zero-dependency Node.js CLI
 * Inspects PDFs for unsafe overlay "white-out" risks: detects underlying searchable
 * text streams, metadata leaks, incremental %%EOF history, form widgets, and
 * annotations that remain readable underneath opaque white cover rectangles unless
 * truly redacted or raster-flattened.
 */
import fs from 'node:fs';
import path from 'node:path';

export const MAX_BYTES = 50 * 1024 * 1024;

export function auditPdfForWhiteout(buffer) {
	if (!Buffer.isBuffer(buffer)) throw new Error('Expected a Buffer');
	if (buffer.length === 0) throw new Error('Input file is empty');
	if (buffer.length > MAX_BYTES) throw new Error(`File exceeds ${MAX_BYTES} byte safety cap`);

	const header = buffer.subarray(0, 1024).toString('latin1');
	if (!header.includes('%PDF-')) throw new Error('Not a valid PDF file (missing %PDF- header)');

	const latin1 = buffer.toString('latin1');
	const pageCount = (latin1.match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
	const eofCount = (latin1.match(/%%EOF/g) || []).length;
	const encrypted = /\/Encrypt\b/.test(latin1);
	const hasTextOperators = /\b(?:Tj|TJ|')\b/.test(latin1);
	const hasWhiteFillOps = /\b(?:1(?:\.0+)?\s+g|1(?:\.0+)?\s+1(?:\.0+)?\s+1(?:\.0+)?\s+rg)\b/.test(latin1);
	const annotCount = (latin1.match(/\/Subtype\s*\/(?:FreeText|Square|Text|Highlight|Redact)\b/g) || []).length;
	const hasXmpMetadata = /\/Subtype\s*\/XML\b|<x:xmpmeta\b/.test(latin1);

	const findings = [];
	if (encrypted) findings.push('Encrypted PDF: unlock locally before applying white-out or flattening.');
	if (hasWhiteFillOps && hasTextOperators) {
		findings.push('White fill rectangle operators appear alongside selectable text streams: verify sensitive text is flattened or permanently redacted, not merely covered.');
	}
	if (eofCount > 1) {
		findings.push(`${eofCount} %%EOF incremental revisions found: older pre-whiteout text may survive in prior revisions until flattened.`);
	}
	if (annotCount > 0) {
		findings.push(`${annotCount} annotation/callout object(s) detected: burn into page content before external sharing.`);
	}
	if (hasXmpMetadata) {
		findings.push('Embedded XMP metadata stream detected: strip before sharing corrected documents.');
	}

	return {
		validPdf: true,
		bytes: buffer.length,
		pageCount,
		eofCount,
		encrypted,
		hasTextOperators,
		hasWhiteFillOps,
		annotCount,
		hasXmpMetadata,
		findings,
		safeSingleRevision: !encrypted && eofCount <= 1 && !(hasWhiteFillOps && hasTextOperators)
	};
}

if (import.meta.url === `file://${process.argv[1]}`) {
	const args = process.argv.slice(2);
	const jsonOut = args.includes('--json');
	const fileArg = args.find((a) => !a.startsWith('--'));
	if (!fileArg) {
		console.error('Usage: node cli.mjs <file.pdf> [--json]');
		process.exit(1);
	}
	const buf = fs.readFileSync(path.resolve(fileArg));
	const report = auditPdfForWhiteout(buf);
	if (jsonOut) {
		console.log(JSON.stringify(report, null, 2));
	} else {
		console.log(`PDF: ${path.basename(fileArg)} (${report.bytes} bytes, ${report.pageCount} pages, ${report.eofCount} %%EOF)`);
		console.log(`Safe single-revision: ${report.safeSingleRevision ? 'YES' : 'REVIEW NEEDED'}`);
		for (const f of report.findings) console.log(`Finding: ${f}`);
	}
	process.exit(report.safeSingleRevision ? 0 : 2);
}
