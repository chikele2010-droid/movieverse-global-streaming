/* MovieVerse Lightweight Anonymous Viewer Tracker (Pure ES5 — works on old & new Android) */
(function () {
  try {
    var path = (window.location.pathname || "/").replace(/\/+$/, "") || "/";
    if (path === "/analytics" || path.indexOf("/analytics/") === 0 || path.indexOf("/analytics.html") === 0) {
      return;
    }
    if (path.length > 80) { path = path.slice(0, 80); }
    if (!/^\/[a-zA-Z0-9_\/\-]*$/.test(path)) { path = "/"; }

    var now = new Date();
    var pad = function (n) { return n < 10 ? "0" + n : String(n); };
    var y = now.getUTCFullYear();
    var m = pad(now.getUTCMonth() + 1);
    var d = pad(now.getUTCDate());
    var dateStr = y + "-" + m + "-" + d;
    var monthStr = y + "-" + m;

    // ISO week (UTC)
    var tmp = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    var dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
    var yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    var weekNo = Math.ceil((((tmp - yearStart) / 86400000) + 1) / 7);
    var weekStr = tmp.getUTCFullYear() + "-W" + pad(weekNo);

    var seenKey = "mv_seen_" + dateStr;
    var storage = null;
    try {
      storage = window.localStorage;
      if (storage && storage.getItem(seenKey) === "1") {
        return;
      }
    } catch (e1) {
      storage = null;
    }

    var visitorId = "";
    try {
      if (storage) { visitorId = storage.getItem("mv_anon_vid") || ""; }
    } catch (e2) {}
    if (!visitorId || !/^[a-zA-Z0-9_\-]{4,64}$/.test(visitorId)) {
      visitorId = "mv_" + Math.random().toString(36).slice(2, 10) + now.getTime().toString(36).slice(-4);
      try {
        if (storage) { storage.setItem("mv_anon_vid", visitorId); }
      } catch (e3) {}
    }

    var ua = (navigator.userAgent || "").toLowerCase();
    var device = "other";
    if (ua.indexOf("android") !== -1) {
      device = "android";
    } else if (ua.indexOf("iphone") !== -1 || ua.indexOf("ipad") !== -1 || ua.indexOf("ipod") !== -1) {
      device = "iphone";
    } else if (ua.indexOf("windows") !== -1 || ua.indexOf("macintosh") !== -1 || ua.indexOf("linux") !== -1) {
      device = "desktop";
    }

    var docId = dateStr + "_" + visitorId;
    var projectId = "augmented-artifact-33zd3";
    var dbId = "ai-studio-movieverseglobal-890af357-9c26-4ad9-8c62-348923cdd05a";
    var docPath = "projects/" + projectId + "/databases/" + dbId + "/documents/analyticsEvents/" + docId;
    var endpoint = "https://firestore.googleapis.com/v1/projects/" + projectId + "/databases/" + dbId + "/documents:commit";

    var payload = {
      writes: [
        {
          update: {
            name: docPath,
            fields: {
              date: { stringValue: dateStr },
              week: { stringValue: weekStr },
              month: { stringValue: monthStr },
              page: { stringValue: path },
              device: { stringValue: device },
              visitorId: { stringValue: visitorId }
            }
          },
          updateTransforms: [
            {
              fieldPath: "createdAt",
              setToServerValue: "REQUEST_TIME"
            }
          ],
          currentDocument: {
            exists: false
          }
        }
      ]
    };

    var send = function () {
      try {
        var xhr = new XMLHttpRequest();
        xhr.open("POST", endpoint, true);
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.onreadystatechange = function () {
          if (xhr.readyState === 4) {
            if (xhr.status >= 200 && xhr.status < 300 || xhr.status === 409) {
              try {
                if (storage) { storage.setItem(seenKey, "1"); }
              } catch (e4) {}
            }
          }
        };
        xhr.send(JSON.stringify(payload));
      } catch (e5) {}
    };

    if (document.readyState === "complete") {
      setTimeout(send, 800);
    } else if (window.addEventListener) {
      window.addEventListener("load", function () { setTimeout(send, 800); });
    } else {
      setTimeout(send, 1500);
    }
  } catch (err) {}
})();
