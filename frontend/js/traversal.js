/*
 * Step-by-step traversal animation.
 *
 * The traversal ORDER always comes from the backend DSA engine
 * (GET /api/tree/preorder or GET /api/tree/levelorder).
 * This player only highlights the nodes and order-list items one by one.
 */
(function () {
  "use strict";

  var DEFAULT_SPEED = 720;

  function findNode(viewport, memberId) {
    var nodes = viewport.querySelectorAll(".member-node");
    for (var i = 0; i < nodes.length; i += 1) {
      if (nodes[i].getAttribute("data-member-id") === memberId) {
        return nodes[i];
      }
    }
    return null;
  }

  function TraversalPlayer() {
    this.timer = null;
    this.delayTimer = null;
    this.token = 0;
    this.playing = false;
  }

  /** Stops a running animation. Safe to call at any time. */
  TraversalPlayer.prototype.stop = function () {
    this.token += 1;
    window.clearTimeout(this.timer);
    window.clearTimeout(this.delayTimer);
    this.timer = null;
    this.delayTimer = null;
    this.playing = false;
  };

  /**
   * Plays an animation.
   *
   * options:
   *   viewport   element that contains the rendered member cards
   *   order      ordered member list from the backend
   *   listEl     element that contains the order chips
   *   statusEl   element for the live status text
   *   playBtn    button that shows "Playing..." and changes to "Replay animation"
   *   speed      milliseconds between steps
   *   autoDelay  optional delay before the first step
   *   onDone     optional callback after the last node
   */
  TraversalPlayer.prototype.play = function (options) {
    var self = this;
    var viewport = options.viewport;
    var order = Array.isArray(options.order) ? options.order : [];
    var listEl = options.listEl || null;
    var statusEl = options.statusEl || null;
    var playBtn = options.playBtn || null;
    var speed = options.speed || DEFAULT_SPEED;
    var autoDelay = options.autoDelay || 0;
    var onDone = typeof options.onDone === "function" ? options.onDone : null;

    this.stop();
    var token = this.token;

    var chips = listEl ? Array.prototype.slice.call(listEl.querySelectorAll("[data-step-index]")) : [];
    var finishLabel = "Replay animation";
    if (playBtn) {
      finishLabel = playBtn.getAttribute("data-default-label") || "Replay animation";
    }

    // Reset the previous run.
    if (viewport) {
      var allNodes = viewport.querySelectorAll(".member-node");
      for (var n = 0; n < allNodes.length; n += 1) {
        allNodes[n].classList.remove("is-active", "is-visited");
      }
    }
    chips.forEach(function (chip) {
      chip.classList.remove("is-current", "is-visited");
    });

    if (statusEl) {
      statusEl.classList.add("is-playing");
      statusEl.textContent = order.length
        ? "Get ready... the traversal starts at the root."
        : "The tree is empty. Add a root member to run a traversal.";
    }

    if (playBtn) {
      playBtn.disabled = true;
      playBtn.innerHTML = '<span class="spinner spinner-xs" aria-hidden="true"></span><span>Playing...</span>';
    }

    function finish() {
      if (token !== self.token) {
        return;
      }
      self.playing = false;
      self.timer = null;
      self.delayTimer = null;

      if (viewport) {
        var activeNodes = viewport.querySelectorAll(".member-node.is-active");
        for (var a = 0; a < activeNodes.length; a += 1) {
          activeNodes[a].classList.remove("is-active");
          activeNodes[a].classList.add("is-visited");
        }
      }
      chips.forEach(function (chip) {
        if (chip.classList.contains("is-current")) {
          chip.classList.remove("is-current");
          chip.classList.add("is-visited");
        }
      });

      if (statusEl) {
        statusEl.classList.remove("is-playing");
        statusEl.textContent = order.length
          ? "Traversal complete · " + order.length + " member" + (order.length === 1 ? "" : "s") + " visited in order."
          : "The tree is empty. Add a root member to run a traversal.";
      }
      if (playBtn) {
        playBtn.disabled = false;
        playBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-replay"></use></svg><span>' +
          finishLabel + "</span>";
      }
      if (onDone) {
        onDone();
      }
    }

    if (!order.length || !viewport || !chips.length) {
      finish();
      return;
    }

    this.playing = true;
    var index = 0;

    function step() {
      if (token !== self.token) {
        return;
      }

      // The previous current node becomes visited.
      var previous = viewport.querySelectorAll(".member-node.is-active");
      for (var p = 0; p < previous.length; p += 1) {
        previous[p].classList.remove("is-active");
        previous[p].classList.add("is-visited");
      }
      chips.forEach(function (chip) {
        if (chip.classList.contains("is-current")) {
          chip.classList.remove("is-current");
          chip.classList.add("is-visited");
        }
      });

      if (index >= order.length) {
        finish();
        return;
      }

      var member = order[index];
      var node = findNode(viewport, member.memberId);
      if (node) {
        node.classList.remove("is-visited");
        node.classList.add("is-active");
      }

      var chip = chips[index];
      if (chip) {
        chip.classList.add("is-current");
        // Scroll only the order panel, never the whole page.
        if (listEl && listEl.scrollHeight > listEl.clientHeight) {
          var chipTop = chip.offsetTop - listEl.offsetTop;
          if (chipTop < listEl.scrollTop) {
            listEl.scrollTop = Math.max(0, chipTop - 8);
          } else if (chipTop + chip.offsetHeight > listEl.scrollTop + listEl.clientHeight) {
            listEl.scrollTop = chipTop + chip.offsetHeight - listEl.clientHeight + 8;
          }
        }
      }

      if (statusEl) {
        statusEl.textContent = "Step " + (index + 1) + " of " + order.length + " · Visiting " +
          member.name + " (" + member.memberId + ") · Generation " + member.generation;
      }

      index += 1;
      self.timer = window.setTimeout(step, speed);
    }

    if (autoDelay > 0) {
      this.delayTimer = window.setTimeout(step, autoDelay);
    } else {
      step();
    }
  };

  window.FamilyTraversal = Object.freeze({
    TraversalPlayer: TraversalPlayer
  });
})();
