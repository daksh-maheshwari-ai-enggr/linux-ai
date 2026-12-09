import test from 'node:test';
import assert from 'node:assert/strict';
import { planner } from '../dist/planner.js';

test('returns an editable draft for the original request', async () => {
  const graph = planner(async request => {
    assert.equal(request, 'port dikhao');
    return 'lsof -i :PORT';
  });
  assert.equal((await graph.invoke({ request: 'port dikhao' })).command, 'lsof -i :PORT');
});

test('rejects multi-line replies before they reach Readline', async () => {
  const graph = planner(async () => 'ls\npwd');
  await assert.rejects(graph.invoke({ request: 'files dikhao' }), /single-line/);
});
