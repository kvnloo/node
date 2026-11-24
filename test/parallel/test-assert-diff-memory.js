'use strict';

// Regression test: when deepStrictEqual fails on two Buffers, building the
// error diff must not use memory that grows with (bytes x differing bytes).
// The error message inspects each byte on its own line, so a few KB of
// differing binary data used to make myersDiff keep one Int32Array snapshot
// per edit step. That memory is ArrayBuffer backing store, which
// --max-old-space-size does not limit, so a failing comparison of two
// screenshot-sized buffers could exhaust the machine instead of throwing.
// This test therefore checks peak RSS rather than relying on a heap limit.

require('../common');
const assert = require('assert');

function makeBuffers(length) {
  // Same prefix, then unrelated bytes, like two compressed images whose
  // content changes part of the way in.
  let seed = 1;
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) & 0xff;
  const actual = Buffer.alloc(length);
  for (let i = 0; i < length; i++) actual[i] = next();
  const expected = Buffer.from(actual);
  for (let i = Math.floor(length * 0.3); i < length; i++) expected[i] = next();
  return [actual, expected];
}

{
  const [actual, expected] = makeBuffers(8 * 1024);
  const before = process.resourceUsage().maxRSS; // KiB
  assert.throws(() => assert.deepStrictEqual(actual, expected), assert.AssertionError);
  const growthMiB = (process.resourceUsage().maxRSS - before) / 1024;
  assert.ok(growthMiB < 128,
            `building the assertion diff raised peak RSS by ${Math.round(growthMiB)} MiB`);
}
