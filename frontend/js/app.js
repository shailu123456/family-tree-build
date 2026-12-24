/*
 * Main entry point for the Smart Family Relationship Explorer frontend.
 * Connects the UI, API calls, tree rendering and traversal animations.
 */
(function () {
  "use strict";

  // ---------- Helpers ----------
  function qs(s, root = document) {
    return root.querySelector(s);
  }
  function qsa(s, root = document) {
    return root.querySelectorAll(s);
  }
  function $(el) {
    if (typeof el !== "string") return el;
    if (el.charAt(0) === "#" || el.charAt(0) === "." || el.charAt(0) === "[" || el.charAt(0) === ":") {
      return qs(el);
    }
    return qs("#" + el);
  }
  function on(type, selector, handler, root = document) {
    root.addEventListener(type, (e) => {
      const target = e.target.closest(selector);
      if (target) handler.call(target, e);
    });
  }
  function setText(el, txt) {
    if (el) el.textContent = String(txt);
  }
  function removeAllChildren(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }
  function toggleClass(el, cls, on) {
    if (!el) return;
    if (on === undefined) el.classList.toggle(cls);
    else if (on) el.classList.add(cls);
    else el.classList.remove(cls);
  }
  function addClass(el, cls) {
    if (!el) return;
    String(cls).split(/\s+/).forEach(function (c) { if (c) el.classList.add(c); });
  }
  function removeClass(el, cls) {
    if (!el) return;
    String(cls).split(/\s+/).forEach(function (c) { if (c) el.classList.remove(c); });
  }
  function show(el) {
    if (el) el.removeAttribute("hidden");
  }
  function hide(el) {
    if (el) el.setAttribute("hidden", "");
  }
  function html(el, str) {
    if (el) el.innerHTML = str;
  }
  function attr(el, name, value) {
    if (!el) return;
    if (value === undefined) return el.getAttribute(name);
    el.setAttribute(name, value);
  }
  function dataset(el, key) {
    if (!el) return undefined;
    return el.dataset[key];
  }
  function closest(els, selector) {
    return Array.from(els).find(e => e.closest(selector));
  }
  function forEach(arr, fn) {
    for (let i = 0; i < arr.length; i += 1) fn(arr[i], i);
  }
  function removeClassFromList(list, cls) {
    list.forEach(e => removeClass(e, cls));
  }
  function addClassToList(list, cls) {
    list.forEach(e => addClass(e, cls));
  }

  // ---------- App state ----------
  var apiBase = window.FAMILY_TREE_CONFIG.localApiBaseUrl || "http://localhost:8080/api";
  var api = window.FamilyApi || {};
  var treeView = window.FamilyTreeView || {};
  var traversal = window.FamilyTraversal || {};

  var currentMemberId = null; // selected member in tree
  var traversalTimer = null;
  var traversalToken = 0;
  var isReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- DOM elements ----------
  var appShell = $("app-shell");
  var topProgress = $("topProgress");
  var apiStatusEl = $("apiStatus");
  var mainContent = $("mainContent");
  var views = {}; // view containers, filled later

  // ---------- API status ----------
  function checkApiStatus() {
    fetch(apiBase + "/tree", { method: "GET", mode: "cors" })
      .then(function (r) {
        if (r.ok) {
          addClass(apiStatusEl, "is-online");
          removeClass(apiStatusEl, "is-offline is-checking");
          setText($("apiStatusText"), "Backend online");
        } else {
          throw new Error("Not ok");
        }
      })
      .catch(function () {
        addClass(apiStatusEl, "is-offline");
        removeClass(apiStatusEl, "is-online is-checking");
        setText($("apiStatusText"), "Backend not reachable");
      });
  }

  // ---------- View management ----------
  function showView(viewId) {
    // hide all
    Object.keys(views).forEach(function (k) { hide(views[k]); });
    // remove active nav
    document.querySelectorAll(".nav-link.active").forEach(function (el) { removeClass(el, "active"); });
    // add active nav
    var activeNav = document.querySelector('[data-nav="' + viewId + '"]');
    if (activeNav) addClass(activeNav, "active");
    // show target
    var target = views[viewId];
    if (target) show(target);
    // update page title
    var titleMap = {
      "dashboard": "Dashboard",
      "add-root": "Add Root Member",
      "add-member": "Add Family Member",
      "family-tree": "Family Tree",
      "search": "Search Member",
      "preorder": "Preorder Traversal",
      "levelorder": "Level-order Traversal",
      "relations": "Children & Descendants",
      "generations": "Generation Tracker",
      "about": "About Project"
    };
    setText($("pageTitle"), titleMap[viewId] || "Smart Family Relationship Explorer");
  }

  function initViews() {
    // collect view elements
    views["dashboard"] = $("view-dashboard");
    views["add-root"] = $("view-root");
    views["add-member"] = $("view-member");
    views["family-tree"] = $("view-tree");
    views["search"] = $("view-search");
    views["preorder"] = $("view-preorder");
    views["levelorder"] = $("view-levelorder");
    views["relations"] = $("view-relations");
    views["generations"] = $("view-generations");
    views["about"] = $("view-about");
    // hide empty state initially for some views
    forEach(Object.values(views), function (v) { hide(v); });
  }

  // ---------- Module: Dashboard ----------
  function renderDashboard(data) {
    var rootName = (data && data.root && data.root.name) ? data.root.name : (data && data.rootMember ? data.rootMember : "-");
    var rootId = (data && data.root && data.root.memberId) ? data.root.memberId : "";
    setText($("statMembers"), (data && data.totalMembers) || 0);
    setText($("statGenerations"), (data && data.totalGenerations) || 0);
    setText($("statRoot"), rootName);
    setText($("statRootSub"), rootId ? ("ID: " + rootId) : "No root added yet");
    setText($("statRelationships"), (data && data.totalRelationships) || 0);

    var genPreviewEl = $("dashboardGenerationPreview");
    if (data.totalGenerations && data.totalGenerations > 0) {
      var levels = [];
      for (var g = 0; g < data.totalGenerations; g++) {
        levels.push("<span class='gen-dot g" + g + "'><strong>Gen " + g + "</strong></span>");
      }
      html(genPreviewEl, levels.join(" "));
      removeClass(genPreviewEl, "gen-preview-empty");
    } else {
      setText(genPreviewEl, "");
      addClass(genPreviewEl, "gen-preview-empty");
    }

    // quick-action navigation already wired; nothing else needed
  }

  // ---------- Module: Add Root ----------
  function initAddRoot() {
    var form = $("addRootForm");
    if (!form) return;
    api.getTree().then(function (tree) {
      if (tree && !tree.empty && tree.root) {
        show($("rootLockedNotice"));
        var rc = $("rootCurrent");
        if (rc) {
          rc.innerHTML = '<span class="avatar avatar-sm g0">' + (window.FamilyTreeView.initials ? window.FamilyTreeView.initials(tree.root.name) : "?") + '</span>' +
            '<div class="root-current-info"><strong>' + escapeHtml(tree.root.name) + '</strong><span>' + escapeHtml(tree.root.memberId) + ' · Generation 0</span></div>';
        }
        ["rootId", "rootName", "addRootSubmit"].forEach(function (id) {
          var el = $(id);
          if (el) el.disabled = true;
        });
      } else {
        hide($("rootLockedNotice"));
      }
    }).catch(function () {});
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var id = $("rootId").value.trim().toUpperCase();
      var name = $("rootName").value.trim();
      if (!id || !name) {
        setText($("rootIdError"), "Member ID and name are required.");
        setText($("rootNameError"), "Member name is required.");
        return;
      }
      try {
        api.addRoot({ memberId: id, name: name })
          .then(function (resp) {
            setText($("rootId"), "");
            setText($("rootName"), ""),
            showView("dashboard"),
            renderDashboard(resp);
            // show success toast
            showToast("Member added successfully.", "success");
          })
          .catch(function (err) {
            setText($("rootIdError"), err.message || "Error adding root.");
            showToast(err.message || "Error adding root.", "error");
          });
      } catch (ex) {
        setText($("rootIdError"), ex.message || "Invalid request.");
        showToast(ex.message || "Error adding root.", "error");
      }
    });
    // hide locked notice if no root yet
    var locked = $("rootLockedNotice");
    if (locked) {
      api.getTree().then(function (tree) {
        if (tree && tree.root) addClass(locked, "is-hidden");
      });
    }
  }

  // ---------- Module: Add Member ----------
  function initAddMember() {
    var form = $("addMemberForm");
    if (!form) return;
          api.getMembers().then(function (members) {
      var sel = $("memberParent");
      removeAllChildren(sel);
      if (!members || members.length === 0) {
        sel.disabled = true;
        setText($("memberNoRootNotice"), "Add a root member first to enable parent selection.");
        show($("memberNoRootNotice"));
      } else {
        hide($("memberNoRootNotice"));
        sel.disabled = false;
        members.forEach(function (m) {
          var opt = document.createElement("option");
          opt.value = m.memberId;
          opt.textContent = m.name + " (" + m.memberId + ", Gen " + m.generation + ")";
          sel.appendChild(opt);
        });
      }
    }).catch(function (err) {
      showToast(err.message || "Could not load members.", "error");
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var id = $("memberId").value.trim().toUpperCase();
      var name = $("memberName").value.trim();
      var parentId = ($("memberParent").value || "").trim();
      if (!id || !name) {
        setText($("memberIdError"), "ID and name required.");
        setText($("memberNameError"), "Name required.");
        return;
      }
      try {
        api.addChild({ memberId: id, name: name, parentId: parentId || undefined })
          .then(function (resp) {
            showToast("Member added.", "success");
            showView("dashboard");
            renderDashboard(resp);
          })
          .catch(function (err) {
            setText($("memberParentError"), err.message || "Could not add member.");
            showToast(err.message || "Could not add member.", "error");
          });
      } catch (ex) {
        setText($("memberParentError"), ex.message || "Invalid input.");
        showToast(ex.message || "Invalid input.", "error");
      }
    });
  }

  // ---------- Module: Family Tree ----------
  function initFamilyTree() {
    var viewport = $("treeViewport");
    var canvas = $("treeCanvas");
    var empty = $("treeEmpty");

    function renderTree(selectedId) {
      api.getTree().then(function (tree) {
        if (tree && tree.empty) {
          show(empty);
          hide(canvas);
          return;
        }
        hide(empty);
        show(canvas);
        var root = tree.root;
        if (treeView.render) {
          treeView.render(canvas, root, {
            interactive: true,
            selectedId: selectedId,
            animate: !isReducedMotion
          });
        }
        // set zoom label
        var zoomLabel = $("zoomLabel");
        if (zoomLabel) setText(zoomLabel, "100%");
      }).catch(function (err) {
        showToast(err.message || "Could not load tree.", "error");
      });
    }

    // initial render
    renderTree();

    // zoom controls
    function setZoom(percent) {
      canvas.style.transform = "scale(" + percent / 100 + ")";
      if ($("zoomLabel")) setText($("zoomLabel"), percent + "%");
    }
    if ($("zoomInBtn")) {
      $("zoomInBtn").addEventListener("click", function () {
        var cur = parseInt($("zoomLabel") ? $("zoomLabel").textContent : "100");
        setZoom(cur + 15);
      });
    }
    if ($("zoomOutBtn")) {
      $("zoomOutBtn").addEventListener("click", function () {
        var cur = parseInt($("zoomLabel") ? $("zoomLabel").textContent : "100");
        setZoom(Math.max(50, cur - 15));
      });
    }
    if ($("zoomResetBtn")) {
      $("zoomResetBtn").addEventListener("click", function () {
        setZoom(100);
      });
    }

    // member selection
    on("click", ".member-node", function (e) {
      var node = this;
      var mid = node.getAttribute("data-member-id");
      if (!mid) return;
      currentMemberId = mid;
      // highlight
      document.querySelectorAll(".member-node.selected").forEach(function (n) { removeClass(n, "selected"); });
      addClass(node, "selected");
      // show detail panel
      api.getMember(mid).then(function (m) {
        var detail = $("treeDetail");
        if (!detail) return;
        var avatarUrl = (window.FamilyTreeView && window.FamilyTreeView.avatarFor)
          ? window.FamilyTreeView.avatarFor(m, m.generation) : "";
        var html = "<div class=\"detail-avatar\"><img src=\"" + escapeHtml(avatarUrl) + "\" alt=\"\" onerror=\"this.style.display='none'\"></div>" +
          "<strong>" + escapeHtml(m.name) + "</strong>, ID: " + escapeHtml(m.memberId) + "<br/>" +
          "Generation: " + m.generation + "<br/>" +
          "Parent ID: " + (m.parentId || "none");
        html(detail, html);
        show(detail);
      }).catch(function (err) {
        showToast(err.message || "Could not fetch member.", "error");
      });
    });

    // keyboard accessibility
    on("keydown", ".member-node", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        var node = this;
        var mid = node.getAttribute("data-member-id");
        if (mid) {
          // toggle selection
          document.querySelectorAll(".member-node.selected").forEach(function (n) { removeClass(n, "selected"); });
          addClass(node, "selected");
          currentMemberId = mid;
        }
      }
    });
  }

  // ---------- Module: Search ----------
  function initSearch() {
    var form = $("searchForm");
    var input = $("searchInput");
    var results = $("searchResults");
    var meta = $("searchMeta");
    if (!form || !input || !results || !meta) return;

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = (input.value || "").trim();
      if (!q) return;
      api.searchMembers(q).then(function (resultsList) {
        renderSearchResults(resultsList);
        setText(meta, resultsList.length + " result" + (resultsList.length !== 1 ? "s" : "") + " for \"" + escapeHtml(q) + "\"");
      }).catch(function (err) {
        showToast(err.message || "Search failed.", "error");
      });
    });

    function renderSearchResults(list) {
      removeAllChildren(results);
      if (!list || list.length === 0) {
        html(results, '<div class="empty-state"><span class="empty-icon"><svg class="icon" aria-hidden="true"><use href="#i-alert"></use></svg></span><h3>No matches found</h3><p>Try a different name or member ID.</p></div>');
        return;
      }
      list.forEach(function (m) {
        var card = document.createElement("div");
        card.className = "result-card";
        card.dataset.memberId = m.memberId;
        card.innerHTML =
          '<div class="result-body">' +
            '<div class="result-title"><h4>' + escapeHtml(m.name) + '</h4><span class="result-sub"><strong>ID: ' + escapeHtml(m.memberId) + '</strong><span class="gen-pill">Gen ' + m.generation + '</span></span></div>' +
            '<div class="result-actions"><button class="btn btn-sm btn-primary" data-goto="relations" data-member-id="' + m.memberId + '">View relationships</button></div>' +
          '</div>';
        results.appendChild(card);
      });
      // click a result to highlight member in tree and switch view
      on("click", ".result-card", function (e) {
        var target = e.target.closest(".result-card");
        if (!target) return;
        var mid = target.dataset.memberId;
        if (!mid) return;
        currentMemberId = mid;
        // highlight in tree if visible
        var treeNodes = document.querySelectorAll(".member-node");
        treeNodes.forEach(function (n) { removeClass(n, "selected"); });
        var selected = document.querySelector(".member-node[data-member-id='" + mid + "']");
        if (selected) addClass(selected, "selected");
        // switch to relations view
        showView("relations");
        var relSel = $("relationMemberSelect");
        if (relSel) relSel.value = mid;
        // fill relation form
        var relSel = $("relationMemberSelect");
        if (relSel) {
          removeAllChildren(relSel);
          list.forEach(function (m2) {
            var opt = document.createElement("option");
            opt.value = m2.memberId;
            opt.textContent = m2.name + " (" + m2.memberId + ")";
            relSel.appendChild(opt);
          });
        }
        // fill generation lookup
        var genSel = $("generationLookupSelect");
        if (genSel) {
          removeAllChildren(genSel);
          list.forEach(function (m2) {
            var opt = document.createElement("option");
            opt.value = m2.memberId;
            opt.textContent = m2.name + " (Gen " + m2.generation + ")";
            genSel.appendChild(opt);
          });
        }
        showToast("Selected " + escapeHtml(m.name) + " (" + mid + ")", "success");
      });
    }
  }

  function escapeHtml(text) {
    if (text === null || text === undefined) return "";
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  // ---------- Module: Preorder Traversal ----------
  function initPreorder() {
    var playBtn = $("preorderPlayBtn");
    var viewport = $("preorderViewport");
    var canvas = $("preorderCanvas");
    var statusEl = $("preorderStatus");
    var orderList = $("preorderOrderList");
    var countEl = $("preorderCount");

    function renderTraversal(order) {
      removeAllChildren(orderList);
      if (!order || order.length === 0) {
        html(canvas, "<div class='tree-empty'><span class='empty-icon'><svg class='icon' aria-hidden='true'><use href='#i-preorder'></use></svg></span><h3>Nothing to traverse</h3></div>");
        setText(countEl, "0 nodes");
        setText(statusEl, "The tree is empty.");
        return;
      }
      setText(countEl, order.length + " nodes");
      setText(statusEl, "Click Play to start the preorder animation.");

      // build order chips
      order.forEach(function (m, idx) {
        var li = document.createElement("li");
        li.className = "order-chip";
        li.dataset.stepIndex = idx;
        li.dataset.memberId = m.memberId;
        li.dataset.generation = m.generation;
        li.innerHTML =
          '<div class="order-num">' + (idx + 1) + '</div>' +
          '<div class="order-main">' +
            '<div class="order-name">' + escapeHtml(m.name) + '</div>' +
            '<div class="order-id">ID: ' + escapeHtml(m.memberId) + '</div>' +
          '</div>' +
          '<span class="order-gen">Gen ' + m.generation + '</span>';
        orderList.appendChild(li);
      });

      // render static tree behind
      api.getTree().then(function (tree) {
        if (tree && !tree.empty && treeView.render) {
          treeView.render(canvas, tree.root, { interactive: false, animate: false });
        }
      });
    }

    function startAnimation() {
      api.getPreorder().then(function (order) {
        if (!order || order.length === 0) {
          setText(statusEl, "The tree is empty. Add a root member first.");
          return;
        }
        setText(statusEl, "Running preorder traversal...");
        var chips = qsa("#preorderOrderList .order-chip");
        traversal.stop();
        traversalToken += 1;
        var token = traversalToken;
        traversal.play({
          viewport: viewport,
          order: order,
          listEl: $("preorderOrderList"),
          statusEl: statusEl,
          playBtn: playBtn,
          speed: 720,
          onDone: function () {
            if (token !== traversalToken) return;
            setText(statusEl, "Preorder complete — " + order.length + " member" + (order.length === 1 ? "" : "s") + " visited.");
            if (playBtn) {
              playBtn.disabled = false;
              playBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-replay"></use></svg><span>Replay animation</span>';
            }
          }
        });
        // set first chip current
        if (chips.length) addClass(chips[0], "is-current");
      }).catch(function (err) {
        showToast(err.message || "Could not get preorder.", "error");
        setText(statusEl, "Error loading traversal.");
      });
    }

    if (playBtn) {
      playBtn.addEventListener("click", function () {
        if (traversal.playing) {
          traversal.stop();
          if (playBtn) {
            playBtn.disabled = false;
            playBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-replay"></use></svg><span>Replay animation</span>';
          }
        } else {
          startAnimation();
          playBtn.disabled = true;
          playBtn.innerHTML = '<span class="spinner spinner-xs" aria-hidden="true"></span><span>Playing...</span>';
        }
      });
    }
  }

  // ---------- Module: Level-order Traversal ----------
  function initLevelorder() {
    var playBtn = $("levelorderPlayBtn");
    var viewport = $("levelorderViewport");
    var canvas = $("levelorderCanvas");
    var statusEl = $("levelorderStatus");
    var orderList = $("levelorderOrderList");
    var countEl = $("levelorderCount");

    function renderTraversal(order) {
      removeAllChildren(orderList);
      if (!order || order.length === 0) {
        html(canvas, "<div class='tree-empty'><span class='empty-icon'><svg class='icon' aria-hidden='true'><use href='#i-levels'></use></svg></span><h3>Nothing to traverse</h3></div>");
        setText(countEl, "0 nodes");
        setText(statusEl, "The tree is empty.");
        return;
      }
      setText(countEl, order.length + " nodes");
      setText(statusEl, "Click Play to start the level-order animation.");

      order.forEach(function (m, idx) {
        var li = document.createElement("li");
        li.className = "order-chip";
        li.dataset.stepIndex = idx;
        li.dataset.memberId = m.memberId;
        li.dataset.generation = m.generation;
        li.innerHTML =
          '<div class="order-num">' + (idx + 1) + '</div>' +
          '<div class="order-main">' +
            '<div class="order-name">' + escapeHtml(m.name) + '</div>' +
            '<div class="order-id">ID: ' + escapeHtml(m.memberId) + '</div>' +
          '</div>' +
          '<span class="order-gen">Gen ' + m.generation + '</span>';
        orderList.appendChild(li);
      });

      api.getTree().then(function (tree) {
        if (tree && !tree.empty && treeView.render) {
          treeView.render(canvas, tree.root, { interactive: false, animate: false });
        }
      });
    }

    function startAnimation() {
      api.getLevelOrder().then(function (order) {
        if (!order || order.length === 0) {
          setText(statusEl, "The tree is empty. Add a root member first.");
          return;
        }
        setText(statusEl, "Running level-order traversal...");
        var chips = qsa("#levelorderOrderList .order-chip");
        traversal.stop();
        traversalToken += 1;
        var token = traversalToken;
        traversal.play({
          viewport: viewport,
          order: order,
          listEl: $("levelorderOrderList"),
          statusEl: statusEl,
          playBtn: playBtn,
          speed: 720,
          onDone: function () {
            if (token !== traversalToken) return;
            setText(statusEl, "Level-order complete — " + order.length + " member" + (order.length === 1 ? "" : "s") + " visited.");
            if (playBtn) {
              playBtn.disabled = false;
              playBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-replay"></use></svg><span>Replay animation</span>';
            }
          }
        });
        if (chips.length) addClass(chips[0], "is-current");
      }).catch(function (err) {
        showToast(err.message || "Could not get level-order.", "error");
        setText(statusEl, "Error loading traversal.");
      });
    }

    if (playBtn) {
      playBtn.addEventListener("click", function () {
        if (traversal.playing) {
          traversal.stop();
          if (playBtn) {
            playBtn.disabled = false;
            playBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-replay"></use></svg><span>Replay animation</span>';
          }
        } else {
          startAnimation();
          playBtn.disabled = true;
          playBtn.innerHTML = '<span class="spinner spinner-xs" aria-hidden="true"></span><span>Playing...</span>';
        }
      });
    }
  }

  // ---------- Module: Children & Descendants ----------
  function initRelations() {
    var form = $("relationForm");
    var sel = $("relationMemberSelect");
    var content = $("relationContent");
    var submitBtn = $("relationSubmitBtn");

    if (!form || !sel || !content || !submitBtn) return;

    // populate selector
    api.getMembers().then(function (members) {
      removeAllChildren(sel);
      if (!members || members.length === 0) {
        setText($("relationMemberSelect"), "Add a root member first.");
        sel.disabled = true;
        return;
      }
      sel.disabled = false;
      members.forEach(function (m) {
        var opt = document.createElement("option");
        opt.value = m.memberId;
        opt.textContent = m.name + " (" + m.memberId + ")";
        sel.appendChild(opt);
      });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var mid = (sel.value || "").trim();
      if (!mid) {
        showToast("Please select a member.", "error");
        return;
      }
      api.getChildren(mid).then(function (children) {
        api.getDescendants(mid).then(function (desc) {
          var html = "";
          // header
          html += "<h3>" + escapeHtml(children.name || mid) + " (" + mid + ")</h3>";
          // children
          html += "<div class='section-head'><h3>Immediate children</h3></div>";
          if (children && children.children && children.children.length > 0) {
            html += "<ul class='child-chip-list'>";
            children.children.forEach(function (c) {
              html += "<li class='child-chip'>" + escapeHtml(c.name) + " <small>(" + c.memberId + ", Gen " + c.generation + ")</small></li>";
            });
            html += "</ul>";
            html += "<p><strong>Total children:</strong> " + children.count + "</p>";
          } else {
            html += "<p class='inline-empty'>This member has no children.</p>";
          }
          // descendants
          html += "<div class='section-head'><h3>All descendants</h3></div>";
          if (desc && desc.descendants && desc.descendants.length > 0) {
            html += "<ul>";
            desc.descendants.forEach(function (d) {
              html += "<li>" + escapeHtml(d.name) + " <small>(" + d.memberId + ", Gen " + d.generation + ")</small></li>";
            });
            html += "</ul>";
            html += "<p><strong>Total descendants:</strong> " + desc.count + "</p>";
          } else {
            html += "<p class='inline-empty'>This member has no descendants.</p>";
          }
          html += "<div class='detail-actions'><button class='btn btn-secondary btn-sm' data-goto='family-tree'>Back to tree</button></div>";
          html(html);
          show(content);
        }).catch(function (err) {
          showToast(err.message || "Could not get descendants.", "error");
        });
      }).catch(function (err) {
        showToast(err.message || "Could not get children.", "error");
      });
    });
  }

  // ---------- Module: Generation Tracker ----------
  function initGenerations() {
    var form = $("generationLookupForm");
    var sel = $("generationLookupSelect");
    var resultWrap = $("generationLookupResult");

    if (!form || !sel || !resultWrap) return;

    api.getMembers().then(function (members) {
      removeAllChildren(sel);
      if (!members || members.length === 0) {
        setText($("generationLookupSelect"), "Add a root member first.");
        sel.disabled = true;
        return;
      }
      sel.disabled = false;
      members.forEach(function (m) {
        var opt = document.createElement("option");
        opt.value = m.memberId;
        opt.textContent = m.name + " (Gen " + m.generation + ")";
        sel.appendChild(opt);
      });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var mid = (sel.value || "").trim();
      if (!mid) {
        showToast("Please select a member.", "error");
        return;
      }
      api.getGeneration(mid).then(function (resp) {
        var resultHtml = "";
        if (resp.generation === 0) {
          resultHtml = "<p><strong>This member is the root.</strong> Generation level: 0</p>";
        } else {
          resultHtml = "<p><strong>Generation level:</strong> " + resp.generation + "</p>" +
            "<p>Root member is generation 0, children are generation 1, grandchildren are generation 2.</p>";
        }
        if (resp.memberId) {
          resultHtml += "<p><strong>Member:</strong> " + escapeHtml(resp.name) + " (ID: " + resp.memberId + ")</p>";
        }
        setText(resultWrap, resultHtml);
        addClass(resultWrap, "is-success");
        removeClass(resultWrap, "is-error is-loading");
      }).catch(function (err) {
        setText(resultWrap, "Member not found: " + (err.message || ""));
        addClass(resultWrap, "is-error");
        removeClass(resultWrap, "is-success is-loading");
      });
    });
  }

  // ---------- Module: About ----------
  function initAbout() {
    // nothing else needed; views are already populated
  }

  // ---------- Module: Toast ----------
  var toastTimer = null;
  function showToast(message, type) {
    type = type || "info";
    var container = $("toastContainer");
    if (!container) return;
    var toast = document.createElement("div");
    toast.className = "toast " + (type === "success" ? "toast--success" : type === "error" ? "toast--error" : "toast--info");
    toast.innerHTML =
      '<div class="toast-icon"><svg class="icon" aria-hidden="true"><use href="#i-sparkles"></use></svg></div>' +
      '<div class="toast-body">' +
        '<div class="toast-title">Success</div>' +
        '<div class="toast-message">' + escapeHtml(message) + '</div>' +
      '</div>' +
      '<button type="button" class="toast-close" aria-label="Close toast">' +
        '<svg class="icon" aria-hidden="true"><use href="#i-close"></use></svg>' +
      '</button>';
    container.appendChild(toast);
    // auto close after 5s
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      removeChild(toast);
    }, 5000);
    // close button
    var closeBtn = toast.querySelector(".toast-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        removeChild(toast);
      });
    }
  }

  // ---------- Init ----------
  function init() {
    // API status check
    checkApiStatus();
    setInterval(checkApiStatus, 30000); // re-check every 30s

    // hide loading overlay once backend responds
    function hideOverlay() {
      var overlay = $("loadingOverlay");
      if (overlay) hide(overlay);
    }

    // init views
    initViews();

    // wire navigation
    on("click", ".nav-link", function (e) {
      e.preventDefault();
      var nav = this.getAttribute("data-nav");
      if (nav) showView(nav);
    });

    // dashboard goto
    on("click", ".kicker, .btn[data-goto], .quick-action, .empty-banner-actions .btn, .text-link[data-goto]", function (e) {
      var goto = this.getAttribute("data-goto");
      if (goto) showView(goto);
    });

    // sample family loaders
    on("click", "[data-sample-loader]", function (e) {
      var target = this.getAttribute("data-sample-loader");
      if (target) {
        loadSampleFamily(target);
        showView("dashboard");
      }
    });

    // start modules
    initAddRoot();
    initAddMember();
    initFamilyTree();
    initSearch();
    initPreorder();
    initLevelorder();
    initRelations();
    initGenerations();
    initAbout();

    // show dashboard initially if backend reachable
    api.getTree().then(function (tree) {
      if (tree && !tree.empty) {
        renderDashboard(tree);
        showView("dashboard");
      } else {
        // tree empty: keep dashboard hidden, user can add root
        hide($("view-dashboard"));
      }
      hideOverlay();
    }).catch(function () {
      // backend not reachable
      show($("connectionBanner"));
      hide($("apiStatus"));
      hideOverlay();
    });
  }

  // ---------- Sample family loader ----------
  function loadSampleFamily(from) {
    api.getTree().then(function (tree) {
      if (tree && !tree.empty) {
        showToast("The sample family is already loaded.", "info");
        return;
      }
      var steps = [
        { type: "root", payload: { memberId: "GF001", name: "Grandfather" } },
        { type: "child", payload: { memberId: "F001", name: "Father", parentId: "GF001" } },
        { type: "child", payload: { memberId: "U001", name: "Uncle", parentId: "GF001" } },
        { type: "child", payload: { memberId: "S001", name: "Son", parentId: "F001" } },
        { type: "child", payload: { memberId: "D001", name: "Daughter", parentId: "F001" } },
        { type: "child", payload: { memberId: "C001", name: "Cousin", parentId: "U001" } }
      ];
      var chain = Promise.resolve();
      steps.forEach(function (step) {
        chain = chain.then(function () {
          if (step.type === "root") return api.addRoot(step.payload);
          return api.addChild(step.payload);
        });
      });
      chain.then(function () {
        return api.getTree();
      }).then(function (freshTree) {
        renderDashboard(freshTree);
        showToast("Sample family loaded (6 members, 3 generations).", "success");
      }).catch(function (err) {
        showToast(err.message || "Could not load the sample family.", "error");
        api.getTree().then(function (t) { renderDashboard(t); }).catch(function () {});
      });
    }).catch(function (err) {
      showToast(err.message || "Could not check the tree.", "error");
    });
  }

  // ---------- Run on DOMContentLoaded ----------
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
