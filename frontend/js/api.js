/*
 * REST API client for the Smart Family Relationship Explorer.
 * Every piece of family data comes from the Spring Boot backend.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "familyTreeApiBaseUrl";

  function cleanUrl(url) {
    return String(url || "").trim().replace(/\/+$/, "");
  }

  function readStoredUrl() {
    try {
      return cleanUrl(window.localStorage.getItem(STORAGE_KEY));
    } catch (error) {
      return "";
    }
  }

  function storeUrl(url) {
    try {
      window.localStorage.setItem(STORAGE_KEY, url);
    } catch (error) {
      // Private mode or file:// may block localStorage. The URL still works for this page load.
    }
  }

  function resolveBaseUrl() {
    var config = window.FAMILY_TREE_CONFIG || {};

    // 1. Optional ?api=... override (useful for testing a deployed backend).
    var queryApi = "";
    try {
      queryApi = new URLSearchParams(window.location.search).get("api") || "";
    } catch (error) {
      queryApi = "";
    }
    if (queryApi) {
      var cleanQuery = cleanUrl(queryApi);
      storeUrl(cleanQuery);
      return cleanQuery;
    }

    // 2. Value saved earlier by ?api=...
    var stored = readStoredUrl();
    if (stored) {
      return stored;
    }

    // 3. Local files and localhost use the local Spring Boot server.
    var localHosts = ["localhost", "127.0.0.1", "::1", ""];
    var isLocal = window.location.protocol === "file:" ||
      localHosts.indexOf(window.location.hostname) !== -1;

    if (isLocal) {
      return cleanUrl(config.localApiBaseUrl) || "http://localhost:8080/api";
    }

    // 4. Deployed frontend uses the deployed backend URL from js/config.js.
    return cleanUrl(config.productionApiBaseUrl) ||
      cleanUrl(config.localApiBaseUrl) ||
      "http://localhost:8080/api";
  }

  var API_BASE_URL = resolveBaseUrl();

  /**
   * Error type used by every API call.
   * status = 0 means the backend server could not be reached.
   */
  function FamilyApiError(message, status, details) {
    this.name = "FamilyApiError";
    this.message = message;
    this.status = status || 0;
    this.details = details || null;
  }
  FamilyApiError.prototype = Object.create(Error.prototype);
  FamilyApiError.prototype.constructor = FamilyApiError;

  async function request(path, options) {
    var opts = options || {};
    var method = opts.method || "GET";
    var headers = { "Accept": "application/json" };
    var init = { method: method, headers: headers };

    if (opts.body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(opts.body);
    }

    var response;
    try {
      response = await fetch(API_BASE_URL + path, init);
    } catch (networkError) {
      throw new FamilyApiError(
        "Cannot reach the backend at " + API_BASE_URL +
        ". Start the Spring Boot server and try again.",
        0
      );
    }

    var text = await response.text();
    var payload = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch (parseError) {
        payload = null;
      }
    }

    if (!response.ok) {
      var message = (payload && payload.message) ||
        ("Request failed with HTTP status " + response.status + ".");
      if (!payload && response.status === 404) {
        message = "The API endpoint was not found. Check the API URL in js/config.js.";
      }
      throw new FamilyApiError(message, response.status, payload);
    }

    return payload;
  }

  var api = {
    baseUrl: API_BASE_URL,

    // Create
    addRoot: function (payload) {
      return request("/members/root", { method: "POST", body: payload });
    },
    addChild: function (payload) {
      return request("/members/child", { method: "POST", body: payload });
    },

    // Members and search
    getMembers: function () {
      return request("/members");
    },
    getMember: function (memberId) {
      return request("/members/" + encodeURIComponent(memberId));
    },
    searchMembers: function (name) {
      return request("/members/search?name=" + encodeURIComponent(name));
    },

    // Tree and traversals
    getTree: function () {
      return request("/tree");
    },
    getPreorder: function () {
      return request("/tree/preorder");
    },
    getLevelOrder: function () {
      return request("/tree/levelorder");
    },

    // Relationships and generations
    getChildren: function (memberId) {
      return request("/members/" + encodeURIComponent(memberId) + "/children");
    },
    getDescendants: function (memberId) {
      return request("/members/" + encodeURIComponent(memberId) + "/descendants");
    },
    getGeneration: function (memberId) {
      return request("/members/" + encodeURIComponent(memberId) + "/generation");
    }
  };

  window.FamilyApi = Object.freeze(api);
  window.FamilyApiError = FamilyApiError;
})();
