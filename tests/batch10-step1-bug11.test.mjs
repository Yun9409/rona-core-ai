import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const REPO = path.resolve(import.meta.dirname, '..');
const src = readFileSync(path.join(REPO, 'src', 'onDeviceLifecycle.ts'), 'utf8').replace(/\r\n/g, '\n');

describe('Batch 10 Step 1 rona-core-ai regression (BUG-11)', () => {
  it('BUG-11: runWithLocalLlmLifecycle cancels idle unload and increments activeLlmRequests before preemptAuxiliaryTasksForMainChat', () => {
    const fnStart = src.indexOf('export async function runWithLocalLlmLifecycle');
    assert.ok(fnStart > 0);
    const fnEnd = src.indexOf('export interface ResolvedAuxiliaryRoute', fnStart);
    assert.ok(fnEnd > fnStart);
    const body = src.slice(fnStart, fnEnd);

    const localStart = body.indexOf('ensureVisibilityUnloadHook();');
    assert.ok(localStart > 0, 'local lifecycle path must call ensureVisibilityUnloadHook()');
    const localPart = body.slice(localStart);

    const cancelIdx = localPart.indexOf('cancelLocalLlmIdleUnload();');
    const incIdx = localPart.indexOf('activeLlmRequests += 1;');
    const tryIdx = localPart.indexOf('try {');
    const preemptIdx = localPart.indexOf('await preemptAuxiliaryTasksForMainChat()');
    const finallyIdx = localPart.indexOf('} finally {');
    const decIdx = localPart.indexOf('activeLlmRequests = Math.max(0, activeLlmRequests - 1);');

    assert.ok(cancelIdx >= 0 && incIdx > cancelIdx, 'cancelLocalLlmIdleUnload must precede activeLlmRequests += 1');
    assert.ok(tryIdx > incIdx, 'try block must start after activeLlmRequests += 1');
    assert.ok(preemptIdx > tryIdx && preemptIdx < finallyIdx, 'preemptAuxiliaryTasksForMainChat must execute inside try block after activeLlmRequests += 1');
    assert.ok(decIdx > finallyIdx, 'activeLlmRequests decrement must remain balanced in finally');
  });
});
