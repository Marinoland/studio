studioState.hideAddList = function() {
  studioState.addListOpen = false;
  studioState.outlineAddPlace = "";
  studioState.outlineAddPath = null;
  dom.setVisible("add-kinds", false);
};

studioState.hideScriptChoices = function() {
  studioState.scriptChoicesOpen = false;
  studioState.scriptChoiceOwner = "";
  studioState.scriptChoicePaths = [];
  dom.setVisible("ui-script-choices", false);
};

studioState.projectScripts = function() {
  var out = [];
  var i;
  var path;
  for (i = 0; i < studioState.filePaths.length; i++) {
    path = studioState.filePaths[i];
    if (studioState.scriptPathOk(path)) out.push(path);
  }
  return out;
};

studioState.paintUiScripts = function() {
  var owner = studioState.scriptDocument ? studioState.scriptDocument() : null;
  var paths = owner ? studioState.scriptPaths(owner.doc, owner.path) : [];
  if (studioState.scriptChoicesOpen && (!owner || owner.path !== studioState.scriptChoiceOwner)) {
    studioState.hideScriptChoices();
  }
  studioState.uiScriptPaths = paths;
  studioState.setChoices("ui-scripts", paths, paths.length ? 0 : -1);
  dom.setText("ui-scripts-heading", owner ? "Scripts in " + owner.path : "Scripts");
};

studioState.includeSelectedScript = function() {
  var owner = studioState.scriptDocument();
  var index;
  var path;
  var paths;
  if (studioState.busy) return;
  if (!owner) {
    studioState.message("Open an interface before including a script.");
    return;
  }
  index = dom.getSelectedIndex("ui-script-choices");
  path = studioState.scriptChoicePaths[index];
  if (!path) {
    studioState.message("Select a JavaScript file to include.");
    return;
  }
  paths = studioState.scriptPaths(owner.doc, owner.path);
  if (studioState.indexOf(paths, path) >= 0) {
    studioState.hideScriptChoices();
    dom.setStatus(path + " is already included by " + owner.path + ".");
    return;
  }
  paths.push(path);
  studioState.writeScriptPaths(owner, paths);
  studioState.hideScriptChoices();
  studioState.paintUiScripts();
  dom.setStatus("Included " + path + " from " + owner.path + ".");
};

studioState.toggleScriptChoices = function() {
  var owner;
  var included;
  var available;
  var all;
  var i;
  if (studioState.busy) return;
  studioState.hideAddList();
  if (studioState.scriptChoicesOpen) {
    studioState.includeSelectedScript();
    return;
  }
  owner = studioState.scriptDocument();
  if (!owner) {
    studioState.message("Open an interface before including a script.");
    return;
  }
  included = studioState.scriptPaths(owner.doc, owner.path);
  all = studioState.projectScripts();
  available = [];
  for (i = 0; i < all.length; i++) {
    if (studioState.indexOf(included, all[i]) < 0) available.push(all[i]);
  }
  if (!available.length) {
    studioState.message("This project has no other JavaScript files to include.");
    return;
  }
  studioState.scriptChoicePaths = available;
  studioState.scriptChoiceOwner = owner.path;
  studioState.scriptChoicesOpen = true;
  studioState.setChoices("ui-script-choices", available, 0);
  dom.setVisible("ui-script-choices", true);
};

studioState.removeScript = function() {
  var owner;
  var paths;
  var index;
  var removed;
  if (studioState.busy) return;
  owner = studioState.scriptDocument();
  if (!owner) {
    studioState.message("Open an interface before changing its scripts.");
    return;
  }
  paths = studioState.scriptPaths(owner.doc, owner.path);
  index = dom.getSelectedIndex("ui-scripts");
  if (!paths.length || index < 0 || index >= paths.length) {
    studioState.message("Select a script to remove.");
    return;
  }
  removed = paths[index];
  paths.splice(index, 1);
  studioState.writeScriptPaths(owner, paths);
  studioState.paintUiScripts();
  dom.setStatus("Removed " + removed + " from " + owner.path + ".");
};

studio.toggleScriptChoices = studioState.toggleScriptChoices;
studio.removeScript = studioState.removeScript;

studioState.layoutChildren = function() {
  if (!studioState.ui.ui.window.layout.children) studioState.ui.ui.window.layout.children = [];
  return studioState.ui.ui.window.layout.children;
};

// A negative path index addresses leading, not children. -1 is the first leading control.
studioState.pathCode = function(index, leading) {
  if (leading) return -(index + 1);
  return index;
};

studioState.pathSlot = function(index) {
  if (index < 0) return -index - 1;
  return index;
};

studioState.pathLeading = function(path) {
  var i;
  if (!path) return false;
  for (i = 0; i < path.length; i++) {
    if (path[i] < 0) return true;
  }
  return false;
};

studioState.nodeList = function(node, leading) {
  var list;
  if (!node || typeof node !== "object") return null;
  list = leading ? node.leading : node.children;
  if (!list || Object.prototype.toString.call(list) !== "[object Array]") return null;
  return list;
};

studioState.nodeAt = function(path) {
  var children = studioState.layoutChildren();
  var node = null;
  var leading = false;
  var slot;
  var i;
  if (!path.length) return null;
  for (i = 0; i < path.length; i++) {
    leading = path[i] < 0;
    slot = studioState.pathSlot(path[i]);
    if (i > 0) children = studioState.nodeList(node, leading);
    else if (leading) return undefined;
    if (!children || slot < 0 || slot >= children.length) return undefined;
    node = children[slot];
    if (i + 1 === path.length) return node;
    if (!node || typeof node !== "object") return undefined;
  }
  return node;
};

studioState.parentList = function(path) {
  var parent;
  var leading;
  if (!path.length) return null;
  leading = path[path.length - 1] < 0;
  if (path.length === 1) return leading ? null : studioState.layoutChildren();
  parent = studioState.nodeAt(path.slice(0, path.length - 1));
  return studioState.nodeList(parent, leading);
};

studioState.isContainerNode = function(node) {
  return !!node && typeof node === "object" &&
    (node.type === "group" || node.type === "panel" || node.type === "scrollPanel" ||
      node.type === "dialog");
};

studioState.pathKey = function(path) {
  return path.join(".");
};

studioState.collectIds = function(node, used) {
  var i;
  var controls;
  var ids;
  if (!node || typeof node !== "object") return;
  if (typeof node.id === "string") used[node.id] = true;
  if (node.leading && Object.prototype.toString.call(node.leading) === "[object Array]") {
    for (i = 0; i < node.leading.length; i++) studioState.collectIds(node.leading[i], used);
  }
  if (node.children) {
    for (i = 0; i < node.children.length; i++) studioState.collectIds(node.children[i], used);
  }
  controls = node.controls;
  if (controls && typeof controls === "object") {
    ids = studioState.keysOf(controls);
    for (i = 0; i < ids.length; i++) studioState.collectIds(controls[ids[i]], used);
  }
};

studioState.usedIds = function() {
  var used = {};
  if (studioState.ui && studioState.ui.ui) {
    studioState.collectIds(studioState.ui.ui.window ? studioState.ui.ui.window.layout : null, used);
    studioState.collectIds(studioState.ui.ui, used);
  }
  return used;
};

studioState.uniqueId = function(type) {
  var used = studioState.usedIds();
  var n = 1;
  var id = type + "1";
  while (used[id]) {
    n++;
    id = type + String(n);
  }
  return id;
};

studioState.blank = function(type) {
  var id = studioState.uniqueId(type);
  if (type === "label") return { id: id, type: "label", text: "Label" };
  if (type === "button") return { id: id, type: "button", text: "Button", clickedText: "Button" };
  if (type === "textField") return { id: id, type: "textField", label: "Field", value: "" };
  if (type === "textArea") return { id: id, type: "textArea", label: "Notes", value: "" };
  if (type === "checkbox") return { id: id, type: "checkbox", label: "Option", checked: false };
  if (type === "slider") return { id: id, type: "slider", label: "Amount", min: 0, max: 100, value: 50 };
  if (type === "comboBox" || type === "list" || type === "radioGroup") {
    return { id: id, type: type, label: "Choice", options: ["One", "Two"], selectedIndex: 0 };
  }
  if (type === "group") return { id: id, type: "group", children: [], layout: { type: "vertical" } };
  if (type === "panel") return { id: id, type: "panel", children: [] };
  if (type === "scrollPanel") return { id: id, type: "scrollPanel", label: "Scroll", height: 160, children: [] };
  if (type === "graphics") return { id: id, type: "graphics", width: "100%", aspectRatio: 1.6 };
  if (type === "image") return { id: id, type: "image" };
  if (type === "wireframe") return { id: id, type: "wireframe" };
  if (type === "dialog") return { id: id, type: "dialog", label: "Dialog", children: [] };
  return null;
};

studioState.controlPath = function(id) {
  var found = null;
  function walkNode(node, path) {
    if (found || !node || typeof node !== "object") return;
    if (node.leading && Object.prototype.toString.call(node.leading) === "[object Array]") {
      walk(node.leading, path, true);
    }
    if (node.children) walk(node.children, path, false);
  }
  function walk(children, path, leading) {
    var i;
    var node;
    var next;
    if (found || !children) return;
    for (i = 0; i < children.length; i++) {
      node = children[i];
      next = path.concat([studioState.pathCode(i, leading)]);
      if (typeof node === "string") {
        if (node === id) found = next;
      } else if (node && typeof node === "object") {
        if (node.id === id) found = next;
        else walkNode(node, next);
      }
      if (found) return;
    }
  }
  if (!studioState.ui || !studioState.ui.ui || !studioState.ui.ui.window) return null;
  walk(studioState.layoutChildren(), [], false);
  return found;
};

studioState.partFile = function(path) {
  var state = studioState.uiPartState;
  if (!state || state.fragment || !state.files || !state.files[path]) return null;
  return state.files[path];
};

studioState.outerPartIds = function(path) {
  var file = studioState.partFile(path);
  var ids;
  var located = [];
  var outer = [];
  var i;
  var j;
  var item;
  var other;
  var nested;
  if (!file) return [];
  ids = file.originalIds ? file.originalIds.slice() : studioState.keysOf(file.controls || {});
  for (i = 0; i < ids.length; i++) {
    item = studioState.controlPath(ids[i]);
    if (item) located.push({ id: ids[i], path: item });
  }
  located.sort(function(a, b) {
    var n = Math.min(a.path.length, b.path.length);
    var index;
    for (index = 0; index < n; index++) {
      if (a.path[index] !== b.path[index]) return a.path[index] - b.path[index];
    }
    return a.path.length - b.path.length;
  });
  for (i = 0; i < located.length; i++) {
    nested = false;
    for (j = 0; j < located.length; j++) {
      if (i === j || located[j].path.length >= located[i].path.length) continue;
      other = located[j].path;
      if (studioState.pathKey(other) === studioState.pathKey(located[i].path.slice(0, other.length))) nested = true;
    }
    if (!nested) outer.push(located[i].id);
  }
  return outer;
};

studioState.fragmentRootIds = function() {
  var children;
  var ids = [];
  var i;
  var node;
  if (!studioState.uiPartState || !studioState.uiPartState.fragment) return null;
  children = studioState.layoutChildren();
  for (i = 0; i < children.length; i++) {
    node = children[i];
    if (typeof node === "string") ids.push(node);
    else if (node && typeof node === "object" && node.id) ids.push(node.id);
  }
  return ids;
};

studioState.designRootList = function() {
  if (studioState.uiPartState && studioState.uiPartState.fragment) return studioState.fragmentRootIds();
  if (studioState.designFile) return studioState.designRootIds || [];
  return [];
};

studioState.describe = function(path) {
  var text = studioState.designFile || "Window";
  var start = 0;
  var roots;
  var rootPath;
  var i;
  var node;
  if (studioState.designFile) {
    roots = studioState.designRootList();
    for (i = 0; i < roots.length; i++) {
      rootPath = studioState.controlPath(roots[i]);
      if (!rootPath || !rootPath.length) continue;
      if (studioState.pathKey(rootPath) === studioState.pathKey(path.slice(0, rootPath.length))) {
        start = rootPath.length - 1;
        break;
      }
    }
  }
  for (i = start; i < path.length; i++) {
    node = studioState.nodeAt(path.slice(0, i + 1));
    if (typeof node === "string") text += " / " + node;
    else if (node && node.id) text += " / " + node.id;
    else text += " / " + String(i + 1);
  }
  return text;
};

studioState.outlineFile = function(node) {
  var id = "";
  var state;
  if (typeof node === "string") id = node;
  else if (node && typeof node.id === "string") id = node.id;
  if (!id) return "";
  state = studioState.uiPartState;
  if (state && !state.fragment && state.idFile && state.idFile[id]) return state.idFile[id];
  return "";
};

studioState.outlineReference = function(node) {
  var file;
  var here;
  if (typeof node === "string") return true;
  if (!node || typeof node !== "object") return false;
  file = studioState.outlineFile(node);
  if (!file) return false;
  here = studioState.designFile || studioState.uiPath || "";
  return file !== here;
};

studioState.outlineStateKey = function(path) {
  var file = "";
  var node;
  var id = "";
  if (studioState.showingMenuFile && studioState.showingMenuFile()) {
    file = studioState.menuPath || "";
    id = "menu:" + studioState.pathKey(path || []);
  } else {
    file = studioState.designFile || studioState.uiPath || "";
    if (!path || !path.length) id = "#window";
    else if (studioState.nodeAt) {
      node = studioState.nodeAt(path);
      if (typeof node === "string") id = "ref:" + node;
      else if (node && typeof node.id === "string" && node.id) id = "id:" + node.id;
    }
    if (!id) id = "path:" + studioState.pathKey(path || []);
  }
  return file + "\n" + id;
};

studioState.outlineBranchOpen = function(path) {
  var key = studioState.outlineStateKey(path);
  /* A row the user has not collapsed stays open, so the outline does not
   * start folded. */
  if (!studioState.outlineOpen || !Object.prototype.hasOwnProperty.call(studioState.outlineOpen, key)) return true;
  return !!studioState.outlineOpen[key];
};

studioState.outlineQuery = "";

studioState.closedOutlineKeys = function() {
  var keys = [];
  var key;
  var open = studioState.outlineOpen || {};
  for (key in open) {
    if (!Object.prototype.hasOwnProperty.call(open, key)) continue;
    if (open[key] === false) keys.push(key);
  }
  keys.sort();
  return keys;
};

studioState.setOutlineOpen = function(key, open) {
  var current;
  if (!studioState.outlineOpen) studioState.outlineOpen = {};
  current = Object.prototype.hasOwnProperty.call(studioState.outlineOpen, key) ? !!studioState.outlineOpen[key] : true;
  if (current === !!open) return false;
  studioState.outlineOpen[key] = !!open;
  return true;
};

studioState.rememberOutline = function() {
  if (studioState.saveStudioSettings) studioState.saveStudioSettings();
};

studioState.outlineShowsChildren = function(path) {
  if (studioState.outlineQuery) return true;
  return studioState.outlineBranchOpen(path);
};

studioState.revealOutline = function(path) {
  var i;
  var changed = false;
  if (!path || !path.length) return;
  for (i = 0; i < path.length; i++) {
    if (studioState.setOutlineOpen(studioState.outlineStateKey(path.slice(0, i)), true)) changed = true;
  }
  if (changed) studioState.rememberOutline();
};

studioState.outlineTreeMark = function(branch, open) {
  if (!branch) return "  ";
  return open ? "\u25be " : "\u25b8 ";
};

studioState.outlineIndent = function(depth) {
  var text = "";
  var i;
  for (i = 0; i < depth; i++) text += "  ";
  return text;
};

studioState.menuIsBranch = function(path) {
  var node;
  if (!path || !path.length) return false;
  if (path.length === 1) return true;
  node = studioState.menuAt(path);
  return studioState.menuContainer(node);
};

studioState.outlineIsBranch = function(node, path) {
  if (studioState.showingMenuFile && studioState.showingMenuFile()) return studioState.menuIsBranch(path);
  if (!path || !path.length) return true;
  if (node == null || studioState.outlineReference(node)) return false;
  if (typeof node !== "object") return false;
  if (studioState.isContainerNode(node)) return true;
  if (node.leading && Object.prototype.toString.call(node.leading) === "[object Array]" && node.leading.length) {
    return true;
  }
  if (node.children && Object.prototype.toString.call(node.children) === "[object Array]" && node.children.length) {
    return true;
  }
  return false;
};

studioState.outlineText = function(node) {
  var name;
  var file;
  if (studioState.outlineReference(node)) {
    name = typeof node === "string" ? node : (node.id || "");
    file = studioState.outlineFile(node);
    return "ref: " + name + (file ? "  " + file : "");
  }
  if (node && typeof node === "object") return (node.type || "control") + " " + (node.id || "");
  return "control";
};

studioState.outlineChildCount = function(node, path) {
  var count = 0;
  if (studioState.showingMenuFile && studioState.showingMenuFile()) {
    if (!path || !path.length) return 0;
    node = studioState.menuAt(path);
    if (!node || !node.items || Object.prototype.toString.call(node.items) !== "[object Array]") return 0;
    return node.items.length;
  }
  if (!path || !path.length) {
    if (!studioState.ui || !studioState.ui.ui || !studioState.ui.ui.window) return 0;
    return studioState.layoutChildren().length;
  }
  if (!node || typeof node !== "object" || studioState.outlineReference(node)) return 0;
  if (node.leading && Object.prototype.toString.call(node.leading) === "[object Array]") count += node.leading.length;
  if (node.children && Object.prototype.toString.call(node.children) === "[object Array]") count += node.children.length;
  return count;
};

studioState.outlineCollapsedCount = function(node, path, branch, open) {
  if (!branch || open) return "";
  return " (" + studioState.outlineChildCount(node, path) + ")";
};

studioState.outlineRowLabel = function(node, path, depth) {
  var branch = studioState.outlineIsBranch(node, path);
  var open = branch && (studioState.outlineBranchOpen(path) || !!studioState.outlineQuery);
  return studioState.outlineIndent(depth) + studioState.outlineTreeMark(branch, open) +
    studioState.outlineText(node) + studioState.outlineCollapsedCount(node, path, branch, open);
};

studioState.menuRowLabel = function(kind, caption, path, depth) {
  var branch = studioState.menuIsBranch(path);
  var open = branch && (studioState.outlineBranchOpen(path) || !!studioState.outlineQuery);
  var line = studioState.outlineIndent(depth) + studioState.outlineTreeMark(branch, open) + (kind || "item");
  if (caption) line += "  " + caption;
  line += studioState.outlineCollapsedCount(null, path, branch, open);
  return line;
};

/* A selection made by opening the page is not a click. The first click on
 * that row confirms it, and the next click toggles a branch. */
studioState.claimOutlinePick = function(path) {
  var key = studioState.outlineStateKey(path || []);
  var fresh = studioState.outlinePickKey !== key;
  studioState.outlinePickKey = key;
  return fresh;
};

studioState.outlineToggle = function(path) {
  var key = studioState.outlineStateKey(path);
  var now = Date.now();
  if (!studioState.outlineOpen) studioState.outlineOpen = {};
  if (studioState.outlineToggleKey === key && now - studioState.outlineToggleAt < 400) return false;
  studioState.outlineToggleKey = key;
  studioState.outlineToggleAt = now;
  studioState.setOutlineOpen(key, !studioState.outlineBranchOpen(path));
  studioState.rememberOutline();
  return true;
};

studioState.walkKeyedList = function(list, parent, depth, labels, paths, leading) {
  var i;
  var node;
  var next;
  if (!list) return;
  for (i = 0; i < list.length; i++) {
    node = list[i];
    next = parent.concat([studioState.pathCode(i, leading)]);
    labels.push(studioState.outlineRowLabel(node, next, depth));
    paths.push(next);
    if (!studioState.outlineReference(node) && studioState.outlineShowsChildren(next)) {
      studioState.walkNodeLists(node, next, depth + 1, labels, paths);
    }
  }
};

studioState.walkNodeLists = function(node, path, depth, labels, paths) {
  if (!node || typeof node !== "object" || studioState.outlineReference(node)) return;
  if (node.leading && Object.prototype.toString.call(node.leading) === "[object Array]") {
    studioState.walkKeyedList(node.leading, path, depth, labels, paths, true);
  }
  if (node.children && Object.prototype.toString.call(node.children) === "[object Array]") {
    studioState.walkKeyedList(node.children, path, depth, labels, paths, false);
  }
};

studioState.walkOutline = function(children, parent, depth, labels, paths) {
  studioState.walkKeyedList(children, parent, depth, labels, paths, false);
};

studioState.appendOutlineNode = function(path, depth, labels, paths) {
  var node = studioState.nodeAt(path);
  labels.push(studioState.outlineRowLabel(node, path, depth));
  paths.push(path.slice());
  if (!studioState.outlineReference(node) && studioState.outlineShowsChildren(path)) {
    studioState.walkNodeLists(node, path, depth + 1, labels, paths);
  }
};

studioState.menuArray = function(create) {
  var state = studioState.uiPartState;
  if (state && state.menusFile && studioState.menuPath === state.menusFile &&
      studioState.ui && studioState.ui.ui) {
    if (!studioState.ui.ui.menus || Object.prototype.toString.call(studioState.ui.ui.menus) !== "[object Array]") {
      if (!create) return null;
      studioState.ui.ui.menus = [];
    }
    if (!studioState.previewDoc || !studioState.previewDoc.ui ||
        studioState.previewDoc.ui.menus !== studioState.ui.ui.menus) {
      studioState.previewDoc = { ui: { menus: studioState.ui.ui.menus } };
    }
    return studioState.ui.ui.menus;
  }
  if (!studioState.previewDoc || typeof studioState.previewDoc !== "object") {
    if (!create) return null;
    studioState.previewDoc = { ui: { menus: [] } };
  }
  if (!studioState.previewDoc.ui || typeof studioState.previewDoc.ui !== "object") {
    if (!create) return null;
    studioState.previewDoc.ui = {};
  }
  if (!studioState.previewDoc.ui.menus ||
      Object.prototype.toString.call(studioState.previewDoc.ui.menus) !== "[object Array]") {
    if (!create) return null;
    studioState.previewDoc.ui.menus = [];
  }
  return studioState.previewDoc.ui.menus;
};

studioState.syncMenuBaseline = function() {
  var state = studioState.uiPartState;
  var menus = studioState.menuArray(false);
  if (!state || state.menusFile !== studioState.menuPath || !menus) return;
  state.menus = JSON.parse(JSON.stringify(menus));
};

studioState.menuAt = function(path) {
  var menus = studioState.menuArray(false);
  var node;
  var i;
  if (!menus || !path || !path.length || path[0] < 0 || path[0] >= menus.length) return null;
  node = menus[path[0]];
  for (i = 1; i < path.length; i++) {
    if (!node || !node.items || path[i] < 0 || path[i] >= node.items.length) return null;
    node = node.items[path[i]];
  }
  return node;
};

studioState.menuParentList = function(path) {
  var menus = studioState.menuArray(false);
  var node;
  var i;
  if (!menus || !path || !path.length) return null;
  if (path.length === 1) return menus;
  node = menus[path[0]];
  for (i = 1; i < path.length - 1; i++) {
    if (!node || !node.items) return null;
    node = node.items[path[i]];
  }
  return node && node.items ? node.items : null;
};

studioState.menuContainer = function(node) {
  return !!(node && typeof node === "object" &&
    Object.prototype.toString.call(node.items) === "[object Array]");
};

studioState.menuCaption = function(node) {
  var text = studioState.itemText(node);
  if (text) return text;
  if (node && typeof node.label === "string") return studioState.oneLine(node.label, 48);
  return "";
};

studioState.describeMenu = function(path) {
  var text = studioState.menuPath || "Menus";
  var i;
  var node;
  var name;
  if (!path) return text;
  for (i = 0; i < path.length; i++) {
    node = studioState.menuAt(path.slice(0, i + 1));
    name = studioState.menuCaption(node);
    text += " / " + (name || String(i + 1));
  }
  return text;
};

studioState.appendMenuItems = function(items, parent, depth, labels, paths) {
  var i;
  var item;
  var next;
  if (!items) return;
  for (i = 0; i < items.length; i++) {
    item = items[i];
    next = parent.concat([i]);
    if (studioState.menuContainer(item)) {
      labels.push(studioState.menuRowLabel("menu", studioState.menuCaption(item), next, depth));
      paths.push(next);
      if (studioState.outlineShowsChildren(next)) {
        studioState.appendMenuItems(item.items, next, depth + 1, labels, paths);
      }
    } else {
      labels.push(studioState.menuRowLabel("item", studioState.menuCaption(item), next, depth));
      paths.push(next);
    }
  }
};

studioState.menuOutline = function(doc) {
  var labels = [];
  var paths = [];
  var menus;
  var i;
  var menu;
  var splash;
  if (!doc || typeof doc !== "object" || !doc.ui || typeof doc.ui !== "object") {
    return { labels: ["(not a ui document)"], paths: [null] };
  }
  menus = doc.ui.menus;
  if (!menus || Object.prototype.toString.call(menus) !== "[object Array]" || !menus.length) {
    labels.push("(empty)");
    paths.push(null);
  } else {
    for (i = 0; i < menus.length; i++) {
      menu = menus[i];
      labels.push(studioState.menuRowLabel("menu", studioState.menuCaption(menu), [i], 0));
      paths.push([i]);
      if (menu && menu.items && Object.prototype.toString.call(menu.items) === "[object Array]" &&
          studioState.outlineShowsChildren([i])) {
        studioState.appendMenuItems(menu.items, [i], 1, labels, paths);
      }
    }
  }
  splash = doc.ui.splash;
  if (splash && typeof splash === "object" && typeof splash.image === "string" && studioState.trim(splash.image)) {
    labels.push(studioState.menuRowLabel("splash", studioState.oneLine(splash.image, 80), null, 0));
    paths.push(null);
  }
  if (!labels.length) {
    labels.push("(empty)");
    paths.push(null);
  }
  return { labels: labels, paths: paths };
};

studioState.pruneOutline = function(labels, paths) {
  var query = studioState.outlineQuery || "";
  var keep = [];
  var nextLabels = [];
  var nextPaths = [];
  var i;
  var j;
  var text;
  var any = false;
  if (!query) return { labels: labels, paths: paths };
  for (i = 0; i < labels.length; i++) keep.push(false);
  for (i = 0; i < labels.length; i++) {
    text = String(labels[i] || "").toLowerCase();
    if (text.indexOf(query) < 0) continue;
    keep[i] = true;
    any = true;
    for (j = 0; j < paths.length; j++) {
      if (!paths[i] || !paths[j]) continue;
      if (!paths[j].length && paths[i].length) keep[j] = true;
      else if (studioState.pathInside(paths[i], paths[j])) keep[j] = true;
    }
  }
  if (!any) return { labels: ["(no matches)"], paths: [null] };
  for (i = 0; i < labels.length; i++) {
    if (!keep[i]) continue;
    nextLabels.push(labels[i]);
    nextPaths.push(paths[i]);
  }
  return { labels: nextLabels, paths: nextPaths };
};

studioState.refreshMenuOutline = function() {
  var labels;
  var built;
  var paths;
  var key;
  var index = 0;
  var i;
  var matched = false;
  studioState.menuArray(false);
  studioState.revealOutline(studioState.selectedPath);
  if (studioState.menuNote) {
    labels = [studioState.menuNote];
    paths = [null];
  } else if (studioState.previewDoc) {
    built = studioState.menuOutline(studioState.previewDoc);
    labels = built.labels;
    paths = built.paths;
  } else {
    labels = ["(loading)"];
    paths = [null];
  }
  built = studioState.pruneOutline(labels, paths);
  labels = built.labels;
  paths = built.paths;
  studioState.outlinePaths = paths;
  key = studioState.pathKey(studioState.selectedPath || []);
  for (i = 0; i < paths.length; i++) {
    if (paths[i] && studioState.pathKey(paths[i]) === key) {
      index = i;
      matched = true;
    }
  }
  if (!matched) {
    for (i = 0; i < paths.length; i++) {
      if (paths[i] && paths[i].length) {
        studioState.selectedPath = paths[i].slice();
        index = i;
        matched = true;
        break;
      }
    }
  }
  if (!matched) studioState.selectedPath = [];
  studioState.setChoices("outline", labels, index);
  dom.setText("form-path", studioState.selectedPath && studioState.selectedPath.length
    ? studioState.describeMenu(studioState.selectedPath)
    : (studioState.menuPath || "No interface"));
};

studioState.refreshOutline = function() {
  var labels = ["Window"];
  var paths = [[]];
  var key;
  var index = 0;
  var i;
  var rootIds;
  var rootPath;
  var windowOpen;
  var built;
  var matched = false;
  if (studioState.showingMenuFile && studioState.showingMenuFile()) {
    studioState.refreshMenuOutline();
    return;
  }
  if (!studioState.ui || !studioState.ui.ui || !studioState.ui.ui.window) {
    studioState.setChoices("outline", ["(none)"], 0);
    studioState.outlinePaths = [];
    dom.setText("form-path", "No window");
    return;
  }
  studioState.revealOutline(studioState.selectedPath);
  rootIds = studioState.designRootList();
  if (rootIds.length || studioState.designFile) {
    labels = [];
    paths = [];
    for (i = 0; i < rootIds.length; i++) {
      rootPath = studioState.controlPath(rootIds[i]);
      if (rootPath) studioState.appendOutlineNode(rootPath, 0, labels, paths);
    }
    if (!labels.length) {
      studioState.outlinePaths = [];
      studioState.setChoices("outline", ["(empty)"], 0);
      dom.setText("form-path", studioState.designFile || "No window");
      return;
    }
  } else if (studioState.outlineShowsChildren([])) {
    studioState.walkOutline(studioState.layoutChildren(), [], 1, labels, paths);
  }
  if (!(rootIds && rootIds.length) && !studioState.designFile) {
    windowOpen = studioState.outlineBranchOpen([]) || !!studioState.outlineQuery;
    labels[0] = studioState.outlineTreeMark(true, windowOpen) + "Window" +
      studioState.outlineCollapsedCount(null, [], true, windowOpen);
  }
  built = studioState.pruneOutline(labels, paths);
  labels = built.labels;
  paths = built.paths;
  studioState.outlinePaths = paths;
  key = studioState.pathKey(studioState.selectedPath);
  for (i = 0; i < paths.length; i++) {
    if (paths[i] && studioState.pathKey(paths[i]) === key) {
      index = i;
      matched = true;
    }
  }
  if (!matched && paths[0]) studioState.selectedPath = paths[0].slice();
  studioState.setChoices("outline", labels, index);
  dom.setText("form-path", studioState.describe(studioState.selectedPath));
};

studioState.paintDesigner = function() {
  var placeStatus;
  if (studioState.takePendingUiPlace) studioState.takePendingUiPlace();
  studioState.refreshOutline();
  studioState.paintUiScripts();
  if (studioState.showingMenuFile && studioState.showingMenuFile()) {
    if (studioState.selectedPath && studioState.selectedPath.length && studioState.fillMenuProperties) {
      studioState.fillMenuProperties();
    } else studioState.clearProps();
  } else if (!studioState.ui || !studioState.ui.ui || !studioState.ui.ui.window) {
    studioState.clearProps();
  } else {
    studioState.fillProperties();
  }
  // Filling the fields reports each value. Put the match location back afterward.
  placeStatus = studioState.uiPlaceStatus || "";
  studioState.uiPlaceStatus = "";
  if (placeStatus) dom.setStatus(placeStatus);
};

studioState.toggleAddList = function() {
  var menuFile = studioState.showingMenuFile && studioState.showingMenuFile();
  if (!menuFile && !studioState.needUi()) return;
  if (menuFile && !studioState.needProject()) return;
  studioState.hideScriptChoices();
  if (!studioState.addListOpen) {
    if (menuFile) {
      if (dom.setText) dom.setText("add-kinds", "Menu");
      studioState.setChoices("add-kinds", studioState.menuAddLabels, 0);
    } else {
      if (dom.setText) dom.setText("add-kinds", "Control");
      studioState.setChoices("add-kinds", studioState.controlAddLabels, 0);
    }
  }
  if (studioState.addListOpen) {
    studioState.outlineAddPlace = "";
    studioState.outlineAddPath = null;
  }
  studioState.addListOpen = !studioState.addListOpen;
  dom.setVisible("add-kinds", studioState.addListOpen);
};

studioState.addKind = function() {
  var index;
  var menuFile;
  var kinds;
  if (studioState.quiet || !studioState.addListOpen) return;
  index = dom.getSelectedIndex("add-kinds");
  menuFile = studioState.showingMenuFile && studioState.showingMenuFile();
  kinds = menuFile ? studioState.menuAddKinds : studioState.addKinds;
  if (index < 0 || !kinds || index >= kinds.length) return;
  if (menuFile) studioState.addMenuNode(kinds[index]);
  else studioState.addControl(kinds[index]);
  studioState.hideAddList();
};

studioState.blankMenu = function(kind) {
  if (kind === "menu") return { label: "Menu", items: [{ text: "Item", message: "Item" }] };
  if (kind === "submenu") return { text: "Menu", items: [{ text: "Item", message: "Item" }] };
  return { text: "Item", message: "Item" };
};

studioState.addMenuNode = function(kind) {
  var menus;
  var path;
  var selected;
  var list;
  var index;
  var parentPath;
  var node;
  var before;
  var name;
  var place;
  if (!studioState.needProject()) return;
  menus = studioState.menuArray(true);
  if (!menus) {
    studioState.message("This file has no menus.");
    return;
  }
  place = studioState.outlineAddPlace || "";
  path = place && studioState.outlineAddPath ? studioState.outlineAddPath.slice()
    : (studioState.selectedPath ? studioState.selectedPath.slice() : []);
  selected = path.length ? studioState.menuAt(path) : null;
  node = studioState.blankMenu(kind);
  if (place === "inside") {
    if (!selected || (path.length !== 1 && !studioState.menuContainer(selected))) {
      studioState.message("Choose a menu.");
      return;
    }
    if (kind === "menu") {
      studioState.message("Add a menu with Add after.");
      return;
    }
    if (!selected.items || Object.prototype.toString.call(selected.items) !== "[object Array]") selected.items = [];
    list = selected.items;
    index = list.length;
    parentPath = path.slice();
  } else if (place === "after") {
    if (!path.length) {
      studioState.message("Select a menu item.");
      return;
    }
    if (path.length === 1) {
      if (kind !== "menu") {
        studioState.message("Choose Add inside to add an item.");
        return;
      }
      list = menus;
      index = path[0] + 1;
      parentPath = [];
    } else if (kind === "menu") {
      studioState.message("A menu belongs at the top.");
      return;
    } else {
      list = studioState.menuParentList(path);
      if (!list) return;
      index = path[path.length - 1] + 1;
      parentPath = path.slice(0, path.length - 1);
    }
  } else if (kind === "menu") {
    list = menus;
    index = path.length ? path[0] + 1 : list.length;
    parentPath = [];
  } else if (selected && (path.length === 1 || studioState.menuContainer(selected))) {
    if (!selected.items || Object.prototype.toString.call(selected.items) !== "[object Array]") selected.items = [];
    list = selected.items;
    index = list.length;
    parentPath = path.slice();
  } else if (path.length) {
    list = studioState.menuParentList(path);
    if (!list) return;
    index = path[path.length - 1] + 1;
    parentPath = path.slice(0, path.length - 1);
  } else if (menus.length && menus[menus.length - 1] && studioState.menuContainer(menus[menus.length - 1])) {
    list = menus[menus.length - 1].items;
    index = list.length;
    parentPath = [menus.length - 1];
  } else {
    node = { label: "Menu", items: [node] };
    list = menus;
    index = menus.length;
    parentPath = [];
  }
  if (!list) return;
  if (index > list.length) index = list.length;
  before = studioState.beginChange();
  list.splice(index, 0, node);
  studioState.selectedPath = parentPath.concat([index]);
  studioState.syncMenuBaseline();
  studioState.finishChange(before);
  studioState.paintDesigner();
  name = kind === "menu" ? "menu" : (kind === "submenu" ? "submenu" : "item");
  dom.setStatus("Added " + name + ".");
};

studioState.addControl = function(type) {
  var list;
  var node;
  var index;
  var parentPath;
  var selected;
  var before;
  var raw;
  var leading;
  var place;
  var path;
  if (studioState.showingMenuFile && studioState.showingMenuFile()) {
    studioState.addMenuNode("item");
    return;
  }
  if (!studioState.needUi()) return;
  node = studioState.blank(type);
  if (!node) return;
  place = studioState.outlineAddPlace || "";
  path = place && studioState.outlineAddPath ? studioState.outlineAddPath.slice()
    : (studioState.selectedPath ? studioState.selectedPath.slice() : []);
  leading = false;
  if (place === "inside") {
    if (!path.length) {
      list = studioState.layoutChildren();
      index = list.length;
      parentPath = [];
    } else {
      selected = studioState.nodeAt(path);
      if (!selected || studioState.outlineReference(selected) || !studioState.isContainerNode(selected)) {
        studioState.message("Choose a container.");
        return;
      }
      if (!selected.children) selected.children = [];
      list = selected.children;
      index = list.length;
      parentPath = path.slice();
    }
  } else if (place === "after") {
    if (!path.length) {
      studioState.message("Choose a control.");
      return;
    }
    raw = path[path.length - 1];
    leading = raw < 0;
    list = studioState.parentList(path);
    if (!list) return;
    index = studioState.pathSlot(raw) + 1;
    parentPath = path.slice(0, path.length - 1);
  } else if (!path.length) {
    list = studioState.layoutChildren();
    index = list.length;
    parentPath = [];
  } else {
    selected = studioState.nodeAt(path);
    raw = path[path.length - 1];
    leading = raw < 0;
    if (!leading && studioState.isContainerNode(selected)) {
      if (!selected.children) selected.children = [];
      list = selected.children;
      index = list.length;
      parentPath = path.slice();
    } else {
      list = studioState.parentList(path);
      if (!list) return;
      index = studioState.pathSlot(raw) + 1;
      parentPath = path.slice(0, path.length - 1);
    }
  }
  if (index > list.length) index = list.length;
  before = studioState.beginChange();
  list.splice(index, 0, node);
  studioState.selectedPath = parentPath.concat([studioState.pathCode(index, leading)]);
  studioState.finishChange(before);
  studioState.paintDesigner();
  dom.setStatus("Added " + type + ".");
};

studioState.removedOutlineText = function(path) {
  var node;
  var caption;
  if (studioState.showingMenuFile && studioState.showingMenuFile()) {
    node = studioState.menuAt(path);
    caption = studioState.menuCaption(node);
    if (path.length > 1 && !studioState.menuContainer(node)) return caption ? "item " + caption : "item";
    return caption ? "menu " + caption : "menu";
  }
  node = path && path.length ? studioState.nodeAt(path) : null;
  return studioState.outlineText(node);
};

studioState.deleteMenuNode = function() {
  var path;
  var list;
  var index;
  var before;
  var removed;
  if (!studioState.needProject()) return;
  path = studioState.selectedPath ? studioState.selectedPath.slice() : [];
  if (!path.length) {
    studioState.message("Select a menu item to delete.");
    return;
  }
  list = studioState.menuParentList(path);
  index = path[path.length - 1];
  if (!list || index < 0 || index >= list.length) return;
  if (path.length > 1 && list.length <= 1) {
    studioState.message("A menu needs an item.");
    return;
  }
  removed = studioState.removedOutlineText(path);
  before = studioState.beginChange();
  list.splice(index, 1);
  studioState.selectedPath = path.slice(0, path.length - 1);
  studioState.syncMenuBaseline();
  studioState.finishChange(before);
  studioState.paintDesigner();
  dom.setStatus("Removed " + removed + ".");
};

studioState.deleteControl = function() {
  var list;
  var index;
  var before;
  var removed;
  if (studioState.showingMenuFile && studioState.showingMenuFile()) {
    studioState.deleteMenuNode();
    return;
  }
  if (!studioState.needUi()) return;
  if (!studioState.selectedPath.length) {
    studioState.message("Select a control to delete.");
    return;
  }
  list = studioState.parentList(studioState.selectedPath);
  index = studioState.pathSlot(studioState.selectedPath[studioState.selectedPath.length - 1]);
  if (!list || index < 0 || index >= list.length) return;
  removed = studioState.removedOutlineText(studioState.selectedPath);
  before = studioState.beginChange();
  list.splice(index, 1);
  studioState.selectedPath = studioState.selectedPath.slice(0, studioState.selectedPath.length - 1);
  studioState.finishChange(before);
  studioState.paintDesigner();
  dom.setStatus("Removed " + removed + ".");
};

studioState.moveMenuNode = function(delta) {
  var path;
  var list;
  var index;
  var next;
  var item;
  var before;
  if (!studioState.needProject()) return;
  path = studioState.selectedPath ? studioState.selectedPath.slice() : [];
  if (!path.length) return;
  list = studioState.menuParentList(path);
  index = path[path.length - 1];
  next = index + delta;
  if (!list || next < 0 || next >= list.length) return;
  before = studioState.beginChange();
  item = list[index];
  list[index] = list[next];
  list[next] = item;
  path[path.length - 1] = next;
  studioState.selectedPath = path;
  studioState.syncMenuBaseline();
  studioState.finishChange(before);
  studioState.paintDesigner();
};

studioState.moveControl = function(delta) {
  var list;
  var index;
  var next;
  var item;
  var before;
  var raw;
  if (studioState.showingMenuFile && studioState.showingMenuFile()) {
    studioState.moveMenuNode(delta);
    return;
  }
  if (!studioState.needUi() || !studioState.selectedPath.length) return;
  list = studioState.parentList(studioState.selectedPath);
  raw = studioState.selectedPath[studioState.selectedPath.length - 1];
  index = studioState.pathSlot(raw);
  next = index + delta;
  if (!list || next < 0 || next >= list.length) return;
  before = studioState.beginChange();
  item = list[index];
  list[index] = list[next];
  list[next] = item;
  studioState.selectedPath = studioState.selectedPath.slice();
  studioState.selectedPath[studioState.selectedPath.length - 1] = studioState.pathCode(next, raw < 0);
  studioState.finishChange(before);
  studioState.paintDesigner();
};

studioState.openDesignControl = function(file, id) {
  var located;
  var roots;
  if (!file || !id) {
    studioState.message("That control's file could not be found.");
    return;
  }
  if (file !== studioState.uiPath && !studioState.partFile(file)) {
    studioState.message("That control's file is not part of this interface.");
    return;
  }
  studioState.designFile = file === studioState.uiPath ? "" : file;
  if (!studioState.designFile) studioState.designRootIds = [];
  else studioState.designRootIds = studioState.outerPartIds(file);
  located = studioState.controlPath(id);
  if (!located && studioState.designRootIds.length) {
    roots = studioState.designRootIds;
    located = studioState.controlPath(roots[0]);
  }
  studioState.selectedPath = located ? located.slice() : [];
  studioState.shownPath = file;
  studioState.showPage("design");
  studioState.paintDesigner();
  if (studioState.refreshFiles) studioState.refreshFiles(function() {});
};

studioState.outlineChanged = function() {
  var index;
  var path;
  var node;
  var id;
  var same;
  if (studioState.quiet) return;
  if (studioState.showingMenuFile && studioState.showingMenuFile()) {
    index = dom.getSelectedIndex("outline");
    if (index < 0 || !studioState.outlinePaths[index]) {
      studioState.selectedPath = [];
      studioState.clearProps();
      dom.setText("form-path", studioState.menuPath || "Menus");
      return;
    }
    path = studioState.outlinePaths[index];
    same = studioState.pathsEqual(studioState.selectedPath, path);
    if (same && studioState.claimOutlinePick(path)) {
      studioState.selectedPath = path.slice();
      if (studioState.fillMenuProperties) studioState.fillMenuProperties();
      dom.setText("form-path", studioState.describeMenu(studioState.selectedPath));
      if (studioState.trackVisit) studioState.trackVisit();
      return;
    }
    if (same && studioState.menuIsBranch(path) && studioState.outlineToggle(path)) {
      studioState.refreshOutline();
      if (studioState.fillMenuProperties) studioState.fillMenuProperties();
      if (studioState.trackVisit) studioState.trackVisit();
      return;
    }
    if (!same) studioState.claimOutlinePick(path);
    studioState.selectedPath = path.slice();
    if (studioState.fillMenuProperties) studioState.fillMenuProperties();
    dom.setText("form-path", studioState.describeMenu(studioState.selectedPath));
    if (studioState.trackVisit) studioState.trackVisit();
    return;
  }
  if (!studioState.ui) return;
  index = dom.getSelectedIndex("outline");
  if (index < 0 || !studioState.outlinePaths[index]) return;
  path = studioState.outlinePaths[index];
  node = path.length ? studioState.nodeAt(path) : null;
  if (node && studioState.outlineReference(node)) {
    id = typeof node === "string" ? node : node.id;
    studioState.openDesignControl(studioState.outlineFile(node), id);
  } else {
    same = studioState.pathsEqual(studioState.selectedPath, path);
    if (same && studioState.claimOutlinePick(path)) {
      studioState.selectedPath = path.slice();
      studioState.fillProperties();
      dom.setText("form-path", studioState.describe(studioState.selectedPath));
      if (studioState.trackVisit) studioState.trackVisit();
      return;
    }
    if (same && studioState.outlineIsBranch(node, path) && studioState.outlineToggle(path)) {
      studioState.refreshOutline();
      studioState.fillProperties();
      if (studioState.trackVisit) studioState.trackVisit();
      return;
    }
    if (!same) studioState.claimOutlinePick(path);
    studioState.selectedPath = path.slice();
    studioState.fillProperties();
    dom.setText("form-path", studioState.describe(studioState.selectedPath));
  }
  if (studioState.trackVisit) studioState.trackVisit();
};

studioState.pathsEqual = function(a, b) {
  return studioState.pathKey(a || []) === studioState.pathKey(b || []);
};

studioState.selectOutline = function(path) {
  if (!path) return;
  studioState.claimOutlinePick(path);
  if (studioState.showingMenuFile && studioState.showingMenuFile()) {
    studioState.selectedPath = path.slice();
    if (studioState.fillMenuProperties) studioState.fillMenuProperties();
    if (dom.setText) dom.setText("form-path", studioState.describeMenu(studioState.selectedPath));
    if (studioState.trackVisit) studioState.trackVisit();
    return;
  }
  if (!studioState.ui) return;
  studioState.selectedPath = path.slice();
  studioState.fillProperties();
  if (dom.setText) dom.setText("form-path", studioState.describe(studioState.selectedPath));
  if (studioState.trackVisit) studioState.trackVisit();
};

/* Right-click selects the row and does not expand, collapse, or open a
 * reference. An empty click clears the recorded row. */
studioState.outlineMenuItem = function(text, message, fn) {
  return {
    text: text,
    message: message,
    action: { function: fn }
  };
};

studioState.outlineContextItems = function(path) {
  var items = [];
  var menu = !!(studioState.showingMenuFile && studioState.showingMenuFile());
  var node;
  var list;
  var index;
  var name;
  if (!path || !path.length) {
    if (!menu && path && !path.length && studioState.outlineCanEnter(path)) {
      items.push(studioState.outlineMenuItem("Add inside", "Add inside", "studio.addOutlineInside()"));
    }
    return items;
  }
  if (studioState.outlineCanEnter(path)) {
    items.push(studioState.outlineMenuItem("Add inside", "Add inside", "studio.addOutlineInside()"));
  }
  items.push(studioState.outlineMenuItem("Add after", "Add after", "studio.addOutlineAfter()"));
  if (menu) {
    list = studioState.menuParentList(path);
    index = path[path.length - 1];
  } else {
    list = studioState.parentList(path);
    index = studioState.pathSlot(path[path.length - 1]);
  }
  if (list && index > 0) {
    items.push(studioState.outlineMenuItem("Move up", "Move up", "studio.moveOutlineUp()"));
  }
  if (list && index >= 0 && index < list.length - 1) {
    items.push(studioState.outlineMenuItem("Move down", "Move down", "studio.moveOutlineDown()"));
  }
  if (!menu) {
    node = studioState.nodeAt(path);
    if (node && studioState.outlineReference(node)) {
      items.push(studioState.outlineMenuItem("Open", "Open", "studio.openOutline()"));
    }
    name = studioState.outlineText(node);
  } else {
    node = studioState.menuAt(path);
    name = studioState.menuCaption(node) || "item";
  }
  items.push(studioState.outlineMenuItem("Delete " + name, "Delete " + name, "studio.deleteOutline()"));
  return items;
};

studio.outlineContext = function(event) {
  var index;
  var path;
  function show(items) {
    if (!dom.setContextMenu) return;
    try { dom.setContextMenu("outline", items); } catch (error) {}
  }
  studioState.outlineContextIndex = -1;
  if (!event || typeof event.index !== "number") {
    show([]);
    return;
  }
  index = event.index;
  if (index < 0 || index !== Math.floor(index) ||
      !studioState.outlinePaths || index >= studioState.outlinePaths.length) {
    show([]);
    return;
  }
  path = studioState.outlinePaths[index];
  if (!path) {
    show([]);
    return;
  }
  studioState.outlineContextIndex = index;
  studioState.selectOutline(path);
  show(studioState.outlineContextItems(path));
};

studio.outlineFilter = function() {
  var value = "";
  if (studioState.quiet) return;
  try { value = dom.getValue("outline-filter") || ""; } catch (error) { return; }
  studioState.outlineQuery = String(value).replace(/^\s+|\s+$/g, "").toLowerCase();
  if (studioState.refreshOutline) studioState.refreshOutline();
};

studio.deleteOutline = function() {
  var index;
  var path;
  var menu;
  if (studioState.quiet || studioState.busy) return;
  menu = !!(studioState.showingMenuFile && studioState.showingMenuFile());
  index = studioState.outlineContextIndex;
  studioState.outlineContextIndex = -1;
  if (typeof index !== "number" || index < 0 ||
      !studioState.outlinePaths || !studioState.outlinePaths[index]) {
    studioState.message(menu ? "Select a menu item to delete." : "Select a control to delete.");
    return;
  }
  path = studioState.outlinePaths[index];
  if (!studioState.pathsEqual(studioState.selectedPath, path)) studioState.selectOutline(path);
  studio.deleteControl();
};

studioState.takeOutlineContext = function(emptyMessage) {
  var index = studioState.outlineContextIndex;
  var path;
  studioState.outlineContextIndex = -1;
  if (typeof index !== "number" || index < 0 ||
      !studioState.outlinePaths || !studioState.outlinePaths[index]) {
    studioState.message(emptyMessage);
    return null;
  }
  path = studioState.outlinePaths[index];
  return path.slice();
};

studioState.showAddList = function() {
  var menuFile;
  if (studioState.addListOpen) return;
  menuFile = studioState.showingMenuFile && studioState.showingMenuFile();
  if (!menuFile && !studioState.needUi()) return;
  if (menuFile && !studioState.needProject()) return;
  studioState.toggleAddList();
};

studio.beginOutlineAdd = function(place) {
  var menu;
  var path;
  if (studioState.quiet || studioState.busy) return;
  menu = !!(studioState.showingMenuFile && studioState.showingMenuFile());
  path = studioState.takeOutlineContext(menu ? "Select a menu item." : "Select a control.");
  if (!path) return;
  if (place === "inside") {
    if (!studioState.outlineCanEnter(path)) {
      studioState.message(menu ? "Choose a menu." : "Choose a container.");
      return;
    }
  } else if (!path.length) {
    studioState.message(menu ? "Select a menu item." : "Choose a control.");
    return;
  }
  studioState.outlineAddPlace = place;
  studioState.outlineAddPath = path.slice();
  studioState.selectOutline(path);
  studioState.showAddList();
  if (!studioState.addListOpen) {
    studioState.outlineAddPlace = "";
    studioState.outlineAddPath = null;
  }
};

studio.addOutlineInside = function() {
  studio.beginOutlineAdd("inside");
};

studio.addOutlineAfter = function() {
  studio.beginOutlineAdd("after");
};

studio.moveOutline = function(delta) {
  var menu;
  var path;
  if (studioState.quiet || studioState.busy) return;
  menu = !!(studioState.showingMenuFile && studioState.showingMenuFile());
  path = studioState.takeOutlineContext(menu ? "Select a menu item to move." : "Select a control to move.");
  if (!path) return;
  if (!path.length) {
    studioState.message(menu ? "Select a menu item to move." : "Select a control to move.");
    return;
  }
  studioState.selectOutline(path);
  if (delta < 0) studio.moveUp();
  else studio.moveDown();
};

studio.moveOutlineUp = function() {
  studio.moveOutline(-1);
};

studio.moveOutlineDown = function() {
  studio.moveOutline(1);
};

studio.openOutline = function() {
  var path;
  var node;
  var id;
  if (studioState.quiet || studioState.busy) return;
  path = studioState.takeOutlineContext("Select a referenced control.");
  if (!path) return;
  if (studioState.showingMenuFile && studioState.showingMenuFile()) {
    studioState.message("Select a referenced control.");
    return;
  }
  node = path.length ? studioState.nodeAt(path) : null;
  if (!node || !studioState.outlineReference(node)) {
    studioState.message("Select a referenced control.");
    return;
  }
  id = typeof node === "string" ? node : node.id;
  studioState.openDesignControl(studioState.outlineFile(node), id);
};

studioState.pathInside = function(path, outer) {
  var i;
  if (!outer || !outer.length || !path || path.length < outer.length) return false;
  for (i = 0; i < outer.length; i++) {
    if (path[i] !== outer[i]) return false;
  }
  return true;
};

studioState.outlineRow = function(path) {
  var paths = studioState.outlinePaths || [];
  var key = studioState.pathKey(path || []);
  var i;
  for (i = 0; i < paths.length; i++) {
    if (paths[i] && studioState.pathKey(paths[i]) === key) return i;
  }
  return -1;
};

studioState.lastOutlineRow = function(path) {
  var paths = studioState.outlinePaths || [];
  var best = studioState.outlineRow(path);
  var i;
  for (i = 0; i < paths.length; i++) {
    if (paths[i] && studioState.pathInside(paths[i], path)) best = i;
  }
  return best;
};

studioState.outlineChildList = function(parentPath, create) {
  var menu = studioState.showingMenuFile && studioState.showingMenuFile();
  var node;
  var layout;
  if (menu) {
    if (!parentPath || !parentPath.length) return studioState.menuArray(!!create);
    node = studioState.menuAt(parentPath);
    if (!node || typeof node !== "object") return null;
    if (!node.items || Object.prototype.toString.call(node.items) !== "[object Array]") {
      if (!create) return null;
      node.items = [];
    }
    return node.items;
  }
  if (!studioState.ui || !studioState.ui.ui || !studioState.ui.ui.window) return null;
  if (!parentPath || !parentPath.length) {
    layout = studioState.ui.ui.window.layout;
    if (!layout) return null;
    if (!layout.children || Object.prototype.toString.call(layout.children) !== "[object Array]") {
      if (!create) return null;
      layout.children = [];
    }
    return layout.children;
  }
  node = studioState.nodeAt(parentPath);
  if (!node || typeof node !== "object") return null;
  if (!node.children || Object.prototype.toString.call(node.children) !== "[object Array]") {
    if (!create) return null;
    node.children = [];
  }
  return node.children;
};

studioState.outlineCanEnter = function(path) {
  var node;
  if (studioState.showingMenuFile && studioState.showingMenuFile()) {
    if (!path || !path.length) return false;
    node = studioState.menuAt(path);
    return path.length === 1 || studioState.menuContainer(node);
  }
  if (!path || !path.length) return true;
  node = studioState.nodeAt(path);
  if (!node || typeof node !== "object" || studioState.outlineReference(node)) return false;
  return studioState.isContainerNode(node);
};

studioState.outlineCanDrag = function(index) {
  var path = studioState.outlinePaths && studioState.outlinePaths[index];
  var menu;
  var node;
  studioState.outlineDragPath = null;
  studioState.outlineDrop = null;
  if (!path || !path.length) return false;
  if (studioState.pathLeading(path)) return false;
  menu = studioState.showingMenuFile && studioState.showingMenuFile();
  if (menu) {
    if (!studioState.menuAt(path)) return false;
  } else {
    if (!studioState.ui || !studioState.ui.ui || !studioState.ui.ui.window) return false;
    node = studioState.nodeAt(path);
    if (node === undefined || node === null) return false;
  }
  studioState.outlineDragPath = path.slice();
  return true;
};

studioState.outlineDropTarget = function(fromIndex, overIndex, place) {
  var fromPath = studioState.outlineDragPath
    ? studioState.outlineDragPath.slice()
    : (studioState.outlinePaths && studioState.outlinePaths[fromIndex]
      ? studioState.outlinePaths[fromIndex].slice() : null);
  var overPath;
  var parentPath;
  var destIndex;
  var menu;
  var fromParent;
  var fromList;
  var fromAt;
  var next;
  var row;
  var mark;
  var markPlace;
  if (!fromPath || !fromPath.length) return null;
  if (!studioState.outlinePaths || overIndex < 0 || overIndex >= studioState.outlinePaths.length) return null;
  overPath = studioState.outlinePaths[overIndex];
  if (!overPath) return null;
  if (studioState.pathLeading(fromPath) || studioState.pathLeading(overPath)) return null;
  menu = studioState.showingMenuFile && studioState.showingMenuFile();
  if (place === "into") {
    if (!studioState.outlineCanEnter(overPath)) return null;
    if (studioState.pathInside(overPath, fromPath)) return null;
    if (menu && fromPath.length === 1) return null;
    parentPath = overPath.slice();
    fromList = studioState.outlineChildList(parentPath, false);
    destIndex = fromList ? fromList.length : 0;
  } else if (place === "before" || place === "after") {
    if (!overPath.length) return null;
    if (menu && fromPath.length === 1 && overPath.length !== 1) return null;
    if (menu && fromPath.length > 1 && overPath.length === 1) return null;
    if (studioState.pathInside(overPath, fromPath)) return null;
    parentPath = overPath.slice(0, overPath.length - 1);
    if (studioState.pathInside(parentPath, fromPath)) return null;
    destIndex = overPath[overPath.length - 1] + (place === "after" ? 1 : 0);
  } else {
    return null;
  }
  fromParent = fromPath.slice(0, fromPath.length - 1);
  fromAt = fromPath[fromPath.length - 1];
  fromList = studioState.outlineChildList(fromParent, false);
  if (menu && fromPath.length > 1 && fromList && fromList.length <= 1 &&
      !studioState.pathsEqual(parentPath, fromParent)) {
    return null;
  }
  if (studioState.pathsEqual(parentPath, fromParent) &&
      (destIndex === fromAt || destIndex === fromAt + 1)) {
    return null;
  }
  if (place === "into") {
    mark = overIndex;
    markPlace = "into";
  } else if (place === "before") {
    mark = overIndex;
    markPlace = "before";
  } else {
    next = overPath.slice();
    next[next.length - 1] = next[next.length - 1] + 1;
    row = studioState.outlineRow(next);
    if (row >= 0) {
      mark = row;
      markPlace = "before";
    } else {
      mark = studioState.lastOutlineRow(overPath);
      markPlace = "after";
      if (mark < 0) return null;
    }
  }
  return {
    parentPath: parentPath,
    index: destIndex,
    mark: mark,
    markPlace: markPlace,
    fromPath: fromPath.slice()
  };
};

/* Hovering into a collapsed branch opens it so the drop shows its children. */
studioState.expandOutlineDrop = function(overIndex, place) {
  var path;
  var key;
  var next;
  var sourceRow;
  if (place !== "into") return overIndex;
  if (!studioState.outlinePaths || overIndex < 0 || overIndex >= studioState.outlinePaths.length) return overIndex;
  path = studioState.outlinePaths[overIndex];
  if (!path || !studioState.outlineCanEnter(path) || studioState.outlineBranchOpen(path)) return overIndex;
  key = studioState.outlineStateKey(path);
  if (studioState.setOutlineOpen(key, true)) studioState.rememberOutline();
  studioState.refreshOutline();
  next = studioState.outlineRow(path);
  if (dom.setDragSource && studioState.outlineDragPath) {
    sourceRow = studioState.outlineRow(studioState.outlineDragPath);
    if (sourceRow >= 0) {
      try { dom.setDragSource("outline", sourceRow); } catch (error) {}
    }
  }
  return next >= 0 ? next : overIndex;
};

studioState.previewOutlineDrop = function(fromIndex, overIndex, place) {
  var drop;
  overIndex = studioState.expandOutlineDrop(overIndex, place);
  drop = studioState.outlineDropTarget(fromIndex, overIndex, place);
  studioState.outlineDrop = drop;
  if (dom.setDropMark) {
    if (drop) dom.setDropMark("outline", drop.mark, drop.markPlace);
    else dom.setDropMark("outline", -1, "");
  }
};

studioState.finishOutlineDrop = function() {
  var drop = studioState.outlineDrop;
  var fromPath;
  var fromParent;
  var fromList;
  var destList;
  var fromIndex;
  var destIndex;
  var node;
  var same;
  var before;
  studioState.outlineDrop = null;
  studioState.outlineDragPath = null;
  if (dom.setDropMark) dom.setDropMark("outline", -1, "");
  if (!drop) return;
  fromPath = drop.fromPath;
  fromParent = fromPath.slice(0, fromPath.length - 1);
  fromList = studioState.outlineChildList(fromParent, false);
  destList = studioState.outlineChildList(drop.parentPath, true);
  if (!fromList || !destList) return;
  fromIndex = fromPath[fromPath.length - 1];
  if (fromIndex < 0 || fromIndex >= fromList.length) return;
  destIndex = drop.index;
  if (destIndex < 0) destIndex = 0;
  if (destIndex > destList.length) destIndex = destList.length;
  same = fromList === destList;
  if (same && (destIndex === fromIndex || destIndex === fromIndex + 1)) return;
  if (studioState.showingMenuFile && studioState.showingMenuFile() &&
      fromPath.length > 1 && fromList.length <= 1 && !same) {
    return;
  }
  before = studioState.beginChange();
  node = fromList.splice(fromIndex, 1)[0];
  if (same && fromIndex < destIndex) destIndex--;
  if (destIndex > destList.length) destIndex = destList.length;
  destList.splice(destIndex, 0, node);
  studioState.selectedPath = drop.parentPath.concat([destIndex]);
  if (studioState.showingMenuFile && studioState.showingMenuFile()) studioState.syncMenuBaseline();
  else if (studioState.designFile && studioState.outerPartIds) {
    studioState.designRootIds = studioState.outerPartIds(studioState.designFile);
  }
  studioState.finishChange(before);
  studioState.paintDesigner();
};

studioState.outlineReorder = function(event) {
  var place = event && typeof event.place === "string" ? event.place : "";
  var index = event && typeof event.index === "number" ? event.index : -1;
  var from = event && typeof event.from === "number" ? event.from : -1;
  if (place === "start") return studioState.outlineCanDrag(index);
  if (place === "cancel") {
    studioState.outlineDrop = null;
    studioState.outlineDragPath = null;
    if (dom.setDropMark) dom.setDropMark("outline", -1, "");
    return false;
  }
  if (place === "before" || place === "after" || place === "into") {
    studioState.previewOutlineDrop(from, index, place);
    return false;
  }
  if (place === "drop") {
    studioState.finishOutlineDrop();
    return false;
  }
  return false;
};

studio.outlineReorder = studioState.outlineReorder;

studio.outlineChanged = studioState.outlineChanged;

studio.addControl = studioState.addControl;

studio.toggleAddList = function() {
  studioState.outlineAddPlace = "";
  studioState.outlineAddPath = null;
  studioState.toggleAddList();
};

studio.addKind = studioState.addKind;

studio.moveUp = function() { studioState.moveControl(-1); };

studio.moveDown = function() { studioState.moveControl(1); };

studio.deleteControl = studioState.deleteControl;
