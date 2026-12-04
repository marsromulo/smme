import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

const source = ts.transpileModule(fs.readFileSync('app/api/platform/application-files/[fileId]/assign/route.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function setup({ reviewStatus = 'pending', status = 'in_progress', ownsFile = true, authenticated = true } = {}) {
  const mutations = [];
  const supabase = {
    from(table) {
      const filters = {};
      const query = {
        select() { return query; },
        eq(key, value) { filters[key] = value; return query; },
        in() { return query; },
        update() { return query; },
        delete() { mutations.push('database'); return query; },
        async single() {
          if (table === 'service_application_files') return { data: { id: 'file', application_id: 'application', object_key: 'object', upload_status: 'uploaded', review_status: reviewStatus } };
          assert.equal(filters.school_user_id, 'school');
          return { data: ownsFile ? { id: 'application', school_user_id: 'school', service_id: 'service', status } : null };
        },
        then(resolve) { return Promise.resolve({ data: [], error: null }).then(resolve); },
      };
      return query;
    },
  };
  const mod = { exports: {} };
  new Function('exports', 'require', source)(mod.exports, (name) => {
    if (name === '@/lib/r2') return { deleteR2Object: async () => { mutations.push('storage'); } };
    if (name === '@/lib/supabase/admin') return { createSupabaseAdminClient: () => supabase };
    return { requirePlatformSchool: async () => authenticated ? { userId: 'school' } : { error: 'Unauthorized' }, jsonAuthError: () => Response.json({}, { status: 401 }) };
  });
  return { mutations, run: () => mod.exports.DELETE(new Request('https://example.test', { method: 'DELETE' }), { params: Promise.resolve({ fileId: 'file' }) }) };
}

for (const reviewStatus of ['pending', 'approved', 'rejected', 'resubmit', 'invalid']) {
  test(`school can delete its ${reviewStatus} document in an editable application`, async () => {
    const { run, mutations } = setup({ reviewStatus });
    assert.equal((await run()).status, 200);
    assert.deepEqual(mutations, ['storage', 'database']);
  });
}
for (const status of ['for_endorsement', 'for_final_approval', 'approved', 'rejected']) {
  test(`deletion preserves the ${status} application lock`, async () => {
    const { run, mutations } = setup({ status });
    assert.equal((await run()).status, 400);
    assert.deepEqual(mutations, []);
  });
}
test('school cannot delete another school’s file', async () => {
  const { run, mutations } = setup({ ownsFile: false });
  assert.equal((await run()).status, 404);
  assert.deepEqual(mutations, []);
});
test('unauthenticated deletion is rejected', async () => {
  const { run, mutations } = setup({ authenticated: false });
  assert.equal((await run()).status, 401);
  assert.deepEqual(mutations, []);
});
