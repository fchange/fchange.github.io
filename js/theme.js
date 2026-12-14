(function () {
  var toastEl = null;
  var toastTimer = null;
  var toastHovered = false;

  function clearToastTimer() {
    if (toastTimer !== null) {
      window.clearTimeout(toastTimer);
      toastTimer = null;
    }
  }

  function scheduleToastHide() {
    clearToastTimer();
    if (toastHovered || document.hidden || !toastEl) return;
    toastTimer = window.setTimeout(function () {
      if (toastEl) toastEl.setAttribute('data-open', 'false');
      toastTimer = null;
    }, 2200);
  }

  function showToast(message) {
    if (!toastEl) {
      var region = document.createElement('div');
      region.className = 'wenyan-toast-region';
      region.setAttribute('aria-live', 'polite');
      region.setAttribute('aria-atomic', 'true');

      toastEl = document.createElement('div');
      toastEl.className = 'wenyan-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('data-open', 'false');

      toastEl.addEventListener('mouseenter', function () {
        toastHovered = true;
        clearToastTimer();
      });
      toastEl.addEventListener('mouseleave', function () {
        toastHovered = false;
        if (toastEl && toastEl.getAttribute('data-open') === 'true') {
          scheduleToastHide();
        }
      });
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) clearToastTimer();
        else if (toastEl && toastEl.getAttribute('data-open') === 'true') scheduleToastHide();
      });

      region.appendChild(toastEl);
      document.body.appendChild(region);
    }

    toastEl.textContent = message;
    window.requestAnimationFrame(function () {
      if (toastEl) toastEl.setAttribute('data-open', 'true');
      scheduleToastHide();
    });
  }

  function detectLanguage(figure) {
    var classes = Array.prototype.slice.call(figure.classList || []);
    for (var i = 0; i < classes.length; i += 1) {
      if (classes[i] !== 'highlight') return classes[i];
    }
    return 'text';
  }

  function formatLanguage(language) {
    var normalized = (language || 'text').replace(/^language-/, '');
    var aliases = {
      js: 'JavaScript',
      ts: 'TypeScript',
      jsx: 'JSX',
      tsx: 'TSX',
      sh: 'Shell',
      bash: 'Bash',
      zsh: 'Zsh',
      yml: 'YAML',
      md: 'Markdown',
      golang: 'Go',
      plaintext: 'Text'
    };

    if (aliases[normalized]) return aliases[normalized];
    if (normalized.length <= 3) return normalized.toUpperCase();
    return normalized.charAt(0).toUpperCase() + normalized.slice(1);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () {
        return legacyCopyText(text);
      });
    }
    return legacyCopyText(text);
  }

  function legacyCopyText(text) {
    return new Promise(function (resolve, reject) {
      var textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();

      try {
        var ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (ok) resolve();
        else reject(new Error('copy failed'));
      } catch (error) {
        document.body.removeChild(textarea);
        reject(error);
      }
    });
  }

  function enhanceCodeBlock(figure) {
    if (!figure || figure.dataset.enhanced === 'true') return;

    var language = detectLanguage(figure);
    if (language === 'mermaid' && document.body.dataset.mermaidCdn) return;
    var codePre = figure.querySelector('.code pre') || figure.querySelector('pre');
    if (!codePre) return;

    var copyTextLabel = document.body.dataset.copyLabel || 'Copy';
    var copiedTextLabel = document.body.dataset.copiedLabel || 'Copied';

    var toolbar = document.createElement('div');
    toolbar.className = 'code-toolbar';

    var label = document.createElement('span');
    label.className = 'code-language';
    label.textContent = formatLanguage(language);

    var button = document.createElement('button');
    button.className = 'code-copy-button';
    button.type = 'button';
    button.setAttribute('aria-label', copyTextLabel);

    var idleSpan = document.createElement('span');
    idleSpan.className = 'code-copy-label';
    idleSpan.setAttribute('data-visible', 'true');
    idleSpan.textContent = copyTextLabel;

    var doneSpan = document.createElement('span');
    doneSpan.className = 'code-copy-label';
    doneSpan.setAttribute('data-visible', 'false');
    doneSpan.textContent = '\u2713 ' + copiedTextLabel;

    button.appendChild(idleSpan);
    button.appendChild(doneSpan);

    var resetTimer = null;
    button.addEventListener('click', function () {
      copyText(codePre.innerText.replace(/\n$/, ''))
        .then(function () {
          button.classList.add('is-copied');
          button.setAttribute('aria-label', copiedTextLabel);
          idleSpan.setAttribute('data-visible', 'false');
          doneSpan.setAttribute('data-visible', 'true');
          if (resetTimer !== null) window.clearTimeout(resetTimer);
          resetTimer = window.setTimeout(function () {
            button.classList.remove('is-copied');
            button.setAttribute('aria-label', copyTextLabel);
            idleSpan.setAttribute('data-visible', 'true');
            doneSpan.setAttribute('data-visible', 'false');
            resetTimer = null;
          }, 1800);
        })
        .catch(function () {
          showToast(document.body.dataset.copyFailedLabel || 'Copy failed');
        });
    });

    toolbar.appendChild(label);
    toolbar.appendChild(button);
    figure.insertBefore(toolbar, figure.firstChild);
    figure.dataset.enhanced = 'true';
    figure.dataset.language = language;
  }

  function initCodeBlocks() {
    var blocks = document.querySelectorAll('figure.highlight');
    for (var i = 0; i < blocks.length; i += 1) {
      enhanceCodeBlock(blocks[i]);
    }
  }

  function initPostTables() {
    var tables = document.querySelectorAll('.post-content table');
    for (var i = 0; i < tables.length; i += 1) {
      var table = tables[i];
      if (table.closest('figure.highlight') || table.closest('.post-table-wrap')) continue;
      var wrapper = document.createElement('div');
      wrapper.className = 'post-table-wrap';
      table.parentNode.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    }
  }

  function initHeadingAnchors() {
    var headings = document.querySelectorAll('.post-content h2[id], .post-content h3[id], .post-content h4[id]');
    for (var i = 0; i < headings.length; i += 1) {
      (function (heading) {
        if (heading.querySelector('.heading-anchor')) return;
        var id = heading.id;
        var anchor = document.createElement('a');
        anchor.className = 'heading-anchor';
        anchor.href = '#' + encodeURIComponent(id);
        anchor.textContent = '#';
        anchor.setAttribute('aria-label', document.body.dataset.copyLabel || 'Copy');
        anchor.addEventListener('click', function (event) {
          event.preventDefault();
          var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          heading.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
          var encodedHash = '#' + encodeURIComponent(id);
          var fullUrl = window.location.href.split('#')[0] + encodedHash;
          try { window.history.replaceState(null, '', encodedHash); } catch (error) {}
          copyText(fullUrl)
            .then(function () { showToast(document.body.dataset.copiedLabel || 'Copied'); })
            .catch(function () {});
        });
        heading.insertBefore(anchor, heading.firstChild);
      })(headings[i]);
    }
  }

  function initMobileMenu() {
    var trigger = document.querySelector('.mobile-menu-button');
    var close = document.querySelector('.mobile-menu-close');
    var menu = document.querySelector('.mobile-navigation');
    var backdrop = document.querySelector('.mobile-menu-backdrop');
    if (!trigger || !close || !menu || !backdrop) return;

    function setOpen(open) {
      trigger.setAttribute('aria-expanded', String(open));
      menu.setAttribute('aria-hidden', String(!open));
      menu.classList.toggle('is-open', open);
      backdrop.hidden = !open;
      document.body.classList.toggle('menu-open', open);
    }

    trigger.addEventListener('click', function () { setOpen(true); });
    close.addEventListener('click', function () { setOpen(false); });
    backdrop.addEventListener('click', function () { setOpen(false); });
    window.addEventListener('resize', function () {
      if (window.matchMedia('(min-width: 48rem)').matches) setOpen(false);
    });
  }

  function decodeHashId(href) {
    var raw = (href || '').replace(/^#/, '');
    try { return decodeURIComponent(raw); } catch (error) { return raw; }
  }

  function initToc() {
    var sidebarLinks = Array.prototype.slice.call(document.querySelectorAll('.post-toc a'));
    var inlineLinks = Array.prototype.slice.call(document.querySelectorAll('.post-toc-inline-list a'));
    var allLinks = sidebarLinks.concat(inlineLinks);
    if (!allLinks.length) return;

    var inlineDetails = document.querySelector('.post-toc-inline');
    var inlineCount = document.querySelector('.post-toc-inline-count');
    if (inlineCount && sidebarLinks.length) {
      inlineCount.textContent = String(sidebarLinks.length);
    }

    var primaryLinks = sidebarLinks.length ? sidebarLinks : inlineLinks;
    var headingIds = [];
    for (var i = 0; i < primaryLinks.length; i += 1) {
      var id = decodeHashId(primaryLinks[i].getAttribute('href'));
      if (id && document.getElementById(id)) headingIds.push(id);
    }
    if (!headingIds.length) return;

    var indicatorEl = document.querySelector('.post-toc-indicator');
    var listWrapEl = document.querySelector('.post-toc-list-wrap');
    var scrollerEl = document.querySelector('.post-toc');
    var hasPositioned = false;
    var activeId = null;
    var lockedTargetId = null;
    var lockTimer = null;
    var rafId = 0;

    var ACTIVATION_OFFSET_PX = 96;
    var BOTTOM_THRESHOLD_PX = 4;
    var SCROLL_IDLE_UNLOCK_MS = 180;
    var SCROLL_INITIAL_UNLOCK_MS = 400;
    var INDICATOR_HEIGHT_PX = 16;

    function clearScrollLock() {
      lockedTargetId = null;
      if (lockTimer !== null) {
        window.clearTimeout(lockTimer);
        lockTimer = null;
      }
    }

    function positionIndicator() {
      if (!indicatorEl || !listWrapEl || !activeId) return;
      var activeLink = null;
      for (var j = 0; j < sidebarLinks.length; j += 1) {
        if (decodeHashId(sidebarLinks[j].getAttribute('href')) === activeId) {
          activeLink = sidebarLinks[j];
          break;
        }
      }
      if (!activeLink) {
        indicatorEl.style.opacity = '0';
        return;
      }

      var wrapRect = listWrapEl.getBoundingClientRect();
      var linkRect = activeLink.getBoundingClientRect();
      if (linkRect.height === 0) return;

      var top = (linkRect.top - wrapRect.top) + Math.max(0, (linkRect.height - INDICATOR_HEIGHT_PX) / 2);
      indicatorEl.style.transform = 'translate3d(0, ' + Math.round(top) + 'px, 0)';
      indicatorEl.style.opacity = '1';

      if (!hasPositioned) {
        hasPositioned = true;
        window.requestAnimationFrame(function () {
          indicatorEl.setAttribute('data-ready', 'true');
        });
      }

      if (scrollerEl && scrollerEl.scrollHeight > scrollerEl.clientHeight) {
        var itemTop = activeLink.offsetTop;
        var itemBottom = itemTop + activeLink.offsetHeight;
        var viewTop = scrollerEl.scrollTop;
        var viewBottom = viewTop + scrollerEl.clientHeight;
        if (itemTop < viewTop + 16 || itemBottom > viewBottom - 16) {
          var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          scrollerEl.scrollTo({
            top: Math.max(0, itemTop - scrollerEl.clientHeight / 3),
            behavior: reduceMotion ? 'auto' : 'smooth'
          });
        }
      }
    }

    function applyActive(nextId) {
      if (!nextId || nextId === activeId) return;
      activeId = nextId;
      for (var k = 0; k < allLinks.length; k += 1) {
        var isMatch = decodeHashId(allLinks[k].getAttribute('href')) === activeId;
        allLinks[k].classList.toggle('is-active', isMatch);
        if (isMatch) {
          allLinks[k].setAttribute('data-active', 'true');
          allLinks[k].setAttribute('aria-current', 'location');
        } else {
          allLinks[k].removeAttribute('data-active');
          allLinks[k].removeAttribute('aria-current');
        }
      }
      positionIndicator();
    }

    function computeActiveId() {
      var atBottom = (window.innerHeight + window.scrollY) >= (document.documentElement.scrollHeight - BOTTOM_THRESHOLD_PX);
      if (atBottom && window.scrollY > 0) {
        return headingIds[headingIds.length - 1];
      }

      var current = headingIds[0];
      for (var m = 0; m < headingIds.length; m += 1) {
        var el = document.getElementById(headingIds[m]);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= ACTIVATION_OFFSET_PX) {
          current = headingIds[m];
        } else {
          break;
        }
      }
      return current;
    }

    function unlockAfterProgrammaticScroll() {
      if (lockedTargetId === null) return;
      var locked = lockedTargetId;
      clearScrollLock();
      var atBottom = (window.innerHeight + window.scrollY) >= (document.documentElement.scrollHeight - BOTTOM_THRESHOLD_PX);
      if (atBottom) applyActive(locked);
      else scheduleSync();
    }

    function syncFromScroll() {
      rafId = 0;
      if (lockedTargetId !== null) {
        if (lockTimer !== null) window.clearTimeout(lockTimer);
        lockTimer = window.setTimeout(unlockAfterProgrammaticScroll, SCROLL_IDLE_UNLOCK_MS);
        return;
      }
      applyActive(computeActiveId());
    }

    function scheduleSync() {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(syncFromScroll);
      }
    }

    function onUserInterrupt() {
      if (lockedTargetId !== null) {
        clearScrollLock();
        scheduleSync();
      }
    }

    for (var n = 0; n < allLinks.length; n += 1) {
      (function (link) {
        link.addEventListener('click', function (event) {
          var id = decodeHashId(link.getAttribute('href'));
          var target = id ? document.getElementById(id) : null;
          if (!target) return;

          event.preventDefault();
          if (inlineDetails && link.closest('.post-toc-inline')) {
            inlineDetails.open = false;
          }

          clearScrollLock();
          lockedTargetId = id;
          applyActive(id);

          var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
          lockTimer = window.setTimeout(clearScrollLock, reduceMotion ? 80 : SCROLL_INITIAL_UNLOCK_MS);
        });
      })(allLinks[n]);
    }

    var initialHash = decodeHashId(window.location.hash);
    if (initialHash && headingIds.indexOf(initialHash) !== -1) {
      applyActive(initialHash);
    } else {
      applyActive(computeActiveId());
    }

    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', function () {
      scheduleSync();
      positionIndicator();
    }, { passive: true });
    window.addEventListener('scrollend', unlockAfterProgrammaticScroll, { passive: true });
    window.addEventListener('wheel', onUserInterrupt, { passive: true });
    window.addEventListener('touchstart', onUserInterrupt, { passive: true });

    if ('ResizeObserver' in window) {
      var bodyObserver = new ResizeObserver(scheduleSync);
      bodyObserver.observe(document.body);
      if (listWrapEl) {
        var tocObserver = new ResizeObserver(positionIndicator);
        tocObserver.observe(listWrapEl);
      }
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(positionIndicator);
    }
  }

  function initMediaLightbox() {
    var postContent = document.querySelector('.post-content');
    if (!postContent) return;

    var backdrop = null;
    var panel = null;
    var titleEl = null;
    var zoomReadout = null;
    var stage = null;
    var canvas = null;
    var closeBtn = null;
    var prevFocus = null;
    var prevOverflow = '';
    var exitTimer = null;
    var scale = 1;
    var offsetX = 0;
    var offsetY = 0;
    var activePointerId = null;
    var dragOrigin = { px: 0, py: 0, ox: 0, oy: 0 };

    function clampScale(val) {
      return Math.min(4, Math.max(0.5, Math.round(val * 100) / 100));
    }

    function applyTransform() {
      if (canvas) {
        canvas.style.transform = 'translate3d(' + offsetX + 'px, ' + offsetY + 'px, 0) scale(' + scale + ')';
      }
      if (zoomReadout) {
        zoomReadout.textContent = Math.round(scale * 100) + '%';
      }
    }

    function resetView() {
      scale = 1;
      offsetX = 0;
      offsetY = 0;
      applyTransform();
    }

    function close() {
      if (!backdrop) return;
      backdrop.setAttribute('data-open', 'false');
      panel.setAttribute('data-open', 'false');
      document.body.style.overflow = prevOverflow;
      if (exitTimer !== null) window.clearTimeout(exitTimer);
      exitTimer = window.setTimeout(function () {
        if (backdrop && backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        backdrop = null;
        if (prevFocus && typeof prevFocus.focus === 'function') {
          prevFocus.focus({ preventScroll: true });
        }
        prevFocus = null;
        exitTimer = null;
      }, 160);
    }

    function open(payload) {
      if (exitTimer !== null) {
        window.clearTimeout(exitTimer);
        exitTimer = null;
      }
      if (backdrop && backdrop.parentNode) {
        backdrop.parentNode.removeChild(backdrop);
      }

      prevFocus = document.activeElement;
      prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      backdrop = document.createElement('div');
      backdrop.className = 'wenyan-lightbox-backdrop';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.setAttribute('data-open', 'false');
      backdrop.addEventListener('click', function (event) {
        if (event.target === backdrop) close();
      });

      panel = document.createElement('div');
      panel.className = 'wenyan-lightbox-panel';
      panel.setAttribute('data-open', 'false');

      var toolbar = document.createElement('div');
      toolbar.className = 'wenyan-lightbox-toolbar';

      titleEl = document.createElement('span');
      titleEl.className = 'wenyan-lightbox-title';
      titleEl.textContent = payload.title || '';

      var actions = document.createElement('div');
      actions.className = 'wenyan-lightbox-actions';

      var zoomOutBtn = document.createElement('button');
      zoomOutBtn.type = 'button';
      zoomOutBtn.className = 'wenyan-lightbox-btn';
      zoomOutBtn.textContent = '\u2212';
      zoomOutBtn.setAttribute('aria-label', 'Zoom out');
      zoomOutBtn.addEventListener('click', function () {
        scale = clampScale(scale - 0.25);
        applyTransform();
      });

      zoomReadout = document.createElement('button');
      zoomReadout.type = 'button';
      zoomReadout.className = 'wenyan-lightbox-btn wenyan-lightbox-zoom';
      zoomReadout.textContent = '100%';
      zoomReadout.addEventListener('click', resetView);

      var zoomInBtn = document.createElement('button');
      zoomInBtn.type = 'button';
      zoomInBtn.className = 'wenyan-lightbox-btn';
      zoomInBtn.textContent = '+';
      zoomInBtn.setAttribute('aria-label', 'Zoom in');
      zoomInBtn.addEventListener('click', function () {
        scale = clampScale(scale + 0.25);
        applyTransform();
      });

      closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'wenyan-lightbox-btn';
      closeBtn.textContent = '\u00d7';
      closeBtn.setAttribute('aria-label', 'Close');
      closeBtn.addEventListener('click', close);

      actions.appendChild(zoomOutBtn);
      actions.appendChild(zoomReadout);
      actions.appendChild(zoomInBtn);
      actions.appendChild(closeBtn);
      toolbar.appendChild(titleEl);
      toolbar.appendChild(actions);

      stage = document.createElement('div');
      stage.className = 'wenyan-lightbox-stage';
      canvas = document.createElement('div');
      canvas.className = 'wenyan-lightbox-canvas';

      if (payload.kind === 'image') {
        var img = document.createElement('img');
        img.className = 'wenyan-lightbox-img';
        img.src = payload.src;
        img.alt = payload.title || '';
        img.draggable = false;
        canvas.appendChild(img);
      } else {
        var wrap = document.createElement('div');
        wrap.className = 'wenyan-lightbox-mermaid';
        wrap.appendChild(payload.svgNode.cloneNode(true));
        canvas.appendChild(wrap);
      }

      stage.addEventListener('wheel', function (event) {
        event.preventDefault();
        scale = clampScale(scale + (event.deltaY < 0 ? 0.18 : -0.18));
        applyTransform();
      }, { passive: false });

      stage.addEventListener('dblclick', resetView);

      stage.addEventListener('pointerdown', function (event) {
        if (event.button !== 0 || activePointerId !== null) return;
        activePointerId = event.pointerId;
        dragOrigin = { px: event.clientX, py: event.clientY, ox: offsetX, oy: offsetY };
        stage.setAttribute('data-dragging', 'true');
        stage.setPointerCapture(event.pointerId);
      });

      stage.addEventListener('pointermove', function (event) {
        if (activePointerId !== event.pointerId) return;
        offsetX = dragOrigin.ox + (event.clientX - dragOrigin.px);
        offsetY = dragOrigin.oy + (event.clientY - dragOrigin.py);
        applyTransform();
      });

      function endDrag(event) {
        if (activePointerId !== event.pointerId) return;
        activePointerId = null;
        stage.removeAttribute('data-dragging');
        if (stage.hasPointerCapture(event.pointerId)) {
          stage.releasePointerCapture(event.pointerId);
        }
      }

      stage.addEventListener('pointerup', endDrag);
      stage.addEventListener('pointercancel', endDrag);

      stage.appendChild(canvas);
      panel.appendChild(toolbar);
      panel.appendChild(stage);
      backdrop.appendChild(panel);
      document.body.appendChild(backdrop);

      resetView();
      window.requestAnimationFrame(function () {
        if (backdrop) backdrop.setAttribute('data-open', 'true');
        if (panel) panel.setAttribute('data-open', 'true');
        if (closeBtn) closeBtn.focus({ preventScroll: true });
      });
    }

    document.addEventListener('keydown', function (event) {
      if (!backdrop) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        scale = clampScale(scale + 0.25);
        applyTransform();
      } else if (event.key === '-') {
        event.preventDefault();
        scale = clampScale(scale - 0.25);
        applyTransform();
      } else if (event.key === '0') {
        event.preventDefault();
        resetView();
      }
    });

    postContent.addEventListener('click', function (event) {
      var img = event.target.closest('img');
      if (img && postContent.contains(img) && !img.closest('a')) {
        open({ kind: 'image', src: img.currentSrc || img.src, title: img.alt || '' });
        return;
      }

      var mermaidEl = event.target.closest('.mermaid');
      if (mermaidEl && postContent.contains(mermaidEl)) {
        var svg = mermaidEl.querySelector('svg');
        if (svg) {
          open({ kind: 'mermaid', svgNode: svg, title: 'Mermaid' });
        }
      }
    });
  }

  var mermaidLoadPromise = null;
  var mermaidRenderSeq = 0;

  function extractHexoCodeText(preEl) {
    if (!preEl) return '';
    var lines = preEl.querySelectorAll('.line');
    if (lines.length) {
      return Array.prototype.map.call(lines, function (line) {
        return line.textContent || '';
      }).join('\n').trim();
    }
    return (preEl.textContent || '').trim();
  }

  function collectMermaidTargets() {
    var postContent = document.querySelector('.post-content') || document.querySelector('.page-content');
    if (!postContent) return [];

    var targets = [];

    var figures = postContent.querySelectorAll('figure.highlight.mermaid');
    for (var i = 0; i < figures.length; i += 1) {
      var figure = figures[i];
      var codePre = figure.querySelector('.code pre') || figure.querySelector('pre');
      var source = extractHexoCodeText(codePre);
      if (source) targets.push({ replaceEl: figure, source: source });
    }

    var codeEls = postContent.querySelectorAll('pre > code.language-mermaid, pre > code.mermaid');
    for (var j = 0; j < codeEls.length; j += 1) {
      var codeEl = codeEls[j];
      if (codeEl.closest('figure.highlight')) continue;
      var preEl = codeEl.parentNode;
      var text = (codeEl.textContent || '').trim();
      if (preEl && text) targets.push({ replaceEl: preEl, source: text });
    }

    var existing = postContent.querySelectorAll('.mermaid');
    for (var k = 0; k < existing.length; k += 1) {
      var el = existing[k];
      if (el.tagName === 'CODE' || el.closest('figure.highlight')) continue;
      var raw = el.dataset.mermaidSource || (el.textContent || '').trim();
      if (!raw) continue;
      if (el.tagName === 'PRE') {
        targets.push({ replaceEl: el, source: raw });
      } else {
        el.dataset.mermaidSource = raw;
        targets.push({ containerEl: el, source: raw });
      }
    }

    return targets;
  }

  function loadMermaidLibrary(cdnUrl) {
    if (window.mermaid && typeof window.mermaid.render === 'function') {
      return Promise.resolve(window.mermaid);
    }
    if (mermaidLoadPromise) return mermaidLoadPromise;

    mermaidLoadPromise = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = cdnUrl;
      script.async = true;
      script.onload = function () {
        if (window.mermaid && typeof window.mermaid.render === 'function') {
          resolve(window.mermaid);
        } else {
          reject(new Error('Mermaid failed to initialize'));
        }
      };
      script.onerror = function () {
        mermaidLoadPromise = null;
        reject(new Error('Failed to load Mermaid from ' + cdnUrl));
      };
      document.head.appendChild(script);
    });

    return mermaidLoadPromise;
  }

  function renderMermaidContainers(themeName) {
    var containers = document.querySelectorAll('.mermaid[data-mermaid-source]');
    if (!containers.length || !window.mermaid) return;

    var isDark = themeName === 'dark';
    window.mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'loose',
      theme: isDark ? 'dark' : 'neutral',
      fontFamily: '"LXGW WenKai Lite", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
    });

    Array.prototype.forEach.call(containers, function (container) {
      var source = container.dataset.mermaidSource;
      if (!source) return;
      mermaidRenderSeq += 1;
      var renderId = 'wenyan-mermaid-' + mermaidRenderSeq;
      window.mermaid.render(renderId, source)
        .then(function (result) {
          container.innerHTML = result.svg;
          if (typeof result.bindFunctions === 'function') {
            result.bindFunctions(container);
          }
          container.dataset.mermaidReady = 'true';
        })
        .catch(function (error) {
          if (window.console && console.warn) {
            console.warn('[wenyan] Mermaid render failed:', error);
          }
          if (!container.querySelector('svg')) {
            var pre = document.createElement('pre');
            var code = document.createElement('code');
            code.textContent = source;
            pre.appendChild(code);
            container.innerHTML = '';
            container.appendChild(pre);
          }
        });
    });
  }

  function initMermaid() {
    var cdnUrl = document.body.dataset.mermaidCdn;
    if (!cdnUrl) return;

    var targets = collectMermaidTargets();
    if (!targets.length) return;

    loadMermaidLibrary(cdnUrl)
      .then(function () {
        for (var i = 0; i < targets.length; i += 1) {
          var item = targets[i];
          if (item.replaceEl && item.replaceEl.parentNode) {
            var container = document.createElement('div');
            container.className = 'mermaid';
            container.dataset.mermaidSource = item.source;
            item.replaceEl.parentNode.replaceChild(container, item.replaceEl);
          }
        }
        renderMermaidContainers(document.documentElement.dataset.theme || 'light');
      })
      .catch(function (error) {
        if (window.console && console.warn) {
          console.warn('[wenyan] Mermaid unavailable, falling back to code blocks:', error);
        }
      });
  }

  function initThemeToggle() {
    var button = document.querySelector('.theme-toggle');
    if (!button) return;

    function updateLabel(theme) {
      var label = theme === 'dark' ? document.body.dataset.lightThemeLabel : document.body.dataset.darkThemeLabel;
      button.setAttribute('aria-label', label);
      button.setAttribute('title', label);
    }

    updateLabel(document.documentElement.dataset.theme || 'light');
    button.addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('wenyan-theme', next); } catch (error) {}
      document.cookie = 'wenyan-theme=' + next + '; path=/; max-age=31536000; SameSite=Lax';
      updateLabel(next);
      renderMermaidContainers(next);
    });
  }

  function initSearch() {
    var trigger = document.querySelector('.search-toggle');
    var dialog = document.querySelector('.search-dialog');
    if (!trigger || !dialog) return;

    var input = dialog.querySelector('#site-search-input');
    var closeButtons = dialog.querySelectorAll('.search-close, .search-backdrop');
    var previousFocus = null;

    function setOpen(open) {
      dialog.hidden = !open;
      document.body.classList.toggle('search-open', open);
      trigger.setAttribute('aria-expanded', String(open));
      if (open) {
        previousFocus = document.activeElement;
        window.requestAnimationFrame(function () { input.focus(); });
      } else if (previousFocus) {
        previousFocus.focus();
      }
    }

    trigger.setAttribute('aria-expanded', 'false');
    trigger.addEventListener('click', function () { setOpen(true); });
    for (var i = 0; i < closeButtons.length; i += 1) {
      closeButtons[i].addEventListener('click', function () { setOpen(false); });
    }
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !dialog.hidden) setOpen(false);
    });
  }

  function initHeaderMotion() {
    if (!document.body.classList.contains('has-header-motion')) return;
    if (!document.body.classList.contains('is-post')) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.body.classList.add('header-expanded');
      return;
    }

    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        document.body.classList.add('header-expanded');
      });
    });
  }

  function initBackToTop() {
    var link = document.querySelector('.back-top-link');
    if (!link) return;

    function updateVisibility() {
      link.classList.toggle('is-visible', window.scrollY > 320);
    }

    window.addEventListener('scroll', updateVisibility, { passive: true });
    link.addEventListener('click', function (event) {
      event.preventDefault();
      var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      window.history.replaceState(null, '', window.location.pathname + window.location.search + '#top');
    });
    updateVisibility();
  }

  function initTheme() {
    initCodeBlocks();
    initMermaid();
    initPostTables();
    initHeadingAnchors();
    initMobileMenu();
    initToc();
    initMediaLightbox();
    initThemeToggle();
    initSearch();
    initHeaderMotion();
    initBackToTop();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTheme);
  } else {
    initTheme();
  }
})();
