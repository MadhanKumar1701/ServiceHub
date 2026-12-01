#!/usr/bin/env node
/**
 * Queries the OSV database (which aggregates GitHub Security Advisories, NVD
 * and ecosystem-specific sources) for the resolved Maven runtime classpath.
 *
 * Usage:
 *   mvn -q dependency:list -DoutputFile=target/deps.txt -DappendOutput=false
 *   node scripts/security/dependency-audit.mjs backend/target/deps.txt
 *
 * Only reports advisories that OSV maps to the exact group:artifact:version
 * resolved by Maven. Transitive duplicates are collapsed.
 */
import fs from 'node:fs';

const file = process.argv[2] || 'backend/target/deps.txt';
const raw = fs.readFileSync(file, 'utf8');
const coords = new Map();

for (const line of raw.split(/\r?\n/)) {
  const match = line.match(/([A-Za-z0-9_.-]+):([A-Za-z0-9_.-]+):(?:jar|pom|war):([^:\s]+)/);
  if (!match) continue;
  const [, group, artifact, version] = match;
  if (!group || !artifact || !version) continue;
  coords.set(`${group}:${artifact}:${version}`, { group, artifact, version });
}

const packages = [...coords.keys()].map((name) => {
  const [group, artifact, version] = name.split(':');
  return { name: `${group}:${artifact}`, version, ecosystem: 'Maven' };
});

if (!packages.length) {
  console.error(`No Maven coordinates found in ${file}`);
  process.exit(2);
}

const response = await fetch('https://api.osv.dev/v1/querybatch', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ queries: packages.map((p) => ({ package: p, version: p.version })) }),
});

if (!response.ok) {
  console.error(`OSV query failed: HTTP ${response.status}`);
  process.exit(2);
}

const result = await response.json();
let vulnerable = 0;
result.results.forEach((entry, index) => {
  const vulns = entry.vulns || [];
  if (!vulns.length) return;
  vulnerable++;
  const pkg = packages[index];
  console.log(`${pkg.name}@${pkg.version}`);
  for (const vuln of vulns) {
    const aliases = (vuln.aliases || []).join(', ');
    const severity = vuln.database_specific?.severity || vuln.severity?.[0]?.type || 'unknown';
    console.log(`  - ${vuln.id}${aliases ? ` (${aliases})` : ''} severity=${severity}`);
    if (vuln.summary) console.log(`    ${vuln.summary}`);
  }
});

console.log(`\nScanned ${packages.length} resolved Maven artifacts; ${vulnerable} with advisories.`);
process.exitCode = vulnerable ? 1 : 0;
