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

studioState.indexControlFiles = function(doc, filePath, into) {
  var controls;
  var ids;
  var i;
  function walk(node) {
    var children;
    var child;
    var j;
    var id;
    if (!node || typeof node !== "object") return;
    if (typeof node.id === "string") {
      id = studioState.trim(node.id);
      if (id && !into[id]) into[id] = filePath;
    }
    children = node.children;
    if (!children || Object.prototype.toString.call(children) !== "[object Array]") return;
    for (j = 0; j < children.length; j++) {
      child = children[j];
      if (child && typeof child === "object") walk(child);
    }
  }
  if (!doc || !filePath || !into) return;
  controls = doc.ui && doc.ui.controls;
  if (controls && typeof controls === "object" && Object.prototype.toString.call(controls) !== "[object Array]") {
    ids = studioState.keysOf(controls);
    for (i = 0; i < ids.length; i++) {
      if (!into[ids[i]]) into[ids[i]] = filePath;
      if (controls[ids[i]] && typeof controls[ids[i]] === "object") walk(controls[ids[i]]);
    }
  }
  if (doc.ui && doc.ui.window && doc.ui.window.layout) walk(doc.ui.window.layout);
};

studioState.indexIncludedControls = function(doc, filePath, into, seen, depth, done) {
  var includes;
  var index;
  studioState.indexControlFiles(doc, filePath, into);
  includes = doc && doc.includes;
  if (!includes || Object.prototype.toString.call(includes) !== "[object Array]" || depth > 8 ||
      !api.workspace || !api.workspace.read) {
    done();
    return;
  }
  index = 0;
  function next() {
    var include;
    var child;
    if (index >= includes.length) {
      done();
      return;
    }
    include = includes[index];
    index++;
    if (typeof include !== "string" || !include) {
      next();
      return;
    }
    child = studioState.joinPath(filePath || "", include);
    if (!child || seen[child]) {
      next();
      return;
    }
    seen[child] = true;
    api.workspace.read(studioState.project, child).then(function(text) {
      var parsed = null;
      try {
        parsed = JSON.parse(text);
      } catch (error) {
        parsed = null;
      }
      if (!parsed) {
        next();
        return;
      }
      studioState.indexIncludedControls(parsed, child, into, seen, depth + 1, next);
    }, function() {
      next();
    });
  }
  next();
};

studioState.controlFileName = function(id, files) {
  var state;
  var path;
  if (!id) return "";
  if (studioState.uiPreviewPath && studioState.uiPreviewPath === studioState.uiPath) {
    state = studioState.uiPartState;
    if (state && !state.fragment && state.idFile && state.idFile[id]) return state.idFile[id];
  }
  path = files && files[id];
  return path || "";
};

studioState.walkPreview = function(node, controls, depth, lines, seen, fallbackId, files) {
  var i;
  var children;
  var id;
  var defined;
  if (lines.length > 500) return;
  if (typeof node === "string") {
    lines.push(studioState.previewLine(depth, "ref", node, studioState.controlFileName(node, files)));
    return;
  }
  if (!node || typeof node !== "object") return;
  id = typeof node.id === "string" && studioState.trim(node.id) ? studioState.trim(node.id) : (fallbackId || "");
  if (id) seen[id] = true;
  if (id && studioState.uiPreviewPath) {
    defined = studioState.controlFileName(id, files);
    if (defined && defined !== studioState.uiPreviewPath) {
      lines.push(studioState.previewLine(depth, "ref", id, defined));
      return;
    }
  }
  lines.push(studioState.previewLine(depth, node.type || "control", id, studioState.controlDetail(node)));
  children = node.children;
  if (!children || Object.prototype.toString.call(children) !== "[object Array]") return;
  for (i = 0; i < children.length; i++) {
    studioState.walkPreview(children[i], controls, depth + 1, lines, seen, "", files);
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
  var files = studioState.uiControlFiles;
  if (!doc || typeof doc !== "object" || !doc.ui || typeof doc.ui !== "object") {
    return ["(not a ui document)"];
  }
  if (!files) {
    files = {};
    studioState.indexControlFiles(doc, studioState.uiPreviewPath || "", files);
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
      for (i = 0; i < children.length; i++) studioState.walkPreview(children[i], controls, 1, lines, seen, "", files);
    }
  }
  if (controls) {
    ids = studioState.keysOf(controls);
    ids.sort();
    for (i = 0; i < ids.length; i++) {
      if (seen[ids[i]]) continue;
      seen[ids[i]] = true;
      studioState.walkPreview(controls[ids[i]], controls, 0, lines, seen, ids[i], files);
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

studioState.showingMenuFile = function() {
  return !!(studioState.menuPath && studioState.designFile === studioState.menuPath);
};

studioState.menuSource = function(path, fallback) {
  var state = studioState.uiPartState;
  if (state && state.menusFile === path && studioState.ui && studioState.ui.ui) {
    if (!studioState.ui.ui.menus || Object.prototype.toString.call(studioState.ui.ui.menus) !== "[object Array]") {
      studioState.ui.ui.menus = state.menus ? JSON.parse(JSON.stringify(state.menus)) : [];
    }
    return { ui: { menus: studioState.ui.ui.menus } };
  }
  return fallback || null;
};

studioState.showMenuFile = function(path, doc) {
  studioState.menuPath = path || "";
  studioState.uiPreviewPath = path || "";
  studioState.previewDoc = doc || null;
  studioState.menuNote = doc ? "" : "(loading)";
  studioState.uiControlFiles = null;
  studioState.shownPath = path || studioState.shownPath;
  studioState.designFile = path || "";
  studioState.designRootIds = [];
  studioState.selectedPath = [];
  if (studioState.hideAddList) studioState.hideAddList();
  studioState.showPage("design");
  if (studioState.paintDesigner) studioState.paintDesigner();
};

studioState.loadUiPreview = function(path) {
  var token;
  var state = studioState.uiPartState;
  if (state && state.menusFile === path) {
    studioState.showMenuFile(path, studioState.menuSource(path, { ui: { menus: state.menus || [] } }));
    return;
  }
  studioState.showMenuFile(path, null);
  token = studioState.uiSerial;
  api.workspace.read(studioState.project, path).then(function(text) {
    var doc;
    if (token !== studioState.uiSerial || studioState.menuPath !== path) return;
    try {
      doc = JSON.parse(text);
    } catch (error) {
      studioState.menuNote = "(invalid ui)";
      studioState.previewDoc = null;
      if (studioState.paintDesigner) studioState.paintDesigner();
      studioState.problem(error);
      return;
    }
    if (token !== studioState.uiSerial || studioState.menuPath !== path) return;
    studioState.previewDoc = doc;
    studioState.menuNote = "";
    if (studioState.paintDesigner) studioState.paintDesigner();
  }, function(error) {
    if (token !== studioState.uiSerial || studioState.menuPath !== path) return;
    studioState.menuNote = "(unreadable)";
    studioState.previewDoc = null;
    if (studioState.paintDesigner) studioState.paintDesigner();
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
