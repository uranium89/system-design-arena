import test from 'node:test';
import assert from 'node:assert/strict';

import data from '../js/data.js';
import engine from '../js/engine.js';

const components = data.components;
const levels = data.levels;

function levelById(id) {
  const level = levels.find((entry) => entry.id === id);
  assert.ok(level, `missing level ${id}`);
  return level;
}

function evaluate(id, build) {
  return engine.evaluate(levelById(id), build, components);
}

function makeLevel(overrides, requirements) {  return Object.assign(
    {
      id: 'test',
      number: 0,
      title: 'Test Mission',
      narrative: '',
      baseRps: 1000,
      readRatio: 0.5,
      burst: 1,
      budget: 100000,
      p99Target: 1000,
      media: false,
      concurrent: null,
      requirements
    },
    overrides
  );
}

const REFERENCE_BUILDS = {
  m1: { lb: 1, app: 2, cache: 1, sql: 1 },
  m2: { cdn: 1, object: 1, lb: 1, app: 2, cache: 1, sql: 1 },
  m3: { gateway: 1, lb: 1, app: 6, nosql: 1, queue: 1, worker: 1 },
  m4: { ws: 3, lb: 1, app: 2, cache: 1, nosql: 1 },
  m5: { lb: 1, app: 8, cache: 1, sql: 1, replica: 1, search: 1, queue: 1, worker: 1 },
  m6: { cdn: 1, object: 1, lb: 1, app: 2, cache: 1, sql: 1 },
  m7: { lb: 1, app: 3, nosql: 1, queue: 1, worker: 1 },
  m8: { lb: 1, app: 4, cache: 1, nosql: 1 },
  m9: { lb: 1, app: 2, sql: 1, replica: 1, queue: 1, worker: 1 },
  m10: { cdn: 1, object: 1, lb: 1, app: 2, cache: 1, sql: 1, queue: 1, worker: 1 }
};

const NAIVE_BUILDS = {
  m1: { app: 1 },
  m2: { app: 2 },
  m3: { app: 8 },
  m4: { ws: 3, lb: 1, app: 2 },
  m5: { lb: 1, app: 8 },
  m6: { app: 2 },
  m7: { lb: 1, app: 3 },
  m8: { lb: 1, app: 2 },
  m9: { lb: 1, app: 2 },
  m10: { app: 2 }
};

// ---------------------------------------------------------------------------
// Canonical data
// ---------------------------------------------------------------------------

test('data exposes ten missions and thirteen components', () => {
  assert.equal(components.length, 13);
  assert.equal(levels.length, 10);
  assert.deepEqual(
    components.map((component) => component.id),
    [
      'cdn',
      'lb',
      'gateway',
      'app',
      'ws',
      'worker',
      'cache',
      'sql',
      'replica',
      'nosql',
      'queue',
      'object',
      'search'
    ]
  );
  assert.deepEqual(
    levels.map((level) => level.id),
    ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10']
  );
});

test('component costs and max counts match the brief', () => {
  const expected = {
    cdn: [150, 1, 'edge'],
    lb: [250, 1, 'edge'],
    gateway: [300, 1, 'edge'],
    app: [250, 8, 'compute'],
    ws: [300, 4, 'compute'],
    worker: [200, 4, 'compute'],
    cache: [250, 1, 'data'],
    sql: [400, 1, 'data'],
    replica: [300, 1, 'data'],
    nosql: [900, 1, 'data'],
    queue: [300, 1, 'data'],
    object: [150, 1, 'data'],
    search: [350, 1, 'data']
  };
  for (const component of components) {
    assert.deepEqual(
      [component.cost, component.max, component.lane],
      expected[component.id],
      component.id
    );
    assert.equal(typeof component.name, 'string');
    assert.ok(component.effect.length > 0);
  }
});

test('mission traffic, budget, and targets match the brief', () => {
  const expected = {
    m1: [1500, 0.95, 2, 1600, 250, false, null],
    m2: [1200, 0.85, 3, 2200, 350, true, null],
    m3: [1500, 0.4, 8, 3900, 400, false, null],
    m4: [1000, 0.5, 3, 3400, 150, false, 20000],
    m5: [4000, 0.9, 4, 5000, 500, false, null],
    m6: [700, 0.98, 4, 2000, 300, true, null],
    m7: [900, 0.2, 6, 3000, 500, false, null],
    m8: [1400, 0.7, 5, 2600, 120, false, null],
    m9: [600, 0.3, 4, 2800, 250, false, null],
    m10: [1200, 0.95, 6, 2600, 400, true, null]
  };
  for (const level of levels) {
    assert.deepEqual(
      [
        level.baseRps,
        level.readRatio,
        level.burst,
        level.budget,
        level.p99Target,
        level.media,
        level.concurrent
      ],
      expected[level.id],
      level.id
    );
    assert.ok(level.narrative.length > 0);
    assert.ok(level.lesson.length > 0);
    assert.ok(Array.isArray(level.requirements) && level.requirements.length > 0);
  }
});

// ---------------------------------------------------------------------------
// Reference solutions and naive failures
// ---------------------------------------------------------------------------

test('every reference solution passes and matches the brief cost', () => {
  const expected = {
    m1: 1400,
    m2: 1700,
    m3: 3450,
    m4: 2800,
    m5: 4050,
    m6: 1700,
    m7: 2400,
    m8: 2400,
    m9: 1950,
    m10: 2200
  };
  for (const id of Object.keys(REFERENCE_BUILDS)) {
    const result = evaluate(id, REFERENCE_BUILDS[id]);
    assert.equal(result.passed, true, `${id} should pass`);
    assert.deepEqual(result.failures, [], id);
    assert.equal(result.metrics.cost, expected[id], `${id} cost`);
    assert.ok(result.stars >= 2, `${id} stars`);
    assert.ok(result.score >= 80 && result.score <= 100, `${id} score`);
    assert.ok(
      result.checks.every((check) => check.pass),
      `${id} checks`
    );
  }
});

test('at least one naive build fails every mission', () => {
  for (const id of Object.keys(NAIVE_BUILDS)) {
    const result = evaluate(id, NAIVE_BUILDS[id]);
    assert.equal(result.passed, false, `${id} naive build should fail`);
    assert.ok(result.failures.length > 0, `${id} failures`);
    assert.equal(result.stars, 0, `${id} stars`);
    assert.ok(result.score < 100, `${id} score`);
  }
});

test('reference scores and efficiency points are exact', () => {
  const scores = { m1: 100, m2: 100, m3: 100, m4: 100, m5: 100, m6: 100, m7: 100, m8: 100, m9: 100, m10: 100 };
  const efficiency = { m1: 20, m2: 20, m3: 20, m4: 20, m5: 20, m6: 20, m7: 20, m8: 20, m9: 20, m10: 20 };
  for (const id of Object.keys(scores)) {
    const result = evaluate(id, REFERENCE_BUILDS[id]);
    assert.equal(result.requirementScore, 80, id);
    assert.equal(result.efficiencyScore, efficiency[id], id);
    assert.equal(result.score, scores[id], id);
    assert.equal(result.stars, 3, id);
  }
});

test('mission metrics reproduce the brief formulas', () => {
  const m1 = evaluate('m1', REFERENCE_BUILDS.m1).metrics;
  assert.equal(m1.peakRps, 3000);
  assert.equal(m1.originRps, 3000);
  assert.equal(m1.appCapacity, 4000);
  assert.equal(m1.dbReadQps, 712.5);
  assert.equal(m1.dbWriteQps, 150);
  assert.equal(m1.dbReadCap, 3000);
  assert.equal(m1.dbWriteCap, 1200);
  assert.equal(m1.dbUtil, 0.2375);
  assert.equal(m1.p99, 110);
  assert.equal(m1.cost, 1400);
  assert.equal(m1.budget, 1600);
  assert.equal(m1.remaining, 200);
  assert.equal(m1.searchQps, 900);
  assert.equal(m1.socketCapacity, 0);
  assert.equal(m1.workerCapacity, 0);
  assert.equal(m1.dbLabel, 'Postgres Primary');

  const m2 = evaluate('m2', REFERENCE_BUILDS.m2).metrics;
  assert.equal(m2.peakRps, 3600);
  assert.equal(m2.originRps, 1440);
  assert.equal(m2.dbReadQps, 306);
  assert.equal(m2.dbWriteQps, 216);
  assert.equal(m2.p99, 90);

  const m3 = evaluate('m3', REFERENCE_BUILDS.m3).metrics;
  assert.equal(m3.peakRps, 12000);
  assert.equal(m3.originRps, 10200);
  assert.equal(m3.appCapacity, 12000);
  assert.equal(m3.dbReadQps, 4080);
  assert.equal(m3.dbWriteQps, 1800);
  assert.equal(m3.dbReadCap, 6000);
  assert.equal(m3.dbWriteCap, 3000);
  assert.equal(m3.p99, 155);
  assert.equal(m3.searchQps, 3060);

  const m4 = evaluate('m4', REFERENCE_BUILDS.m4).metrics;
  assert.equal(m4.peakRps, 3000);
  assert.equal(m4.socketCapacity, 24000);
  assert.equal(m4.dbReadQps, 375);
  assert.equal(m4.dbWriteQps, 1500);
  assert.equal(m4.p99, 110);

  const m5 = evaluate('m5', REFERENCE_BUILDS.m5).metrics;
  assert.equal(m5.peakRps, 16000);
  assert.equal(m5.appCapacity, 16000);
  assert.equal(m5.searchQps, 4800);
  assert.equal(m5.dbReadQps, 3600);
  assert.equal(m5.dbWriteQps, 800);
  assert.equal(m5.dbReadCap, 6000);
  assert.equal(m5.dbWriteCap, 1200);
  assert.equal(m5.dbLabel, 'Postgres Primary + Replica');
});

// ---------------------------------------------------------------------------
// Contract shape
// ---------------------------------------------------------------------------

test('evaluate returns the section 8 shape and ordered failures', () => {
  const result = evaluate('m1', NAIVE_BUILDS.m1);
  assert.deepEqual(Object.keys(result).sort(), [
    'checks',
    'efficiencyScore',
    'failures',
    'metrics',
    'passed',
    'requirementScore',
    'score',
    'stars'
  ]);
  assert.deepEqual(Object.keys(result.metrics).sort(), [
    'appCapacity',
    'budget',
    'cost',
    'dbLabel',
    'dbReadCap',
    'dbReadQps',
    'dbUtil',
    'dbWriteCap',
    'dbWriteQps',
    'originRps',
    'p99',
    'peakRps',
    'remaining',
    'searchQps',
    'socketCapacity',
    'workerCapacity'
  ]);
  for (const check of result.checks) {
    assert.deepEqual(Object.keys(check).sort(), [
      'detail',
      'id',
      'label',
      'pass',
      'target',
      'unit',
      'value'
    ]);
    assert.equal(typeof check.detail, 'string');
    assert.ok(check.detail.length > 10);
  }
  assert.deepEqual(
    result.failures,
    result.checks.filter((check) => !check.pass).map((check) => check.id)
  );
});

test('requirement details name the metric, actual value, target, and why', () => {
  const result = evaluate('m1', NAIVE_BUILDS.m1);
  const read = result.checks.find((check) => check.id === 'm1-db-read');
  assert.equal(read.pass, false);
  assert.equal(read.value, 2850);
  assert.equal(read.target, 2500);
  assert.equal(read.unit, 'QPS');
  assert.match(read.detail, /DB read load/);
  assert.match(read.detail, /2,850/);
  assert.match(read.detail, /2,500/);
  assert.match(read.detail, /primary must survive/i);
});

test('determinism: same mission and build deep-equal across repeated calls', () => {
  for (const id of Object.keys(REFERENCE_BUILDS)) {
    const first = evaluate(id, REFERENCE_BUILDS[id]);
    const second = evaluate(id, REFERENCE_BUILDS[id]);
    assert.deepEqual(second, first, id);
  }
});

// ---------------------------------------------------------------------------
// Boundary checks (inclusive comparisons, no hidden epsilon)
// ---------------------------------------------------------------------------

test('capacity boundary: equality passes, one short fails', () => {
  const requirements = [
    {
      id: 'cap',
      label: 'Peak capacity',
      unit: 'RPS',
      why: 'capacity why',
      conditions: [{ type: 'metric', metric: 'appCapacity', op: '>=', target: 4000 }]
    }
  ];
  const level = makeLevel({ baseRps: 4000, readRatio: 0, burst: 1 }, requirements);
  assert.equal(engine.evaluate(level, { lb: 1, app: 2 }, components).passed, true);
  assert.equal(engine.evaluate(level, { lb: 1, app: 1 }, components).passed, false);
  assert.equal(engine.evaluate(level, { app: 2 }, components).passed, false);
});

test('read boundary: load equal to target passes, one over fails', () => {
  const make = (target) =>
    makeLevel({ baseRps: 1000, readRatio: 0.5, burst: 1 }, [
      {
        id: 'read',
        label: 'Database read load',
        unit: 'QPS',
        why: 'read why',
        conditions: [{ type: 'metric', metric: 'dbReadQps', op: '<=', target }]
      }
    ]);
  const build = { lb: 1, app: 1, sql: 1 };
  assert.equal(engine.evaluate(make(500), build, components).passed, true);
  assert.equal(engine.evaluate(make(499), build, components).passed, false);
});

test('write boundary: load equal to capacity passes, one over fails', () => {
  const make = (target) =>
    makeLevel({ baseRps: 1000, readRatio: 0.5, burst: 1 }, [
      {
        id: 'write',
        label: 'Database write load',
        unit: 'QPS',
        why: 'write why',
        conditions: [{ type: 'metric', metric: 'dbWriteQps', op: '<=', target }]
      }
    ]);
  const build = { lb: 1, app: 1, sql: 1 };
  assert.equal(engine.evaluate(make(500), build, components).passed, true);
  assert.equal(engine.evaluate(make(499), build, components).passed, false);
});

test('write boundary against database capacity is inclusive', () => {
  const level = makeLevel({ baseRps: 1000, readRatio: 0.5, burst: 1 }, [
    {
      id: 'write',
      label: 'Database write load',
      unit: 'QPS',
      why: 'write why',
      conditions: [{ type: 'metric', metric: 'dbWriteQps', op: '<=', targetMetric: 'dbWriteCap' }]
    }
  ]);
  // NoSQL write capacity is 3,000 QPS; 1,000 RPS at 0.5 write ratio is 500.
  const result = engine.evaluate(level, { sql: 1 }, components);
  assert.equal(result.checks[0].value, 500);
  assert.equal(result.checks[0].target, 1200);
  assert.equal(result.passed, true);
});

test('p99 boundary: target equality passes, one millisecond under fails', () => {
  const make = (target) =>
    makeLevel({ baseRps: 1000, readRatio: 0.5, burst: 1 }, [
      {
        id: 'p99',
        label: 'p99 latency',
        unit: 'ms',
        why: 'p99 why',
        conditions: [{ type: 'metric', metric: 'p99', op: '<=', target }]
      }
    ]);
  const build = { lb: 1, app: 1, cache: 1, sql: 1 };
  const result = engine.evaluate(make(110), build, components);
  assert.equal(result.metrics.p99, 110);
  assert.equal(result.passed, true);
  assert.equal(engine.evaluate(make(109), build, components).passed, false);
});

test('budget boundary: cost equal to budget passes, one dollar over fails', () => {
  const make = (target) =>
    makeLevel({ baseRps: 1000, readRatio: 0.5, burst: 1, budget: target }, [
      {
        id: 'cost',
        label: 'Monthly cost',
        unit: '$',
        why: 'cost why',
        conditions: [{ type: 'metric', metric: 'cost', op: '<=', target }]
      }
    ]);
  const build = { app: 1 };
  assert.equal(engine.evaluate(make(250), build, components).passed, true);
  assert.equal(engine.evaluate(make(249), build, components).passed, false);
});

test('efficiency at par earns the full 20 points', () => {
  // Budget 1,600, par 1,400, reference cost 1,400 -> full efficiency.
  const result = evaluate('m1', REFERENCE_BUILDS.m1);
  assert.equal(result.efficiencyScore, 20);
  assert.equal(result.score, 100);
});

test('stars: 3 at score 90+, 2 on a pass below 90, 0 on failure', () => {
  const high = makeLevel({ budget: 10000 }, [
    {
      id: 'cap',
      label: 'Peak capacity',
      unit: 'RPS',
      why: 'why',
      conditions: [{ type: 'metric', metric: 'appCapacity', op: '>=', target: 2000 }]
    }
  ]);
  const three = engine.evaluate(high, { app: 1 }, components);
  assert.equal(three.score, 100);
  assert.equal(three.stars, 3);

  const low = makeLevel({ budget: 1000 }, [
    {
      id: 'cap',
      label: 'Peak capacity',
      unit: 'RPS',
      why: 'why',
      conditions: [{ type: 'metric', metric: 'appCapacity', op: '>=', target: 4000 }]
    }
  ]);
  const two = engine.evaluate(low, { lb: 1, app: 2 }, components);
  assert.equal(two.score, 85);
  assert.equal(two.stars, 2);

  const failed = engine.evaluate(low, { app: 1 }, components);
  assert.equal(failed.stars, 0);
});

// ---------------------------------------------------------------------------
// Edge cases
// ---------------------------------------------------------------------------

test('empty build: no apps, no database, no checks pass except cost', () => {
  const result = evaluate('m1', {});
  assert.equal(result.metrics.cost, 0);
  assert.equal(result.metrics.appCapacity, 0);
  assert.equal(result.metrics.dbReadCap, 0);
  assert.equal(result.metrics.dbWriteCap, 0);
  assert.equal(result.metrics.dbUtil, Infinity);
  assert.equal(result.metrics.remaining, 1600);
  // p99: 60 + 120 (no app) + 150 (no DB) + 60 (dbUtil > 0.8) + 200 (capacity < origin)
  assert.equal(result.metrics.p99, 590);
  assert.equal(result.passed, false);
  assert.equal(result.requirementScore, 0);
  assert.equal(result.score, 0);
  assert.equal(result.stars, 0);
});

test('no database: zero capacity, utility is infinite, database check fails', () => {
  const result = evaluate('m1', { lb: 1, app: 2, cache: 1 });
  assert.equal(result.metrics.dbReadCap, 0);
  assert.equal(result.metrics.dbWriteCap, 0);
  assert.equal(result.metrics.dbLabel, 'None');
  assert.equal(result.metrics.dbUtil, Infinity);
  assert.ok(result.failures.includes('m1-db-read'));
  assert.equal(result.passed, false);
});

test('both sql and nosql: stronger capacity wins per axis, both still cost', () => {
  const result = evaluate('m1', { lb: 1, app: 2, cache: 1, sql: 1, nosql: 1 });
  assert.equal(result.metrics.dbReadCap, 6000);
  assert.equal(result.metrics.dbWriteCap, 3000);
  assert.equal(result.metrics.dbLabel, 'Postgres + NoSQL');
  assert.equal(result.metrics.cost, 2300);
});

test('queue smooths writes to 2x base and adds 10ms even with zero writes', () => {
  const withQueue = engine.evaluate(
    makeLevel({ baseRps: 1500, readRatio: 0.4, burst: 8 }, []),
    { nosql: 1, queue: 1 },
    components
  );
  const withoutQueue = engine.evaluate(
    makeLevel({ baseRps: 1500, readRatio: 0.4, burst: 8 }, []),
    { nosql: 1 },
    components
  );
  assert.equal(withQueue.metrics.dbWriteQps, 1800);
  assert.equal(withoutQueue.metrics.dbWriteQps, 7200);

  const zeroWrites = engine.evaluate(
    makeLevel({ baseRps: 1000, readRatio: 1, burst: 1 }, []),
    { sql: 1, queue: 1 },
    components
  );
  const noQueue = engine.evaluate(
    makeLevel({ baseRps: 1000, readRatio: 1, burst: 1 }, []),
    { sql: 1 },
    components
  );
  assert.equal(zeroWrites.metrics.dbWriteQps, 0);
  assert.equal(zeroWrites.metrics.p99 - noQueue.metrics.p99, 10);
});

test('servers above max are still computed by the engine', () => {
  const result = evaluate('m1', { lb: 1, app: 99 });
  assert.equal(result.metrics.appCapacity, 99 * 2000);
  assert.equal(result.metrics.cost, 250 + 99 * 250);
});

test('negative and unknown component ids are ignored as zero', () => {
  const result = evaluate('m1', { app: -2, cache: -1, dragon: 5, lb: 0 });
  assert.equal(result.metrics.cost, 0);
  assert.equal(result.metrics.appCapacity, 0);
  assert.equal(result.metrics.dbReadCap, 0);
});

test('fractional counts floor, invalid counts become zero', () => {
  const result = evaluate('m1', { app: 2.9, lb: '1', cache: NaN, sql: Infinity });
  assert.equal(result.metrics.cost, 250 + 2 * 250);
  assert.equal(result.metrics.appCapacity, 4000);
  assert.equal(result.metrics.dbReadCap, 0);
});

test('over-budget builds still evaluate and report negative remaining', () => {
  const result = evaluate('m1', { lb: 1, app: 8, cache: 1, sql: 1, nosql: 1, queue: 1 });
  assert.ok(result.metrics.cost > result.metrics.budget);
  assert.equal(result.metrics.remaining, result.metrics.budget - result.metrics.cost);
  assert.ok(result.metrics.remaining < 0);
  assert.equal(result.passed, false);
  assert.ok(result.failures.includes('m1-cost'));
});

test('mission requirements keep their brief order and count', () => {
  const expected = {
    m1: ['m1-peak', 'm1-db-read', 'm1-p99', 'm1-cost'],
    m2: ['m2-media', 'm2-origin', 'm2-db-read', 'm2-p99', 'm2-cost'],
    m3: ['m3-gateway', 'm3-queue', 'm3-peak', 'm3-db-write', 'm3-p99', 'm3-cost'],
    m4: ['m4-sockets', 'm4-presence', 'm4-peak', 'm4-reliability', 'm4-p99', 'm4-cost'],
    m5: [
      'm5-search',
      'm5-freshness',
      'm5-peak',
      'm5-db-read',
      'm5-db-write',
      'm5-p99',
      'm5-cost'
    ],
    m6: ['m6-media', 'm6-origin', 'm6-db-read', 'm6-p99', 'm6-cost'],
    m7: ['m7-pipeline', 'm7-peak', 'm7-db-write', 'm7-p99', 'm7-cost'],
    m8: [
      'm8-cache',
      'm8-peak',
      'm8-db-read',
      'm8-p99',
      'm8-reliability',
      'm8-cost'
    ],
    m9: [
      'm9-pipeline',
      'm9-reliability',
      'm9-peak',
      'm9-db-write',
      'm9-p99',
      'm9-cost'
    ],
    m10: [
      'm10-media',
      'm10-origin',
      'm10-transcode',
      'm10-peak',
      'm10-db-read',
      'm10-p99',
      'm10-cost'
    ]
  };
  for (const id of Object.keys(expected)) {
    assert.deepEqual(
      levelById(id).requirements.map((requirement) => requirement.id),
      expected[id],
      id
    );
  }
});

// ---------------------------------------------------------------------------
// Sprint 2: suggestFix
// ---------------------------------------------------------------------------

function suggest(id, build) {
  return engine.suggestFix(levelById(id), build, components);
}

test('suggestFix: m1 without cache returns the cheapest single fix', () => {
  const result = suggest('m1', { lb: 1, app: 2, sql: 1 });
  assert.equal(result.found, true);
  assert.equal(result.complete, true);
  assert.deepEqual(
    result.additions.map((addition) => addition.id),
    ['cache']
  );
  assert.equal(result.costDelta, 250);
  assert.equal(result.result.passed, true);
  assert.equal(result.result.score, 100);
  assert.deepEqual(result.unresolved, []);
  assert.ok(result.delta.dbReadQps < 0);
  assert.equal(result.delta.cost, 250);
});

test('suggestFix: m3 without queue and worker returns a two-component fix', () => {
  const result = suggest('m3', { gateway: 1, lb: 1, app: 6, nosql: 1 });
  assert.equal(result.found, true);
  assert.equal(result.complete, true);
  assert.deepEqual(
    result.additions.map((addition) => addition.id).sort(),
    ['queue', 'worker']
  );
  assert.equal(result.costDelta, 500);
  assert.equal(result.result.passed, true);
  assert.equal(result.result.metrics.dbWriteQps, 1800);
});

test('suggestFix: partial move is returned when no one- or two-part fix completes', () => {
  const result = suggest('m1', { app: 1 });
  assert.equal(result.found, true);
  assert.equal(result.complete, false);
  assert.ok(result.additions.length > 0);
  assert.ok(result.unresolved.length > 0);
  const passed = result.result.checks.filter((check) => check.pass).length;
  assert.ok(passed > 1);
});

test('suggestFix: already-passing build returns not found', () => {
  const result = suggest('m1', REFERENCE_BUILDS.m1);
  assert.equal(result.found, false);
  assert.equal(result.complete, false);
  assert.equal(result.reason, 'already passing');
  assert.deepEqual(result.additions, []);
});

test('suggestFix: no affordable improving move reports the current misses', () => {
  const result = suggest('m1', { lb: 1, app: 2, cache: 1, sql: 1, nosql: 1 });
  assert.equal(result.found, false);
  assert.equal(result.reason, 'no affordable addition');
  assert.deepEqual(result.unresolved, ['Monthly cost']);
});

test('suggestFix: deterministic and does not mutate the build', () => {
  const build = { gateway: 1, lb: 1, app: 6, nosql: 1 };
  const before = JSON.parse(JSON.stringify(build));
  const first = engine.suggestFix(levelById('m3'), build, components);
  const second = engine.suggestFix(levelById('m3'), build, components);
  assert.deepEqual(first, second);
  assert.deepEqual(build, before);
});

