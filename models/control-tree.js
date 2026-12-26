function StudioControlTree(stores, services) {
  var self = this;

  this.layoutChildren = function() {
    if (!stores.editor.ui.ui.window.layout.children) stores.editor.ui.ui.window.layout.children = [];
    return stores.editor.ui.ui.window.layout.children;
  };

  // A negative path index addresses leading, not children. -1 is the first leading control.
  this.pathCode = function(index, leading) {
    if (leading) return -(index + 1);
    return index;
  };

  this.pathSlot = function(index) {
    if (index < 0) return -index - 1;
    return index;
  };

  this.pathLeading = function(path) {
    var i;
    if (!path) return false;
    for (i = 0; i < path.length; i++) {
      if (path[i] < 0) return true;
    }
    return false;
  };

  this.nodeList = function(node, leading) {
    var list;
    if (!node || typeof node !== "object") return null;
    list = leading ? node.leading : node.children;
    if (!list || Object.prototype.toString.call(list) !== "[object Array]") return null;
    return list;
  };

  this.nodeAt = function(path) {
    var children = self.layoutChildren();
    var node = null;
    var leading = false;
    var slot;
    var i;
    if (!path.length) return null;
    for (i = 0; i < path.length; i++) {
      leading = path[i] < 0;
      slot = self.pathSlot(path[i]);
      if (i > 0) children = self.nodeList(node, leading);
      else if (leading) return undefined;
      if (!children || slot < 0 || slot >= children.length) return undefined;
      node = children[slot];
      if (i + 1 === path.length) return node;
      if (!node || typeof node !== "object") return undefined;
    }
    return node;
  };

  this.parentList = function(path) {
    var parent;
    var leading;
    if (!path.length) return null;
    leading = path[path.length - 1] < 0;
    if (path.length === 1) return leading ? null : self.layoutChildren();
    parent = self.nodeAt(path.slice(0, path.length - 1));
    return self.nodeList(parent, leading);
  };

  this.isContainerNode = function(node) {
    return !!node && typeof node === "object" &&
      (node.type === "group" || node.type === "panel" || node.type === "scrollPanel" ||
        node.type === "dialog");
  };

  this.pathKey = function(path) {
    return path.join(".");
  };

  this.collectIds = function(node, used) {
    var i;
    var controls;
    var ids;
    if (!node || typeof node !== "object") return;
    if (typeof node.id === "string") used[node.id] = true;
    if (node.leading && Object.prototype.toString.call(node.leading) === "[object Array]") {
      for (i = 0; i < node.leading.length; i++) self.collectIds(node.leading[i], used);
    }
    if (node.children) {
      for (i = 0; i < node.children.length; i++) self.collectIds(node.children[i], used);
    }
    controls = node.controls;
    if (controls && typeof controls === "object") {
      ids = services.utilities.keysOf(controls);
      for (i = 0; i < ids.length; i++) self.collectIds(controls[ids[i]], used);
    }
  };

  this.usedIds = function() {
    var used = {};
    if (stores.editor.ui && stores.editor.ui.ui) {
      self.collectIds(stores.editor.ui.ui.window ? stores.editor.ui.ui.window.layout : null, used);
      self.collectIds(stores.editor.ui.ui, used);
    }
    return used;
  };

  this.uniqueId = function(type) {
    var used = self.usedIds();
    var n = 1;
    var id = type + "1";
    while (used[id]) {
      n++;
      id = type + String(n);
    }
    return id;
  };

  this.blank = function(type) {
    var id = self.uniqueId(type);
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

  this.controlPath = function(id) {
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
        next = path.concat([self.pathCode(i, leading)]);
        if (typeof node === "string") {
          if (node === id) found = next;
        } else if (node && typeof node === "object") {
          if (node.id === id) found = next;
          else walkNode(node, next);
        }
        if (found) return;
      }
    }
    if (!stores.editor.ui || !stores.editor.ui.ui || !stores.editor.ui.ui.window) return null;
    walk(self.layoutChildren(), [], false);
    return found;
  };

  this.partFile = function(path) {
    var partState = stores.editor.uiPartState;
    if (!partState || partState.fragment || !partState.files || !partState.files[path]) return null;
    return partState.files[path];
  };

  this.outerPartIds = function(path) {
    var file = self.partFile(path);
    var ids;
    var located = [];
    var outer = [];
    var i;
    var j;
    var item;
    var other;
    var nested;
    if (!file) return [];
    ids = file.originalIds ? file.originalIds.slice() : services.utilities.keysOf(file.controls || {});
    for (i = 0; i < ids.length; i++) {
      item = self.controlPath(ids[i]);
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
        if (self.pathKey(other) === self.pathKey(located[i].path.slice(0, other.length))) nested = true;
      }
      if (!nested) outer.push(located[i].id);
    }
    return outer;
  };

  this.fragmentRootIds = function() {
    var children;
    var ids = [];
    var i;
    var node;
    if (!stores.editor.uiPartState || !stores.editor.uiPartState.fragment) return null;
    children = self.layoutChildren();
    for (i = 0; i < children.length; i++) {
      node = children[i];
      if (typeof node === "string") ids.push(node);
      else if (node && typeof node === "object" && node.id) ids.push(node.id);
    }
    return ids;
  };

  this.designRootList = function() {
    if (stores.editor.uiPartState && stores.editor.uiPartState.fragment) return self.fragmentRootIds();
    if (stores.designer.designFile) return stores.designer.designRootIds || [];
    return [];
  };

  this.describe = function(path) {
    var text = stores.designer.designFile || "Window";
    var start = 0;
    var roots;
    var rootPath;
    var i;
    var node;
    if (stores.designer.designFile) {
      roots = self.designRootList();
      for (i = 0; i < roots.length; i++) {
        rootPath = self.controlPath(roots[i]);
        if (!rootPath || !rootPath.length) continue;
        if (self.pathKey(rootPath) === self.pathKey(path.slice(0, rootPath.length))) {
          start = rootPath.length - 1;
          break;
        }
      }
    }
    for (i = start; i < path.length; i++) {
      node = self.nodeAt(path.slice(0, i + 1));
      if (typeof node === "string") text += " / " + node;
      else if (node && node.id) text += " / " + node.id;
      else text += " / " + String(i + 1);
    }
    return text;
  };

}
