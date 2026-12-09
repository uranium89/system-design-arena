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
    }
  ];

  var SDA_DATA = { components: components, levels: levels };

  if (typeof module !== 'undefined' && module.exports) module.exports = SDA_DATA;
  if (typeof window !== 'undefined') window.SDA_DATA = SDA_DATA;
})();
