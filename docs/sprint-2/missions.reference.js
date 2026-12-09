/*
 * Sprint 2 mission reference data — m6..m10.
 * Validated against js/engine.js with the Sprint 1 component economy on 2026-12-09.
 * Every referenceBuild below scores 100/100 and 3 stars; every build in `naive` fails.
 * The Backend copies these objects into js/data.js and adds the pattern tags to m1..m5.
 */
const sprint2Missions = [
  {
    id: 'm6',
    number: 6,
    title: 'Code Drop',
    narrative:
      'A pastebin for AI prompts just went viral. Snippets are immutable, reads are relentless, and the budget is small.',
    baseRps: 700,
    readRatio: 0.98,
    burst: 4,
    budget: 2000,
    parCost: 1700,
    p99Target: 300,
    media: true,
    concurrent: null,
    patterns: ['cdn', 'cache-aside'],
    referenceBuild: { cdn: 1, object: 1, lb: 1, app: 2, cache: 1, sql: 1 },
    lesson:
      "Immutable snippets are perfect cache and CDN candidates. At 2,800 peak RPS the origin sees 1,120 RPS after the CDN's 60% offload; the read cache removes 75% of the remaining reads, so Postgres sees 274 QPS. Without either layer, the origin or the primary fails.",
    requirements: [
      {
        id: 'm6-media',
        label: 'Edge delivery',
        unit: '',
        why: 'Immutable snippets should leave the origin immediately.',
        conditions: [
          { type: 'present', id: 'cdn', min: 1 },
          { type: 'present', id: 'object', min: 1 }
        ]
      },
      {
        id: 'm6-origin',
        label: 'Origin peak',
        unit: 'RPS',
        why: 'The app tier must not absorb the whole viral spike.',
        conditions: [{ type: 'metric', metric: 'originRps', op: '<=', target: 1200 }]
      },
      {
        id: 'm6-db-read',
        label: 'Database read load',
        unit: 'QPS',
        requiresDatabase: true,
        why: 'Reads must not bury the primary.',
        conditions: [{ type: 'metric', metric: 'dbReadQps', op: '<=', target: 800 }]
      },
      {
        id: 'm6-p99',
        label: 'p99 latency',
        unit: 'ms',
        why: 'A snippet that waits is a snippet abandoned.',
        conditions: [{ type: 'metric', metric: 'p99', op: '<=', target: 300 }]
      },
      {
        id: 'm6-cost',
        label: 'Monthly cost',
        unit: '$',
        why: 'The infrastructure budget is a hard ceiling, not a target.',
        conditions: [{ type: 'metric', metric: 'cost', op: '<=', target: 2000 }]
      }
    ]
  },
  {
    id: 'm7',
    number: 7,
    title: 'Notification Fanout',
    narrative:
      'A product launch queues ten million push notifications. The send must survive the spike without dropping a message.',
    baseRps: 900,
    readRatio: 0.2,
    burst: 6,
    budget: 3000,
    parCost: 2400,
    p99Target: 500,
    media: false,
    concurrent: null,
    patterns: ['queue', 'async', 'fan-out'],
    referenceBuild: { lb: 1, app: 3, nosql: 1, queue: 1, worker: 1 },
    lesson:
      'A 6× notification burst is a queue problem, not an app-server problem. The queue smooths 4,320 write RPS down to 1,440; workers drain it at 2,000 jobs/s. NoSQL gives the write capacity, and the app tier only needs to accept the enqueue.',
    requirements: [
      {
        id: 'm7-pipeline',
        label: 'Async pipeline',
        unit: 'jobs/s',
        why: 'The send is a queue, not a request; workers must drain it.',
        conditions: [
          { type: 'present', id: 'queue', min: 1 },
          { type: 'present', id: 'worker', min: 1 },
          { type: 'metric', metric: 'workerCapacity', op: '>=', targetMetric: 'smoothedWrites' }
        ]
      },
      {
        id: 'm7-peak',
        label: 'Peak capacity',
        unit: 'RPS',
        why: 'The application tier must absorb the launch spike.',
        conditions: [{ type: 'metric', metric: 'appCapacity', op: '>=', target: 5400 }]
      },
      {
        id: 'm7-db-write',
        label: 'Database write load',
        unit: 'QPS',
        requiresDatabase: true,
        why: 'The write path must fit after queue smoothing.',
        conditions: [{ type: 'metric', metric: 'dbWriteQps', op: '<=', targetMetric: 'dbWriteCap' }]
      },
      {
        id: 'm7-p99',
        label: 'p99 latency',
        unit: 'ms',
        why: 'Queueing is fine; a slow API is not.',
        conditions: [{ type: 'metric', metric: 'p99', op: '<=', target: 500 }]
      },
      {
        id: 'm7-cost',
        label: 'Monthly cost',
        unit: '$',
        why: 'The infrastructure budget is a hard ceiling, not a target.',
        conditions: [{ type: 'metric', metric: 'cost', op: '<=', target: 3000 }]
      }
    ]
  },
  {
    id: 'm8',
    number: 8,
    title: 'Ride Match',
    narrative:
      'A ride-hailing app expands to a new city. Driver locations must be fresh, matches must be instant, and a zone failure cannot stop dispatch.',
    baseRps: 1400,
    readRatio: 0.7,
    burst: 5,
    budget: 2600,
    parCost: 2400,
    p99Target: 120,
    media: false,
    concurrent: null,
    patterns: ['geo', 'cache-aside', 'ha'],
    referenceBuild: { lb: 1, app: 4, cache: 1, nosql: 1 },
    lesson:
      'Driver locations are read-heavy and latency-sensitive. The cache serves 75% of location reads, keeping Postgres at 1,225 QPS; four app servers cover 7,000 RPS, and the replicated store makes one zone failure survivable.',
    requirements: [
      {
        id: 'm8-cache',
        label: 'Location cache',
        unit: '',
        why: 'Driver positions are read constantly and change quickly.',
        conditions: [{ type: 'present', id: 'cache', min: 1 }]
      },
      {
        id: 'm8-peak',
        label: 'Peak capacity',
        unit: 'RPS',
        why: 'Matching traffic arrives in a city-sized burst.',
        conditions: [{ type: 'metric', metric: 'appCapacity', op: '>=', target: 7000 }]
      },
      {
        id: 'm8-db-read',
        label: 'Database read load',
        unit: 'QPS',
        requiresDatabase: true,
        why: 'Only cache misses should reach the store.',
        conditions: [{ type: 'metric', metric: 'dbReadQps', op: '<=', target: 2500 }]
      },
      {
        id: 'm8-p99',
        label: 'p99 latency',
        unit: 'ms',
        why: 'A match that takes 200ms is a ride lost.',
        conditions: [{ type: 'metric', metric: 'p99', op: '<=', target: 120 }]
      },
      {
        id: 'm8-reliability',
        label: 'Zone failover',
        unit: '',
        requiresDatabase: true,
        why: 'One dead zone cannot stop dispatch.',
        conditions: [
          { type: 'present', id: 'lb', min: 1 },
          { type: 'metric', metric: 'appCount', op: '>=', target: 2 },
          { type: 'metric', metric: 'ha', op: '>=', target: 1 }
        ]
      },
      {
        id: 'm8-cost',
        label: 'Monthly cost',
        unit: '$',
        why: 'The infrastructure budget is a hard ceiling, not a target.',
        conditions: [{ type: 'metric', metric: 'cost', op: '<=', target: 2600 }]
      }
    ]
  },
  {
    id: 'm9',
    number: 9,
    title: 'Payment Ledger',
    narrative:
      'A checkout ledger must record every payment exactly once. Fraud checks can wait; the ledger cannot lose a cent.',
    baseRps: 600,
    readRatio: 0.3,
    burst: 4,
    budget: 2800,
    parCost: 1950,
    p99Target: 250,
    media: false,
    concurrent: null,
    patterns: ['transactions', 'replication', 'queue'],
    referenceBuild: { lb: 1, app: 2, sql: 1, replica: 1, queue: 1, worker: 1 },
    lesson:
      "Payments need a durable primary and a replica, not eventually consistent shortcuts. The queue moves fraud checks off the request path and smooths 1,680 write RPS to 840, inside the primary's 1,200 write ceiling. The replica is the failover, not a read-scaling trick.",
    requirements: [
      {
        id: 'm9-pipeline',
        label: 'Async fraud checks',
        unit: 'jobs/s',
        why: 'Fraud checks can wait; the ledger write cannot be lost.',
        conditions: [
          { type: 'present', id: 'queue', min: 1 },
          { type: 'present', id: 'worker', min: 1 },
          { type: 'metric', metric: 'workerCapacity', op: '>=', targetMetric: 'smoothedWrites' }
        ]
      },
      {
        id: 'm9-reliability',
        label: 'Ledger replication',
        unit: '',
        requiresDatabase: true,
        why: 'A single database is a single point of financial failure.',
        conditions: [
          { type: 'present', id: 'lb', min: 1 },
          { type: 'metric', metric: 'appCount', op: '>=', target: 2 },
          { type: 'metric', metric: 'ha', op: '>=', target: 1 }
        ]
      },
      {
        id: 'm9-peak',
        label: 'Peak capacity',
        unit: 'RPS',
        why: 'Checkout traffic doubles at the top of the hour.',
        conditions: [{ type: 'metric', metric: 'appCapacity', op: '>=', target: 2400 }]
      },
      {
        id: 'm9-db-write',
        label: 'Database write load',
        unit: 'QPS',
        requiresDatabase: true,
        why: 'Writes must fit inside the primary capacity.',
        conditions: [{ type: 'metric', metric: 'dbWriteQps', op: '<=', targetMetric: 'dbWriteCap' }]
      },
      {
        id: 'm9-p99',
        label: 'p99 latency',
        unit: 'ms',
        why: 'The ledger can queue fraud work, not the payment response.',
        conditions: [{ type: 'metric', metric: 'p99', op: '<=', target: 250 }]
      },
      {
        id: 'm9-cost',
        label: 'Monthly cost',
        unit: '$',
        why: 'The infrastructure budget is a hard ceiling, not a target.',
        conditions: [{ type: 'metric', metric: 'cost', op: '<=', target: 2800 }]
      }
    ]
  },
  {
    id: 'm10',
    number: 10,
    title: 'Global Video',
    narrative:
      'A video platform launches globally. Every view is a CDN hit, every upload needs transcoding, and the origin must stay small.',
    baseRps: 1200,
    readRatio: 0.95,
    burst: 6,
    budget: 2600,
    parCost: 2200,
    p99Target: 400,
    media: true,
    concurrent: null,
    patterns: ['media', 'cdn', 'async'],
    referenceBuild: {
      cdn: 1,
      object: 1,
      lb: 1,
      app: 2,
      cache: 1,
      sql: 1,
      queue: 1,
      worker: 1
    },
    lesson:
      'Video is CDN economics: 7,200 peak RPS becomes 2,880 at the origin after the edge offload, and the cache cuts metadata reads to 684 QPS. The queue and worker are for transcoding uploads; they never sit in the playback path.',
    requirements: [
      {
        id: 'm10-media',
        label: 'Edge delivery',
        unit: '',
        why: 'Video bytes belong at the edge, not on the app tier.',
        conditions: [
          { type: 'present', id: 'cdn', min: 1 },
          { type: 'present', id: 'object', min: 1 }
        ]
      },
      {
        id: 'm10-origin',
        label: 'Origin peak',
        unit: 'RPS',
        why: 'The origin must see a fraction of the playback traffic.',
        conditions: [{ type: 'metric', metric: 'originRps', op: '<=', target: 3000 }]
      },
      {
        id: 'm10-transcode',
        label: 'Transcode pipeline',
        unit: '',
        why: 'Every upload needs an asynchronous transcode worker.',
        conditions: [
          { type: 'present', id: 'queue', min: 1 },
          { type: 'present', id: 'worker', min: 1 }
        ]
      },
      {
        id: 'm10-peak',
        label: 'Peak capacity',
        unit: 'RPS',
        why: 'The app tier must serve the origin traffic after CDN offload.',
        conditions: [{ type: 'metric', metric: 'appCapacity', op: '>=', target: 3000 }]
      },
      {
        id: 'm10-db-read',
        label: 'Database read load',
        unit: 'QPS',
        requiresDatabase: true,
        why: 'Metadata reads must fit inside the primary.',
        conditions: [{ type: 'metric', metric: 'dbReadQps', op: '<=', target: 1500 }]
      },
      {
        id: 'm10-p99',
        label: 'p99 latency',
        unit: 'ms',
        why: 'Playback must start quickly; transcoding is async.',
        conditions: [{ type: 'metric', metric: 'p99', op: '<=', target: 400 }]
      },
      {
        id: 'm10-cost',
        label: 'Monthly cost',
        unit: '$',
        why: 'The infrastructure budget is a hard ceiling, not a target.',
        conditions: [{ type: 'metric', metric: 'cost', op: '<=', target: 2600 }]
      }
    ]
  }
];

if (typeof module !== 'undefined' && module.exports) module.exports = sprint2Missions;
