studioState.showAsset = function(path) {
  var resources = studioState.entry && studioState.entry.resources;
  var icon = studioState.entry && studioState.entry.application && studioState.entry.application.icon;
  var splash = studioState.ui && studioState.ui.ui && studioState.ui.ui.splash && studioState.ui.ui.splash.image;
  var info = path;
  info += "    Embedded: " + (resources && studioState.indexOf(resources, path) >= 0 ? "yes" : "no");
  info += "    Icon: " + (icon === path ? "yes" : "no");
  info += "    Splash: " + (splash === path ? "yes" : "no");
  dom.setText("asset-info", info);
  studioState.previewSerial++;
  var token = studioState.previewSerial;
  studioState.clearPreview();
  if (!studioState.isImage(path)) return;
  api.workspace.readBytes(studioState.project, path).then(function(data) {
    if (token !== studioState.previewSerial) return;
    dom.setImage("asset-preview", data);
  }, function(error) {
    if (token !== studioState.previewSerial) return;
    studioState.clearPreview();
    studioState.problem(error);
  });
};

studioState.clearPreview = function() {
  dom.setImage("asset-preview", "");
};

studioState.selectedAsset = function() {
  return studioState.assetPath;
};

studioState.selectAsset = function(path) {
  studioState.assetPath = path;
  studioState.shownPath = path;
  studioState.showAsset(path);
};

studioState.oneLine = function(text, limit) {
  var flat = studioState.trim(String(text == null ? "" : text).replace(/\s+/g, " "));
  if (limit > 3 && flat.length > limit) return flat.substring(0, limit - 3) + "...";
  return flat;
};

studioState.previewLine = function(depth, kind, id, detail) {
  var pad = "";
  var i;
  var line;
  for (i = 0; i < depth && i < 12; i++) pad += "-- ";
  line = pad + (kind || "control");
  if (id && studioState.trim(id)) line += " " + studioState.trim(id);
  if (detail && studioState.trim(detail)) line += "  " + studioState.trim(detail);
  return line;
};

studioState.controlDetail = function(node) {
  var parts = [];
  var caption = "";
  if (typeof node.text === "string" && studioState.trim(node.text)) caption = studioState.oneLine(node.text, 48);
  else if (typeof node.label === "string" && studioState.trim(node.label)) caption = studioState.oneLine(node.label, 48);
  else if (typeof node.title === "string" && studioState.trim(node.title)) caption = studioState.oneLine(node.title, 48);
  else if (typeof node.placeholder === "string" && studioState.trim(node.placeholder)) caption = studioState.oneLine(node.placeholder, 48);
  else if (typeof node.value === "string" && studioState.trim(node.value)) caption = studioState.oneLine(node.value, 48);
  if (caption) parts.push(caption);
  if (typeof node.backgroundColor === "string" && studioState.trim(node.backgroundColor)) {
    parts.push("bg " + studioState.oneLine(node.backgroundColor, 24));
  }
  if (typeof node.foregroundColor === "string" && studioState.trim(node.foregroundColor)) {
    parts.push("fg " + studioState.oneLine(node.foregroundColor, 24));
  }
  return parts.join("  ");
};

studioState.walkPreview = function(node, controls, depth, lines, seen, fallbackId) {
  var i;
  var children;
  var id;
  if (lines.length > 500) return;
  if (typeof node === "string") {
    if (controls && Object.prototype.hasOwnProperty.call(controls, node) && !seen[node]) {
      seen[node] = true;
      studioState.walkPreview(controls[node], controls, depth, lines, seen, node);
      return;
    }
    lines.push(studioState.previewLine(depth, "link", node, ""));
    return;
  }
  if (!node || typeof node !== "object") return;
  id = typeof node.id === "string" && studioState.trim(node.id) ? studioState.trim(node.id) : (fallbackId || "");
  if (id) seen[id] = true;
  lines.push(studioState.previewLine(depth, node.type || "control", id, studioState.controlDetail(node)));
  children = node.children;
  if (!children || Object.prototype.toString.call(children) !== "[object Array]") return;
  for (i = 0; i < children.length; i++) {
    studioState.walkPreview(children[i], controls, depth + 1, lines, seen);
  }
};

studioState.itemText = function(item) {
  if (!item || typeof item !== "object") return "";
  if (typeof item.text === "string" && studioState.trim(item.text)) return studioState.oneLine(item.text, 48);
  if (typeof item.label === "string" && studioState.trim(item.label)) return studioState.oneLine(item.label, 48);
  return "";
};

studioState.uiPreviewLines = function(doc) {
  var lines = [];
  var seen = {};
  var controls = null;
  var ids;
  var i;
  var j;
  var win;
  var detail;
  var menus;
  var menu;
  var items;
  var text;
  var children;
  if (!doc || typeof doc !== "object" || !doc.ui || typeof doc.ui !== "object") {
    return ["(not a ui document)"];
  }
  if (doc.ui.controls && typeof doc.ui.controls === "object") controls = doc.ui.controls;
  win = doc.ui.window;
  if (win && typeof win === "object") {
    detail = "";
    if (typeof win.title === "string" && studioState.trim(win.title)) detail = studioState.oneLine(win.title, 48);
    if (typeof win.width === "number" && typeof win.height === "number") {
      detail = detail ? detail + "  " + win.width + "x" + win.height : String(win.width) + "x" + win.height;
    }
    if (typeof win.backgroundColor === "string" && studioState.trim(win.backgroundColor)) {
      detail = detail ? detail + "  bg " + studioState.oneLine(win.backgroundColor, 24) : "bg " + studioState.oneLine(win.backgroundColor, 24);
    }
    lines.push(studioState.previewLine(0, "window", "", detail));
    children = win.layout && win.layout.children;
    if (children && Object.prototype.toString.call(children) === "[object Array]") {
      for (i = 0; i < children.length; i++) studioState.walkPreview(children[i], controls, 1, lines, seen);
    }
  }
  if (controls) {
    ids = studioState.keysOf(controls);
    ids.sort();
    for (i = 0; i < ids.length; i++) {
      if (seen[ids[i]]) continue;
      seen[ids[i]] = true;
      studioState.walkPreview(controls[ids[i]], controls, 0, lines, seen, ids[i]);
    }
  }
  menus = doc.ui.menus;
  if (menus && Object.prototype.toString.call(menus) === "[object Array]") {
    for (i = 0; i < menus.length; i++) {
      menu = menus[i];
      if (!menu || typeof menu !== "object") continue;
      lines.push(studioState.previewLine(0, "menu", "", studioState.itemText(menu) || (typeof menu.label === "string" ? studioState.oneLine(menu.label, 48) : "")));
      items = menu.items;
      if (!items || Object.prototype.toString.call(items) !== "[object Array]") continue;
      for (j = 0; j < items.length; j++) {
        text = studioState.itemText(items[j]);
        if (text) lines.push(studioState.previewLine(1, "item", "", text));
      }
    }
  }
  if (doc.ui.splash && typeof doc.ui.splash === "object" && typeof doc.ui.splash.image === "string" && studioState.trim(doc.ui.splash.image)) {
    lines.push(studioState.previewLine(0, "splash", "", studioState.oneLine(doc.ui.splash.image, 80)));
  }
  if (!lines.length) return ["(empty)"];
  if (lines.length > 500) {
    lines.length = 500;
    lines.push("(more)");
  }
  return lines;
};

studioState.showUiDocument = function(doc) {
  studioState.previewDoc = doc;
  studioState.setChoices("ui-preview", studioState.uiPreviewLines(doc), 0);
  if (studioState.paintPreviewWire) studioState.paintPreviewWire();
};

studioState.loadUiPreview = function(path) {
  var token;
  studioState.uiSerial++;
  token = studioState.uiSerial;
  studioState.uiPreviewPath = path;
  studioState.previewDoc = null;
  if (studioState.paintPreviewWire) studioState.paintPreviewWire();
  dom.setText("ui-path", path);
  studioState.setChoices("ui-preview", ["(loading)"], 0);
  studioState.showPage("ui");
  if (path === studioState.uiPath && studioState.ui) {
    studioState.showUiDocument(studioState.ui);
    return;
  }
  api.workspace.read(studioState.project, path).then(function(text) {
    var doc;
    if (token !== studioState.uiSerial) return;
    try {
      doc = JSON.parse(text);
    } catch (error) {
      studioState.setChoices("ui-preview", ["(invalid ui)"], 0);
      studioState.problem(error);
      return;
    }
    if (token !== studioState.uiSerial) return;
    studioState.showUiDocument(doc);
  }, function(error) {
    if (token !== studioState.uiSerial) return;
    studioState.setChoices("ui-preview", ["(unreadable)"], 0);
    studioState.problem(error);
  });
};

studio.removeAsset = function() {
  var path = studioState.selectedAsset();
  if (!studioState.needProject() || studioState.busy) return;
  if (!path) {
    studioState.message("Select an asset.");
    return;
  }
  if (!api.workspace.readBytes) {
    studioState.message("Removing a file is unavailable.");
    return;
  }
  studioState.busy = true;
  api.workspace.readBytes(studioState.project, path).then(function(data) {
    var before = studioState.beginChange();
    api.workspace.remove(studioState.project, path).then(function() {
      var at;
      studioState.busy = false;
      if (studioState.entry.resources && Object.prototype.toString.call(studioState.entry.resources) === "[object Array]") {
        at = studioState.indexOf(studioState.entry.resources, path);
        if (at >= 0) studioState.entry.resources.splice(at, 1);
        if (!studioState.entry.resources.length) delete studioState.entry.resources;
      }
      if (studioState.entry.application && studioState.entry.application.icon === path) {
        delete studioState.entry.application.icon;
      }
      if (studioState.ui && studioState.ui.ui && studioState.ui.ui.splash && studioState.ui.ui.splash.image === path) {
        delete studioState.ui.ui.splash;
      }
      studioState.finishChange(before, { restoreBytes: { path: path, data: data } });
      studioState.refreshFiles(function() {
        dom.setStatus("Removed " + path + ".");
      });
    }, function(error) {
      studioState.busy = false;
      studioState.problem(error);
    });
  }, function(error) {
    studioState.busy = false;
    studioState.problem(error);
  });
};

studio.toggleResource = function() {
  var path = studioState.selectedAsset();
  var at;
  var before;
  if (!studioState.needProject()) return;
  if (!path) {
    studioState.message("Select an asset.");
    return;
  }
  before = studioState.beginChange();
  if (!studioState.entry.resources || Object.prototype.toString.call(studioState.entry.resources) !== "[object Array]") studioState.entry.resources = [];
  at = studioState.indexOf(studioState.entry.resources, path);
  if (at >= 0) studioState.entry.resources.splice(at, 1);
  else studioState.entry.resources.push(path);
  if (!studioState.entry.resources.length) delete studioState.entry.resources;
  studioState.finishChange(before);
  studioState.showAsset(path);
};

studio.setIcon = function() {
  var path = studioState.selectedAsset();
  var before;
  if (!studioState.needProject()) return;
  if (!path || !studioState.isImage(path)) {
    studioState.message("Select a JPEG, PNG, or GIF file.");
    return;
  }
  before = studioState.beginChange();
  if (!studioState.entry.application || typeof studioState.entry.application !== "object") studioState.entry.application = {};
  studioState.entry.application.icon = path;
  studioState.finishChange(before);
  studioState.showAsset(path);
};

studio.setSplash = function() {
  var path = studioState.selectedAsset();
  var before;
  if (!studioState.needUi()) return;
  if (!path || !studioState.isImage(path)) {
    studioState.message("Select a JPEG, PNG, or GIF file.");
    return;
  }
  before = studioState.beginChange();
  if (!studioState.ui.ui.splash || typeof studioState.ui.ui.splash !== "object") studioState.ui.ui.splash = {};
  studioState.ui.ui.splash.image = path;
  studioState.finishChange(before);
  studioState.showAsset(path);
};
