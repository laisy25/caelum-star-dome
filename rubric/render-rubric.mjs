#!/usr/bin/env node
// Render rubric/acceptance.md from rubric.json so the human and machine
// copies cannot drift. Run from the project root: node rubric/render-rubric.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(fs.readFileSync(path.join(here, 'rubric.json'), 'utf8'));
const sections = {
  A: 'A. Delivery and provenance — mandatory gates',
  B: 'B. Visual',
  C: 'C. Functional',
  D: 'D. Quantitative',
};

const counts = data.criteria.reduce((acc, c) => { acc[c.category] = (acc[c.category] || 0) + 1; return acc; }, {});
const lines = [];
lines.push('# Acceptance rubric — CAELUM / 星穹');
lines.push('');
lines.push(`**Applies to:** ${data.meta.appliesTo}`);
lines.push('');
lines.push(`**Result type:** ${data.meta.resultType}`);
lines.push('');
lines.push(`**Pass rule:** ${data.meta.passRule}`);
lines.push('');
lines.push(`**Reviewers:** ${data.meta.reviewers}`);
lines.push('');
lines.push(`**Reference target:** ${data.meta.referenceTarget}`);
lines.push('');
lines.push(`**Evidence rule:** ${data.meta.evidenceRule}`);
lines.push('');
lines.push(`**Criteria:** ${data.criteria.length} total — A ${counts.A || 0} gates, B ${counts.B || 0}, C ${counts.C || 0}, D ${counts.D || 0}.`);
lines.push('');
const catKeys = Object.keys(sections);
for (const key of catKeys) {
  const items = data.criteria.filter((c) => c.category === key);
  lines.push(`## ${sections[key]} (${items.length})`);
  lines.push('');
  lines.push('| ID | Binary condition (是 / 否) | How to check |');
  lines.push('|---|---|---|');
  for (const c of items) {
    lines.push(`| **${c.id}** | **${c.title}** — ${c.condition.replace(/\|/g, '\\|')} | ${c.check.replace(/\|/g, '\\|')} |`);
  }
  lines.push('');
}
lines.push('---');
lines.push('');
lines.push('Every 否 must cite the criterion ID and reproducible evidence. The reference package passes 32/32; see `docs/verification.md`, `docs/evidence/results.json` and `docs/evidence/`.');
lines.push('');
fs.writeFileSync(path.join(here, 'acceptance.md'), lines.join('\n'));
console.log(`wrote ${path.join(here, 'acceptance.md')} (${data.criteria.length} criteria)`);
