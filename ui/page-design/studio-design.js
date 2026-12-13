studioState.hideAddList = function() {
  studioState.addListOpen = false;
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

studioState.nodeAt = function(path) {
  var children = studioState.layoutChildren();
  var node = null;
  var i;
  if (!path.length) return null;
  for (i = 0; i < path.length; i++) {
    if (!children || path[i] < 0 || path[i] >= children.length) return undefined;
    node = children[path[i]];
    if (i + 1 === path.length) return node;
    if (!node || typeof node !== "object") return undefined;
    children = node.children;
  }
  return node;
};

studioState.parentList = function(path) {
  var parent;
  if (!path.length) return null;
  if (path.length === 1) return studioState.layoutChildren();
  parent = studioState.nodeAt(path.slice(0, path.length - 1));
  if (!parent || typeof parent !== "object" || !parent.children) return null;
  return parent.children;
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
  function walk(children, path) {
    var i;
    var node;
    var next;
    if (found || !children) return;
    for (i = 0; i < children.length; i++) {
      node = children[i];
      next = path.concat([i]);
      if (typeof node === "string") {
        if (node === id) found = next;
      } else if (node && typeof node === "object") {
        if (node.id === id) found = next;
        else if (node.children) walk(node.children, next);
      }
      if (found) return;
    }
  }
  if (!studioState.ui || !studioState.ui.ui || !studioState.ui.ui.window) return null;
  walk(studioState.layoutChildren(), []);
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

studioState.walkOutline = function(children, parent, depth, labels, paths) {
  var i;
  var pad = "";
  var node;
  var label;
  if (!children) return;
  for (i = 0; i < depth; i++) pad += "-- ";
  for (i = 0; i < children.length; i++) {
    node = children[i];
    if (typeof node === "string") label = pad + "link " + node;
    else label = pad + (node.type || "control") + " " + (node.id || "");
    labels.push(label);
    paths.push(parent.concat([i]));
    if (node && typeof node === "object" && node.children) {
      studioState.walkOutline(node.children, parent.concat([i]), depth + 1, labels, paths);
    }
  }
};

studioState.appendOutlineNode = function(path, depth, labels, paths) {
  var node = studioState.nodeAt(path);
  var pad = "";
  var i;
  var label;
  for (i = 0; i < depth; i++) pad += "-- ";
  if (typeof node === "string") label = pad + "link " + node;
  else if (node && typeof node === "object") label = pad + (node.type || "control") + " " + (node.id || "");
  else label = pad + "control";
  labels.push(label);
  paths.push(path.slice());
  if (node && typeof node === "object" && node.children) {
    studioState.walkOutline(node.children, path, depth + 1, labels, paths);
  }
};

studioState.refreshOutline = function() {
  var labels = ["Window"];
  var paths = [[]];
  var key;
  var index = 0;
  var i;
  var rootIds;
  var rootPath;
  var matched = false;
  if (!studioState.ui || !studioState.ui.ui || !studioState.ui.ui.window) {
    studioState.setChoices("outline", ["(none)"], 0);
    studioState.outlinePaths = [];
    dom.setText("form-path", "No window");
    return;
  }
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
  } else {
    studioState.walkOutline(studioState.layoutChildren(), [], 1, labels, paths);
  }
  studioState.outlinePaths = paths;
  key = studioState.pathKey(studioState.selectedPath);
  for (i = 0; i < paths.length; i++) {
    if (studioState.pathKey(paths[i]) === key) {
      index = i;
      matched = true;
    }
  }
  if (!matched && paths[0]) studioState.selectedPath = paths[0].slice();
  studioState.setChoices("outline", labels, index);
  dom.setText("form-path", studioState.describe(studioState.selectedPath));
};

studioState.paintDesigner = function() {
  studioState.refreshOutline();
  studioState.paintUiScripts();
  if (!studioState.ui || !studioState.ui.ui || !studioState.ui.ui.window) {
    studioState.clearProps();
  } else {
    studioState.fillProperties();
  }
  if (studioState.paintDesignWire) studioState.paintDesignWire();
};

studioState.toggleAddList = function() {
  if (!studioState.needUi()) return;
  studioState.hideScriptChoices();
  studioState.addListOpen = !studioState.addListOpen;
  dom.setVisible("add-kinds", studioState.addListOpen);
};

studioState.addKind = function() {
  var index;
  if (studioState.quiet || !studioState.addListOpen) return;
  index = dom.getSelectedIndex("add-kinds");
  if (index < 0 || index >= studioState.addKinds.length) return;
  studioState.addControl(studioState.addKinds[index]);
  studioState.hideAddList();
};

studioState.addControl = function(type) {
  var list;
  var node;
  var index;
  var parentPath;
  var selected;
  var before;
  if (!studioState.needUi()) return;
  node = studioState.blank(type);
  if (!node) return;
  if (!studioState.selectedPath.length) {
    list = studioState.layoutChildren();
    index = list.length;
    parentPath = [];
  } else {
    selected = studioState.nodeAt(studioState.selectedPath);
    if (studioState.isContainerNode(selected)) {
      if (!selected.children) selected.children = [];
      list = selected.children;
      index = list.length;
      parentPath = studioState.selectedPath.slice();
    } else {
      list = studioState.parentList(studioState.selectedPath);
      if (!list) return;
      index = studioState.selectedPath[studioState.selectedPath.length - 1] + 1;
      parentPath = studioState.selectedPath.slice(0, studioState.selectedPath.length - 1);
    }
  }
  if (index > list.length) index = list.length;
  before = studioState.beginChange();
  list.splice(index, 0, node);
  studioState.selectedPath = parentPath.concat([index]);
  studioState.finishChange(before);
  studioState.paintDesigner();
  dom.setStatus("Added " + type + ".");
};

studioState.deleteControl = function() {
  var list;
  var index;
  var before;
  if (!studioState.needUi()) return;
  if (!studioState.selectedPath.length) {
    studioState.message("Select a control to delete.");
    return;
  }
  list = studioState.parentList(studioState.selectedPath);
  index = studioState.selectedPath[studioState.selectedPath.length - 1];
  if (!list || index < 0 || index >= list.length) return;
  before = studioState.beginChange();
  list.splice(index, 1);
  studioState.selectedPath = studioState.selectedPath.slice(0, studioState.selectedPath.length - 1);
  studioState.finishChange(before);
  studioState.paintDesigner();
};

studioState.moveControl = function(delta) {
  var list;
  var index;
  var next;
  var item;
  var before;
  if (!studioState.needUi() || !studioState.selectedPath.length) return;
  list = studioState.parentList(studioState.selectedPath);
  index = studioState.selectedPath[studioState.selectedPath.length - 1];
  next = index + delta;
  if (!list || next < 0 || next >= list.length) return;
  before = studioState.beginChange();
  item = list[index];
  list[index] = list[next];
  list[next] = item;
  studioState.selectedPath = studioState.selectedPath.slice();
  studioState.selectedPath[studioState.selectedPath.length - 1] = next;
  studioState.finishChange(before);
  studioState.paintDesigner();
};

studioState.outlineChanged = function() {
  var index;
  if (studioState.quiet || !studioState.ui) return;
  index = dom.getSelectedIndex("outline");
  if (index < 0 || !studioState.outlinePaths[index]) return;
  studioState.selectedPath = studioState.outlinePaths[index].slice();
  studioState.fillProperties();
  dom.setText("form-path", studioState.describe(studioState.selectedPath));
  if (studioState.paintDesignWire) studioState.paintDesignWire();
};

studio.outlineChanged = studioState.outlineChanged;

studio.addControl = studioState.addControl;

studio.toggleAddList = studioState.toggleAddList;

studio.addKind = studioState.addKind;

studio.moveUp = function() { studioState.moveControl(-1); };

studio.moveDown = function() { studioState.moveControl(1); };

studio.deleteControl = studioState.deleteControl;
