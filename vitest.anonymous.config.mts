import {resolve} from 'node:path';
import {defineConfig} from 'vitest/config';
const raw=process.env.TEST_DATABASE_URL;if(!raw)throw Error('Explicit anonymous test database required');const u=new URL(raw);
if(u.hostname!=='127.0.0.1'||u.port!=='53957'||u.pathname!=='/bundleen_anonymous_v2_test'||u.username!=='quality_test'||!u.password||u.search||u.hash)throw Error('Refusing non-owned anonymous database');
process.env.DATABASE_URL=raw;delete process.env.DIRECT_URL;delete process.env.CLERK_SECRET_KEY;delete process.env.STRIPE_SECRET_KEY;
export default defineConfig({resolve:{alias:{'@':resolve(import.meta.dirname,'src'),'server-only':resolve(import.meta.dirname,'tests/stubs/server-only.ts'),'next/server':resolve(import.meta.dirname,'node_modules/next/server.js')}},test:{environment:'node',include:['tests/integration/anonymous-analytics.integration.test.ts'],fileParallelism:false,testTimeout:15000,hookTimeout:15000}});
