import { readFile } from 'node:fs/promises';
import { afterEach, expect, it, vi } from 'vitest';
// @ts-expect-error Diagnostic JavaScript intentionally has no generated types.
import { runApprovedBoardMigrations, migrationRunnerMain } from '../scripts/run-approved-board-migrations.mjs';
// @ts-expect-error Build-time JavaScript intentionally has no generated types.
import { migrationManifest } from '../scripts/verify-stripe-beta-release.mjs';

const previousExitCode=process.exitCode;
afterEach(()=>{process.exitCode=previousExitCode;vi.restoreAllMocks();});
function fixture(){
 const state={construction:vi.fn(),connect:vi.fn(async()=>{}),end:vi.fn(async()=>{})};
 const Client=class{constructor(options:unknown){state.construction(options);}connect=state.connect;end=state.end;};
 const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'codex/board-migration-preview',VERCEL_PROJECT_ID:'prj_EMVLzw9kIdInYQ66ljrqW8qEeQ3H',
  DIRECT_URL:'postgresql://example:synthetic_private_password@ep-test-pooler.region.neon.tech/db?sslmode=require',
  DATABASE_URL:'postgresql://different:synthetic_other_password@different.invalid/other',
  STRIPE_SECRET_KEY:'sk_test_inherited_not_for_logs',RESEND_API_KEY:'synthetic_mail_not_for_child',NODE_OPTIONS:'synthetic_untrusted_hook',
  PATH:'/runtime/bin',STRIPE_BETA_RELEASE_MODE:'sandbox-trial',STRIPE_TEST_CHECKOUT_TRIAL:'1'};
 const verify=vi.fn().mockResolvedValueOnce({skipped:false,applied:68,pending:3,transition:'board-vendor-68-to-71'}).mockResolvedValue({skipped:false,applied:71,pending:0});
 return{env,Client,verify,state,migrate:vi.fn(async(_options:{env:Record<string,string>})=>{}),log:vi.fn(),loadManifest:vi.fn(()=>migrationManifest(new URL('../prisma/migrations',import.meta.url).pathname))};
}
it('runs only the approved migration transition, retains credentials inside child environment, and checks the final catalog',async()=>{
 const f=fixture();expect(await runApprovedBoardMigrations(f)).toEqual({applied:71,pending:0,migrated:true});
 expect(f.migrate).toHaveBeenCalledOnce();expect(f.verify).toHaveBeenCalledTimes(2);
 const normalized='postgresql://example:synthetic_private_password@ep-test.region.neon.tech/db?sslmode=require';
 expect(f.state.construction.mock.calls[0][0]).toMatchObject({connectionString:normalized});
 expect(f.migrate.mock.calls[0][0].env).toMatchObject({DIRECT_URL:normalized,DATABASE_URL:normalized});
 expect(f.migrate.mock.calls[0][0].env.PATH).toBe('/runtime/bin');
 expect(f.migrate.mock.calls[0][0].env).not.toHaveProperty('STRIPE_SECRET_KEY');
 expect(f.migrate.mock.calls[0][0].env).not.toHaveProperty('RESEND_API_KEY');
 expect(f.migrate.mock.calls[0][0].env).not.toHaveProperty('NODE_OPTIONS');
 expect(f.verify.mock.calls[0][0].env).toEqual({VERIFY_STRIPE_BETA_RELEASE:'1',STRIPE_BETA_RELEASE_MODE:'disabled'});
 expect(f.verify.mock.calls[1][0].env).toEqual(f.verify.mock.calls[0][0].env);
 expect(f.verify.mock.calls[0][0].client).toBe(f.verify.mock.calls[1][0].client);
 expect(f.state.end).toHaveBeenCalledOnce();
 expect(JSON.stringify(f.log.mock.calls)).not.toMatch(/synthetic_private_password|synthetic_other_password|neon\.tech|sk_test_|postgresql/);
 expect(f.log.mock.calls.at(-1)?.[0]).toContain('BOARD_MIGRATION_DATABASE_VERIFIED');
});
it.each([
 {VERCEL_ENV:'production'}, {VERCEL_ENV:'development'}, {VERCEL_GIT_COMMIT_REF:'main'},
 {VERCEL_GIT_COMMIT_REF:'codex/board-review-recovery'}, {VERCEL_PROJECT_ID:'wrong-project'}, {VERCEL_PROJECT_ID:''},
])('rejects incorrect cloud scope before manifest, connection or mutation %j',async change=>{
 const f=fixture();await expect(runApprovedBoardMigrations({...f,env:{...f.env,...change}})).rejects.toThrow('runner failed');
 expect(f.loadManifest).not.toHaveBeenCalled();expect(f.state.construction).not.toHaveBeenCalled();expect(f.migrate).not.toHaveBeenCalled();
});
it.each(['modified','extra','missing'])('rejects a nonexact migration manifest %s before database access',async kind=>{
 const f=fixture();const manifest=await f.loadManifest();
 if(kind==='modified')manifest.set('20261110190000_vendor_sourcing','a'.repeat(64));
 if(kind==='extra')manifest.set('20261129000000_unapproved','a'.repeat(64));
 if(kind==='missing')manifest.delete('20261128000000_restore_vendor_ladder_bid_guards');
 f.loadManifest.mockResolvedValue(manifest);await expect(runApprovedBoardMigrations(f)).rejects.toThrow('runner failed');
 expect(f.state.construction).not.toHaveBeenCalled();expect(f.migrate).not.toHaveBeenCalled();
});
it.each([
 {skipped:true,applied:68,pending:3}, {skipped:false,applied:34,pending:37},
 {skipped:false,applied:69,pending:2}, {skipped:false,applied:70,pending:1},
 {skipped:false,applied:68,pending:3}, {skipped:false,applied:68,pending:3,transition:'unapproved'},
])('refuses any unapproved or partially applied preflight state %j',async before=>{
 const f=fixture();f.verify.mockReset().mockResolvedValue(before);await expect(runApprovedBoardMigrations(f)).rejects.toThrow('runner failed');expect(f.migrate).not.toHaveBeenCalled();expect(f.state.end).toHaveBeenCalledOnce();
});
it('refuses migration after history/catalog verification errors and suppresses raw details',async()=>{
 const f=fixture();f.verify.mockReset().mockRejectedValue(new Error('postgresql://synthetic_private_password@private.invalid details'));
 await expect(runApprovedBoardMigrations(f)).rejects.toThrow('Approved board migration runner failed; no application published');
 expect(f.migrate).not.toHaveBeenCalled();expect(f.state.end).toHaveBeenCalledOnce();expect(f.log).toHaveBeenCalledWith('BOARD_MIGRATION_RUNNER_FAILURE_PHASE preflight');
});
it('does not reapply anything when all71 migrations already pass verification',async()=>{
 const f=fixture();f.verify.mockReset().mockResolvedValue({skipped:false,applied:71,pending:0});
 expect(await runApprovedBoardMigrations(f)).toEqual({applied:71,pending:0,migrated:false});expect(f.migrate).not.toHaveBeenCalled();expect(f.verify).toHaveBeenCalledTimes(2);
});
it('rechecks the exact manifest before calling Prisma to reject changed files',async()=>{
 const f=fixture();const original=await f.loadManifest();const changed=new Map(original);changed.set('20261111040000_board_review','a'.repeat(64));
 f.loadManifest.mockReset().mockResolvedValueOnce(original).mockResolvedValue(changed);
 await expect(runApprovedBoardMigrations(f)).rejects.toThrow('runner failed');expect(f.migrate).not.toHaveBeenCalled();
});
it('suppresses Prisma errors, closes the connection, and never reports verified success',async()=>{
 const f=fixture();f.migrate.mockRejectedValue(new Error('private_database_host sk_test_private Prisma detail'));
 await expect(runApprovedBoardMigrations(f)).rejects.toThrow('Approved board migration runner failed; no application published');
 expect(f.verify).toHaveBeenCalledOnce();expect(f.state.end).toHaveBeenCalledOnce();expect(JSON.stringify(f.log.mock.calls)).not.toMatch(/private_database_host|sk_test_private|VERIFIED/);
 expect(f.log).toHaveBeenCalledWith('BOARD_MIGRATION_RUNNER_FAILURE_PHASE migrate');
});
it('rejects incomplete postflight and never reports success after mutation',async()=>{
 const f=fixture();f.verify.mockReset().mockResolvedValueOnce({skipped:false,applied:68,pending:3,transition:'board-vendor-68-to-71'}).mockResolvedValueOnce({skipped:false,applied:70,pending:1});
 await expect(runApprovedBoardMigrations(f)).rejects.toThrow('runner failed');expect(f.migrate).toHaveBeenCalledOnce();expect(f.state.end).toHaveBeenCalledOnce();expect(JSON.stringify(f.log.mock.calls)).not.toContain('DATABASE_VERIFIED');
 expect(f.log).toHaveBeenCalledWith('BOARD_MIGRATION_RUNNER_FAILURE_PHASE postflight');
});
it.each([true,false])('always fails the diagnostic build even when success=%s',async success=>{
 const f=fixture();const log=vi.spyOn(console,'log').mockImplementation(()=>{});
 if(!success)f.verify.mockReset().mockRejectedValue(new Error('private secret'));
 await migrationRunnerMain(f);expect(process.exitCode).toBe(1);expect(log).toHaveBeenCalledWith('BOARD_MIGRATION_RUNNER_STOPPED_NO_APPLICATION_PUBLISHED');expect(JSON.stringify(log.mock.calls)).not.toContain('private secret');
});
it('configuration disables automatic runner deployment and never invokes Next or the production build command',async()=>{
 const config=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
 expect(config.git.deploymentEnabled['codex/board-migration-preview']).toBe(false);expect(config.buildCommand).toBe('node scripts/run-approved-board-migrations.mjs');
 const source=await readFile(new URL('../scripts/run-approved-board-migrations.mjs',import.meta.url),'utf8');
 expect(source).toContain("stdio: 'ignore'");expect(source).toContain("'migrate', 'deploy'");expect(source).not.toContain("'next', 'build'");
});
