/**
 * Azit Mercenary Camp Overhaul — Opaque-Box 4-Tier E2E Test Runner (128 Cases)
 *
 * Run Commands:
 *   - List & validate 128-case registry:
 *       npx tsx --no-warnings scripts/e2e-azit-overhaul/run-all.ts --list
 *   - Isolated smoke gate (Rule 6 + auth + optional Next/Puppeteer smoke):
 *       npx tsx --no-warnings scripts/e2e-azit-overhaul/run-all.ts --smoke
 *       npx tsx --no-warnings scripts/e2e-azit-overhaul/run-all.ts --smoke --api-only
 *   - API-only Tiers 1–3:
 *       npx tsx --no-warnings scripts/e2e-azit-overhaul/run-all.ts --tier=1,2,3 --api-only
 *   - Full 4-Tier E2E (requires `npm run build --workspace=@faithportal/next-portal`):
 *       npx tsx --no-warnings scripts/e2e-azit-overhaul/run-all.ts
 *   - Filtered subset / JSON report:
 *       npx tsx --no-warnings scripts/e2e-azit-overhaul/run-all.ts --filter=T1-F2 --keep-going --json
 */

import assert from 'node:assert/strict';
import { runCases, runSmokeCheck, type TestCaseDefinition, type TestCaseResult } from './harness.js';
import { tier1Cases } from './tier1-features.js';
import { tier2Cases } from './tier2-boundaries.js';
import { tier3Cases } from './tier3-combinations.js';
import { tier4Cases } from './tier4-scenarios.js';

interface CliOptions {
    tiers: Set<number>;
    apiOnly: boolean;
    smoke: boolean;
    list: boolean;
    keepGoing: boolean;
    filter?: string;
    json: boolean;
}

function parseArgs(argv: string[]): CliOptions {
    let tiers = new Set<number>([1, 2, 3, 4]);
    let apiOnly = false;
    let smoke = false;
    let list = false;
    let keepGoing = true;
    let filter: string | undefined;
    let json = false;

    for (const arg of argv) {
        if (arg === '--api-only') {
            apiOnly = true;
        } else if (arg === '--smoke') {
            smoke = true;
        } else if (arg === '--list') {
            list = true;
        } else if (arg === '--keep-going') {
            keepGoing = true;
        } else if (arg === '--fail-fast' || arg === '--no-keep-going' || arg === '--bail') {
            keepGoing = false;
        } else if (arg === '--json') {
            json = true;
        } else if (arg.startsWith('--tier=')) {
            const raw = arg.slice('--tier='.length);
            const parsed = raw
                .split(',')
                .map((s) => Number.parseInt(s.trim(), 10))
                .filter((n) => Number.isInteger(n) && n >= 1 && n <= 4);
            if (parsed.length === 0) {
                throw new Error(`Invalid --tier argument: "${raw}". Expected comma-separated values in 1..4.`);
            }
            tiers = new Set<number>(parsed);
        } else if (arg.startsWith('--filter=')) {
            filter = arg.slice('--filter='.length);
        } else {
            throw new Error(`Unknown CLI argument: "${arg}"`);
        }
    }

    return { tiers, apiOnly, smoke, list, keepGoing, filter, json };
}

function validateRegistry(): TestCaseDefinition[] {
    assert.equal(tier1Cases.length, 55, `Expected Tier 1 = 55 tests, got ${tier1Cases.length}`);
    assert.equal(tier2Cases.length, 55, `Expected Tier 2 = 55 tests, got ${tier2Cases.length}`);
    assert.equal(tier3Cases.length, 12, `Expected Tier 3 = 12 tests, got ${tier3Cases.length}`);
    assert.equal(tier4Cases.length, 6, `Expected Tier 4 = 6 tests, got ${tier4Cases.length}`);

    for (const fIdx of Array.from({ length: 11 }, (_, i) => `F${i + 1}`)) {
        const t1Count = tier1Cases.filter((c) => c.feature === fIdx).length;
        const t2Count = tier2Cases.filter((c) => c.feature === fIdx).length;
        assert.equal(t1Count, 5, `Expected Tier 1 feature ${fIdx} to have 5 tests, got ${t1Count}`);
        assert.equal(t2Count, 5, `Expected Tier 2 feature ${fIdx} to have 5 tests, got ${t2Count}`);
    }

    const all = [...tier1Cases, ...tier2Cases, ...tier3Cases, ...tier4Cases];
    assert.equal(all.length, 128, `Expected total 128 tests, got ${all.length}`);

    const seenIds = new Set<string>();
    for (const tc of all) {
        assert.ok(!seenIds.has(tc.id), `Duplicate test case ID: "${tc.id}"`);
        seenIds.add(tc.id);
        assert.ok([1, 2, 3, 4].includes(tc.tier), `Invalid tier ${tc.tier} on ${tc.id}`);
    }

    return all;
}

function collectCases(tiers: Set<number>): TestCaseDefinition[] {
    validateRegistry();
    const all: TestCaseDefinition[] = [];
    if (tiers.has(1)) all.push(...tier1Cases);
    if (tiers.has(2)) all.push(...tier2Cases);
    if (tiers.has(3)) all.push(...tier3Cases);
    if (tiers.has(4)) all.push(...tier4Cases);
    return all;
}

async function main(): Promise<void> {
    const opts = parseArgs(process.argv.slice(2));

    if (opts.smoke) {
        validateRegistry();
        await runSmokeCheck(process.cwd(), opts.apiOnly);
        return;
    }

    const cases = collectCases(opts.tiers);
    const trimmedFilter = opts.filter?.trim();
    const filtered = trimmedFilter
        ? cases.filter(
              (c) =>
                  c.id.includes(trimmedFilter) ||
                  c.name.includes(trimmedFilter) ||
                  c.feature.includes(trimmedFilter)
          )
        : cases;

    if (trimmedFilter && filtered.length === 0) {
        const msg = `No tests matched filter "${trimmedFilter}"`;
        if (opts.json) {
            console.log(
                JSON.stringify(
                    {
                        mode: opts.apiOnly ? 'api-only' : 'full',
                        error: msg,
                        totals: { pass: 0, fail: 0, skip: 0, total: 0 },
                        results: [],
                    },
                    null,
                    2
                )
            );
        } else {
            console.error(`❌ ${msg}`);
        }
        process.exit(1);
    }

    if (opts.list) {
        if (opts.json) {
            console.log(
                JSON.stringify(
                    {
                        total: filtered.length,
                        counts: {
                            tier1: tier1Cases.length,
                            tier2: tier2Cases.length,
                            tier3: tier3Cases.length,
                            tier4: tier4Cases.length,
                        },
                        cases: filtered.map((c) => ({
                            id: c.id,
                            tier: c.tier,
                            feature: c.feature,
                            requiresBrowser: c.requiresBrowser,
                            name: c.name,
                        })),
                    },
                    null,
                    2
                )
            );
            return;
        }

        console.log(
            `📋 Azit Overhaul E2E Registry: TOTAL=${filtered.length} (Tier 1=${tier1Cases.length}, Tier 2=${tier2Cases.length}, Tier 3=${tier3Cases.length}, Tier 4=${tier4Cases.length})`
        );
        for (const tc of filtered) {
            console.log(
                `  [${tc.id}] T${tc.tier} | ${tc.feature.padEnd(16)} | ${tc.requiresBrowser ? 'BROWSER' : 'API    '} | ${tc.name}`
            );
        }
        return;
    }

    if (!opts.json) {
        console.log(
            `🚀 Azit Overhaul E2E Suite | Tiers: [${Array.from(opts.tiers).sort().join(',')}] | Mode: ${
                opts.apiOnly ? 'API-ONLY' : 'FULL (API + Browser)'
            }${opts.filter ? ` | Filter: "${opts.filter}"` : ''}`
        );
    }

    const results: TestCaseResult[] = await runCases(cases, {
        apiOnly: opts.apiOnly,
        filter: opts.filter,
        keepGoing: opts.keepGoing,
        silent: opts.json,
    });

    const summaryByTier: Record<number, { pass: number; fail: number; skip: number; total: number }> = {};
    for (const t of Array.from(opts.tiers).sort()) {
        const tierRows = results.filter((r) => r.tier === t);
        summaryByTier[t] = {
            pass: tierRows.filter((r) => r.status === 'PASS').length,
            fail: tierRows.filter((r) => r.status === 'FAIL').length,
            skip: tierRows.filter((r) => r.status === 'SKIP').length,
            total: tierRows.length,
        };
    }

    const totalPass = results.filter((r) => r.status === 'PASS').length;
    const totalFail = results.filter((r) => r.status === 'FAIL').length;
    const totalSkip = results.filter((r) => r.status === 'SKIP').length;
    const unexpectedSkips = !opts.apiOnly && totalSkip > 0;

    if (opts.json) {
        console.log(
            JSON.stringify(
                {
                    mode: opts.apiOnly ? 'api-only' : 'full',
                    totals: { pass: totalPass, fail: totalFail, skip: totalSkip, total: results.length },
                    tiers: summaryByTier,
                    results,
                },
                null,
                2
            )
        );
    } else {
        console.log('\n==================== E2E SUMMARY ====================');
        for (const [tierKey, s] of Object.entries(summaryByTier)) {
            console.log(`Tier ${tierKey}: PASS=${s.pass} FAIL=${s.fail} SKIP=${s.skip} TOTAL=${s.total}`);
        }
        console.log(`TOTAL : PASS=${totalPass} FAIL=${totalFail} SKIP=${totalSkip} TOTAL=${results.length}`);

        const failures = results.filter((r) => r.status === 'FAIL');
        if (failures.length > 0) {
            console.log('\n------------------ FAILURE DETAILS ------------------');
            for (const f of failures) {
                console.log(`[${f.id}] ${f.name}\n  Error: ${f.error ?? 'Unknown error'}`);
            }
        }
        if (unexpectedSkips) {
            console.error('\n❌ Browser cases were skipped in non---api-only mode.');
        }
    }

    if (totalFail > 0 || unexpectedSkips) {
        process.exit(1);
    }
}

main().catch((err) => {
    console.error('❌ E2E Runner fatal error:', err);
    process.exit(1);
});
