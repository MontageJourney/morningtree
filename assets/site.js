/* ==========================================================================
   morningtree.cn — interactions (no dependencies)
   - header state + scroll spy
   - scroll reveals, gentle number count
   - accessible project detail sheet with deep links / history
   - filterable honors archive
   - gallery lightbox
   - mobile navigation, copy-to-clipboard
   ========================================================================== */
(function () {
  'use strict';

  var data = window.MORNINGTREE || {};
  var projects = data.projects || [];
  var projectIndex = data.projectIndex || [];
  var honors = data.honors || [];
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var supportsDialog = typeof HTMLDialogElement !== 'undefined';

  /* ---------------------------------------------------------------- utils */
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  // History API can be restricted on file:// previews; never let URL bookkeeping
  // break the actual dialog interactions.
  function safePushState(state, url) {
    try { history.pushState(state, '', url); } catch (err) { /* file:// fallback */ }
  }

  function safeReplaceState(state, url) {
    try { history.replaceState(state, '', url); } catch (err) { /* file:// fallback */ }
  }

  function isTextEntry(el) {
    if (!el) return false;
    var tag = (el.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
  }

  function syncModalState() {
    var anyOpen = !!document.querySelector('dialog[open]');
    document.documentElement.classList.toggle('modal-open', anyOpen);
  }

  /* ------------------------------------------------------- header + spy */
  var header = $('#siteHeader');
  var navLinks = $$('.nav__links a[data-nav]');
  var sections = navLinks.map(function (a) { return $(a.getAttribute('href')); }).filter(Boolean);
  var scrollTicking = false;

  function updateScrollState() {
    var y = window.scrollY || window.pageYOffset || 0;
    if (header) header.classList.toggle('is-scrolled', y > 10);
    var current = '';
    var line = y + (header ? header.offsetHeight : 64) + 130;
    sections.forEach(function (section) {
      if (section.offsetTop <= line) current = section.id;
    });
    var doc = document.documentElement;
    if (window.innerHeight + y >= doc.scrollHeight - 4) current = 'contact';
    navLinks.forEach(function (a) {
      var active = a.getAttribute('data-nav') === current;
      a.classList.toggle('is-active', active);
      if (active) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    scrollTicking = false;
  }

  function onScroll() {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(updateScrollState);
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  updateScrollState();

  /* ------------------------------------------------------------ reveal */
  var revealEls = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    var revealObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    revealEls.forEach(function (el) { revealObserver.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ------------------------------------------------- number count-up */
  var counters = $$('[data-count]');
  if (counters.length && !reduceMotion.matches && 'IntersectionObserver' in window) {
    counters.forEach(function (el) { el.textContent = '0'; });
    var countObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        animateCount(entry.target);
      });
    }, { threshold: 0.45 });
    counters.forEach(function (el) { countObserver.observe(el); });
  }

  function animateCount(el) {
    var target = parseInt(el.getAttribute('data-count'), 10) || 0;
    var duration = 1100;
    var startedAt = null;
    function tick(now) {
      if (startedAt === null) startedAt = now;
      var t = Math.min(1, (now - startedAt) / duration);
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(target * eased));
      if (t < 1) window.requestAnimationFrame(tick);
      else el.textContent = String(target);
    }
    window.requestAnimationFrame(tick);
  }

  /* ----------------------------------------------------- mobile navigation */
  var mobileNav = $('#mobileNav');
  var menuToggle = $('#menuToggle');
  var menuClose = $('#menuClose');
  var mobileNavReturnFocus = true;

  function closeMobileNav(restoreFocus) {
    if (!mobileNav || !mobileNav.open) return;
    mobileNavReturnFocus = restoreFocus !== false;
    mobileNav.close();
    if (restoreFocus !== false && menuToggle) {
      menuToggle.setAttribute('aria-expanded', 'false');
    }
  }

  if (mobileNav && menuToggle) {
    menuToggle.setAttribute('aria-expanded', 'false');

    menuToggle.addEventListener('click', function () {
      if (mobileNav.open) { closeMobileNav(); return; }
      mobileNavReturnFocus = true;
      mobileNav.showModal();
      menuToggle.setAttribute('aria-expanded', 'true');
      syncModalState();
    });

    if (menuClose) menuClose.addEventListener('click', function () { closeMobileNav(); });

    mobileNav.addEventListener('click', function (e) {
      if (e.target === mobileNav) closeMobileNav();
    });

    mobileNav.addEventListener('close', function () {
      menuToggle.setAttribute('aria-expanded', 'false');
      syncModalState();
      if (mobileNavReturnFocus && menuToggle) {
        menuToggle.focus({ preventScroll: true });
      }
      mobileNavReturnFocus = true;
    });

    $$('a[data-mobile-link]', mobileNav).forEach(function (link) {
      link.addEventListener('click', function (e) {
        var href = link.getAttribute('href') || '';
        if (href.charAt(0) !== '#') { closeMobileNav(false); return; }
        e.preventDefault();
        closeMobileNav(false);
        var target = $(href);
        var behavior = reduceMotion.matches ? 'auto' : 'smooth';
        window.requestAnimationFrame(function () {
          if (href === '#main' || !target) {
            window.scrollTo({ top: 0, behavior: behavior });
          } else {
            var top = target.getBoundingClientRect().top + (window.scrollY || window.pageYOffset) -
              (header ? header.offsetHeight : 60) - 18;
            window.scrollTo({ top: Math.max(0, top), behavior: behavior });
          }
          safePushState(null, href);
        });
      });
    });
  }

  /* ------------------------------------------------------- project sheet */
  var projectDialog = $('#projectDialog');
  var projectScroll = $('#projectDialogScroll');
  var projectClose = $('#projectClose');
  var projectById = {};
  projects.forEach(function (p) { projectById[p.id] = p; });

  function renderProjectIndex() {
    var host = $('#projectIndex');
    if (!host || !projectIndex.length) return;
    host.innerHTML = projectIndex.map(function (group) {
      var items = (group.items || []).map(function (item) {
        return '<li>' +
          '<span class="index-item__name">' + escapeHtml(item.name) + '</span>' +
          '<span class="index-item__work">' + escapeHtml(item.work) + '</span>' +
        '</li>';
      }).join('');
      return '<section class="index-group">' +
        '<div class="index-group__head"><h3>' + escapeHtml(group.group) + '</h3><span>' + escapeHtml(group.label) + '</span></div>' +
        '<ul class="index-group__list">' + items + '</ul>' +
      '</section>';
    }).join('');
  }

  renderProjectIndex();

  var activeProjectId = null;
  var activeProjectTrigger = null;
  var projectReturnHash = '';
  var projectEntryIsPushed = false;
  var pendingProjectFocus = null;

  function projectMarkup(project, index, total) {
    var n = pad2(index + 1);
    var count = pad2(total);
    var prev = projects[(index - 1 + total) % total];
    var next = projects[(index + 1) % total];

    var workHtml = (project.work || []).map(function (line, i) {
      return '<li><span class="num">' + pad2(i + 1) + '</span><span>' + escapeHtml(line) + '</span></li>';
    }).join('');

    var outputsHtml = (project.outputs || []).map(function (item) {
      return '<span class="chip chip--output">' + escapeHtml(item) + '</span>';
    }).join('');

    var keywordsHtml = (project.keywords || []).map(function (item) {
      return '<span class="chip">' + escapeHtml(item) + '</span>';
    }).join('');

    return (
      '<div class="project-sheet__hero">' +
        '<img src="' + project.image + '-1600.webp" width="1600" height="1000" alt="" decoding="async">' +
        '<div class="project-sheet__hero-meta">' +
          '<span class="project-sheet__pill">' + escapeHtml(project.category) + '</span>' +
          '<span class="project-sheet__counter">Case ' + n + ' / ' + count + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="project-sheet__content">' +
        '<p class="project-sheet__eyebrow">' + escapeHtml(project.place) + ' · ' + escapeHtml(project.period) + '</p>' +
        '<h2 class="project-sheet__title" id="projectDialogTitle">' + escapeHtml(project.title) + '</h2>' +
        '<p class="project-sheet__subtitle">' + escapeHtml(project.subtitle) + '</p>' +
        '<dl class="project-sheet__facts">' +
          '<div class="project-fact"><dt>项目类型</dt><dd>' + escapeHtml(project.category) + '</dd></div>' +
          '<div class="project-fact"><dt>我的角色</dt><dd>' + escapeHtml(project.role) + '</dd></div>' +
          '<div class="project-fact"><dt>时间</dt><dd>' + escapeHtml(project.period) + '</dd></div>' +
        '</dl>' +
        '<section class="project-sheet__section">' +
          '<h3>项目概况</h3>' +
          '<p>' + escapeHtml(project.overview) + '</p>' +
        '</section>' +
        '<section class="project-sheet__section">' +
          '<h3>我做了什么</h3>' +
          '<ol class="project-work-list">' + workHtml + '</ol>' +
        '</section>' +
        '<section class="project-sheet__section">' +
          '<h3>交付与关键词</h3>' +
          '<div class="chips" role="group" aria-label="交付物与关键词">' + outputsHtml + keywordsHtml + '</div>' +
        '</section>' +
        '<footer class="project-sheet__footer">' +
          '<div class="sheet-nav">' +
            '<button class="sheet-nav__btn" type="button" data-project-nav="-1" aria-label="上一个项目：' + escapeHtml(prev.title) + '">' +
              '<svg class="icon" aria-hidden="true"><use href="#i-chevron-left"></use></svg>上一个' +
            '</button>' +
            '<button class="sheet-nav__btn sheet-nav__btn--next" type="button" data-project-nav="1" aria-label="下一个项目：' + escapeHtml(next.title) + '">' +
              '下一个<svg class="icon" aria-hidden="true"><use href="#i-chevron-right"></use></svg>' +
            '</button>' +
          '</div>' +
          '<span class="project-sheet__count">' + n + ' / ' + count + ' · ← → 切换</span>' +
        '</footer>' +
      '</div>'
    );
  }

  function renderProject(project, index) {
    var total = projects.length;
    projectScroll.innerHTML = projectMarkup(project, index, total);
    activeProjectId = project.id;
    projectScroll.scrollTop = 0;

    $$('[data-project-nav]', projectScroll).forEach(function (btn) {
      btn.addEventListener('click', function () {
        navigateProject(parseInt(btn.getAttribute('data-project-nav'), 10));
      });
    });
  }

  function restoreProjectFocus(trigger) {
    if (!trigger || !document.contains(trigger)) return;
    var rect = trigger.getBoundingClientRect();
    var viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    if (rect.bottom <= 0 || rect.top >= viewportHeight) {
      // Deep links (or a history jump to a section top) can leave the trigger
      // card off-screen; bring it into view before restoring keyboard focus.
      trigger.scrollIntoView({ block: 'center', behavior: 'auto' });
    }
    trigger.focus({ preventScroll: true });
  }

  function keepProjectTriggerVisible(trigger) {
    if (!trigger || !document.contains(trigger)) return;
    var active = document.activeElement;
    // Never steal focus if the user has already moved on to another control.
    if (active !== trigger && active !== document.body) return;
    var rect = trigger.getBoundingClientRect();
    var viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    if (rect.bottom <= 0 || rect.top >= viewportHeight) {
      trigger.scrollIntoView({ block: 'center', behavior: 'auto' });
    }
    if (active !== trigger) trigger.focus({ preventScroll: true });
  }

  function flushPendingProjectFocus() {
    if (!pendingProjectFocus) return;
    var trigger = pendingProjectFocus;
    pendingProjectFocus = null;
    // Let the browser finish its own fragment scroll/focus handling first.
    window.setTimeout(function () { restoreProjectFocus(trigger); }, 40);
    // A history.back() to #work may move the page after the first focus call;
    // re-check once the fragment scroll has settled and keep the card visible.
    window.setTimeout(function () { keepProjectTriggerVisible(trigger); }, 340);
  }

  window.addEventListener('popstate', flushPendingProjectFocus);
  window.addEventListener('hashchange', flushPendingProjectFocus);

  function showProject(id, options) {
    options = options || {};
    if (!projectDialog || !projectById[id]) return;
    pendingProjectFocus = null;
    var index = projects.indexOf(projectById[id]);
    var wasOpen = projectDialog.open;

    if (!wasOpen) {
      activeProjectTrigger = options.trigger || $('.project-card[data-project="' + id + '"]') || null;
      projectReturnHash = (location.hash && location.hash.indexOf('#project-') !== 0) ? location.hash : '';
      // Card clicks push a disposable history entry. Reopening such an entry via
      // Forward is still card-origin; a deep link (even after arrow navigation)
      // carries fromCard:false and must close in place.
      projectEntryIsPushed = options.history === 'push'
        ? true
        : !!(history.state && history.state.fromCard);
    }

    renderProject(projectById[id], index);

    if (!wasOpen) {
      projectDialog.showModal();
      syncModalState();
    }
    projectScroll.scrollTop = 0;

    if (options.history === 'push') {
      safePushState({ project: id, fromCard: true }, '#project-' + id);
    } else if (options.history === 'replace') {
      safeReplaceState({ project: id, fromCard: projectEntryIsPushed }, '#project-' + id);
    }
  }

  function navigateProject(direction) {
    if (!projectDialog || !projectDialog.open || !activeProjectId) return;
    var current = projects.indexOf(projectById[activeProjectId]);
    if (current < 0) return;
    var next = (current + direction + projects.length) % projects.length;
    showProject(projects[next].id, { history: 'replace' });
    var btn = $('[data-project-nav="' + direction + '"]', projectScroll);
    if (btn) btn.focus({ preventScroll: true });
  }

  function closeProject() {
    if (projectDialog && projectDialog.open) projectDialog.close();
  }

  if (projectDialog) {
    $$('.project-card[data-project]').forEach(function (card) {
      card.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        showProject(card.getAttribute('data-project'), { history: 'push', trigger: card });
      });
    });

    if (projectClose) projectClose.addEventListener('click', closeProject);

    projectDialog.addEventListener('click', function (e) {
      if (e.target === projectDialog) closeProject();
    });

    projectDialog.addEventListener('close', function () {
      var trigger = activeProjectTrigger;
      var hash = location.hash;
      var needsHistoryBack = false;

      if (hash.indexOf('#project-') === 0) {
        if (projectEntryIsPushed && history.state && history.state.project) {
          // The modal was opened from an in-page card: drop the pushed history
          // entry so Back behaves like a normal "leave this view" action.
          needsHistoryBack = true;
          pendingProjectFocus = trigger;
          history.back();
          // Safety net in case the browser does not emit popstate/hashchange.
          window.setTimeout(flushPendingProjectFocus, 160);
        } else {
          // Deep link / initial load: clear the hash in place and stay on this
          // page, even after switching projects with the arrow keys.
          safeReplaceState(null, projectReturnHash || (location.pathname + location.search));
        }
      }

      projectReturnHash = '';
      projectEntryIsPushed = false;
      activeProjectId = null;
      syncModalState();

      // A history.back() to a section hash can make the browser move focus to
      // <body> while restoring the fragment. In that case focus restoration is
      // deferred to popstate/hashchange (see flushPendingProjectFocus).
      if (!needsHistoryBack) restoreProjectFocus(trigger);
      activeProjectTrigger = null;
    });

    document.addEventListener('keydown', function (e) {
      if (!projectDialog.open) return;
      if (isTextEntry(e.target) || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); navigateProject(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); navigateProject(1); }
    });

    function syncProjectFromHash() {
      var match = /^#project-([a-z0-9-]+)$/.exec(location.hash || '');
      if (match && projectById[match[1]]) {
        if (!projectDialog.open) {
          var trigger = $('.project-card[data-project="' + match[1] + '"]');
          showProject(match[1], { trigger: trigger });
        } else if (activeProjectId !== match[1]) {
          projectEntryIsPushed = !!(history.state && history.state.fromCard);
          showProject(match[1], { history: 'replace' });
        }
        return;
      }
      if (projectDialog.open) projectDialog.close();
    }

    window.addEventListener('hashchange', syncProjectFromHash);
    if (/^#project-/.test(location.hash || '')) syncProjectFromHash();
  }

  /* --------------------------------------------------------------- honors */
  var honorsDialog = $('#honorsDialog');
  var honorsScroll = honorsDialog ? $('.sheet__scroll', honorsDialog) : null;
  var honorList = $('#honorList');
  var honorEmpty = $('#honorEmpty');
  var honorCount = $('#honorCount');
  var honorSearch = $('#honorSearch');
  var honorLevel = $('#honorLevel');
  var honorCategoryFilters = $('#honorCategoryFilters');
  var honorTotal = $('#honorTotal');
  var openHonorsBtn = $('#openHonors');
  var honorResetInline = $('#honorResetInline');
  var lastHonorsTrigger = null;
  var honorState = { category: '全部', level: 'all', query: '' };
  var categoryOrder = ['全部', '学科竞赛', '荣誉与奖学金', '证书'];

  function normalizeText(value) {
    return String(value == null ? '' : value).toLowerCase().replace(/\s+/g, '');
  }

  function honorLevelClass(level) {
    if (level === '国家级') return 'national';
    if (level === '省级') return 'province';
    return 'school';
  }

  function buildHonorChips() {
    if (!honorCategoryFilters) return;
    honorCategoryFilters.innerHTML = '';
    categoryOrder.forEach(function (category) {
      var count = category === '全部'
        ? honors.length
        : honors.filter(function (h) { return h.category === category; }).length;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-chip' + (honorState.category === category ? ' is-active' : '');
      btn.setAttribute('data-category', category);
      btn.setAttribute('aria-pressed', honorState.category === category ? 'true' : 'false');
      btn.innerHTML = escapeHtml(category) + ' <span class="filter-chip__count">' + count + '</span>';
      honorCategoryFilters.appendChild(btn);
    });
  }

  function filteredHonors() {
    var q = normalizeText(honorState.query);
    return honors.filter(function (h) {
      if (honorState.category !== '全部' && h.category !== honorState.category) return false;
      if (honorState.level !== 'all' && h.level !== honorState.level) return false;
      if (!q) return true;
      var haystack = normalizeText([h.title, h.full, h.context || '', h.category, h.level, h.year].join(' '));
      return haystack.indexOf(q) !== -1;
    });
  }

  function renderHonors() {
    if (!honorList) return;
    var rows = filteredHonors();
    var html = rows.map(function (h) {
      var full = h.full && normalizeText(h.full) !== normalizeText(h.title)
        ? '<p class="honor-item__full">' + escapeHtml(h.full) + '</p>'
        : '';
      var context = h.context ? '<p class="honor-item__context">' + escapeHtml(h.context) + '</p>' : '';
      return '<li class="honor-item">' +
        '<span class="honor-item__date">' + escapeHtml(h.year) + '</span>' +
        '<div class="honor-item__body">' +
          '<div class="honor-item__head">' +
            '<span class="honor-badge honor-badge--cat">' + escapeHtml(h.category) + '</span>' +
            '<span class="honor-badge honor-badge--' + honorLevelClass(h.level) + '">' + escapeHtml(h.level) + '</span>' +
          '</div>' +
          '<h3>' + escapeHtml(h.title) + '</h3>' +
          full + context +
        '</div>' +
      '</li>';
    }).join('');

    honorList.innerHTML = html;
    var empty = rows.length === 0;
    honorList.hidden = empty;
    if (honorEmpty) honorEmpty.hidden = !empty;
    if (honorCount) {
      honorCount.textContent = rows.length === honors.length
        ? '共 ' + honors.length + ' 条记录'
        : '显示 ' + rows.length + ' 条 · 共 ' + honors.length + ' 条';
    }

    $$('.filter-chip', honorCategoryFilters).forEach(function (btn) {
      var active = btn.getAttribute('data-category') === honorState.category;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function setHonorState(next) {
    honorState.category = next.category || '全部';
    honorState.level = next.level || 'all';
    honorState.query = next.query || '';
    if (honorSearch) honorSearch.value = honorState.query;
    if (honorLevel) honorLevel.value = honorState.level;
    buildHonorChips();
    renderHonors();
  }

  function openHonors(options) {
    if (!honorsDialog) return;
    options = options || {};
    lastHonorsTrigger = options.trigger || document.activeElement;
    if (!lastHonorsTrigger || lastHonorsTrigger === document.body) lastHonorsTrigger = openHonorsBtn;
    setHonorState({
      category: options.category || '全部',
      level: options.level || 'all',
      query: options.query || ''
    });
    if (!honorsDialog.open) honorsDialog.showModal();
    syncModalState();
    if (honorsScroll) honorsScroll.scrollTop = 0;
    if (honorSearch && !options.query && window.matchMedia('(min-width: 801px)').matches) {
      honorSearch.focus({ preventScroll: true });
    } else {
      var closeBtn = $('.sheet__close', honorsDialog);
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }
  }

  if (honorsDialog) {
    if (honorTotal) honorTotal.textContent = String(honors.length);
    buildHonorChips();
    renderHonors();

    if (openHonorsBtn) {
      openHonorsBtn.addEventListener('click', function () { openHonors({ trigger: openHonorsBtn }); });
    }

    $$('.honor-card[data-honor-query]').forEach(function (card) {
      card.addEventListener('click', function () {
        openHonors({ query: card.getAttribute('data-honor-query') || '', trigger: card });
      });
    });

    if (honorCategoryFilters) {
      honorCategoryFilters.addEventListener('click', function (e) {
        var btn = e.target.closest('.filter-chip');
        if (!btn) return;
        var category = btn.getAttribute('data-category');
        if (category && category !== honorState.category) {
          honorState.category = category;
          renderHonors();
          buildHonorChips();
          var selected = $('.filter-chip.is-active', honorCategoryFilters);
          if (selected) selected.focus({ preventScroll: true });
        }
      });
    }

    if (honorLevel) {
      honorLevel.addEventListener('change', function () {
        honorState.level = honorLevel.value;
        renderHonors();
      });
    }

    if (honorSearch) {
      honorSearch.addEventListener('input', function () {
        honorState.query = honorSearch.value;
        renderHonors();
      });
    }

    if (honorResetInline) {
      honorResetInline.addEventListener('click', function () {
        setHonorState({});
        if (honorSearch) honorSearch.focus({ preventScroll: true });
      });
    }

    var honorsClose = $('.sheet__close', honorsDialog);
    if (honorsClose) honorsClose.addEventListener('click', function () { honorsDialog.close(); });

    honorsDialog.addEventListener('click', function (e) {
      if (e.target === honorsDialog) honorsDialog.close();
    });

    honorsDialog.addEventListener('close', function () {
      syncModalState();
      if (lastHonorsTrigger && document.contains(lastHonorsTrigger)) {
        lastHonorsTrigger.focus({ preventScroll: true });
      }
      lastHonorsTrigger = null;
    });
  }

  /* ------------------------------------------------------------ lightbox */
  var shots = $$('.shot[data-lightbox]');
  var lightbox = $('#lightboxDialog');
  var lightboxImage = $('#lightboxImage');
  var lightboxCaption = $('#lightboxCaption');
  var lightboxCounter = $('#lightboxCounter');
  var lightboxPrev = $('#lightboxPrev');
  var lightboxNext = $('#lightboxNext');
  var lightboxIndex = 0;
  var lightboxTrigger = null;

  function lightboxData() {
    return shots.map(function (btn, i) {
      var img = $('img', btn);
      var base = 'assets/images/scene-0' + (i + 1) + '-1400.webp';
      return {
        src: base,
        alt: img ? img.getAttribute('alt') || '' : '',
        caption: btn.getAttribute('data-caption') || ''
      };
    });
  }

  function updateLightbox() {
    var items = lightboxData();
    if (!items.length) return;
    lightboxIndex = (lightboxIndex + items.length) % items.length;
    var item = items[lightboxIndex];
    if (lightboxImage) {
      lightboxImage.src = item.src;
      lightboxImage.alt = item.alt;
    }
    if (lightboxCaption) lightboxCaption.textContent = item.caption;
    if (lightboxCounter) lightboxCounter.textContent = pad2(lightboxIndex + 1) + ' / ' + pad2(items.length);
  }

  function openLightbox(index, trigger) {
    if (!lightbox) return;
    lightboxIndex = index;
    lightboxTrigger = trigger || null;
    updateLightbox();
    if (!lightbox.open) lightbox.showModal();
    syncModalState();
  }

  function stepLightbox(direction) {
    lightboxIndex += direction;
    updateLightbox();
  }

  if (lightbox) {
    shots.forEach(function (btn, i) {
      btn.addEventListener('click', function () { openLightbox(i, btn); });
    });

    var closeLightboxBtn = $('.lightbox__close', lightbox);
    if (closeLightboxBtn) {
      closeLightboxBtn.addEventListener('click', function () { lightbox.close(); });
    }
    if (lightboxPrev) lightboxPrev.addEventListener('click', function () { stepLightbox(-1); });
    if (lightboxNext) lightboxNext.addEventListener('click', function () { stepLightbox(1); });

    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) lightbox.close();
    });

    lightbox.addEventListener('close', function () {
      syncModalState();
      if (lightboxTrigger && document.contains(lightboxTrigger)) {
        lightboxTrigger.focus({ preventScroll: true });
      }
      lightboxTrigger = null;
    });

    document.addEventListener('keydown', function (e) {
      if (!lightbox.open) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepLightbox(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepLightbox(1); }
    });
  }

  /* --------------------------------------------------------- generic close */
  $$('[data-dialog-close]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-dialog-close');
      var dialog = id ? document.getElementById(id) : null;
      if (dialog && dialog.open) dialog.close();
    });
  });

  /* ----------------------------------------------------------- copy + toast */
  var toast = $('#toast');
  var toastTimer = null;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toast.classList.remove('is-visible'); }, 1900);
  }

  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    var selection = document.getSelection();
    var previous = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    document.body.removeChild(ta);
    if (previous && selection) {
      selection.removeAllRanges();
      selection.addRange(previous);
    }
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () {
        return legacyCopy(text);
      });
    }
    return Promise.resolve(legacyCopy(text));
  }

  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var text = btn.getAttribute('data-copy') || '';
      if (!text) return;
      copyText(text).then(function (ok) {
        if (!ok) {
          showToast('复制失败，请手动选择文本');
          return;
        }
        var use = $('use', btn);
        if (use) use.setAttribute('href', '#i-check');
        btn.classList.add('is-copied');
        var label = text.indexOf('@') !== -1 ? '邮箱已复制'
          : text.indexOf('Symphony') !== -1 ? '微信号已复制' : '电话号码已复制';
        showToast(label);
        window.setTimeout(function () {
          btn.classList.remove('is-copied');
          if (use) use.setAttribute('href', '#i-copy');
        }, 1900);
      });
    });
  });

  /* --------------------------------------------------- print-friendly year */
  // The visible copyright year is intentionally kept in sync with the content.
  // (No dynamic mutations are needed for the current build.)

  // Tell the inline head fallback that enhancements are ready.
  window.__mtReady = true;
  syncModalState();

  // If a dialog is opened via history navigation and no history entry exists,
  // keep the page from being left scroll-locked after an unusual browser back.
  window.addEventListener('pageshow', function () {
    syncModalState();
    if (projectDialog && projectDialog.open && !/^#project-/.test(location.hash || '')) {
      projectDialog.close();
    }
  });
})();
