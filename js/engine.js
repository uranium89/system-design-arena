/*
 * System Design Arena — deterministic scoring engine.
 *
 * Pure function of (level, build, components). No DOM, storage, network,
 * randomness, or clock. Implements docs/BRIEF.md sections 5-8 line for line.
 * Exported to window.SDA_ENGINE in the browser and module.exports in Node.
 */
(function () {
  'use strict';

  var METRIC_LABELS = {
    peakRps: 'peak RPS',
    originRps: 'origin RPS',
    appCapacity: 'app capacity',
    appCount: 'app servers',
    dbReadQps: 'DB read load',
    dbWriteQps: 'DB write load',
    dbReadCap: 'DB read capacity',
    dbWriteCap: 'DB write capacity',
    dbUtil: 'DB utilization',
    p99: 'p99',
    cost: 'cost',
    searchQps: 'search load',
    socketCapacity: 'socket capacity',
    workerCapacity: 'worker capacity',
    smoothedWrites: 'smoothed writes',
    ha: 'replicated store'
  };

  function indexComponents(components) {
    var map = {};
    if (Array.isArray(components)) {
      for (var i = 0; i < components.length; i++) {
        if (components[i] && components[i].id) map[components[i].id] = components[i];
      }
    } else if (components && typeof components === 'object') {
      Object.keys(components).forEach(function (key) {
        var def = components[key];
        if (def && typeof def === 'object') {
          map[def.id || key] = def.id ? def : Object.assign({ id: key }, def);
        }
      });
    }
    return map;
  }

  function sanitizeCount(raw) {
    var n = Number(raw);
    if (!isFinite(n) || n <= 0) return 0;
    return Math.floor(n);
  }

  function buildCounts(build, defs) {
    var counts = {};
    Object.keys(defs).forEach(function (id) {
      var amount = build && Object.prototype.hasOwnProperty.call(build, id) ? build[id] : 0;
      counts[id] = sanitizeCount(amount);
    });
    return counts;
  }

  function count(counts, id) {
    return counts[id] || 0;
  }

  function ratio(numerator, capacity) {
    if (capacity <= 0) return numerator > 0 ? Infinity : 0;
    return numerator / capacity;
  }

  function round(value, places) {
    var factor = Math.pow(10, places);
    return Math.round(value * factor) / factor;
  }

  function computeMetrics(level, counts, defs) {
    var baseRps = level.baseRps;
    var readRatio = level.readRatio;
    var burst = level.burst;
    var media = !!level.media;

    var appCount = count(counts, 'app');
    var wsCount = count(counts, 'ws');
    var workerCount = count(counts, 'worker');
    var cdn = count(counts, 'cdn') > 0;
    var lb = count(counts, 'lb') > 0;
    var gateway = count(counts, 'gateway') > 0;
    var cache = count(counts, 'cache') > 0;
    var sql = count(counts, 'sql') > 0;
    var replica = count(counts, 'replica') > 0;
    var nosql = count(counts, 'nosql') > 0;
    var queue = count(counts, 'queue') > 0;

    var peakRps = baseRps * burst;
    var originRps = peakRps * (media && cdn ? 0.4 : 1) * (gateway ? 0.85 : 1);
    var appCapacity = (lb ? appCount : Math.min(appCount, 1)) * 2000;
    var cacheHit = cache ? 0.75 : 0;
    var dbReadQps = originRps * readRatio * (1 - cacheHit);
    var dbWriteQps = queue ? baseRps * (1 - readRatio) * 2 : originRps * (1 - readRatio);
    var dbReadCap = Math.max(sql ? 3000 + (replica ? 3000 : 0) : 0, nosql ? 6000 : 0);
    var dbWriteCap = Math.max(sql ? 1200 : 0, nosql ? 3000 : 0);
    var dbUtil = Math.max(ratio(dbReadQps, dbReadCap), ratio(dbWriteQps, dbWriteCap));
    var hasDatabase = sql || nosql;

    var p99 =
      60 +
      (lb ? 5 : 0) +
      (gateway ? 10 : 0) +
      (appCount ? 30 : 120) +
      (hasDatabase ? 40 : 150) +
      (queue ? 10 : 0) -
      (cache ? 25 : 0) -
      (media && cdn ? 20 : 0) +
      (dbUtil > 0.8 ? 60 : 0) +
      (appCapacity < originRps ? 200 : 0);

    var searchQps = originRps * 0.3;
    var socketCapacity = wsCount * 8000;
    var workerCapacity = workerCount * 2000;
    var smoothedWrites = baseRps * (1 - readRatio) * 2;
    var ha = nosql || (sql && replica) ? 1 : 0;

    var cost = 0;
    Object.keys(counts).forEach(function (id) {
      var def = defs[id];
      if (def && typeof def.cost === 'number') cost += def.cost * counts[id];
    });

    var budget = level.budget;
    var dbLabel = 'None';
    if (sql && nosql) dbLabel = 'Postgres + NoSQL';
    else if (sql) dbLabel = replica ? 'Postgres Primary + Replica' : 'Postgres Primary';
    else if (nosql) dbLabel = 'NoSQL Cluster';

    return {
      peakRps: peakRps,
      originRps: round(originRps, 4),
      appCapacity: appCapacity,
      dbReadQps: round(dbReadQps, 4),
      dbWriteQps: round(dbWriteQps, 4),
      dbReadCap: dbReadCap,
      dbWriteCap: dbWriteCap,
      dbUtil: round(dbUtil, 4),
      p99: p99,
      cost: cost,
      budget: budget,
      remaining: budget - cost,
      searchQps: searchQps,
      socketCapacity: socketCapacity,
      workerCapacity: workerCapacity,
      dbLabel: dbLabel,
      // Internal values used by requirement checks; not part of the public metric row.
      appCount: appCount,
      smoothedWrites: smoothedWrites,
      ha: ha,
      hasDatabase: hasDatabase
    };
  }

  function fmt(value) {
    if (value === Infinity) return '∞';
    if (typeof value !== 'number' || !isFinite(value)) return String(value);
    var rounded = Math.round(value * 10) / 10;
    var text = String(rounded);
    var parts = text.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  function withUnit(value, unit) {
    if (unit === '$') return '$' + fmt(value);
    return fmt(value) + (unit ? ' ' + unit : '');
  }

  function opSymbol(op) {
    if (op === '>=') return '≥';
    if (op === '<=') return '≤';
    if (op === '>') return '>';
    if (op === '<') return '<';
    return op;
  }

  function compare(left, op, right) {
    if (op === '>=') return left >= right;
    if (op === '<=') return left <= right;
    if (op === '>') return left > right;
    if (op === '<') return left < right;
    if (op === '===') return left === right;
    return false;
  }

  function evaluateCondition(condition, metrics, defs) {
    if (condition.type === 'present') {
      var deployed = metrics.appCount !== undefined ? conditionCount(metrics, condition.id) : 0;
      var min = condition.min || 1;
      var def = defs[condition.id];
      return {
        kind: 'present',
        pass: deployed >= min,
        value: deployed,
        target: min,
        unit: '',
        componentId: condition.id,
        componentName: def ? def.name : condition.id
      };
    }

    var value = metrics[condition.metric];
    var target =
      condition.targetMetric !== undefined ? metrics[condition.targetMetric] : condition.target;
    return {
      kind: 'metric',
      pass: compare(value, condition.op, target),
      value: value,
      target: target,
      op: condition.op,
      unit: condition.unit || '',
      metric: condition.metric,
      targetMetric: condition.targetMetric
    };
  }

  function conditionCount(metrics, id) {
    return metrics._counts && metrics._counts[id] ? metrics._counts[id] : 0;
  }

  function conditionPhrase(result, unit) {
    if (result.kind === 'present') {
      return (
        result.componentName +
        ': ' +
        result.value +
        ' deployed (need at least ' +
        result.target +
        ')'
      );
    }
    var suffix = unit || result.unit;
    if (result.targetMetric !== undefined) {
      return (
        METRIC_LABELS[result.metric] +
        ' ' +
        withUnit(result.value, suffix) +
        ' (target ' +
        opSymbol(result.op) +
        ' ' +
        METRIC_LABELS[result.targetMetric] +
        ' ' +
        withUnit(result.target, suffix) +
        ')'
      );
    }
    return (
      METRIC_LABELS[result.metric] +
      ' ' +
      withUnit(result.value, suffix) +
      ' (target ' +
      opSymbol(result.op) +
      ' ' +
      withUnit(result.target, suffix) +
      ')'
    );
  }

  function evaluateRequirement(requirement, metrics, defs) {
    var conditions = requirement.conditions || [];
    var results = conditions.map(function (condition) {
      return evaluateCondition(condition, metrics, defs);
    });
    var failed = results.filter(function (result) {
      return !result.pass;
    });
    var dbMissing = !!requirement.requiresDatabase && !metrics.hasDatabase;
    var pass = failed.length === 0 && !dbMissing;

    var primary =
      (failed.length ? failed[0] : null) ||
      results.filter(function (result) {
        return result.kind === 'metric';
      })[0] ||
      results[0] ||
      { value: 0, target: 0, unit: '' };

    var detail;
    if (dbMissing) {
      var dbPhrases = results.map(function (result) {
        return conditionPhrase(result, requirement.unit);
      });
      detail =
        requirement.label +
        ' failed: ' +
        dbPhrases.join('; ') +
        '. No database deployed — capacity is 0. ' +
        (requirement.why || '');
    } else {
      var phrases = (failed.length ? failed : results).map(function (result) {
        return conditionPhrase(result, requirement.unit);
      });
      detail =
        requirement.label +
        (pass ? ' met: ' : ' failed: ') +
        phrases.join('; ') +
        '. ' +
        (requirement.why || '');
    }

    return {
      id: requirement.id,
      label: requirement.label,
      pass: pass,
      value: primary.value,
      target: primary.target,
      unit: requirement.unit !== undefined ? requirement.unit : primary.unit,
      detail: detail
    };
  }

  function evaluate(level, build, components) {
    if (!level || typeof level !== 'object') {
      throw new TypeError('evaluate: level is required');
    }
    var defs = indexComponents(components);
    var counts = buildCounts(build, defs);
    var metrics = computeMetrics(level, counts, defs);
    metrics._counts = counts;

    var requirements = level.requirements || [];
    var checks = requirements.map(function (requirement) {
      return evaluateRequirement(requirement, metrics, defs);
    });

    var total = checks.length;
    var passedCount = checks.filter(function (check) {
      return check.pass;
    }).length;
    var passed = passedCount === total;
    var componentCount = Object.keys(counts).reduce(function (sum, id) {
      return sum + counts[id];
    }, 0);
    var emptyBuild = componentCount === 0;

    var requirementScore = emptyBuild ? 0 : total ? (80 * passedCount) / total : 80;
    var efficiencyScore = 0;
    if (!emptyBuild && level.budget > 0) {
      var par = level.parCost;
      if (typeof par === 'number' && par >= 0 && par < level.budget) {
        var headroom = level.budget - par;
        efficiencyScore = Math.round(
          20 * Math.min(1, Math.max(0, (level.budget - metrics.cost) / headroom))
        );
      } else {
        efficiencyScore = Math.round(
          (20 * Math.max(0, level.budget - metrics.cost)) / level.budget
        );
      }
    }
    var score = Math.round(requirementScore + efficiencyScore);
    var stars = passed && !emptyBuild ? (score >= 90 ? 3 : 2) : 0;

    var publicMetrics = {
      peakRps: metrics.peakRps,
      originRps: metrics.originRps,
      appCapacity: metrics.appCapacity,
      dbReadQps: metrics.dbReadQps,
      dbWriteQps: metrics.dbWriteQps,
      dbReadCap: metrics.dbReadCap,
      dbWriteCap: metrics.dbWriteCap,
      dbUtil: metrics.dbUtil,
      p99: metrics.p99,
      cost: metrics.cost,
      budget: metrics.budget,
      remaining: metrics.remaining,
      searchQps: metrics.searchQps,
      socketCapacity: metrics.socketCapacity,
      workerCapacity: metrics.workerCapacity,
      dbLabel: metrics.dbLabel
    };

    return {
      passed: passed,
      score: score,
      stars: stars,
      requirementScore: requirementScore,
      efficiencyScore: efficiencyScore,
      checks: checks,
      metrics: publicMetrics,
      failures: checks
        .filter(function (check) {
          return !check.pass;
        })
        .map(function (check) {
          return check.id;
        })
    };
  }

  var SDA_ENGINE = { evaluate: evaluate };

  if (typeof module !== 'undefined' && module.exports) module.exports = SDA_ENGINE;
  if (typeof window !== 'undefined') window.SDA_ENGINE = SDA_ENGINE;
})();
