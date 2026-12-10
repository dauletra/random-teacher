/**
 * Stage 1 data migration: teacherId on every document, deterministic IDs,
 * merged duplicates, removed orphans. See scripts/migration/plan.ts.
 *
 *   Dry run (default, changes nothing):
 *     npx tsx scripts/migrate-stage1.ts --project random-teacher
 *   Apply (writes a JSON backup to backups/ first, then re-checks):
 *     npx tsx scripts/migrate-stage1.ts --project random-teacher --apply
 *   Roll back to a backup:
 *     npx tsx scripts/migrate-stage1.ts --project random-teacher --restore backups/<file>.json --apply
 *
 * Production access uses Application Default Credentials (gcloud auth application-default login).
 * With FIRESTORE_EMULATOR_HOST set, it runs against the emulator.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { planMigration, type Plan } from './migration/plan';
import { applyOps, decodeBackup, encodeBackup, readSnapshot, restoreBackup } from './migration/io';

const { values } = parseArgs({
  options: {
    project: { type: 'string' },
    apply: { type: 'boolean', default: false },
    restore: { type: 'string' },
    'utc-offset': { type: 'string', default: '300' },
    'backup-dir': { type: 'string', default: 'backups' },
  },
});

const projectId = values.project;
if (!projectId) {
  console.error('Missing --project <firebase project id>');
  process.exit(1);
}

const target = process.env.FIRESTORE_EMULATOR_HOST ? `emulator ${process.env.FIRESTORE_EMULATOR_HOST}` : 'PRODUCTION';
const db = getFirestore(initializeApp({ projectId }));

const printPlan = (plan: Plan) => {
  console.table(
    Object.fromEntries(
      Object.entries(plan.report).map(([name, r]) => [
        name,
        {
          total: r.total,
          unchanged: r.unchanged,
          updated: r.updated,
          moved: r.moved,
          'del orphan': r.deleted.orphan,
          'del duplicate': r.deleted.duplicate,
          'del invalid': r.deleted.invalid,
          skipped: r.skipped,
        },
      ])
    )
  );
  if (plan.unownedClassIds.length > 0) {
    console.warn(`Classes without teacherId (left untouched): ${plan.unownedClassIds.join(', ')}`);
  }
  console.log(`Operations: ${plan.ops.filter(o => o.type === 'set').length} writes, ${plan.ops.filter(o => o.type === 'delete').length} deletes`);
};

const options = {
  utcOffsetMinutes: Number(values['utc-offset']),
  timestamp: (ms: number) => Timestamp.fromMillis(ms),
};

const main = async () => {
  console.log(`Project: ${projectId} (${target})`);

  if (values.restore) {
    const backup = decodeBackup(readFileSync(values.restore, 'utf8'));
    if (backup.projectId !== projectId) throw new Error(`Backup is for project ${backup.projectId}`);
    console.log(`Backup from ${backup.createdAt}`);
    if (!values.apply) {
      console.log('Dry run: add --apply to restore this backup.');
      return;
    }
    await restoreBackup(db, backup);
    console.log('Restored.');
    return;
  }

  const snapshot = await readSnapshot(db);
  const plan = planMigration(snapshot, options);
  printPlan(plan);

  if (!values.apply) {
    console.log('Dry run: nothing changed. Add --apply to migrate.');
    return;
  }
  if (plan.ops.length === 0) {
    console.log('Nothing to migrate.');
    return;
  }

  mkdirSync(values['backup-dir']!, { recursive: true });
  const backupPath = join(values['backup-dir']!, `stage1-${projectId}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  writeFileSync(backupPath, encodeBackup(projectId, snapshot));
  console.log(`Backup written: ${backupPath}`);

  await applyOps(db, plan.ops);
  console.log('Applied.');

  const recheck = planMigration(await readSnapshot(db), options);
  if (recheck.ops.length > 0) {
    console.warn(`Re-check found ${recheck.ops.length} remaining operations (data changed meanwhile?). Run again.`);
    process.exitCode = 2;
  } else {
    console.log('Re-check: data fully migrated.');
  }
};

main().catch(error => {
  console.error(error);
  process.exit(1);
});
