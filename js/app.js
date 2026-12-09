/*
 * System Design Arena — game UI controller.
 *
 * Owns all DOM, state, storage, and animation. The game model is read from
 * window.SDA_DATA and every decision comes from window.SDA_ENGINE.evaluate().
 * No framework, no build step, no network, no external assets.
 */
(function () {
  'use strict';

  var DATA = window.SDA_DATA;
  var ENGINE = window.SDA_ENGINE;
  if (!DATA || !ENGINE) return;

  var COMPONENTS = DATA.components;
  var LEVELS = DATA.levels;
  var LANES = ['edge', 'compute', 'data'];
  var LANE_NAME = { edge: 'EDGE', compute: 'COMPUTE', data: 'DATA' };
  var LANE_ARTICLE = { edge: 'an', compute: 'a', data: 'a' };
  var STORAGE_KEY = 'sda.progress.v1';
  var MAX_STARS = LEVELS.length * 3;

  var TAGLINES = {
    m1: 'Hacker News just found you.',
    m2: 'Every image is hitting origin.',
    m3: '8× traffic. One shot at checkout.',
    m4: '20,000 people typing at once.',
    m5: '200 million docs. No stale index.',
    m6: 'Viral snippets. Small budget.',
    m7: 'Ten million pushes at once.',
    m8: 'Instant matches, no dead zones.',
    m9: 'Every cent, exactly once.',
    m10: 'Every view is a CDN hit.'
  };

  var STAT_LINE = {
    cdn: 'Origin ×0.4 on media',
    lb: 'All app servers count',
    gateway: 'Drops 15% of peak',
    app: '2,000 RPS each',
    ws: '8,000 sockets each',
    worker: '2,000 jobs/s each',
    cache: '75% of reads cached',
    sql: '3,000 R / 1,200 W',
    replica: '+3,000 read QPS',
    nosql: '6,000 R / 3,000 W',
    queue: 'Smooths writes to 2×',
    object: 'Required for media',
    search: '5,000 queries/s'
  };

  var COMP = {};
  COMPONENTS.forEach(function (component) {
    COMP[component.id] = component;
  });

  var HARD = { traffic: 1.2, budget: 1.1 };

  var SKILLS = [
    { id: 'caching', label: 'CACHING', patterns: ['cache-aside', 'read-scaling'] },
    { id: 'edge', label: 'EDGE', patterns: ['cdn', 'media'] },
    { id: 'async', label: 'ASYNC', patterns: ['async', 'queue', 'fan-out', 'burst'] },
    {
      id: 'reliability',
      label: 'RELIABILITY',
      patterns: ['ha', 'replication', 'transactions', 'rate-limiting', 'geo', 'websockets', 'presence']
    },
    { id: 'search', label: 'SEARCH', patterns: ['search', 'indexing'] }
  ];

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var mobileMq = window.matchMedia('(max-width: 767px)');

  var els = {};
  var progress = loadProgress();
  var modalCtx = null;
  var lastCheckAnnouncement = '';
  var resizeTimer = 0;

  var state = {
    screen: 'select',
    mission: 0,
    build: {},
    builds: {},
    fixedBuilds: {},
    ran: {},
    selected: null,
    recentAdd: null,
    pendingRemove: false,
    sim: null,
    result: null,
    preview: null,
    prediction: null,
    assisted: false,
    fixUsed: false,
    hard: false,
    runPrediction: null,
    runBuild: {},
    briefExpanded: false,
    checklistCollapsed: false,
    libraryCollapsed: { edge: false, compute: false, data: false }
  };

  // ------------------------------------------------------------------ utils

  function $(id) {
    return document.getElementById(id);
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function pad2(n) {
    return String(n).length < 2 ? '0' + n : String(n);
  }

  function starGlyphs(count) {
    var out = '';
    for (var i = 0; i < 3; i++) out += i < count ? '★' : '☆';
    return out;
  }

  function fmtNumber(value) {
    if (value === Infinity) return '∞';
    if (typeof value !== 'number' || !isFinite(value)) return '—';
    var rounded = Math.round(value * 10) / 10;
    if (Math.abs(rounded - Math.round(rounded)) < 1e-9) {
      return Math.round(rounded).toLocaleString('en-US');
    }
    return rounded.toLocaleString('en-US', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    });
  }

  function fmtMoney(value) {
    if (typeof value !== 'number' || !isFinite(value)) return '—';
    var sign = value < 0 ? '-' : '';
    return sign + '$' + Math.abs(Math.round(value)).toLocaleString('en-US');
  }

  function fmtValue(value, unit) {
    if (unit === '$') return fmtMoney(value);
    return fmtNumber(value) + (unit ? ' ' + unit : '');
  }

  function formatCheckValue(check) {
    if (!check.unit) return check.pass ? 'IN PLACE' : 'MISSING';
    if (check.unit === '$') {
      return fmtMoney(check.value) + ' / ' + fmtMoney(check.target);
    }
    return fmtNumber(check.value) + ' / ' + fmtNumber(check.target) + ' ' + check.unit;
  }

  function starsEl(stars, className) {
    var span = document.createElement('span');
    span.className = className || 'mc-stars';
    span.setAttribute('role', 'img');
    span.setAttribute('aria-label', stars + ' of 3 stars');
    span.textContent = starGlyphs(stars);
    return span;
  }

  function statEl(value, label, extraClass) {
    var wrap = document.createElement('span');
    wrap.className = 'stat' + (extraClass ? ' ' + extraClass : '');
    var v = document.createElement('span');
    v.className = 'stat-value';
    v.textContent = value;
    wrap.appendChild(v);
    if (label) {
      var l = document.createElement('span');
      l.className = 'stat-label';
      l.textContent = label;
      wrap.appendChild(l);
    }
    return wrap;
  }

  function tagEl(text, pass) {
    var tag = document.createElement('span');
    tag.className = 'tag ' + (pass ? 'tag-pass' : 'tag-fail');
    tag.textContent = text;
    return tag;
  }

  // ------------------------------------------------------------------ storage

  function loadProgress() {
    var clean = {
      seen: false,
      best: {},
      insight: { correct: 0, total: 0 },
      clean: {},
      hard: {}
    };
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return clean;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return clean;
      clean.seen = parsed.seen === true;
      var best = parsed.best && typeof parsed.best === 'object' ? parsed.best : {};
      LEVELS.forEach(function (level) {
        var entry = best[level.id];
        if (!entry || typeof entry !== 'object') return;
        var score = Number(entry.score);
        var stars = Number(entry.stars);
        if (!isFinite(score)) score = 0;
        if (!isFinite(stars)) stars = 0;
        score = Math.max(0, Math.min(100, Math.round(score)));
        stars = Math.max(0, Math.min(3, Math.round(stars)));
        clean.best[level.id] = {
          score: score,
          stars: stars,
          passed: entry.passed === true || stars > 0
        };
      });
      LEVELS.forEach(function (level) {
        if (parsed.clean && parsed.clean[level.id] === true) {
          clean.clean[level.id] = true;
        }
        if (parsed.hard && parsed.hard[level.id] === true) {
          clean.hard[level.id] = true;
        }
      });
      var insight = parsed.insight;
      if (insight && typeof insight === 'object') {
        var correct = Number(insight.correct);
        var total = Number(insight.total);
        if (isFinite(correct) && isFinite(total)) {
          correct = Math.max(0, Math.floor(correct));
          total = Math.max(0, Math.floor(total));
          clean.insight = {
            correct: Math.min(correct, total),
            total: total
          };
        }
      }
    } catch (err) {
      return { seen: false, best: {}, insight: { correct: 0, total: 0 }, clean: {}, hard: {} };
    }
    return clean;
  }

  function saveProgress() {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 1,
          seen: progress.seen,
          best: progress.best,
          insight: progress.insight,
          clean: progress.clean,
          hard: progress.hard
        })
      );
    } catch (err) {
      /* Storage can be unavailable (private mode). The game still plays. */
    }
  }

  function totalStars() {
    return LEVELS.reduce(function (sum, level) {
      var best = progress.best[level.id];
      return sum + (best ? best.stars : 0);
    }, 0);
  }

  function clearedCount() {
    return LEVELS.filter(function (level) {
      var best = progress.best[level.id];
      return !!(best && best.passed);
    }).length;
  }

  function isUnlocked(index) {
    if (index === 0) return true;
    var previous = progress.best[LEVELS[index - 1].id];
    return !!(previous && previous.passed);
  }

  // ------------------------------------------------------------------ state helpers

  function buildKey(id, hard) {
    return id + (hard ? ':hard' : '');
  }

  function hardLevel(base) {
    var requirements = (base.requirements || []).map(function (requirement) {
      var copy = {};
      Object.keys(requirement).forEach(function (key) {
        copy[key] = requirement[key];
      });
      copy.conditions = (requirement.conditions || []).map(function (condition) {
        var next = {};
        Object.keys(condition).forEach(function (key) {
          next[key] = condition[key];
        });
        if (next.metric === 'cost' && typeof next.target === 'number') {
          next.target = Math.round(next.target * HARD.budget);
        }
        return next;
      });
      return copy;
    });

    var level = {};
    Object.keys(base).forEach(function (key) {
      level[key] = base[key];
    });
    level.baseRps = base.baseRps * HARD.traffic;
    level.budget = Math.round(base.budget * HARD.budget);
    level.requirements = requirements;
    level.hard = true;
    return level;
  }

  function currentLevel() {
    var base = LEVELS[state.mission];
    return state.hard ? hardLevel(base) : base;
  }

  function cleanCount() {
    return LEVELS.filter(function (level) {
      return progress.clean[level.id] === true;
    }).length;
  }

  function isCleanRun(result, level) {
    return (
      result.passed &&
      !state.assisted &&
      !state.fixUsed &&
      !state.hard &&
      result.metrics.cost <= level.parCost
    );
  }

  function countOf(id) {
    return state.build[id] || 0;
  }

  function totalCount() {
    return Object.keys(state.build).reduce(function (sum, id) {
      return sum + (state.build[id] || 0);
    }, 0);
  }

  function buildCost() {
    return Object.keys(state.build).reduce(function (sum, id) {
      var def = COMP[id];
      return sum + (def ? def.cost * state.build[id] : 0);
    }, 0);
  }

  function copyBuild(build) {
    var out = {};
    Object.keys(build || {}).forEach(function (id) {
      if (build[id] > 0) out[id] = build[id];
    });
    return out;
  }

  function evaluateBuild() {
    return ENGINE.evaluate(currentLevel(), state.build, COMPONENTS);
  }

  function canAdd(def) {
    if (countOf(def.id) >= def.max) return { ok: false, reason: 'max' };
    if (buildCost() + def.cost > currentLevel().budget) {
      return { ok: false, reason: 'budget' };
    }
    return { ok: true };
  }

  function passedCount(result) {
    return result.checks.filter(function (check) {
      return check.pass;
    }).length;
  }

  function failingChecks(result) {
    return result.checks.filter(function (check) {
      return !check.pass;
    });
  }

  function requirementFor(checkId) {
    var requirements = currentLevel().requirements || [];
    for (var i = 0; i < requirements.length; i++) {
      if (requirements[i].id === checkId) return requirements[i];
    }
    return null;
  }

  function displayStars(result) {
    return state.assisted ? Math.min(result.stars, 2) : result.stars;
  }

  function patternLabel(pattern) {
    return String(pattern || '').toUpperCase();
  }

  function renderPatternTags(host, patterns) {
    clear(host);
    if (!patterns || !patterns.length) return;
    host.setAttribute('aria-label', 'Patterns: ' + patterns.map(patternLabel).join(', '));
    patterns.forEach(function (pattern) {
      var tag = document.createElement('span');
      tag.className = 'tag-pattern';
      tag.textContent = patternLabel(pattern);
      host.appendChild(tag);
    });
  }

  function metricMovement(fix, result) {
    var metrics = [
      { key: 'p99', label: 'p99', unit: 'ms' },
      { key: 'dbReadQps', label: 'DB read', unit: 'QPS' },
      { key: 'dbWriteQps', label: 'DB write', unit: 'QPS' },
      { key: 'originRps', label: 'Origin peak', unit: 'RPS' },
      { key: 'appCapacity', label: 'Peak capacity', unit: 'RPS' },
      { key: 'searchQps', label: 'Search load', unit: 'queries/s' },
      { key: 'workerCapacity', label: 'Worker capacity', unit: 'jobs/s' }
    ];
    var best = null;
    var bestScore = 0;
    for (var i = 0; i < metrics.length; i++) {
      var metric = metrics[i];
      var before = result.metrics[metric.key];
      var after = fix.result.metrics[metric.key];
      var diff = after - before;
      if (!isFinite(diff) || Math.abs(diff) < 1e-9) continue;
      var score = Math.min(1, Math.abs(diff) / Math.max(Math.abs(before), 1));
      if (score > bestScore) {
        bestScore = score;
        best = {
          label: metric.label,
          unit: metric.unit,
          before: before,
          after: after
        };
      }
    }
    return best;
  }

  function deltaLine(fix, result) {
    var movement = metricMovement(fix, result);
    if (!movement) return null;
    var line = document.createElement('p');
    line.className = 'fix-delta';
    line.textContent =
      movement.label + ' ' +
      fmtNumber(movement.before) + ' → ' +
      fmtNumber(movement.after) + ' ' + movement.unit;
    return line;
  }

  function costVsPar(cost, parCost) {
    var delta = cost - parCost;
    var tail;
    if (delta > 0) tail = '+$' + Math.abs(Math.round(delta)).toLocaleString('en-US') + ' OVER';
    else if (delta < 0) tail = '−$' + Math.abs(Math.round(delta)).toLocaleString('en-US') + ' UNDER';
    else tail = 'AT PAR';
    return {
      text: 'BUILD ' + fmtMoney(cost) + ' · PAR ' + fmtMoney(parCost) + ' · ' + tail,
      state: delta > 0 ? 'over' : delta < 0 ? 'under' : 'even'
    };
  }

  function clearPrediction(announce) {
    if (state.prediction === null) return;
    state.prediction = null;
    if (announce) {
      els.checklistLive.textContent = '';
      window.setTimeout(function () {
        els.checklistLive.textContent = 'Prediction cleared.';
      }, 20);
    }
  }

  function freshAttempt() {
    state.prediction = null;
    state.runPrediction = null;
    state.assisted = false;
  }

  // ------------------------------------------------------------------ topbar

  function renderTopbar() {
    var crumb = els.topbarCrumb;
    var stats = els.topbarStats;
    clear(crumb);
    clear(stats);

    var full = document.createElement('span');
    full.className = 'crumb-full';
    var short = document.createElement('span');
    short.className = 'crumb-short';

    if (state.screen === 'select') {
      full.textContent = 'MISSION CONTROL';
      short.textContent = 'CONTROL';
      crumb.appendChild(full);
      crumb.appendChild(short);

      var starsStat = document.createElement('span');
      starsStat.className = 'stat stat-stars';
      starsStat.setAttribute('role', 'img');
      starsStat.setAttribute('aria-label', totalStars() + ' of ' + MAX_STARS + ' stars');
      starsStat.textContent = '★ ' + totalStars() + ' / ' + MAX_STARS;
      stats.appendChild(starsStat);
      return;
    }

    var level = currentLevel();
    full.textContent = 'MISSION ' + pad2(level.number) + ' · ' + level.title.toUpperCase();
    short.textContent = 'M' + pad2(level.number);
    crumb.appendChild(full);
    crumb.appendChild(short);

    var result = state.preview || evaluateBuild();
    var empty = totalCount() === 0;
    var passed = empty ? 0 : passedCount(result);
    stats.appendChild(statEl(passed + '/' + result.checks.length, 'CHECKS'));
    stats.appendChild(statEl(fmtMoney(result.metrics.remaining), 'LEFT'));

    var best = progress.best[level.id];
    var stars = best ? best.stars : 0;
    var starsStat2 = document.createElement('span');
    starsStat2.className = 'stat stat-stars';
    starsStat2.setAttribute('role', 'img');
    starsStat2.setAttribute('aria-label', stars + ' of 3 stars');
    starsStat2.textContent = starGlyphs(stars);
    stats.appendChild(starsStat2);

    if (state.hard) {
      var hardChip = document.createElement('span');
      hardChip.className = 'hard-chip';
      hardChip.textContent = 'HARD';
      hardChip.setAttribute('aria-label', 'Hard mode active');
      stats.appendChild(hardChip);
    }

    if (state.assisted) {
      var chip = document.createElement('span');
      chip.className = 'assisted-chip';
      chip.textContent = 'ASSISTED';
      chip.setAttribute('aria-label', 'Assisted run — three star rating locked');
      stats.appendChild(chip);
    }
  }

  // ------------------------------------------------------------------ select screen

  function renderSelect() {
    var grid = els.missionGrid;
    clear(grid);

    LEVELS.forEach(function (level, index) {
      var unlocked = isUnlocked(index);
      var best = progress.best[level.id];
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'mission-card';
      card.disabled = !unlocked;
      if (!unlocked) card.setAttribute('aria-disabled', 'true');

      var indexEl = document.createElement('span');
      indexEl.className = 'mc-index';
      indexEl.textContent = 'MISSION ' + pad2(level.number);

      var title = document.createElement('span');
      title.className = 'mc-title';
      title.textContent = level.title;

      var tagline = document.createElement('span');
      tagline.className = 'mc-tagline';
      tagline.textContent = TAGLINES[level.id] || level.narrative;

      var patterns = document.createElement('span');
      patterns.className = 'tag-row mc-patterns';
      patterns.setAttribute('aria-label', 'Patterns: ' + (level.patterns || []).map(patternLabel).join(', '));
      (level.patterns || []).forEach(function (pattern) {
        var tag = document.createElement('span');
        tag.className = 'tag-pattern';
        tag.textContent = patternLabel(pattern);
        patterns.appendChild(tag);
      });

      var meta = document.createElement('span');
      meta.className = 'mc-meta';
      meta.textContent =
        fmtNumber(level.baseRps * level.burst) +
        ' RPS · ' +
        fmtMoney(level.budget) +
        '/mo · ' +
        level.requirements.length +
        ' checks';

      var foot = document.createElement('span');
      foot.className = 'mc-foot';
      var footText = document.createElement('span');

      if (!unlocked) {
        footText.className = 'mc-lock';
        footText.textContent = 'Clear ' + LEVELS[index - 1].title + ' to unlock';
      } else if (best && best.score > 0) {
        footText.textContent = 'BEST ' + best.score + ' / 100';
      } else {
        footText.textContent = 'READY';
      }

      foot.appendChild(footText);

      var badges = document.createElement('span');
      badges.className = 'mc-badges';
      if (progress.clean[level.id] === true) {
        var cleanBadge = document.createElement('span');
        cleanBadge.className = 'mc-badge is-clean';
        cleanBadge.textContent = 'CLEAN';
        badges.appendChild(cleanBadge);
      }
      if (progress.hard[level.id] === true) {
        var hardBadge = document.createElement('span');
        hardBadge.className = 'mc-badge is-hard';
        hardBadge.textContent = 'HARD';
        badges.appendChild(hardBadge);
      }
      if (badges.childNodes.length) foot.appendChild(badges);

      foot.appendChild(starsEl(best ? best.stars : 0, 'mc-stars'));

      card.appendChild(indexEl);
      card.appendChild(title);
      card.appendChild(tagline);
      card.appendChild(patterns);
      card.appendChild(meta);
      card.appendChild(foot);

      if (!unlocked) {
        card.setAttribute(
          'aria-label',
          'Mission ' + pad2(level.number) + ', ' + level.title + ', locked. Clear ' +
            LEVELS[index - 1].title + ' to unlock.'
        );
      } else {
        var badgeText = '';
        if (progress.clean[level.id] === true) badgeText += ' Clean run.';
        if (progress.hard[level.id] === true) badgeText += ' Hard mode cleared.';
        card.setAttribute(
          'aria-label',
          'Mission ' + pad2(level.number) + ', ' + level.title + '. ' +
            (best && best.score > 0 ? 'Best score ' + best.score + ', ' + best.stars + ' of 3 stars.' : 'Ready to play.') +
            badgeText +
            ' ' + limbless(meta.textContent) + '.'
        );
        card.addEventListener('click', function () {
          startMission(index);
        });
      }

      grid.appendChild(card);
    });

    els.selectStars.setAttribute(
      'aria-label',
      clearedCount() + ' of ' + LEVELS.length + ' missions cleared'
    );
    clear(els.selectStars);

    var starIcon = document.createElement('span');
    starIcon.className = 'stars';
    starIcon.setAttribute('aria-hidden', 'true');
    LEVELS.forEach(function (level) {
      var best = progress.best[level.id];
      var glyph = document.createElement('span');
      glyph.textContent = best && best.passed ? '★' : '☆';
      starIcon.appendChild(glyph);
    });
    var starLabel = document.createElement('span');
    starLabel.className = 'select-stars-label';
    starLabel.textContent = clearedCount() + ' / ' + LEVELS.length + ' MISSIONS';
    els.selectStars.appendChild(starIcon);
    els.selectStars.appendChild(starLabel);

    if (progress.insight.total > 0) {
      var insight = document.createElement('span');
      insight.className = 'select-insight';
      var insightLabel = document.createElement('span');
      insightLabel.className = 'insight-key';
      insightLabel.textContent = 'INSIGHT ';
      var insightValue = document.createElement('span');
      insightValue.className = 'insight-value';
      insightValue.textContent = progress.insight.correct + '/' + progress.insight.total;
      insight.appendChild(insightLabel);
      insight.appendChild(insightValue);
      insight.setAttribute(
        'aria-label',
        'Prediction accuracy: ' + progress.insight.correct + ' of ' + progress.insight.total + ' correct'
      );
      els.selectStars.appendChild(insight);
      els.selectInsight.hidden = true;
    } else {
      els.selectInsight.hidden = true;
    }

    var cleared = clearedCount();
    els.selectNote.textContent =
      cleared === 0
        ? 'No missions cleared yet.'
        : cleared + ' of ' + LEVELS.length + ' missions cleared · ' +
          cleanCount() + ' clean · ' + totalStars() + ' of ' + MAX_STARS + ' stars';

    renderMastery();
  }

  function renderMastery() {
    var host = els.mastery;
    if (!host) return;
    clear(host);

    var head = document.createElement('div');
    head.className = 'mastery-head';

    var title = document.createElement('span');
    title.className = 'mastery-title';
    title.textContent = 'MASTERY';

    var count = document.createElement('span');
    count.className = 'mastery-count';
    count.textContent = 'CLEAN ' + cleanCount() + ' / ' + LEVELS.length;

    head.appendChild(title);
    head.appendChild(count);
    host.appendChild(head);

    var list = document.createElement('div');
    list.className = 'mastery-list';

    SKILLS.forEach(function (skill) {
      var missions = LEVELS.filter(function (level) {
        return (level.patterns || []).some(function (pattern) {
          return skill.patterns.indexOf(pattern) !== -1;
        });
      });
      var done = missions.filter(function (level) {
        return progress.clean[level.id] === true;
      }).length;
      var pct = missions.length ? Math.round((done / missions.length) * 100) : 0;

      var item = document.createElement('div');
      item.className = 'mastery-item';
      item.setAttribute(
        'aria-label',
        skill.label.charAt(0) + skill.label.slice(1).toLowerCase() + ', ' +
          done + ' of ' + missions.length + ' missions clean'
      );

      var row = document.createElement('div');
      row.className = 'mastery-row';

      var label = document.createElement('span');
      label.className = 'mastery-label';
      label.textContent = skill.label;

      var value = document.createElement('span');
      value.className = 'mastery-value';
      value.textContent = done + '/' + missions.length;

      row.appendChild(label);
      row.appendChild(value);

      var track = document.createElement('div');
      track.className = 'mastery-track';
      track.setAttribute('aria-hidden', 'true');
      var fill = document.createElement('div');
      fill.className = 'mastery-fill';
      fill.style.width = pct + '%';
      track.appendChild(fill);

      item.appendChild(row);
      item.appendChild(track);
      list.appendChild(item);
    });

    host.appendChild(list);
  }

  function limbless(text) {
    return text.replace(/\s*·\s*/g, ', ');
  }

  // ------------------------------------------------------------------ mission screen

  function startMission(index, options) {
    if (!isUnlocked(index)) return;
    options = options || {};

    if (state.screen === 'mission') {
      state.builds[buildKey(currentLevel().id, state.hard)] = copyBuild(state.build);
    }

    closeModal();

    state.screen = 'mission';
    state.mission = index;
    state.hard = options.hard === true;
    state.build = options.reset ? {} : copyBuild(state.builds[buildKey(LEVELS[index].id, state.hard)] || {});
    state.selected = null;
    state.recentAdd = null;
    state.result = null;
    state.preview = null;
    state.sim = null;
    state.pendingRemove = false;
    state.briefExpanded = false;
    state.checklistCollapsed = false;
    state.fixUsed = !!state.fixedBuilds[buildKey(LEVELS[index].id, state.hard)];
    freshAttempt();
    state.libraryCollapsed = {
      edge: false,
      compute: mobileMq.matches,
      data: mobileMq.matches
    };

    document.body.classList.add('is-mission');
    els.screenSelect.hidden = true;
    els.screenMission.hidden = false;
    els.simStrip.hidden = true;
    els.simFill.style.width = '0%';
    els.simRps.textContent = '0';
    els.canvasScroll.classList.remove('is-live');
    els.canvasPanel.setAttribute('aria-busy', 'false');

    state.builds[buildKey(LEVELS[index].id, state.hard)] = copyBuild(state.build);

    renderMission();
    renderTopbar();

    if (state.hard) {
      els.resultStatus.textContent =
        'Hard mode. Traffic plus 20 percent, budget plus 10 percent. Build cleared.';
    }

    els.missionTitle.setAttribute('tabindex', '-1');
    els.missionTitle.focus({ preventScroll: true });

    window.scrollTo(0, 0);
    if (els.briefScroll) els.briefScroll.scrollTop = 0;
    if (els.canvasScroll) els.canvasScroll.scrollTop = 0;
  }

  function toggleHardMode() {
    if (state.sim) return;
    var level = LEVELS[state.mission];
    var best = progress.best[level.id];
    if (!best || !best.passed) return;

    state.hard = !state.hard;
    state.build = {};
    state.builds[buildKey(level.id, true)] = {};
    state.builds[buildKey(level.id, false)] = {};
    state.fixedBuilds[buildKey(level.id, true)] = false;
    state.fixedBuilds[buildKey(level.id, false)] = false;
    state.ran[level.id] = false;
    state.fixUsed = false;
    freshAttempt();
    renderMission();

    els.resultStatus.textContent = state.hard
      ? 'Hard mode on. Traffic increased by 20 percent, budget by 10 percent. Build cleared.'
      : 'Standard mode on. Build cleared.';
  }

  function goSelect() {
    if (state.screen === 'mission') {
      state.builds[buildKey(currentLevel().id, state.hard)] = copyBuild(state.build);
    }
    closeModal();
    state.screen = 'select';
    state.hard = false;
    state.sim = null;
    state.result = null;
    state.selected = null;
    state.pendingRemove = false;
    freshAttempt();

    document.body.classList.remove('is-mission');
    els.screenMission.hidden = true;
    els.screenSelect.hidden = false;

    renderSelect();
    renderTopbar();

    els.selectTitle.setAttribute('tabindex', '-1');
    els.selectTitle.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function renderMission() {
    var level = currentLevel();

    els.briefIndex.textContent = 'MISSION ' + pad2(level.number) + (state.hard ? ' · HARD' : '');
    els.missionTitle.textContent = level.title;

    var best = progress.best[level.id];
    var canHard = !!(best && best.passed);
    els.hardToggle.hidden = !canHard;
    els.hardToggle.setAttribute('aria-pressed', String(state.hard));
    els.hardToggle.classList.toggle('is-on', state.hard);
    if (els.hardToggleLabel) {
      els.hardToggleLabel.textContent = state.hard
        ? 'HARD MODE ON · +20% TRAFFIC'
        : 'HARD MODE · +20% TRAFFIC';
    }
    els.hardToggle.setAttribute(
      'aria-label',
      state.hard
        ? 'Hard mode is on. Traffic plus 20 percent, budget plus 10 percent. Activate to return to standard mode.'
        : 'Play this mission in hard mode. Traffic plus 20 percent, budget plus 10 percent.'
    );

    renderPatternTags(els.briefPatterns, level.patterns);
    els.briefNarrative.textContent = level.narrative;
    els.briefNarrative.classList.add('is-clamped');
    els.briefCopy.classList.remove('has-overflow');
    els.briefMore.textContent = 'Read full brief';
    els.briefMore.setAttribute('aria-expanded', 'false');
    els.briefMore.hidden = false;

    var noteBits = [];
    if (state.hard) noteBits.push('HARD MODE · +20% TRAFFIC · +10% BUDGET');
    if (level.media) noteBits.push('MEDIA TRAFFIC · CDN OFFLOADS ORIGIN');
    if (level.concurrent) noteBits.push(fmtNumber(level.concurrent) + ' CONCURRENT CONNECTIONS');
    if (!noteBits.length) noteBits.push('READ-HEAVY TRAFFIC PROFILE');
    els.factNote.textContent = noteBits.join(' · ');

    renderFacts(level);
    renderLibrary();
    renderCanvas();

    els.checklistBlock.classList.toggle('is-collapsed', false);
    els.checklistToggle.setAttribute('aria-expanded', 'true');

    refresh();

    window.requestAnimationFrame(measureBrief);
  }

  function renderFacts(level) {
    var facts = [
      ['PEAK TRAFFIC', fmtNumber(level.baseRps * level.burst) + ' RPS'],
      ['READ SHARE', Math.round(level.readRatio * 100) + '%'],
      ['BUDGET', fmtMoney(level.budget) + '/MO'],
      ['P99 TARGET', '≤ ' + fmtNumber(level.p99Target) + ' MS']
    ];

    clear(els.trafficFacts);
    facts.forEach(function (pair) {
      var cell = document.createElement('div');
      cell.className = 'fact';
      var dt = document.createElement('dt');
      dt.textContent = pair[0];
      var dd = document.createElement('dd');
      dd.textContent = pair[1];
      cell.appendChild(dt);
      cell.appendChild(dd);
      els.trafficFacts.appendChild(cell);
    });
  }

  // ------------------------------------------------------------------ library

  function renderLibrary() {
    els.libRows = {};

    LANES.forEach(function (lane) {
      var host = els.libRowsHosts[lane];
      clear(host);
      var items = COMPONENTS.filter(function (component) {
        return component.lane === lane;
      });

      var headerCount = $('lib-count-' + lane);
      headerCount.textContent = items.length + ' items';

      items.forEach(function (def) {
        var row = document.createElement('div');
        row.className = 'lib-row';
        row.setAttribute('role', 'listitem');
        row.dataset.id = def.id;
        row.title = def.effect;

        var main = document.createElement('div');
        main.className = 'lib-main';

        var top = document.createElement('div');
        top.className = 'lib-top';
        var name = document.createElement('span');
        name.className = 'lib-name';
        name.textContent = def.name;
        top.appendChild(name);

        var stat = document.createElement('span');
        stat.className = 'lib-stat';
        stat.textContent = fmtMoney(def.cost) + '/mo · ' + STAT_LINE[def.id];

        main.appendChild(top);
        main.appendChild(stat);

        var control = document.createElement('div');
        control.className = 'lib-control';

        var limit = document.createElement('span');
        limit.className = 'lib-limit';
        limit.setAttribute('aria-hidden', 'true');

        var stepper = document.createElement('div');
        stepper.className = 'stepper';

        var minus = document.createElement('button');
        minus.type = 'button';
        minus.className = 'step-btn';
        minus.textContent = '−';
        minus.setAttribute('aria-label', 'Remove one ' + def.name);

        var count = document.createElement('span');
        count.className = 'step-count';
        count.textContent = '0';
        count.setAttribute('aria-hidden', 'true');

        var plus = document.createElement('button');
        plus.type = 'button';
        plus.className = 'step-btn step-add';
        plus.textContent = '+';
        plus.setAttribute('aria-label', 'Add one ' + def.name + ', ' + fmtMoney(def.cost) + ' per month');

        stepper.appendChild(minus);
        stepper.appendChild(count);
        stepper.appendChild(plus);
        control.appendChild(limit);
        control.appendChild(stepper);

        row.appendChild(main);
        row.appendChild(control);
        host.appendChild(row);

        els.libRows[def.id] = {
          row: row,
          minus: minus,
          plus: plus,
          count: count,
          limit: limit
        };

        minus.addEventListener('click', function () {
          removeComponent(def.id, null);
        });
        plus.addEventListener('click', function () {
          addComponent(def.id);
        });
      });
    });

    applyLibraryCollapse();
  }

  function applyLibraryCollapse() {
    LANES.forEach(function (lane) {
      var group = els.libGroups[lane];
      var collapsed = !!state.libraryCollapsed[lane];
      group.classList.toggle('is-collapsed', collapsed);
      var head = group.querySelector('.lib-group-head');
      if (head) head.setAttribute('aria-expanded', String(!collapsed));
    });
  }

  function updateLibrary() {
    var cost = buildCost();
    els.libBudget.textContent = fmtMoney(cost) + ' OF ' + fmtMoney(currentLevel().budget);

    COMPONENTS.forEach(function (def) {
      var refs = els.libRows[def.id];
      if (!refs) return;
      var count = countOf(def.id);
      var allowed = canAdd(def);
      refs.count.textContent = String(count);
      refs.count.classList.toggle('is-zero', count === 0);
      refs.minus.disabled = count <= 0 || !!state.sim;
      refs.plus.disabled = !allowed.ok || !!state.sim;
      refs.row.classList.toggle('is-selected', state.selected === def.id);

      var limitText = '';
      if (count >= def.max) limitText = 'MAX';
      else if (!allowed.ok && allowed.reason === 'budget') limitText = 'OVER BUDGET';
      refs.limit.textContent = limitText;
      refs.limit.classList.toggle('is-max', limitText === 'MAX');
    });
  }

  function focusLibrary(lane) {
    state.libraryCollapsed[lane] = false;
    applyLibraryCollapse();
    var refs = null;
    var items = COMPONENTS.filter(function (component) {
      return component.lane === lane;
    });
    for (var i = 0; i < items.length; i++) {
      if (els.libRows[items[i].id]) {
        refs = els.libRows[items[i].id];
        break;
      }
    }
    if (!refs) return;
    refs.plus.focus();
    if (refs.row.scrollIntoView) refs.row.scrollIntoView({ block: 'nearest' });
  }

  // ------------------------------------------------------------------ canvas

  function renderCanvas() {
    LANES.forEach(function (lane) {
      var host = els.lanes[lane];
      clear(host);

      var deployed = COMPONENTS.filter(function (component) {
        return component.lane === lane && countOf(component.id) > 0;
      });
      var deployedCount = deployed.reduce(function (sum, def) {
        return sum + countOf(def.id);
      }, 0);
      els.laneCounts[lane].textContent = String(deployedCount);

      if (!deployed.length) {
        var empty = document.createElement('button');
        empty.type = 'button';
        empty.className = 'empty-slot';
        empty.textContent =
          LANE_NAME[lane] + ' is empty — add ' + LANE_ARTICLE[lane] + ' ' + lane + ' component.';
        empty.addEventListener('click', function () {
          focusLibrary(lane);
        });
        host.appendChild(empty);
        return;
      }

      deployed.forEach(function (def) {
        var node = document.createElement('div');
        node.className = 'node' +
          (state.selected === def.id ? ' is-selected' : '') +
          (state.recentAdd === def.id ? ' is-entering' : '');
        node.setAttribute('role', 'listitem');
        node.tabIndex = 0;
        node.dataset.id = def.id;
        node.setAttribute(
          'aria-label',
          def.name + ', ' + countOf(def.id) + ' deployed. Press Enter to highlight it in the library.'
        );

        var info = document.createElement('div');
        info.className = 'node-info';
        var name = document.createElement('span');
        name.className = 'node-name';
        name.textContent = def.name;
        var count = document.createElement('span');
        count.className = 'node-count';
        count.textContent = '×' + countOf(def.id);
        info.appendChild(name);
        info.appendChild(count);

        var remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'node-remove';
        remove.textContent = '×';
        remove.setAttribute('aria-label', 'Remove ' + def.name + ' from the architecture');

        node.appendChild(info);
        node.appendChild(remove);
        host.appendChild(node);

        node.addEventListener('click', function () {
          selectComponent(def.id, true);
        });
        node.addEventListener('keydown', function (event) {
          if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
            event.preventDefault();
            selectComponent(def.id, true);
            return;
          }
          var keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
          if (keys.indexOf(event.key) === -1) return;
          var nodes = Array.prototype.slice.call(host.querySelectorAll('.node'));
          var position = nodes.indexOf(node);
          if (position === -1) return;
          var next = position;
          if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            next = (position + 1) % nodes.length;
          } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
            next = (position - 1 + nodes.length) % nodes.length;
          } else if (event.key === 'Home') {
            next = 0;
          } else if (event.key === 'End') {
            next = nodes.length - 1;
          }
          event.preventDefault();
          nodes[next].focus();
        });
        remove.addEventListener('click', function (event) {
          event.stopPropagation();
          removeComponent(def.id, node);
        });
      });
    });
  }

  function selectComponent(id, fromCanvas) {
    state.selected = id;
    var rowRefs = els.libRows[id];
    if (fromCanvas && rowRefs) {
      var lane = COMP[id] ? COMP[id].lane : null;
      if (lane) {
        state.libraryCollapsed[lane] = false;
        applyLibraryCollapse();
      }
      if (rowRefs.row.scrollIntoView) rowRefs.row.scrollIntoView({ block: 'nearest' });
    }
    updateLibrary();
    var nodes = document.querySelectorAll('.node');
    Array.prototype.forEach.call(nodes, function (node) {
      node.classList.toggle('is-selected', node.dataset.id === id);
    });
  }

  // ------------------------------------------------------------------ build actions

  function addComponent(id) {
    if (state.sim || state.pendingRemove) return;
    var def = COMP[id];
    if (!def) return;
    var allowed = canAdd(def);
    if (!allowed.ok) return;

    state.build[id] = countOf(id) + 1;
    state.selected = id;
    state.recentAdd = id;
    state.result = null;
    clearPrediction(true);

    refreshStructure();

    window.setTimeout(function () {
      if (state.recentAdd === id) state.recentAdd = null;
    }, 220);

    var refs = els.libRows[id];
    if (refs) {
      refs.row.classList.add('is-flash');
      window.setTimeout(function () {
        refs.row.classList.remove('is-flash');
      }, 340);
    }
  }

  function removeComponent(id, nodeEl) {
    if (state.sim || state.pendingRemove) return;
    if (countOf(id) <= 0) return;

    var commit = function () {
      var next = countOf(id) - 1;
      if (next <= 0) {
        delete state.build[id];
        if (state.selected === id) state.selected = null;
      } else {
        state.build[id] = next;
      }
      state.result = null;
      clearPrediction(true);
      refreshStructure();
    };

    if (nodeEl && !reduceMotion.matches) {
      state.pendingRemove = true;
      nodeEl.classList.add('is-removing');
      window.setTimeout(function () {
        state.pendingRemove = false;
        commit();
      }, 120);
    } else {
      commit();
    }
  }

  function refreshStructure() {
    renderCanvas();
    refresh();
  }

  function refresh() {
    var result = evaluateBuild();
    state.preview = result;

    renderChecklist(result);
    updateHintButton(result);
    renderPredict(result);
    renderTelemetry(result);
    renderCanvasMeta(result);
    updateLibrary();
    updateRunButton();
    renderTopbar();

    var empty = totalCount() === 0;
    var passed = empty ? 0 : passedCount(result);
    var remaining = result.metrics.remaining;

    els.runHint.textContent = empty
      ? 'Nothing built yet. Add a component to preview the metrics.'
      : passed + '/' + result.checks.length + ' CHECKS · ' + fmtMoney(remaining) + ' LEFT';

    var announce = empty
      ? 'Nothing built yet. 0 of ' + result.checks.length + ' checks passing.'
      : passed + ' of ' + result.checks.length + ' checks passing.';
    if (announce !== lastCheckAnnouncement) {
      lastCheckAnnouncement = announce;
      els.checklistLive.textContent = announce;
    }
  }

  function renderCanvasMeta(result) {
    els.canvasMeta.textContent =
      fmtMoney(result.metrics.cost) + ' OF ' + fmtMoney(result.metrics.budget) +
      ' · ' + totalCount() + ' COMPONENTS';
  }

  function updateRunButton() {
    var level = currentLevel();
    els.runBtn.disabled = !!state.sim;
    els.runBtn.textContent = state.sim
      ? 'Simulating…'
      : state.ran[level.id]
        ? 'Run again'
        : 'Run simulation';
  }

  // ------------------------------------------------------------------ checklist

  function renderChecklist(result) {
    var empty = totalCount() === 0;
    clear(els.checklist);

    result.checks.forEach(function (check) {
      var li = document.createElement('li');
      li.className = 'check-row ' + (empty ? 'is-pending' : check.pass ? 'is-pass' : 'is-fail');

      var marker = document.createElement('span');
      marker.className = 'check-marker';
      marker.setAttribute('aria-hidden', 'true');

      var label = document.createElement('span');
      label.className = 'check-label';
      label.textContent = check.label;

      var value = document.createElement('span');
      value.className = 'check-value';

      if (empty) {
        value.textContent = '—';
        var pendingTag = document.createElement('span');
        pendingTag.className = 'tag';
        pendingTag.textContent = '—';
        value.appendChild(pendingTag);
      } else {
        value.textContent = formatCheckValue(check);
        value.appendChild(tagEl(check.pass ? 'PASS' : 'MISS', check.pass));
      }

      li.title = check.detail;
      li.appendChild(marker);
      li.appendChild(label);
      li.appendChild(value);
      els.checklist.appendChild(li);
    });

    var passed = empty ? 0 : passedCount(result);
    els.checklistSummary.textContent = passed + '/' + result.checks.length + ' PASSING';
  }

  // ------------------------------------------------------------------ predict

  function updateHintButton(result) {
    var failing = failingChecks(result);
    var disabled = failing.length === 0 || !!state.sim;
    els.hintBtn.disabled = disabled;
    els.hintBtn.setAttribute('aria-disabled', disabled ? 'true' : 'false');
    if (failing.length === 0) els.hintBtn.setAttribute('aria-describedby', 'hint-note');
    else els.hintBtn.removeAttribute('aria-describedby');
  }

  function renderPredict(result) {
    var failing = failingChecks(result);

    if (!failing.length) {
      els.predictBlock.hidden = true;
      clear(els.predictRows);
      state.prediction = null;
      els.predictClear.hidden = true;
      return;
    }

    var ids = failing.map(function (check) {
      return check.id;
    });
    if (state.prediction !== null && ids.indexOf(state.prediction) === -1) {
      state.prediction = null;
    }

    els.predictBlock.hidden = false;
    els.predictRows.setAttribute('aria-disabled', state.sim ? 'true' : 'false');
    clear(els.predictRows);

    failing.forEach(function (check, index) {
      var selected = state.prediction === check.id;
      var row = document.createElement('button');
      row.type = 'button';
      row.className = 'predict-row' + (selected ? ' is-selected' : '');
      row.dataset.id = check.id;
      row.setAttribute('role', 'radio');
      row.setAttribute('aria-checked', selected ? 'true' : 'false');
      row.setAttribute('aria-disabled', state.sim ? 'true' : 'false');
      row.tabIndex = (state.prediction === null ? index === 0 : selected) ? 0 : -1;

      var marker = document.createElement('span');
      marker.className = 'predict-marker';
      marker.setAttribute('aria-hidden', 'true');

      var label = document.createElement('span');
      label.className = 'predict-label';
      label.textContent = check.label;

      var value = document.createElement('span');
      value.className = 'predict-value';
      value.textContent = formatCheckValue(check);

      row.appendChild(marker);
      row.appendChild(label);
      row.appendChild(value);

      row.addEventListener('click', function () {
        if (state.sim) return;
        choosePrediction(check.id, false);
      });

      row.addEventListener('keydown', function (event) {
        if (state.sim) return;
        var keys = ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'Home', 'End'];
        if (keys.indexOf(event.key) === -1) return;
        event.preventDefault();
        var rows = Array.prototype.slice.call(els.predictRows.querySelectorAll('.predict-row'));
        var position = rows.indexOf(row);
        var next = position;
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (position + 1) % rows.length;
        else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (position - 1 + rows.length) % rows.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = rows.length - 1;
        choosePrediction(rows[next].dataset.id, true);
      });

      els.predictRows.appendChild(row);
    });

    els.predictClear.hidden = state.prediction === null;
  }

  function choosePrediction(id, focus) {
    state.prediction = id;
    renderPredict(state.preview || evaluateBuild());
    if (focus) {
      var node = els.predictRows.querySelector('.predict-row[data-id="' + id + '"]');
      if (node) node.focus();
    }
  }

  // ------------------------------------------------------------------ telemetry

  function renderTelemetry(result, simT) {
    var level = currentLevel();
    var metrics = result.metrics;
    var empty = totalCount() === 0;
    var factor = typeof simT === 'number' ? Math.max(0, Math.min(1, simT)) : 1;
    var eased = 1 - Math.pow(1 - factor, 2);

    var dbPercent = metrics.dbUtil === Infinity ? Infinity : Math.round(metrics.dbUtil * 100);
    var peakRatio = metrics.peakRps > 0 ? metrics.appCapacity / metrics.peakRps : 0;
    var dbRatio = isFinite(metrics.dbUtil) ? metrics.dbUtil : 1.5;
    var p99Ratio = level.p99Target > 0 ? metrics.p99 / level.p99Target : 0;
    var spendRatio = metrics.budget > 0 ? metrics.cost / metrics.budget : 0;

    var cells = [
      {
        label: 'PEAK HANDLED',
        value: empty ? '—' : fmtNumber(Math.round(Math.min(metrics.appCapacity, metrics.peakRps) * eased)),
        unit: empty ? '' : 'RPS',
        caption: empty ? 'AWAITING LAUNCH' : 'OF ' + fmtNumber(metrics.peakRps) + ' PEAK',
        ratio: peakRatio * eased,
        state: empty ? 'idle' : peakRatio < 1 ? (peakRatio >= 0.9 ? 'warn' : 'fail') : ''
      },
      {
        label: 'DB LOAD',
        value: empty ? '—' : dbPercent === Infinity ? '∞' : fmtNumber(Math.round(dbPercent * eased)) + '%',
        unit: '',
        caption: empty ? 'AWAITING LAUNCH' : metrics.dbReadCap > 0 ? 'OF CAPACITY' : 'NO DATABASE',
        ratio: (empty ? 0 : dbRatio) * eased,
        state: empty ? 'idle' : !isFinite(metrics.dbUtil) || metrics.dbUtil > 1 ? 'fail' : metrics.dbUtil > 0.8 ? 'warn' : ''
      },
      {
        label: 'P99',
        value: empty ? '—' : fmtNumber(Math.round(metrics.p99 * eased)),
        unit: empty ? '' : 'MS',
        caption: empty ? 'AWAITING LAUNCH' : 'TARGET ' + fmtNumber(level.p99Target) + ' MS',
        ratio: (empty ? 0 : p99Ratio) * eased,
        state: empty ? 'idle' : p99Ratio > 1 ? 'fail' : p99Ratio >= 0.9 ? 'warn' : ''
      },
      {
        label: 'SPEND',
        value: empty ? '—' : fmtMoney(metrics.cost * eased),
        unit: '',
        caption: empty ? 'AWAITING LAUNCH' : 'OF ' + fmtMoney(metrics.budget),
        ratio: (empty ? 0 : spendRatio) * eased,
        state: empty ? 'idle' : spendRatio > 1 ? 'fail' : spendRatio >= 0.9 ? 'warn' : ''
      }
    ];

    clear(els.telemetry);
    cells.forEach(function (cell) {
      var el = document.createElement('div');
      el.className = 'tel-cell' + (cell.state ? ' is-' + cell.state : '');

      var label = document.createElement('span');
      label.className = 'tel-label';
      label.textContent = cell.label;

      var value = document.createElement('span');
      value.className = 'tel-value';
      value.textContent = cell.value;
      if (cell.unit) {
        var unit = document.createElement('span');
        unit.className = 'tel-unit';
        unit.textContent = cell.unit;
        value.appendChild(unit);
      }

      var caption = document.createElement('span');
      caption.className = 'tel-caption';
      caption.textContent = cell.caption;

      var track = document.createElement('span');
      track.className = 'tel-track';
      track.setAttribute('aria-hidden', 'true');
      var fill = document.createElement('span');
      fill.className = 'tel-fill';
      fill.style.width = Math.max(0, Math.min(1, cell.ratio)) * 100 + '%';
      track.appendChild(fill);

      el.appendChild(label);
      el.appendChild(value);
      el.appendChild(caption);
      el.appendChild(track);
      els.telemetry.appendChild(el);
    });
  }

  // ------------------------------------------------------------------ simulation

  function runSimulation() {
    if (state.sim || modalCtx || state.screen !== 'mission') return;

    var result = evaluateBuild();
    state.result = result;
    state.runPrediction = state.prediction;
    state.runBuild = copyBuild(state.build);

    if (reduceMotion.matches) {
      commitRun(result);
      return;
    }

    state.sim = { start: 0, duration: 1200, result: result, raf: 0 };
    els.simStrip.hidden = false;
    els.simFill.style.width = '0%';
    els.simRps.textContent = '0';
    els.canvasScroll.classList.add('is-live');
    els.canvasPanel.setAttribute('aria-busy', 'true');

    updateLibrary();
    updateRunButton();
    updateHintButton(result);
    renderPredict(result);
    renderTopbar();

    var tick = function (now) {
      if (!state.sim) return;
      if (!state.sim.start) state.sim.start = now;
      var t = Math.min(1, (now - state.sim.start) / state.sim.duration);
      var eased = 1 - Math.pow(1 - t, 2);

      els.simFill.style.width = t * 100 + '%';
      els.simRps.textContent = fmtNumber(Math.round(state.sim.result.metrics.peakRps * eased));
      renderTelemetry(state.sim.result, t);

      if (t < 1) {
        state.sim.raf = window.requestAnimationFrame(tick);
      } else {
        finishSimulation();
      }
    };

    state.sim.raf = window.requestAnimationFrame(tick);
  }

  function finishSimulation() {
    if (!state.sim) return;
    var ctx = state.sim;
    if (ctx.raf) window.cancelAnimationFrame(ctx.raf);
    state.sim = null;

    els.simStrip.hidden = true;
    els.simFill.style.width = '0%';
    els.simRps.textContent = '0';
    els.canvasScroll.classList.remove('is-live');
    els.canvasPanel.setAttribute('aria-busy', 'false');

    commitRun(ctx.result);
  }

  function commitRun(result) {
    var level = currentLevel();
    var stars = displayStars(result);

    state.ran[level.id] = true;
    state.result = result;

    if (state.runPrediction !== null) {
      progress.insight.total += 1;
      if (state.runPrediction === result.failures[0]) progress.insight.correct += 1;
    }

    var previous = progress.best[level.id] || { score: 0, stars: 0, passed: false };
    progress.best[level.id] = {
      score: Math.max(previous.score, result.score),
      stars: Math.max(previous.stars, stars),
      passed: previous.passed || result.passed
    };
    if (isCleanRun(result, level)) progress.clean[level.id] = true;
    if (state.hard && result.passed) progress.hard[level.id] = true;
    saveProgress();

    renderChecklist(result);
    updateHintButton(result);
    renderPredict(result);
    renderTelemetry(result);
    updateLibrary();
    updateRunButton();
    renderTopbar();

    openDebrief(result);
    announceResult(result);
  }

  function announceResult(result) {
    var text;
    if (result.passed) {
      text = 'Mission passed. Score ' + result.score + '. ' + result.stars + ' of 3 stars.';
    } else {
      var first = result.checks.filter(function (check) {
        return !check.pass;
      })[0];
      text = 'Mission failed. Score ' + result.score + '.';
      if (first) {
        text += ' First miss: ' + first.label + ', ' +
          fmtValue(first.value, first.unit) + ' against a target of ' +
          fmtValue(first.target, first.unit) + '.';
      }
    }
    els.resultStatus.textContent = '';
    window.setTimeout(function () {
      els.resultStatus.textContent = text;
    }, 30);
  }

  // ------------------------------------------------------------------ debrief

  function openDebrief(result) {
    var level = currentLevel();
    var index = state.mission;
    var hasNext = index + 1 < LEVELS.length;
    var stars = displayStars(result);
    var runBuild = state.runBuild && Object.keys(state.runBuild).length ? state.runBuild : state.build;
    var fix = !result.passed ? ENGINE.suggestFix(level, runBuild, COMPONENTS) : null;
    var clean = isCleanRun(result, level);

    var layer = document.createElement('div');
    layer.className = 'modal-layer is-debrief';

    var scrim = document.createElement('div');
    scrim.className = 'modal-scrim';
    scrim.setAttribute('aria-hidden', 'true');

    var panel = document.createElement('div');
    panel.className = 'modal-panel debrief-panel' + (result.passed ? '' : ' is-failed');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'debrief-title');
    panel.setAttribute('aria-describedby', 'debrief-sub');

    var verdict = document.createElement('h2');
    verdict.id = 'debrief-title';
    verdict.className = 'verdict ' + (result.passed ? 'is-pass' : 'is-fail');
    verdict.tabIndex = -1;
    verdict.textContent = result.passed ? 'MISSION PASSED' : 'MISSION FAILED';

    var sub = document.createElement('p');
    sub.id = 'debrief-sub';
    sub.className = 'debrief-sub';
    sub.textContent = result.passed
      ? 'The system held. Here is why.'
      : 'The system broke. Here is where.';

    var predictionRow = null;
    if (state.runPrediction !== null) {
      var predicted = result.checks.filter(function (check) {
        return check.id === state.runPrediction;
      })[0];
      var firstMiss = result.checks.filter(function (check) {
        return check.id === result.failures[0];
      })[0];
      var correct = state.runPrediction === result.failures[0];
      predictionRow = document.createElement('p');
      predictionRow.className = 'predict-verdict ' + (correct ? 'is-correct' : 'is-wrong');
      predictionRow.textContent = correct
        ? 'PREDICTION · ' + (predicted ? predicted.label : state.runPrediction) + ' — CORRECT'
        : 'PREDICTION · ' + (predicted ? predicted.label : state.runPrediction) +
          ' — WRONG, FIRST MISS ' + (firstMiss ? firstMiss.label : '—');
    }

    var scoreRow = document.createElement('div');
    scoreRow.className = 'score-row';

    var scoreLabel = document.createElement('span');
    scoreLabel.className = 'score-label';
    scoreLabel.textContent = 'SCORE';

    var scoreValue = document.createElement('span');
    scoreValue.className = 'score-value';
    scoreValue.textContent = '0';

    var scoreDenom = document.createElement('span');
    scoreDenom.className = 'score-denom';
    scoreDenom.textContent = '/ 100';

    var scoreSide = document.createElement('div');
    scoreSide.className = 'score-side';

    var scoreStars = document.createElement('span');
    scoreStars.className = 'score-stars';
    scoreStars.setAttribute('role', 'img');
    scoreStars.setAttribute(
      'aria-label',
      state.assisted
        ? stars + ' of 3 stars, capped by hint use'
        : stars + ' of 3 stars'
    );
    scoreStars.textContent = starGlyphs(stars);

    var breakdown = document.createElement('span');
    breakdown.className = 'score-breakdown';
    breakdown.textContent =
      Math.round(result.requirementScore) + '/80 CHECKS · ' + result.efficiencyScore + '/20 SPEND';

    scoreSide.appendChild(scoreStars);
    scoreSide.appendChild(breakdown);

    if (state.assisted) {
      var assistedLabel = document.createElement('span');
      assistedLabel.className = 'assisted-label';
      assistedLabel.textContent =
        result.stars > stars ? 'ASSISTED RUN · 3-STAR RATING LOCKED' : 'ASSISTED RUN';
      scoreSide.appendChild(assistedLabel);
    }

    if (clean) {
      var cleanLabel = document.createElement('span');
      cleanLabel.className = 'clean-label';
      cleanLabel.textContent = 'CLEAN RUN · NO HINTS · AT OR UNDER PAR';
      scoreSide.appendChild(cleanLabel);
    }

    scoreRow.appendChild(scoreLabel);
    scoreRow.appendChild(scoreValue);
    scoreRow.appendChild(scoreDenom);
    scoreRow.appendChild(scoreSide);

    var cost = costVsPar(result.metrics.cost, level.parCost);
    var costLine = document.createElement('p');
    costLine.className = 'debrief-cost is-' + cost.state;
    costLine.textContent = cost.text;
    scoreRow.appendChild(costLine);

    var checksSection = document.createElement('section');
    checksSection.className = 'debrief-section';
    checksSection.setAttribute('aria-label', 'Requirements');
    var checksHead = document.createElement('h3');
    checksHead.className = 'block-title';
    checksHead.textContent = 'REQUIREMENTS';
    var checksList = document.createElement('div');
    checksList.className = 'debrief-checks';

    result.checks.forEach(function (check) {
      var item = document.createElement('div');
      item.className = 'check-item';

      var row = document.createElement('div');
      row.className = 'check-row ' + (check.pass ? 'is-pass' : 'is-fail');

      var marker = document.createElement('span');
      marker.className = 'check-marker';
      marker.setAttribute('aria-hidden', 'true');

      var label = document.createElement('span');
      label.className = 'check-label';
      label.textContent = check.label;

      var value = document.createElement('span');
      value.className = 'check-value';
      value.textContent = formatCheckValue(check);
      value.appendChild(tagEl(check.pass ? 'PASS' : 'MISS', check.pass));

      row.appendChild(marker);
      row.appendChild(label);
      row.appendChild(value);

      var why = document.createElement('p');
      why.className = 'check-why';
      why.textContent = check.detail;

      item.appendChild(row);
      item.appendChild(why);
      checksList.appendChild(item);
    });

    checksSection.appendChild(checksHead);
    checksSection.appendChild(checksList);

    if (!result.passed && fix && !fix.found) {
      var none = document.createElement('p');
      none.className = 'fix-none';
      none.textContent = 'Nothing affordable within budget. Free up budget or remove a component to try again.';
      checksSection.appendChild(none);
    }

    var lessonSection = document.createElement('section');
    lessonSection.className = 'debrief-section';
    lessonSection.setAttribute('aria-label', 'What this taught you');
    var lessonHead = document.createElement('h3');
    lessonHead.className = 'block-title';
    lessonHead.textContent = 'WHAT THIS TAUGHT YOU';
    var lesson = document.createElement('p');
    lesson.className = 'lesson';
    lesson.textContent = level.lesson;
    lessonSection.appendChild(lessonHead);
    lessonSection.appendChild(lesson);

    var actions = document.createElement('div');
    actions.className = 'modal-actions';

    var retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'btn btn-ghost';
    retry.textContent = 'Run it again';
    retry.addEventListener('click', retryRun);

    var hardReplay = document.createElement('button');
    hardReplay.type = 'button';
    hardReplay.className = 'btn btn-ghost';
    hardReplay.textContent = 'Replay on hard';
    hardReplay.addEventListener('click', function () {
      closeModal();
      startMission(index, { hard: true, reset: true });
    });

    var next = document.createElement('button');
    next.type = 'button';
    next.className = 'btn btn-primary';
    next.textContent = 'Next mission';

    var canAdvance = result.passed && hasNext;
    next.disabled = !canAdvance;
    if (!result.passed) {
      next.appendChild(tagEl('LOCKED', false));
      next.setAttribute('aria-label', 'Next mission, locked until this mission passes');
    } else if (!hasNext) {
      var finalTag = document.createElement('span');
      finalTag.className = 'tag';
      finalTag.textContent = 'FINAL';
      next.appendChild(finalTag);
      next.setAttribute('aria-label', 'Next mission, final mission reached');
    }
    next.addEventListener('click', function () {
      if (!result.passed || !hasNext) return;
      closeModal();
      startMission(index + 1);
    });

    var back = document.createElement('button');
    back.type = 'button';
    back.className = 'btn btn-ghost';
    back.textContent = 'Back to missions';
    back.addEventListener('click', function () {
      closeModal();
      goSelect();
    });

    actions.appendChild(retry);
    if (result.passed && !state.hard) actions.appendChild(hardReplay);
    actions.appendChild(next);
    actions.appendChild(back);

    panel.appendChild(verdict);
    panel.appendChild(sub);
    if (predictionRow) panel.appendChild(predictionRow);
    panel.appendChild(scoreRow);
    if (fix && fix.found) panel.appendChild(buildFixCard(fix, result, level));
    if (result.passed) panel.appendChild(buildStressCard(runBuild, level));
    panel.appendChild(checksSection);
    panel.appendChild(lessonSection);
    panel.appendChild(actions);

    layer.appendChild(scrim);
    layer.appendChild(panel);

    openModal(layer, { closable: false, focus: verdict });
    animateScore(scoreValue, result.score);
  }

  function buildStressCard(runBuild, level) {
    var card = document.createElement('section');
    card.className = 'stress-card';
    card.setAttribute('aria-label', 'Stress test');

    var eyebrow = document.createElement('p');
    eyebrow.className = 'fix-eyebrow';
    eyebrow.textContent = 'STRESS TEST';

    var copy = document.createElement('p');
    copy.className = 'stress-copy';
    copy.textContent = 'No score. Push the same build past the mission and find the first thing that breaks.';

    var buttons = document.createElement('div');
    buttons.className = 'stress-buttons';
    buttons.setAttribute('role', 'group');
    buttons.setAttribute('aria-label', 'Stress scenarios');

    var output = document.createElement('p');
    output.className = 'stress-result';
    output.setAttribute('role', 'status');
    output.setAttribute('aria-live', 'polite');
    output.textContent = 'Pick a scenario.';

    var modes = [
      { id: 'traffic2', label: '2× traffic', baseRps: level.baseRps * 2 },
      { id: 'traffic5', label: '5× traffic', baseRps: level.baseRps * 5 },
      { id: 'burst', label: 'Burst +50%', burst: level.burst * 1.5 }
    ];

    modes.forEach(function (mode) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-ghost btn-small stress-btn';
      button.textContent = mode.label;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', function () {
        Array.prototype.forEach.call(buttons.children, function (other) {
          other.classList.toggle('is-active', other === button);
          other.setAttribute('aria-pressed', String(other === button));
        });

        var stressed = {};
        Object.keys(level).forEach(function (key) {
          stressed[key] = level[key];
        });
        if (typeof mode.baseRps === 'number') stressed.baseRps = mode.baseRps;
        if (typeof mode.burst === 'number') stressed.burst = mode.burst;

        var result = ENGINE.evaluate(stressed, runBuild, COMPONENTS);
        output.className = 'stress-result ' + (result.passed ? 'is-pass' : 'is-fail');
        if (result.passed) {
          output.textContent = 'SURVIVES ' + mode.label.toUpperCase() + ' · ' +
            result.checks.length + '/' + result.checks.length + ' checks · p99 ' +
            fmtNumber(result.metrics.p99) + ' ms';
        } else {
          var first = result.checks.filter(function (check) {
            return !check.pass;
          })[0];
          output.textContent = 'FAILS ' + mode.label.toUpperCase() + ' · ' +
            (first ? first.label + ' ' + formatCheckValue(first) : 'first check failed');
        }
      });
      buttons.appendChild(button);
    });

    card.appendChild(eyebrow);
    card.appendChild(copy);
    card.appendChild(output);
    card.appendChild(buttons);
    return card;
  }

  function buildFixCard(fix, result, level) {
    var card = document.createElement('section');
    card.className = 'fix-card ' + (fix.complete ? 'is-complete' : 'is-partial');
    card.setAttribute('aria-label', fix.complete ? 'The cheapest fix' : 'Best next move');

    var eyebrow = document.createElement('p');
    eyebrow.className = 'fix-eyebrow';
    eyebrow.textContent = fix.complete ? 'THE CHEAPEST FIX' : 'BEST NEXT MOVE';
    card.appendChild(eyebrow);

    fix.additions.forEach(function (addition) {
      var row = document.createElement('div');
      row.className = 'fix-add';
      var name = document.createElement('span');
      name.className = 'fix-add-name';
      name.textContent = '+ ' + addition.name + ' ×' + addition.count;
      var cost = document.createElement('span');
      cost.className = 'fix-add-cost';
      cost.textContent = fmtMoney(addition.cost) + '/mo';
      row.appendChild(name);
      row.appendChild(cost);
      card.appendChild(row);
    });

    var delta = deltaLine(fix, result);
    if (delta) card.appendChild(delta);

    if (!fix.complete && fix.unresolved.length) {
      var missing = document.createElement('p');
      missing.className = 'fix-missing';
      var missingLabel = document.createElement('span');
      missingLabel.className = 'fix-missing-label';
      missingLabel.textContent = 'Still missing:';
      missing.appendChild(missingLabel);
      fix.unresolved.forEach(function (label) {
        var item = document.createElement('span');
        item.className = 'fix-missing-item';
        item.textContent = label;
        missing.appendChild(item);
      });
      card.appendChild(missing);
    }

    var costLine = document.createElement('p');
    costLine.className = 'fix-cost';
    costLine.textContent =
      '+$' + Math.abs(Math.round(fix.costDelta)).toLocaleString('en-US') +
      ' → ' + fmtMoney(fix.result.metrics.cost) +
      '/mo · PAR ' + fmtMoney(level.parCost);
    card.appendChild(costLine);

    var actions = document.createElement('div');
    actions.className = 'fix-actions';

    var apply = document.createElement('button');
    apply.type = 'button';
    apply.className = 'btn btn-primary fix-apply';
    apply.textContent = 'Apply fix & rerun';
    apply.addEventListener('click', function () {
      applyFix(fix, apply);
    });

    var again = document.createElement('button');
    again.type = 'button';
    again.className = 'btn btn-ghost';
    again.textContent = 'Rerun without fix';
    again.addEventListener('click', retryRun);

    actions.appendChild(apply);
    actions.appendChild(again);
    card.appendChild(actions);

    if (!fix.complete) {
      var note = document.createElement('p');
      note.className = 'fix-note';
      note.textContent =
        'This closes ' +
        (fix.result.checks.length - fix.unresolved.length) +
        ' of ' + fix.result.checks.length +
        ' checks. Rerun to see the next bottleneck.';
      card.appendChild(note);
    }

    return card;
  }

  function applyFix(fix, button) {
    if (!fix || !fix.found || state.sim) return;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.textContent = 'Applying…';

    var commit = function () {
      fix.additions.forEach(function (addition) {
        state.build[addition.id] = (state.build[addition.id] || 0) + addition.count;
      });
      state.result = null;
      state.fixUsed = true;
      state.fixedBuilds[buildKey(currentLevel().id, state.hard)] = true;
      clearPrediction(false);
      state.runPrediction = null;
      state.recentAdd = fix.additions.length ? fix.additions[0].id : null;

      closeModal();
      refreshStructure();

      var added = fix.additions.map(function (addition) {
        return addition.name + (addition.count > 1 ? ' ×' + addition.count : '');
      }).join(' and ');
      els.resultStatus.textContent = 'Fix applied. Added ' + added + '. Rerunning.';
      if (els.canvasTitle) els.canvasTitle.focus({ preventScroll: false });

      window.setTimeout(function () {
        state.recentAdd = null;
      }, 320);
      window.setTimeout(function () {
        if (state.screen === 'mission' && !modalCtx && !state.sim) runSimulation();
      }, reduceMotion.matches ? 0 : 100);
    };

    window.setTimeout(commit, reduceMotion.matches ? 0 : 160);
  }

  function retryRun() {
    if (state.sim) return;
    closeModal();
    freshAttempt();
    refresh();
    updateRunButton();
    els.runBtn.focus();
  }

  function animateScore(node, target) {
    if (reduceMotion.matches || document.hidden) {
      node.textContent = String(target);
      return;
    }
    var start = 0;
    var duration = 320;
    var step = function (now) {
      if (!start) start = now;
      var t = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - t, 2);
      node.textContent = String(Math.round(target * eased));
      if (t < 1) window.requestAnimationFrame(step);
      else node.textContent = String(target);
    };
    window.requestAnimationFrame(step);
  }

  // ------------------------------------------------------------------ modals

  function openModal(layer, options) {
    options = options || {};
    document.getElementById('modal-root').appendChild(layer);
    layer.classList.add('is-open');

    var panel = layer.querySelector('.modal-panel');
    var previous = document.activeElement;
    var closable = options.closable !== false;

    var onKey = function (event) {
      if (event.key === 'Escape') {
        if (closable) {
          event.preventDefault();
          closeModal();
        }
        return;
      }
      if (event.key === 'Tab') trapTab(event, panel);
    };

    document.addEventListener('keydown', onKey);
    modalCtx = { layer: layer, previous: previous, onKey: onKey, closable: closable };

    var scrim = layer.querySelector('.modal-scrim');
    if (scrim && options.scrimClose) {
      scrim.addEventListener('click', function () {
        closeModal();
      });
    }

    var focusTarget = options.focus || panel.querySelector('h2') || panel;
    if (focusTarget === panel && !panel.hasAttribute('tabindex')) panel.tabIndex = -1;
    focusTarget.focus({ preventScroll: false });
  }

  function closeModal() {
    if (!modalCtx) return;
    var ctx = modalCtx;
    modalCtx = null;
    document.removeEventListener('keydown', ctx.onKey);
    if (ctx.layer.parentNode) ctx.layer.parentNode.removeChild(ctx.layer);
    if (ctx.previous && document.body.contains(ctx.previous)) {
      ctx.previous.focus({ preventScroll: true });
    }
  }

  function trapTab(event, panel) {
    var focusable = panel.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    var list = Array.prototype.filter.call(focusable, function (node) {
      return node.offsetParent !== null || node === document.activeElement;
    });
    if (!list.length) {
      event.preventDefault();
      panel.focus();
      return;
    }
    var first = list[0];
    var last = list[list.length - 1];
    if (event.shiftKey) {
      if (document.activeElement === first || document.activeElement === panel) {
        event.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function markAssisted() {
    if (state.assisted) return;
    state.assisted = true;
    renderTopbar();
    els.checklistLive.textContent = '';
    window.setTimeout(function () {
      els.checklistLive.textContent = 'Hint used. This run is assisted — stars capped at 2.';
    }, 20);
  }

  function laneForCheck(check) {
    var requirement = requirementFor(check.id);
    var conditions = requirement ? requirement.conditions || [] : [];
    for (var i = 0; i < conditions.length; i++) {
      if (conditions[i].type === 'present') {
        var presentDef = COMP[conditions[i].id];
        if (presentDef) return presentDef.lane;
      }
    }
    var metricLanes = {
      appCapacity: 'compute',
      appCount: 'compute',
      socketCapacity: 'compute',
      workerCapacity: 'compute',
      peakRps: 'edge',
      originRps: 'edge',
      dbReadQps: 'data',
      dbWriteQps: 'data',
      dbUtil: 'data',
      dbReadCap: 'data',
      dbWriteCap: 'data',
      ha: 'data',
      searchQps: 'data',
      smoothedWrites: 'data'
    };
    for (var j = 0; j < conditions.length; j++) {
      var lane = metricLanes[conditions[j].metric];
      if (lane) return lane;
    }
    return 'data';
  }

  function getFixForAttempt() {
    return ENGINE.suggestFix(currentLevel(), state.build, COMPONENTS);
  }

  function hintTierBody(tier, failing, fix, result) {
    var body = document.createElement('div');
    body.className = 'hint-body';
    body.hidden = true;

    if (tier === 1) {
      var first = failing[0];
      var requirement = requirementFor(first.id);
      var text = document.createElement('p');
      text.textContent =
        first.label + ' is the first check to fail: ' +
        (requirement && requirement.why ? requirement.why : first.detail);
      body.appendChild(text);
      return body;
    }

    if (tier === 2) {
      var check = failing[0];
      var lane = null;
      if (fix && fix.found && fix.additions.length) {
        var additionDef = COMP[fix.additions[0].id];
        if (additionDef) lane = additionDef.lane;
      }
      if (!lane) lane = laneForCheck(check);
      var copy = document.createElement('p');
      copy.textContent =
        'Look at the ' + LANE_NAME[lane] + ' lane — ' +
        check.label + ' is the bottleneck.';
      body.appendChild(copy);
      return body;
    }

    if (!fix || !fix.found) {
      var none = document.createElement('p');
      none.textContent = 'No single addition closes the gap within budget.';
      body.appendChild(none);
      return body;
    }

    var line = document.createElement('p');
    line.className = 'hint-fix-line';
    line.textContent =
      'Add ' + fix.additions.map(function (addition) {
        return addition.name + ' ×' + addition.count;
      }).join(' + ') +
      ' for ' + fmtMoney(fix.costDelta) + '/mo.';
    body.appendChild(line);

    var delta = deltaLine(fix, result);
    if (delta) body.appendChild(delta);

    if (!fix.complete && fix.unresolved.length) {
      var missing = document.createElement('p');
      missing.className = 'hint-missing';
      missing.textContent = 'Still missing: ' + fix.unresolved.join(' · ') + '.';
      body.appendChild(missing);
    }

    var apply = document.createElement('button');
    apply.type = 'button';
    apply.className = 'btn btn-primary hint-apply';
    apply.textContent = 'Apply fix & rerun';
    apply.addEventListener('click', function () {
      applyFix(fix, apply);
    });
    body.appendChild(apply);
    return body;
  }

  function openHints() {
    if (modalCtx || state.sim || state.screen !== 'mission') return;

    var result = state.preview || evaluateBuild();
    var failing = failingChecks(result);
    if (!failing.length) return;

    var fix = getFixForAttempt();

    var layer = document.createElement('div');
    layer.className = 'modal-layer';
    var scrim = document.createElement('div');
    scrim.className = 'modal-scrim';
    scrim.setAttribute('aria-hidden', 'true');

    var panel = document.createElement('div');
    panel.className = 'modal-panel hint-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'hint-title');
    panel.setAttribute('aria-describedby', 'hint-sub');

    var title = document.createElement('h2');
    title.id = 'hint-title';
    title.tabIndex = -1;
    title.textContent = 'HINT';

    var sub = document.createElement('p');
    sub.id = 'hint-sub';
    sub.className = 'modal-sub';
    sub.textContent = 'Using a hint marks this run ASSISTED and locks stars at 2.';

    var tiers = document.createElement('div');
    tiers.className = 'hint-tiers';

    var labels = ['FOCUS', 'CAPABILITY', 'EXACT FIX'];
    var firstTier = null;

    labels.forEach(function (name, index) {
      var tier = index + 1;
      var block = document.createElement('section');
      block.className = 'hint-tier-block';

      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'hint-tier';
      button.setAttribute('aria-expanded', 'false');
      button.setAttribute('aria-controls', 'hint-body-' + tier);

      var num = document.createElement('span');
      num.className = 'hint-tier-index';
      num.setAttribute('aria-hidden', 'true');
      num.textContent = pad2(tier);

      var label = document.createElement('span');
      label.className = 'hint-tier-name';
      label.textContent = name;

      var caret = document.createElement('span');
      caret.className = 'caret';
      caret.setAttribute('aria-hidden', 'true');

      button.appendChild(num);
      button.appendChild(label);
      button.appendChild(caret);

      var body = hintTierBody(tier, failing, fix, result);
      body.id = 'hint-body-' + tier;

      button.addEventListener('click', function () {
        var open = button.getAttribute('aria-expanded') !== 'true';
        button.setAttribute('aria-expanded', String(open));
        body.hidden = !open;
        block.classList.toggle('is-open', open);
        if (open) markAssisted();
      });

      block.appendChild(button);
      block.appendChild(body);
      tiers.appendChild(block);
      if (tier === 1) firstTier = button;
    });

    var actions = document.createElement('div');
    actions.className = 'modal-actions';
    var gotIt = document.createElement('button');
    gotIt.type = 'button';
    gotIt.className = 'btn btn-ghost';
    gotIt.textContent = 'Got it';
    gotIt.addEventListener('click', closeModal);
    actions.appendChild(gotIt);

    panel.appendChild(title);
    panel.appendChild(sub);
    panel.appendChild(tiers);
    panel.appendChild(actions);
    layer.appendChild(scrim);
    layer.appendChild(panel);

    openModal(layer, { closable: true, focus: firstTier || title });
  }

  function openHowTo() {
    if (modalCtx) return;

    var layer = document.createElement('div');
    layer.className = 'modal-layer';
    var scrim = document.createElement('div');
    scrim.className = 'modal-scrim';
    scrim.setAttribute('aria-hidden', 'true');

    var panel = document.createElement('div');
    panel.className = 'modal-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'howto-title');

    var title = document.createElement('h2');
    title.id = 'howto-title';
    title.tabIndex = -1;
    title.textContent = 'How to play';

    var steps = document.createElement('div');
    steps.className = 'howto-steps';

    var stepsCopy = [
      'Read the brief. Know the traffic, the budget, the checks.',
      'Buy components. Every purchase moves the telemetry.',
      'Run it. The debrief names what broke and why.',
      'After a pass, stress the build, replay on hard, or chase a clean run.'
    ];

    stepsCopy.forEach(function (copy, index) {
      var step = document.createElement('div');
      step.className = 'howto-step';
      var number = document.createElement('span');
      number.className = 'howto-num';
      number.setAttribute('aria-hidden', 'true');
      number.textContent = pad2(index + 1);
      var text = document.createElement('span');
      text.className = 'howto-text';
      text.textContent = copy;
      step.appendChild(number);
      step.appendChild(text);
      steps.appendChild(step);
    });

    var actions = document.createElement('div');
    actions.className = 'modal-actions';
    var gotIt = document.createElement('button');
    gotIt.type = 'button';
    gotIt.className = 'btn btn-primary';
    gotIt.textContent = 'Got it';
    gotIt.addEventListener('click', function () {
      progress.seen = true;
      saveProgress();
      closeModal();
    });
    actions.appendChild(gotIt);

    panel.appendChild(title);
    panel.appendChild(steps);
    panel.appendChild(actions);
    layer.appendChild(scrim);
    layer.appendChild(panel);

    openModal(layer, { closable: true, scrimClose: true, focus: title });
  }

  function openReset() {
    if (modalCtx) return;

    var layer = document.createElement('div');
    layer.className = 'modal-layer';
    var scrim = document.createElement('div');
    scrim.className = 'modal-scrim';
    scrim.setAttribute('aria-hidden', 'true');

    var panel = document.createElement('div');
    panel.className = 'modal-panel is-small';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'reset-title');
    panel.setAttribute('aria-describedby', 'reset-copy');

    var title = document.createElement('h2');
    title.id = 'reset-title';
    title.tabIndex = -1;
    title.textContent = 'Reset all progress?';

    var copy = document.createElement('p');
    copy.id = 'reset-copy';
    copy.className = 'modal-sub';
    copy.textContent =
      'Best scores, stars, and unlocked missions on this device will be cleared.';

    var actions = document.createElement('div');
    actions.className = 'modal-actions';

    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn btn-ghost';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', closeModal);

    var reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'btn btn-primary';
    reset.textContent = 'Reset';
    reset.addEventListener('click', function () {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch (err) {
        /* ignore unavailable storage */
      }
      progress = {
        seen: false,
        best: {},
        insight: { correct: 0, total: 0 },
        clean: {},
        hard: {}
      };
      state.builds = {};
      state.fixedBuilds = {};
      state.ran = {};
      state.build = {};
      state.result = null;
      state.preview = null;
      if (state.screen === 'mission') {
        goSelect();
      } else {
        renderSelect();
        renderTopbar();
        closeModal();
        els.selectTitle.setAttribute('tabindex', '-1');
        els.selectTitle.focus({ preventScroll: true });
      }
    });

    actions.appendChild(cancel);
    actions.appendChild(reset);

    panel.appendChild(title);
    panel.appendChild(copy);
    panel.appendChild(actions);
    layer.appendChild(scrim);
    layer.appendChild(panel);

    openModal(layer, { closable: true, scrimClose: true, focus: title });
  }

  // ------------------------------------------------------------------ brief disclosure

  function measureBrief() {
    if (state.screen !== 'mission') return;

    if (!mobileMq.matches) {
      els.briefNarrative.classList.remove('is-clamped');
      els.briefCopy.classList.remove('has-overflow');
      els.briefMore.hidden = true;
      return;
    }

    els.briefNarrative.classList.remove('is-clamped');
    var fullHeight = els.briefNarrative.scrollHeight;
    var overflow = fullHeight > 70;
    els.briefCopy.classList.toggle('has-overflow', overflow);
    els.briefMore.hidden = !overflow;

    if (!state.briefExpanded) {
      els.briefNarrative.classList.add('is-clamped');
    }
    els.briefMore.textContent = state.briefExpanded ? 'Show less' : 'Read full brief';
    els.briefMore.setAttribute('aria-expanded', String(state.briefExpanded));
  }

  // ------------------------------------------------------------------ events

  function bindEvents() {
    els.brandHome.addEventListener('click', function () {
      if (state.screen === 'mission') goSelect();
      else window.scrollTo(0, 0);
    });

    els.howtoBtn.addEventListener('click', openHowTo);
    els.resetBtn.addEventListener('click', openReset);
    els.runBtn.addEventListener('click', runSimulation);
    els.hardToggle.addEventListener('click', toggleHardMode);
    els.simSkip.addEventListener('click', finishSimulation);
    els.hintBtn.addEventListener('click', openHints);
    els.predictClear.addEventListener('click', function () {
      if (state.sim || state.prediction === null) return;
      state.prediction = null;
      renderPredict(state.preview || evaluateBuild());
      els.checklistLive.textContent = '';
      window.setTimeout(function () {
        els.checklistLive.textContent = 'Prediction cleared.';
      }, 20);
      var firstRow = els.predictRows.querySelector('.predict-row');
      if (firstRow) firstRow.focus();
    });

    els.briefMore.addEventListener('click', function () {
      state.briefExpanded = !state.briefExpanded;
      els.briefNarrative.classList.toggle('is-clamped', !state.briefExpanded);
      els.briefMore.textContent = state.briefExpanded ? 'Show less' : 'Read full brief';
      els.briefMore.setAttribute('aria-expanded', String(state.briefExpanded));
    });

    els.checklistToggle.addEventListener('click', function () {
      if (!mobileMq.matches) return;
      state.checklistCollapsed = !state.checklistCollapsed;
      els.checklistBlock.classList.toggle('is-collapsed', state.checklistCollapsed);
      els.checklistToggle.setAttribute('aria-expanded', String(!state.checklistCollapsed));
    });

    LANES.forEach(function (lane) {
      var group = els.libGroups[lane];
      var head = group.querySelector('.lib-group-head');
      head.addEventListener('click', function () {
        state.libraryCollapsed[lane] = !state.libraryCollapsed[lane];
        applyLibraryCollapse();
      });

      els.libRowsHosts[lane].addEventListener('keydown', function (event) {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        var buttons = Array.prototype.slice.call(
          this.querySelectorAll('.step-btn:not(:disabled)')
        );
        var position = buttons.indexOf(document.activeElement);
        if (position === -1) return;
        event.preventDefault();
        var next =
          event.key === 'ArrowDown'
            ? (position + 1) % buttons.length
            : (position - 1 + buttons.length) % buttons.length;
        buttons[next].focus();
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' || event.isComposing) return;
      if (state.screen !== 'mission' || state.sim || modalCtx) return;
      var target = event.target;
      if (
        target &&
        target.closest &&
        target.closest('button, a, input, select, textarea, [role="button"]')
      ) {
        return;
      }
      event.preventDefault();
      runSimulation();
    });

    if (mobileMq.addEventListener) {
      mobileMq.addEventListener('change', function (event) {
        if (state.screen !== 'mission') return;
        if (event.matches) {
          state.libraryCollapsed = { edge: false, compute: true, data: true };
        } else {
          state.libraryCollapsed = { edge: false, compute: false, data: false };
        }
        applyLibraryCollapse();
        measureBrief();
      });
    }

    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(measureBrief, 120);
    });
  }

  // ------------------------------------------------------------------ init

  function cacheEls() {
    els = {
      brandHome: $('brand-home'),
      topbarCrumb: $('topbar-crumb'),
      topbarStats: $('topbar-stats'),

      screenSelect: $('screen-select'),
      screenMission: $('screen-mission'),
      selectTitle: $('select-title'),
      selectStars: $('select-stars'),
      selectInsight: $('select-insight'),
      missionGrid: $('mission-grid'),
      mastery: $('mastery'),
      selectNote: $('select-note'),
      howtoBtn: $('howto-btn'),
      resetBtn: $('reset-btn'),

      missionTitle: $('mission-title'),
      briefIndex: $('brief-index'),
      briefPatterns: $('brief-patterns'),
      hardToggle: $('hard-toggle'),
      hardToggleLabel: $('hard-toggle-label'),
      briefNarrative: $('brief-narrative'),
      briefMore: $('brief-more'),
      briefCopy: document.querySelector('.brief-copy'),
      briefScroll: $('brief-scroll'),
      trafficFacts: $('traffic-facts'),
      factNote: $('fact-note'),
      checklistBlock: document.querySelector('.checklist-block'),
      checklistToggle: $('checklist-toggle'),
      checklistBody: $('checklist-body'),
      checklistSummary: $('checklist-summary'),
      checklistLive: $('checklist-live'),
      checklist: $('checklist'),
      hintBtn: $('hint-btn'),
      hintNote: $('hint-note'),

      predictBlock: $('predict-block'),
      predictRows: $('predict-rows'),
      predictClear: $('predict-clear'),

      runBtn: $('run-btn'),
      runHint: $('run-hint'),

      canvasTitle: $('canvas-title'),
      canvasPanel: document.querySelector('.canvas-panel'),
      canvasScroll: $('canvas-scroll'),
      canvasMeta: $('canvas-meta'),
      lanes: {
        edge: $('lane-edge'),
        compute: $('lane-compute'),
        data: $('lane-data')
      },
      laneCounts: {
        edge: $('lane-count-edge'),
        compute: $('lane-count-compute'),
        data: $('lane-count-data')
      },

      simStrip: $('sim-strip'),
      simFill: $('sim-fill'),
      simRps: $('sim-rps'),
      simSkip: $('sim-skip'),

      telemetry: $('telemetry'),
      libBudget: $('lib-budget'),
      libGroups: {
        edge: document.querySelector('.lib-group[data-lane="edge"]'),
        compute: document.querySelector('.lib-group[data-lane="compute"]'),
        data: document.querySelector('.lib-group[data-lane="data"]')
      },
      libRowsHosts: {
        edge: $('lib-edge'),
        compute: $('lib-compute'),
        data: $('lib-data')
      },
      libRows: {},

      resultStatus: $('result-status')
    };
  }

  function init() {
    cacheEls();
    bindEvents();

    els.screenSelect.hidden = false;
    els.screenMission.hidden = true;
    document.body.classList.remove('is-mission');

    renderSelect();
    renderTopbar();

    if (!progress.seen) {
      window.setTimeout(openHowTo, 80);
    }
  }

  init();
})();
