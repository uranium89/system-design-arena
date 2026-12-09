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
    m5: '200 million docs. No stale index.'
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
    ran: {},
    selected: null,
    recentAdd: null,
    pendingRemove: false,
    sim: null,
    result: null,
    preview: null,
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
    var clean = { seen: false, best: {} };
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
    } catch (err) {
      return { seen: false, best: {} };
    }
    return clean;
  }

  function saveProgress() {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ version: 1, seen: progress.seen, best: progress.best })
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

  function currentLevel() {
    return LEVELS[state.mission];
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

      var meta = document.createElement('span');
      meta.className = 'mc-meta';
      meta.textContent =
        fmtNumber(level.baseRps * level.burst) +
        ' RPS peak · ' +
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
      foot.appendChild(starsEl(best ? best.stars : 0, 'mc-stars'));

      card.appendChild(indexEl);
      card.appendChild(title);
      card.appendChild(tagline);
      card.appendChild(meta);
      card.appendChild(foot);

      if (!unlocked) {
        card.setAttribute(
          'aria-label',
          'Mission ' + pad2(level.number) + ', ' + level.title + ', locked. Clear ' +
            LEVELS[index - 1].title + ' to unlock.'
        );
      } else {
        card.setAttribute(
          'aria-label',
          'Mission ' + pad2(level.number) + ', ' + level.title + '. ' +
            (best && best.score > 0 ? 'Best score ' + best.score + ', ' + best.stars + ' of 3 stars.' : 'Ready to play.') +
            ' ' + limbless(meta.textContent) + '.'
        );
        card.addEventListener('click', function () {
          startMission(index);
        });
      }

      grid.appendChild(card);
    });

    els.selectStars.setAttribute('aria-label', totalStars() + ' of ' + MAX_STARS + ' stars');
    clear(els.selectStars);

    var starIcon = document.createElement('span');
    starIcon.className = 'stars';
    starIcon.setAttribute('aria-hidden', 'true');
    starIcon.textContent = '★';
    var starLabel = document.createElement('span');
    starLabel.className = 'select-stars-label';
    starLabel.textContent = totalStars() + ' / ' + MAX_STARS + ' STARS';
    els.selectStars.appendChild(starIcon);
    els.selectStars.appendChild(starLabel);

    var cleared = clearedCount();
    els.selectNote.textContent =
      cleared === 0
        ? 'No missions cleared yet.'
        : cleared + ' of ' + LEVELS.length + ' missions cleared · ' +
          totalStars() + ' of ' + MAX_STARS + ' stars';
  }

  function limbless(text) {
    return text.replace(/\s*·\s*/g, ', ');
  }

  // ------------------------------------------------------------------ mission screen

  function startMission(index) {
    if (!isUnlocked(index)) return;

    if (state.screen === 'mission') {
      state.builds[currentLevel().id] = copyBuild(state.build);
    }

    closeModal();

    state.screen = 'mission';
    state.mission = index;
    state.build = copyBuild(state.builds[LEVELS[index].id] || {});
    state.selected = null;
    state.recentAdd = null;
    state.result = null;
    state.preview = null;
    state.sim = null;
    state.pendingRemove = false;
    state.briefExpanded = false;
    state.checklistCollapsed = false;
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

    state.builds[LEVELS[index].id] = copyBuild(state.build);

    renderMission();
    renderTopbar();

    els.missionTitle.setAttribute('tabindex', '-1');
    els.missionTitle.focus({ preventScroll: true });

    window.scrollTo(0, 0);
    if (els.briefScroll) els.briefScroll.scrollTop = 0;
    if (els.canvasScroll) els.canvasScroll.scrollTop = 0;
  }

  function goSelect() {
    if (state.screen === 'mission') {
      state.builds[currentLevel().id] = copyBuild(state.build);
    }
    closeModal();
    state.screen = 'select';
    state.sim = null;
    state.result = null;
    state.selected = null;
    state.pendingRemove = false;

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

    els.briefIndex.textContent = 'MISSION ' + pad2(level.number);
    els.missionTitle.textContent = level.title;
    els.briefNarrative.textContent = level.narrative;
    els.briefNarrative.classList.add('is-clamped');
    els.briefCopy.classList.remove('has-overflow');
    els.briefMore.textContent = 'Read full brief';
    els.briefMore.setAttribute('aria-expanded', 'false');
    els.briefMore.hidden = false;

    var noteBits = [];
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
        remove.setAttribute('aria-label', 'Remove one ' + def.name);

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

    state.ran[level.id] = true;
    state.result = result;

    var previous = progress.best[level.id] || { score: 0, stars: 0, passed: false };
    progress.best[level.id] = {
      score: Math.max(previous.score, result.score),
      stars: Math.max(previous.stars, result.stars),
      passed: previous.passed || result.passed
    };
    saveProgress();

    renderChecklist(result);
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
    scoreStars.setAttribute('aria-label', result.stars + ' of 3 stars');
    scoreStars.textContent = starGlyphs(result.stars);

    var breakdown = document.createElement('span');
    breakdown.className = 'score-breakdown';
    breakdown.textContent =
      Math.round(result.requirementScore) + '/80 CHECKS · ' + result.efficiencyScore + '/20 SPEND';

    scoreSide.appendChild(scoreStars);
    scoreSide.appendChild(breakdown);

    scoreRow.appendChild(scoreLabel);
    scoreRow.appendChild(scoreValue);
    scoreRow.appendChild(scoreDenom);
    scoreRow.appendChild(scoreSide);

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
    retry.addEventListener('click', function () {
      closeModal();
      updateRunButton();
      els.runBtn.focus();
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
    actions.appendChild(next);
    actions.appendChild(back);

    panel.appendChild(verdict);
    panel.appendChild(sub);
    panel.appendChild(scoreRow);
    panel.appendChild(checksSection);
    panel.appendChild(lessonSection);
    panel.appendChild(actions);

    layer.appendChild(scrim);
    layer.appendChild(panel);

    openModal(layer, { closable: false, focus: verdict });
    animateScore(scoreValue, result.score);
  }

  function animateScore(node, target) {
    if (reduceMotion.matches) {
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
      'Run it. The debrief names what broke and why.'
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
      progress = { seen: false, best: {} };
      state.builds = {};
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
    els.simSkip.addEventListener('click', finishSimulation);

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
      missionGrid: $('mission-grid'),
      selectNote: $('select-note'),
      howtoBtn: $('howto-btn'),
      resetBtn: $('reset-btn'),

      missionTitle: $('mission-title'),
      briefIndex: $('brief-index'),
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

      runBtn: $('run-btn'),
      runHint: $('run-hint'),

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
