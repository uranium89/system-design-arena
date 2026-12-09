/*
 * System Design Arena — canonical game data.
 *
 * Data only: component catalogue, missions, their requirements, and copy.
 * No logic, no DOM, no storage. Numbers and labels are copied from docs/BRIEF.md
 * sections 4-7. Shared by the browser (window.SDA_DATA) and Node (module.exports).
 */
(function () {
  'use strict';

  var components = [
    {
      id: 'cdn',
      name: 'Edge CDN',
      lane: 'edge',
      cost: 150,
      max: 1,
      effect: 'On media missions, origin peak ×0.4; −20ms on media path'
    },
    {
      id: 'lb',
      name: 'Load Balancer',
      lane: 'edge',
      cost: 250,
      max: 1,
      effect: 'Lets every app server count; required for reliability'
    },
    {
      id: 'gateway',
      name: 'API Gateway',
      lane: 'edge',
      cost: 300,
      max: 1,
      effect: 'Drops 15% of peak as bot/abuse traffic; +10ms'
    },
    {
      id: 'app',
      name: 'App Server',
      lane: 'compute',
      cost: 250,
      max: 8,
      effect: '2,000 RPS each; only one counts without a load balancer'
    },
    {
      id: 'ws',
      name: 'WebSocket Server',
      lane: 'compute',
      cost: 300,
      max: 4,
      effect: '8,000 concurrent sockets each'
    },
    {
      id: 'worker',
      name: 'Worker Pool',
      lane: 'compute',
      cost: 200,
      max: 4,
      effect: '2,000 async jobs/s each'
    },
    {
      id: 'cache',
      name: 'Read Cache',
      lane: 'data',
      cost: 250,
      max: 1,
      effect: '75% of reads never reach the database; −25ms'
    },
    {
      id: 'sql',
      name: 'Postgres Primary',
      lane: 'data',
      cost: 400,
      max: 1,
      effect: '3,000 read QPS / 1,200 write QPS'
    },
    {
      id: 'replica',
      name: 'Read Replica',
      lane: 'data',
      cost: 300,
      max: 1,
      effect: 'Requires `sql`; +3,000 read QPS; counts as HA'
    },
    {
      id: 'nosql',
      name: 'NoSQL Cluster',
      lane: 'data',
      cost: 900,
      max: 1,
      effect: '6,000 read QPS / 3,000 write QPS; replicated (HA)'
    },
    {
      id: 'queue',
      name: 'Message Queue',
      lane: 'data',
      cost: 300,
      max: 1,
      effect: 'Smooths write bursts to 2× base writes; +10ms'
    },
    {
      id: 'object',
      name: 'Object Storage',
      lane: 'data',
      cost: 150,
      max: 1,
      effect: 'Required store for media missions'
    },
    {
      id: 'search',
      name: 'Search Index',
      lane: 'data',
      cost: 350,
      max: 1,
      effect: '5,000 search queries/s'
    }
  ];

  var levels = [
    {
      id: 'm1',
      number: 1,
      title: 'URL Shortener',
      narrative:
        'A link shortener just hit the front page of Hacker News. Keep redirects fast and the database alive.',
      baseRps: 1500,
      readRatio: 0.95,
      burst: 2,
      budget: 1600,
      parCost: 1400,
      p99Target: 250,
      media: false,
      concurrent: null,
      patterns: ['cache-aside', 'read-scaling'],
      referenceBuild: { lb: 1, app: 2, cache: 1, sql: 1 },
      lesson:
        'Redirects are almost all reads, so the database is the bottleneck. Without a read cache, 3,000 peak RPS at a 0.95 read ratio puts 2,850 queries per second on Postgres and blows the 2,500 QPS limit. A cache removes 75% of those reads before they arrive. A load balancer is what lets your second app server count at all.',
      requirements: [
        {
          id: 'm1-peak',
          label: 'Peak capacity',
          unit: 'RPS',
          why: 'Redirects are read-heavy; the app tier must absorb the front-page burst.',
          conditions: [{ type: 'metric', metric: 'appCapacity', op: '>=', target: 3000 }]
        },
        {
          id: 'm1-db-read',
          label: 'Database read load',
          unit: 'QPS',
          requiresDatabase: true,
          why: 'The primary must survive redirect lookups without saturating.',
          conditions: [{ type: 'metric', metric: 'dbReadQps', op: '<=', target: 2500 }]
        },
        {
          id: 'm1-p99',
          label: 'p99 latency',
          unit: 'ms',
          why: 'A shortener that is not instant loses the click.',
          conditions: [{ type: 'metric', metric: 'p99', op: '<=', target: 250 }]
        },
        {
          id: 'm1-cost',
          label: 'Monthly cost',
          unit: '$',
          why: 'The infrastructure budget is a hard ceiling, not a target.',
          conditions: [{ type: 'metric', metric: 'cost', op: '<=', target: 1600 }]
        }
      ]
    },
    {
      id: 'm2',
      number: 2,
      title: 'Photo Drop',
      narrative:
        'A photo-sharing app launches. Every image is being served by the app tier. Get the bytes off the origin and keep the feed responsive.',
      baseRps: 1200,
      readRatio: 0.85,
      burst: 3,
      budget: 2200,
      parCost: 1700,
      p99Target: 350,
      media: true,
      concurrent: null,
      patterns: ['cdn', 'media'],
      referenceBuild: { cdn: 1, object: 1, lb: 1, app: 2, cache: 1, sql: 1 },
      lesson:
        'Serving images from the app tier means the origin absorbs the whole 3,600 RPS peak and misses the 2,000 RPS limit. The CDN cuts origin peak to 40% before your servers see it and shaves 20ms off the media path; object storage is where the bytes belong. The cache then takes 75% of the remaining reads off Postgres.',
      requirements: [
        {
          id: 'm2-media',
          label: 'Media offload',
          unit: '',
          why: 'Images must leave the app tier for the edge and object storage.',
          conditions: [
            { type: 'present', id: 'cdn', min: 1 },
            { type: 'present', id: 'object', min: 1 }
          ]
        },
        {
          id: 'm2-origin',
          label: 'Origin peak',
          unit: 'RPS',
          why: 'A media burst must not reach the application tier.',
          conditions: [{ type: 'metric', metric: 'originRps', op: '<=', target: 2000 }]
        },
        {
          id: 'm2-db-read',
          label: 'Database read load',
          unit: 'QPS',
          requiresDatabase: true,
          why: 'The feed still reads metadata; keep the primary responsive.',
          conditions: [{ type: 'metric', metric: 'dbReadQps', op: '<=', target: 1000 }]
        },
        {
          id: 'm2-p99',
          label: 'p99 latency',
          unit: 'ms',
          why: 'The feed must feel instant while images load.',
          conditions: [{ type: 'metric', metric: 'p99', op: '<=', target: 350 }]
        },
        {
          id: 'm2-cost',
          label: 'Monthly cost',
          unit: '$',
          why: 'The infrastructure budget is a hard ceiling, not a target.',
          conditions: [{ type: 'metric', metric: 'cost', op: '<=', target: 2200 }]
        }
      ]
    },
    {
      id: 'm3',
      number: 3,
      title: 'Flash Sale',
      narrative:
        'A checkout system meets an 8× spike. Orders must survive; bots must not.',
      baseRps: 1500,
      readRatio: 0.4,
      burst: 8,
      budget: 3900,
      parCost: 3450,
      p99Target: 400,
      media: false,
      concurrent: null,
      patterns: ['queue', 'burst', 'rate-limiting'],
      referenceBuild: { gateway: 1, lb: 1, app: 6, nosql: 1, queue: 1, worker: 1 },
      lesson:
        'An 8× spike is two problems at once. A big slice of the traffic is bots: the API gateway drops 15% before it reaches compute. The rest is a write burst that would flatten a single primary, so the queue smooths writes to 2× base and the workers drain them at 2,000 jobs per second each. Skip the gateway and you pay for compute you did not need; skip the queue and your writes become the outage.',
      requirements: [
        {
          id: 'm3-gateway',
          label: 'Bot filtering',
          unit: '',
          why: 'An 8× spike is partly bots; shed them before they reach compute.',
          conditions: [{ type: 'present', id: 'gateway', min: 1 }]
        },
        {
          id: 'm3-queue',
          label: 'Write smoothing',
          unit: 'jobs/s',
          why: 'Orders must survive the burst; workers must drain the smoothed write path.',
          conditions: [
            { type: 'present', id: 'queue', min: 1 },
            { type: 'present', id: 'worker', min: 1 },
            { type: 'metric', metric: 'workerCapacity', op: '>=', targetMetric: 'smoothedWrites' }
          ]
        },
        {
          id: 'm3-peak',
          label: 'Peak capacity',
          unit: 'RPS',
          why: 'The application tier must absorb the full 8× spike.',
          conditions: [{ type: 'metric', metric: 'appCapacity', op: '>=', target: 12000 }]
        },
        {
          id: 'm3-db-write',
          label: 'Database write load',
          unit: 'QPS',
          requiresDatabase: true,
          why: 'Checkout writes must fit inside the database write capacity.',
          conditions: [{ type: 'metric', metric: 'dbWriteQps', op: '<=', targetMetric: 'dbWriteCap' }]
        },
        {
          id: 'm3-p99',
          label: 'p99 latency',
          unit: 'ms',
          why: 'Checkout that hesitates loses the order.',
          conditions: [{ type: 'metric', metric: 'p99', op: '<=', target: 400 }]
        },
        {
          id: 'm3-cost',
          label: 'Monthly cost',
          unit: '$',
          why: 'The infrastructure budget is a hard ceiling, not a target.',
          conditions: [{ type: 'metric', metric: 'cost', op: '<=', target: 3900 }]
        }
      ]
    },
    {
      id: 'm4',
      number: 4,
      title: 'Realtime Chat',
      narrative:
        '20,000 people are typing. Presence must be instant, messages must land, and one dead box cannot take the room down.',
      baseRps: 1000,
      readRatio: 0.5,
      burst: 3,
      budget: 3400,
      parCost: 2800,
      p99Target: 150,
      media: false,
      concurrent: 20000,
      patterns: ['websockets', 'presence', 'ha'],
      referenceBuild: { ws: 3, lb: 1, app: 2, cache: 1, nosql: 1 },
      lesson:
        'Chat is held open, not requested. Three WebSocket servers carry 24,000 sockets against the 20,000 needed; presence lives in the cache so it is not a database read. Without a load balancer only one app server counts, so 3,000 RPS of messages collapses to 2,000 of capacity, and a single unreplicated store means one dead box takes the room down. The 150ms target leaves no room for a database on the hot path.',
      requirements: [
        {
          id: 'm4-sockets',
          label: 'Socket capacity',
          unit: 'connections',
          why: 'Every typist holds a live connection open.',
          conditions: [{ type: 'metric', metric: 'socketCapacity', op: '>=', target: 20000 }]
        },
        {
          id: 'm4-presence',
          label: 'Presence cache',
          unit: '',
          why: 'Presence lookups must not hit the database on every keystroke.',
          conditions: [{ type: 'present', id: 'cache', min: 1 }]
        },
        {
          id: 'm4-peak',
          label: 'Peak capacity',
          unit: 'RPS',
          why: 'Message delivery must survive the 3× burst.',
          conditions: [{ type: 'metric', metric: 'appCapacity', op: '>=', target: 3000 }]
        },
        {
          id: 'm4-reliability',
          label: 'Reliability',
          unit: '',
          requiresDatabase: true,
          why: 'One dead box cannot take the room down.',
          conditions: [
            { type: 'present', id: 'lb', min: 1 },
            { type: 'metric', metric: 'appCount', op: '>=', target: 2 },
            { type: 'metric', metric: 'ha', op: '>=', target: 1 }
          ]
        },
        {
          id: 'm4-p99',
          label: 'p99 latency',
          unit: 'ms',
          why: 'Presence and messages must feel instant.',
          conditions: [{ type: 'metric', metric: 'p99', op: '<=', target: 150 }]
        },
        {
          id: 'm4-cost',
          label: 'Monthly cost',
          unit: '$',
          why: 'The infrastructure budget is a hard ceiling, not a target.',
          conditions: [{ type: 'metric', metric: 'cost', op: '<=', target: 3400 }]
        }
      ]
    },
    {
      id: 'm5',
      number: 5,
      title: 'Global Search',
      narrative:
        '200 million documents, 16,000 peak queries, and an index that cannot go stale.',
      baseRps: 4000,
      readRatio: 0.9,
      burst: 4,
      budget: 5000,
      parCost: 4050,
      p99Target: 500,
      media: false,
      concurrent: null,
      patterns: ['search', 'indexing', 'cache-aside'],
      referenceBuild: {
        lb: 1,
        app: 8,
        cache: 1,
        sql: 1,
        replica: 1,
        search: 1,
        queue: 1,
        worker: 1
      },
      lesson:
        'Search is the product, so the index is not optional: at 30% of origin traffic it sees 4,800 queries per second, just inside the 5,000 limit. Ninety percent of the remaining traffic is reads, which is why the cache and replica exist; without them, 14,400 read QPS buries Postgres. The queue and workers are what keep the index current while the sale runs.',
      requirements: [
        {
          id: 'm5-search',
          label: 'Search index load',
          unit: 'queries/s',
          why: 'The index must keep up with a fifth of peak traffic.',
          conditions: [
            { type: 'present', id: 'search', min: 1 },
            { type: 'metric', metric: 'searchQps', op: '<=', target: 5000 }
          ]
        },
        {
          id: 'm5-freshness',
          label: 'Index freshness',
          unit: '',
          why: 'Documents must be indexed as they change, not on a nightly crawl.',
          conditions: [
            { type: 'present', id: 'search', min: 1 },
            { type: 'present', id: 'queue', min: 1 },
            { type: 'present', id: 'worker', min: 1 }
          ]
        },
        {
          id: 'm5-peak',
          label: 'Peak capacity',
          unit: 'RPS',
          why: 'The application tier must absorb the 4× search peak.',
          conditions: [{ type: 'metric', metric: 'appCapacity', op: '>=', target: 16000 }]
        },
        {
          id: 'm5-db-read',
          label: 'Database read load',
          unit: 'QPS',
          requiresDatabase: true,
          why: 'Document reads must fit inside primary plus replica capacity.',
          conditions: [{ type: 'metric', metric: 'dbReadQps', op: '<=', targetMetric: 'dbReadCap' }]
        },
        {
          id: 'm5-db-write',
          label: 'Database write load',
          unit: 'QPS',
          requiresDatabase: true,
          why: 'Freshness updates must fit inside database write capacity.',
          conditions: [{ type: 'metric', metric: 'dbWriteQps', op: '<=', targetMetric: 'dbWriteCap' }]
        },
        {
          id: 'm5-p99',
          label: 'p99 latency',
          unit: 'ms',
          why: 'A search that waits is a search abandoned.',
          conditions: [{ type: 'metric', metric: 'p99', op: '<=', target: 500 }]
        },
        {
          id: 'm5-cost',
          label: 'Monthly cost',
          unit: '$',
          why: 'The infrastructure budget is a hard ceiling, not a target.',
          conditions: [{ type: 'metric', metric: 'cost', op: '<=', target: 5000 }]
        }
      ]
    },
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

  var SDA_DATA = { components: components, levels: levels };

  if (typeof module !== 'undefined' && module.exports) module.exports = SDA_DATA;
  if (typeof window !== 'undefined') window.SDA_DATA = SDA_DATA;
})();
