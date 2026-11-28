/**
 * Azit Mercenary Camp Soft-Archive Reset CLI
 * Marks camp-only records as is_deleted = 1 while preserving Garden, Kitchen,
 * Farmers, cooking materials, revival/elixir items, and user_points.
 *
 * Usage:
 *   npx tsx scripts/reset-azit-camp.ts [--dry-run] [--user=<userId>] [--db=<path>]
 */

interface CliOptions {
    dryRun: boolean;
    userId: number | null;
    dbPath: string | null;
}

function parseCliArgs(argv: string[]): CliOptions {
    let dryRun = false;
    let userId: number | null = null;
    let dbPath: string | null = null;

    for (const rawArg of argv) {
        if (rawArg === '--dry-run') {
            dryRun = true;
            continue;
        }
        if (rawArg.startsWith('--user=')) {
            const val = rawArg.slice('--user='.length).trim();
            const parsed = Number(val);
            if (!Number.isInteger(parsed) || parsed <= 0) {
                throw new Error(`Invalid --user value: "${val}". Expected a positive integer.`);
            }
            userId = parsed;
            continue;
        }
        if (rawArg.startsWith('--db=')) {
            const val = rawArg.slice('--db='.length).trim();
            if (!val) {
                throw new Error('Invalid --db value: path must not be empty.');
            }
            dbPath = val;
            continue;
        }
        throw new Error(`Unknown CLI argument: "${rawArg}". Supported flags: --dry-run, --user=<id>, --db=<path>`);
    }

    return { dryRun, userId, dbPath };
}

async function main(): Promise<void> {
    const opts = parseCliArgs(process.argv.slice(2));
    if (opts.dbPath) {
        process.env.DATABASE_PATH = opts.dbPath;
    }

    const { pool } = await import('@faithportal/database');
    const { AzitGameService } = await import('../apps/api-server/src/services/azit-game.service.js');

    try {
        await AzitGameService.ensureTables();

        const userParams: unknown[] = opts.userId !== null ? [opts.userId] : [];
        const userAndClause = opts.userId !== null ? 'AND user_id = $1' : '';
        const userWhereClause = opts.userId !== null ? 'WHERE user_id = $1' : '';

        const countQuery = async (sql: string): Promise<number> => {
            const res = await pool.query(sql, userParams);
            return Number(res.rows[0]?.cnt ?? 0);
        };

        const preview = {
            mercenaries: await countQuery(
                `SELECT COUNT(*) AS cnt FROM azit_mercenaries WHERE is_deleted = 0 ${userAndClause}`
            ),
            mercenaryGroups: await countQuery(
                `SELECT COUNT(*) AS cnt FROM azit_mercenary_groups WHERE is_deleted = 0 ${userAndClause}`
            ),
            expeditions: await countQuery(
                `SELECT COUNT(*) AS cnt FROM azit_expeditions WHERE is_deleted = 0 ${userAndClause}`
            ),
            towerRuns: await countQuery(
                `SELECT COUNT(*) AS cnt FROM azit_tower_runs WHERE is_deleted = 0 ${userAndClause}`
            ),
            towerProgressToReset: await countQuery(
                `SELECT COUNT(*) AS cnt FROM azit_tower_progress
                 WHERE (is_deleted = 1 OR highest_cleared_floor != 0 OR total_clears != 0 OR total_attempts != 0 OR last_cleared_at IS NOT NULL)
                 ${userAndClause}`
            ),
            campMaterials: await countQuery(
                `SELECT COUNT(*) AS cnt FROM azit_material_inventory
                 WHERE material_id IN ('mat-merc-core', 'mat-tactical-crest', 'mat-vera-essence')
                   AND (is_deleted = 0 OR qty != 0)
                 ${userAndClause}`
            ),
            legacySkillItems: await countQuery(
                `SELECT COUNT(*) AS cnt FROM azit_item_inventory
                 WHERE item_id IN ('item-skill-stone', 'item-skill-tome')
                   AND (is_deleted = 0 OR qty != 0)
                 ${userAndClause}`
            ),
            profilesToMark: await countQuery(
                `SELECT COUNT(*) AS cnt FROM azit_profiles
                 WHERE (camp_overhaul_v2 = 0 OR total_expeditions_won != 0 OR total_expeditions_lost != 0)
                 ${userAndClause}`
            ),
        };

        const hasUserPointsTable =
            (
                await pool.query(
                    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'user_points'`
                )
            ).rows.length > 0;

        const preserved = {
            gardenPlots: await countQuery(`SELECT COUNT(*) AS cnt FROM azit_garden_plots ${userWhereClause}`),
            cropRows: await countQuery(`SELECT COUNT(*) AS cnt FROM azit_crop_inventory ${userWhereClause}`),
            farmers: await countQuery(`SELECT COUNT(*) AS cnt FROM azit_farmers WHERE is_deleted = 0 ${userAndClause}`),
            chefs: await countQuery(`SELECT COUNT(*) AS cnt FROM azit_chefs WHERE is_deleted = 0 ${userAndClause}`),
            dishRows: await countQuery(`SELECT COUNT(*) AS cnt FROM azit_dish_inventory WHERE is_deleted = 0 ${userAndClause}`),
            userPointsRows: hasUserPointsTable
                ? await countQuery(`SELECT COUNT(*) AS cnt FROM user_points ${userWhereClause}`)
                : 0,
        };

        const scopeLabel = opts.userId !== null ? `user_id=${opts.userId}` : 'ALL_USERS';
        if (opts.dryRun) {
            console.log(`[reset-azit-camp] DRY-RUN (${scopeLabel})`);
            console.log('  Target camp counts:', JSON.stringify(preview));
            console.log('  Preserved non-camp counts:', JSON.stringify(preserved));
            return;
        }

        const applied: Record<string, number> = {};
        await pool.query('BEGIN IMMEDIATE');
        try {
            applied.mercenaries = (
                await pool.query(
                    `UPDATE azit_mercenaries
                     SET is_deleted = 1,
                         deleted_at = CURRENT_TIMESTAMP,
                         updated_at = CURRENT_TIMESTAMP
                     WHERE is_deleted = 0 ${userAndClause}`,
                    userParams
                )
            ).rowCount;

            applied.mercenaryGroups = (
                await pool.query(
                    `UPDATE azit_mercenary_groups
                     SET is_deleted = 1,
                         deleted_at = CURRENT_TIMESTAMP,
                         updated_at = CURRENT_TIMESTAMP
                     WHERE is_deleted = 0 ${userAndClause}`,
                    userParams
                )
            ).rowCount;

            applied.expeditions = (
                await pool.query(
                    `UPDATE azit_expeditions
                     SET is_deleted = 1,
                         deleted_at = CURRENT_TIMESTAMP
                     WHERE is_deleted = 0 ${userAndClause}`,
                    userParams
                )
            ).rowCount;

            applied.towerRuns = (
                await pool.query(
                    `UPDATE azit_tower_runs
                     SET is_deleted = 1,
                         deleted_at = CURRENT_TIMESTAMP
                     WHERE is_deleted = 0 ${userAndClause}`,
                    userParams
                )
            ).rowCount;

            applied.towerProgressReset = (
                await pool.query(
                    `UPDATE azit_tower_progress
                     SET highest_cleared_floor = 0,
                         total_clears = 0,
                         total_attempts = 0,
                         last_cleared_at = NULL,
                         is_deleted = 0,
                         deleted_at = NULL,
                         updated_at = CURRENT_TIMESTAMP
                     WHERE (is_deleted = 1 OR highest_cleared_floor != 0 OR total_clears != 0 OR total_attempts != 0 OR last_cleared_at IS NOT NULL)
                     ${userAndClause}`,
                    userParams
                )
            ).rowCount;

            applied.campMaterials = (
                await pool.query(
                    `UPDATE azit_material_inventory
                     SET qty = 0,
                         is_deleted = 1,
                         deleted_at = CURRENT_TIMESTAMP,
                         updated_at = CURRENT_TIMESTAMP
                     WHERE material_id IN ('mat-merc-core', 'mat-tactical-crest', 'mat-vera-essence')
                       AND (is_deleted = 0 OR qty != 0)
                     ${userAndClause}`,
                    userParams
                )
            ).rowCount;

            applied.legacySkillItems = (
                await pool.query(
                    `UPDATE azit_item_inventory
                     SET qty = 0,
                         is_deleted = 1,
                         deleted_at = CURRENT_TIMESTAMP,
                         updated_at = CURRENT_TIMESTAMP
                     WHERE item_id IN ('item-skill-stone', 'item-skill-tome')
                       AND (is_deleted = 0 OR qty != 0)
                     ${userAndClause}`,
                    userParams
                )
            ).rowCount;

            applied.profilesMarked = (
                await pool.query(
                    `UPDATE azit_profiles
                     SET camp_overhaul_v2 = 1,
                         total_expeditions_won = 0,
                         total_expeditions_lost = 0,
                         updated_at = CURRENT_TIMESTAMP
                     WHERE (camp_overhaul_v2 = 0 OR total_expeditions_won != 0 OR total_expeditions_lost != 0)
                     ${userAndClause}`,
                    userParams
                )
            ).rowCount;

            await pool.query('COMMIT');
        } catch (err) {
            await pool.query('ROLLBACK');
            throw err;
        }

        console.log(`[reset-azit-camp] COMPLETED (${scopeLabel})`);
        console.log('  Applied soft-archive updates:', JSON.stringify(applied));
        console.log('  Preserved non-camp counts:', JSON.stringify(preserved));
    } finally {
        await pool.end();
    }
}

main().catch((err) => {
    console.error('[reset-azit-camp] Failed:', err instanceof Error ? err.message : err);
    process.exit(1);
});
