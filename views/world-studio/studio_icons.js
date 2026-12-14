(function () {
  "use strict";

  var icons = {
    "waves": '<path d="M2 6q2.5-3 5 0t5 0 5 0 5 0M2 12q2.5-3 5 0t5 0 5 0 5 0M2 18q2.5-3 5 0t5 0 5 0 5 0"/>',
    "sparkles": "<path d=\"m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z\"/><path d=\"m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z\"/><path d=\"M5 2v4M3 4h4\"/>",
    "map": "<path d=\"m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z\"/><path d=\"M9 3v15M15 6v15\"/>",
    "home": "<path d=\"m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1V10Z\"/>",
    "utensils": "<path d=\"M3 2v7a4 4 0 0 0 4 4h1V2M6 2v20M16 2v8a4 4 0 0 0 4 4h1V2M18 14v8\"/>",
    "users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6M23 11h-6\"/>",
    "book-open": "<path d=\"M12 7v14M3 18V5a2 2 0 0 1 2-2h3a4 4 0 0 1 4 4 4 4 0 0 1 4-4h3a2 2 0 0 1 2 2v13h-5a4 4 0 0 0-4 3 4 4 0 0 0-4-3H3Z\"/>",
    "settings": "<path d=\"M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z\"/><path d=\"m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.8 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.8-1l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.8-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.8 1l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z\" transform=\"translate(-1 -1)\"/>",
    "wand-2": "<path d=\"m15 4 5 5M13 6l5 5M3 21l9-9M5 19l-2 2M14 3l1-2M21 10l2-1M18 2v3M22 6h-3\"/>",
    "refresh-cw": "<path d=\"M20 7v5h-5M4 17v-5h5\"/><path d=\"M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2\"/>",
    "save": "<path d=\"M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z\"/><path d=\"M17 21v-8H7v8M7 3v5h8\"/>",
    "palette": "<path d=\"M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.7-3.1 1.8 1.8 0 0 1 1.5-2.9H19a2 2 0 0 0 2-2A9 9 0 0 0 12 3Z\"/><path d=\"M7.5 12h.01M10 7.5h.01M15 7.5h.01M17 12h.01\"/>",
    "more-horizontal": "<circle cx=\"5\" cy=\"12\" r=\"1\"/><circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/>",
    "sun": "<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42\"/>",
    "moon": "<path d=\"M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z\"/>",
    "compass": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3 6.3-2.1Z\"/>",
    "globe": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20\"/>",
    "layers": "<path d=\"m12 2 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 17l9 5 9-5\"/>",
    "lock": "<rect x=\"4\" y=\"11\" width=\"16\" height=\"11\" rx=\"2\"/><path d=\"M8 11V7a4 4 0 1 1 8 0v4\"/>",
    "unlock": "<rect x=\"4\" y=\"11\" width=\"16\" height=\"11\" rx=\"2\"/><path d=\"M8 11V7a4 4 0 0 1 7.5-2\"/>",
    "cloud-rain": '<path d="M6 15a6 6 0 1 1 11-6 4 4 0 0 1 1 8M9 14l-2 5m7-5-3 8m7-3-1 3"/>',
    "snowflake": '<path d="M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 10l4-1-1-4m12 14-1-4 4-1M3 14l4 1-1 4M18 5l-1 4 4 1"/>',
    "wind": '<path d="M3 8h9a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M5 16h8a3 3 0 1 1-3 3"/>',
    "plus": "<path d=\"M12 5v14M5 12h14\"/>",
    "minus": "<path d=\"M5 12h14\"/>",
    "maximize-2": "<path d=\"M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7\"/>",
    "minimize-2": "<path d=\"M4 14h6v6M20 10h-6V4M10 14l-7 7m17-17-7 7\"/>",
    "locate-fixed": "<path d=\"M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z\"/><path d=\"M12 2v2m0 16v2M2 12h2m16 0h2\"/>",
    "navigation": "<path d=\"m3 11 19-9-9 19-2-8-8-2Z\"/>",
    "route": "<circle cx=\"6\" cy=\"19\" r=\"3\"/><path d=\"M9 19h2a4 4 0 0 0 4-4V9a4 4 0 0 1 4-4h2\"/><circle cx=\"19\" cy=\"5\" r=\"3\"/>",
    "map-pin": "<path d=\"M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z\"/><circle cx=\"12\" cy=\"10\" r=\"2.5\"/>",
    "building-2": "<path d=\"M6 22V3h12v19M3 22h18M9 7h2m2 0h2M9 11h2m2 0h2M9 15h2m2 0h2M10 22v-3h4v3\"/>",
    "door-open": "<path d=\"M13 4H6a2 2 0 0 0-2 2v16h13V6a2 2 0 0 0-2-2Z\"/><path d=\"M17 22V6l4-2v18M10 12h.01\"/>",
    "grid": "<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/>",
    "move": "<path d=\"M5 9 2 12l3 3M9 5l3-3 3 3m4 4 3 3-3 3m-4 4-3 3-3-3M2 12h20M12 2v20\"/>",
    "type": "<path d=\"M4 7V4h16v3M9 20h6M12 4v16\"/>",
    "search": "<circle cx=\"11\" cy=\"11\" r=\"8\"/><path d=\"m21 21-4.35-4.35\"/>",
    "filter": "<path d=\"M4 7h16M7 12h10m-7 5h4\"/>",
    "pencil": "<path d=\"m16 4 4 4M4 20l4-.8L19 8a2.8 2.8 0 0 0-4-4L4 15l0 5Z\"/>",
    "trash-2": "<path d=\"M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6\"/>",
    "check": "<path d=\"m5 12 4 4L19 6\"/>",
    "x": "<path d=\"m18 6-12 12M6 6l12 12\"/>",
    "upload": "<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12\"/>",
    "download": "<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3\"/>",
    "copy": "<rect x=\"8\" y=\"8\" width=\"13\" height=\"13\" rx=\"2\"/><path d=\"M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3\"/>",
    "calendar": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M16 3v4M8 3v4M3 11h18\"/>",
    "cloud-sun": "<path d=\"M12 2v2m8 2-1.4 1.4M22 12h-2M4 12H2m3.4-6.6L4 4\"/><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M16 18a4 4 0 0 1 4-4 4 4 0 1 1 .5 8H7a4 4 0 1 1 1-7.9\"/>",
    "shield-check": "<path d=\"M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z\"/><path d=\"m9 12 2 2 4-4\"/>",
    "sliders-horizontal": "<path d=\"M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M2 14h4m4-6h4m4 8h4\"/>",
    "chevron-down": "<path d=\"m6 9 6 6 6-6\"/>",
    "chevron-right": "<path d=\"m9 18 6-6-6-6\"/>",
    "eye": "<path d=\"M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>",
    "eye-off": "<path d=\"m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8\"/><path d=\"M9.9 5.2A11 11 0 0 1 12 5c6.4 0 10 7 10 7a13 13 0 0 1-3 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10 10 0 0 0 3-.5\"/>",
    "info": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 11v5m0-8h.01\"/>",
    "alert-triangle": "<path d=\"m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z\"/><path d=\"M12 9v4m0 4h.01\"/>",
    "arrow-left": "<path d=\"m12 19-7-7 7-7M5 12h14\"/>",
    "folder-open": "<path d=\"M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v2H5l-2 8V7Zm0 12 2-8h17l-2 8H3Z\"/>"
  };

  window.lwIcon = function (name, opts) {
    var paths = icons[name];
    if (!paths) return "";
    opts = opts || {};
    var extraClass = typeof opts.className === "string" ? " " + opts.className.replace(/[^\w -]/g, "") : "";
    var size = Number(opts.size);
    var sizeAttrs = Number.isFinite(size) && size > 0 ? ' width="' + size + '" height="' + size + '"' : "";
    return '<svg class="lw-ico' + extraClass + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + sizeAttrs + '>' + paths + "</svg>";
  };

  window.hydrateLwIcons = function (root) {
    var scope = root || document;
    if (scope.matches && scope.matches("span[data-lw-icon]")) {
      var ownName = scope.getAttribute("data-lw-icon");
      if (!scope.firstElementChild) scope.innerHTML = window.lwIcon(ownName);
    }
    if (!scope.querySelectorAll) return;
    scope.querySelectorAll("span[data-lw-icon]").forEach(function (span) {
      if (!span.firstElementChild) span.innerHTML = window.lwIcon(span.getAttribute("data-lw-icon"));
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { window.hydrateLwIcons(document); }, { once: true });
  } else {
    window.hydrateLwIcons(document);
  }
})();