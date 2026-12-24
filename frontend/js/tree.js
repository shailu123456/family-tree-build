/*
 * Family tree layout and drawing.
 *
 * The backend returns a nested tree:
 *   { memberId, name, parentId, generation, children: [...] }
 *
 * This file turns that nested data into positions, SVG connector lines
 * and styled member cards. It has no external dependencies.
 */
(function () {
  "use strict";

  var NODE_WIDTH = 196;
  var NODE_HEIGHT = 92;
  var H_GAP = 30;
  var V_GAP = 72;
  var PAD_X = 40;
  var PAD_Y = 32;

  var GEN_COLORS = ["#7c3aed", "#2563eb", "#0d9488", "#d97706", "#db2777", "#4f46e5"];

  function escapeHtml(value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function initials(name) {
    var parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) {
      return "?";
    }
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  // Maps a family member to one of the generated age/gender avatar images.
  // Age group comes from the generation level; gender is guessed from the name.
  function avatarFor(node, depth) {
    var d = (depth !== undefined && depth !== null) ? depth : (node && typeof node.generation === "number" ? node.generation : 0);
    var ageGroup = "young";
    if (d <= 0) ageGroup = "old";
    else if (d >= 2) ageGroup = "child";
    else ageGroup = "young";

    var name = String(node && node.name ? node.name : "").toLowerCase();
    var maleWords = ["grandfather", "father", "son", "uncle", "brother", "boy", "man", "male", "dad", "grandpa", "papa"];
    var femaleWords = ["grandmother", "mother", "daughter", "aunt", "sister", "girl", "woman", "female", "mom", "grandma", "mama"];
    var isFemale = false;
    var isMale = false;
    femaleWords.forEach(function (w) { if (name.indexOf(w) !== -1) isFemale = true; });
    maleWords.forEach(function (w) { if (name.indexOf(w) !== -1) isMale = true; });
    // If both or neither match, fall back to male.
    var gender = isFemale && !isMale ? "female" : "male";

    // old-female image is not available yet; fall back to old-male until generated.
    if (ageGroup === "old" && gender === "female") {
      gender = "male";
    }
    return "assets/avatars/" + ageGroup + "-" + gender + ".jpg";
  }

  /**
   * Simple tidy layout for a general tree:
   * - every leaf gets the next horizontal slot;
   * - a parent is centered above its first and last child;
   * - each depth gets a row.
   */
  function computeLayout(root) {
    var positions = new Map();
    var nextLeaf = 0;
    var maxDepth = 0;

    function place(node, depth) {
      maxDepth = Math.max(maxDepth, depth);
      var children = Array.isArray(node.children) ? node.children : [];
      var xIndex;

      if (!children.length) {
        xIndex = nextLeaf;
        nextLeaf += 1;
      } else {
        var childIndexes = children.map(function (child) {
          return place(child, depth + 1);
        });
        xIndex = (childIndexes[0] + childIndexes[childIndexes.length - 1]) / 2;
      }

      positions.set(node.memberId, { node: node, depth: depth, xIndex: xIndex });
      return xIndex;
    }

    place(root, 0);

    var slots = Math.max(1, nextLeaf);
    var width = PAD_X * 2 + slots * NODE_WIDTH + Math.max(0, slots - 1) * H_GAP;
    var height = PAD_Y * 2 + (maxDepth + 1) * NODE_HEIGHT + maxDepth * V_GAP;

    var items = [];
    positions.forEach(function (position) {
      items.push({
        node: position.node,
        depth: position.depth,
        xIndex: position.xIndex,
        x: PAD_X + position.xIndex * (NODE_WIDTH + H_GAP),
        y: PAD_Y + position.depth * (NODE_HEIGHT + V_GAP)
      });
    });

    var byId = new Map();
    items.forEach(function (item) {
      byId.set(item.node.memberId, item);
    });

    var edges = [];
    items.forEach(function (parentItem) {
      var children = Array.isArray(parentItem.node.children) ? parentItem.node.children : [];
      children.forEach(function (child) {
        var childItem = byId.get(child.memberId);
        if (childItem) {
          edges.push({ from: parentItem, to: childItem });
        }
      });
    });

    // Top-to-bottom and left-to-right order for staggered entry animations.
    items.sort(function (a, b) {
      return a.depth - b.depth || a.xIndex - b.xIndex;
    });
    edges.sort(function (a, b) {
      return a.to.depth - b.to.depth || a.to.xIndex - b.to.xIndex;
    });

    return {
      width: width,
      height: height,
      maxDepth: maxDepth,
      items: items,
      byId: byId,
      edges: edges
    };
  }

  function nodeHtml(item, index, interactive, selectedId) {
    var node = item.node;
    var isRoot = item.depth === 0 || !node.parentId;
    var isSelected = Boolean(selectedId && selectedId === node.memberId);
    var classes = ["member-node"];
    if (isRoot) {
      classes.push("is-root");
    }
    if (isSelected) {
      classes.push("selected");
    }

    var color = GEN_COLORS[item.depth % GEN_COLORS.length];
    var delay = Math.min(index, 12) * 32;
    var genLabel = isRoot ? "★ Root · Gen 0" : "Gen " + node.generation;
    var ariaLabel = node.name + ", ID " + node.memberId + ", generation " + node.generation +
      (isRoot ? ", root member" : "") + (isSelected ? ", selected" : "");

    return (
      '<article class="' + classes.join(" ") + '"' +
      ' data-member-id="' + escapeHtml(node.memberId) + '"' +
      ' style="left:' + item.x + "px;top:" + item.y + "px;width:" + NODE_WIDTH +
      "px;height:" + NODE_HEIGHT + "px;--gen-color:" + color + ";--enter-delay:" + delay + 'ms;"' +
      ' tabindex="' + (interactive ? "0" : "-1") + '"' +
      (interactive ? ' role="button"' : ' role="listitem"') +
      ' aria-label="' + escapeHtml(ariaLabel) + '">' +
        '<div class="member-node-top">' +
          '<span class="member-avatar" aria-hidden="true">' +
            '<img src="' + escapeHtml(avatarFor(node, item.depth)) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' +
            escapeHtml(initials(node.name)) +
          '</span>' +
          '<span class="gen-badge">' + escapeHtml(genLabel) + "</span>" +
        "</div>" +
        '<div class="member-node-info">' +
          '<strong title="' + escapeHtml(node.name) + '">' + escapeHtml(node.name) + "</strong>" +
          '<span class="member-id">' + escapeHtml(node.memberId) + "</span>" +
        "</div>" +
      "</article>"
    );
  }

  function edgeHtml(edge) {
    var x1 = edge.from.x + NODE_WIDTH / 2;
    var y1 = edge.from.y + NODE_HEIGHT;
    var x2 = edge.to.x + NODE_WIDTH / 2;
    var y2 = edge.to.y;
    var midY = y1 + (y2 - y1) / 2;
    var delay = Math.min(edge.to.depth, 6) * 55 + 90;

    return (
      '<path class="tree-edge" pathLength="1" d="M ' + x1 + " " + y1 +
      " C " + x1 + " " + midY + ", " + x2 + " " + midY + ", " + x2 + " " + y2 + '"' +
      ' style="--edge-delay:' + delay + 'ms"></path>'
    );
  }

  /**
   * Draws a nested tree into a canvas element.
   *
   * options:
   *   interactive (default true) - cards get button semantics and tabindex 0
   *   selectedId                - this member gets the selected highlight
   *   animate (default true)    - entry animations on or off
   *
   * Returns the layout object (width, height, maxDepth, items, byId, edges).
   */
  function render(canvas, root, options) {
    if (!canvas) {
      return null;
    }

    var opts = options || {};
    var interactive = opts.interactive !== false;
    var animate = opts.animate !== false;
    var selectedId = opts.selectedId || null;

    if (!root) {
      canvas.innerHTML = "";
      canvas.style.width = "0px";
      canvas.style.height = "0px";
      canvas.classList.remove("tree-canvas--static", "no-animation");
      canvas.removeAttribute("role");
      canvas.removeAttribute("aria-label");
      return null;
    }

    var layout = computeLayout(root);
    canvas.style.width = layout.width + "px";
    canvas.style.height = layout.height + "px";
    canvas.classList.toggle("tree-canvas--static", !interactive);
    canvas.classList.toggle("no-animation", !animate);
    canvas.setAttribute("role", interactive ? "group" : "list");
    canvas.setAttribute("aria-label", interactive ? "Family tree. Click a member card to see details." : "Family tree traversal preview");

    var svg = "";
    if (layout.edges.length) {
      svg = '<svg class="tree-edges" width="' + layout.width + '" height="' + layout.height +
        '" viewBox="0 0 ' + layout.width + " " + layout.height + '" aria-hidden="true" focusable="false">' +
        layout.edges.map(edgeHtml).join("") + "</svg>";
    }

    var nodes = layout.items.map(function (item, index) {
      return nodeHtml(item, index, interactive, selectedId);
    }).join("");

    canvas.innerHTML = svg + nodes;
    return layout;
  }

  window.FamilyTreeView = Object.freeze({
    NODE_WIDTH: NODE_WIDTH,
    NODE_HEIGHT: NODE_HEIGHT,
    GEN_COLORS: GEN_COLORS,
    computeLayout: computeLayout,
    render: render,
    escapeHtml: escapeHtml,
    initials: initials,
    avatarFor: avatarFor
  });
})();
