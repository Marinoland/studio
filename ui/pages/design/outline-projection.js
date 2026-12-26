function StudioOutlineProjection(stores, services, outline) {
  var self = this;
  this.outlineTreeMark = function(branch, open) {
    if (!branch) return "  ";
    return open ? "\u25be " : "\u25b8 ";
  };

  this.outlineIndent = function(depth) {
    var text = "";
    var i;
    for (i = 0; i < depth; i++) text += "  ";
    return text;
  };

  this.menuIsBranch = function(path) {
    var node;
    if (!path || !path.length) return false;
    if (path.length === 1) return true;
    node = services.menuTree.at(path);
    return services.menuTree.isContainer(node);
  };

  this.outlineIsBranch = function(node, path) {
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) return self.menuIsBranch(path);
    if (!path || !path.length) return true;
    if (node == null || outline.outlineReference(node)) return false;
    if (typeof node !== "object") return false;
    if (services.controlTree.isContainerNode(node)) return true;
    if (node.leading && Object.prototype.toString.call(node.leading) === "[object Array]" && node.leading.length) {
      return true;
    }
    if (node.children && Object.prototype.toString.call(node.children) === "[object Array]" && node.children.length) {
      return true;
    }
    return false;
  };

  this.outlineText = function(node) {
    var name;
    var file;
    if (outline.outlineReference(node)) {
      name = typeof node === "string" ? node : (node.id || "");
      file = outline.outlineFile(node);
      return "ref: " + name + (file ? "  " + file : "");
    }
    if (node && typeof node === "object") return (node.type || "control") + " " + (node.id || "");
    return "control";
  };

  this.outlineChildCount = function(node, path) {
    var count = 0;
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) {
      if (!path || !path.length) return 0;
      node = services.menuTree.at(path);
      if (!node || !node.items || Object.prototype.toString.call(node.items) !== "[object Array]") return 0;
      return node.items.length;
    }
    if (!path || !path.length) {
      if (!stores.editor.ui || !stores.editor.ui.ui || !stores.editor.ui.ui.window) return 0;
      return services.controlTree.layoutChildren().length;
    }
    if (!node || typeof node !== "object" || outline.outlineReference(node)) return 0;
    if (node.leading && Object.prototype.toString.call(node.leading) === "[object Array]") count += node.leading.length;
    if (node.children && Object.prototype.toString.call(node.children) === "[object Array]") count += node.children.length;
    return count;
  };

  this.outlineCollapsedCount = function(node, path, branch, open) {
    if (!branch || open) return "";
    return " (" + self.outlineChildCount(node, path) + ")";
  };

  this.outlineRowLabel = function(node, path, depth) {
    var branch = self.outlineIsBranch(node, path);
    var open = branch && (outline.outlineBranchOpen(path) || !!stores.designer.outlineQuery);
    return self.outlineIndent(depth) + self.outlineTreeMark(branch, open) +
      self.outlineText(node) + self.outlineCollapsedCount(node, path, branch, open);
  };

  this.menuRowLabel = function(kind, caption, path, depth) {
    var branch = self.menuIsBranch(path);
    var open = branch && (outline.outlineBranchOpen(path) || !!stores.designer.outlineQuery);
    var line = self.outlineIndent(depth) + self.outlineTreeMark(branch, open) + (kind || "item");
    if (caption) line += "  " + caption;
    line += self.outlineCollapsedCount(null, path, branch, open);
    return line;
  };

  /* A selection made by opening the page is not a click. The first click on
   * that row confirms it, and the next click toggles a branch. */
  this.walkKeyedList = function(list, parent, depth, labels, paths, leading) {
    var i;
    var node;
    var next;
    if (!list) return;
    for (i = 0; i < list.length; i++) {
      node = list[i];
      next = parent.concat([services.controlTree.pathCode(i, leading)]);
      labels.push(self.outlineRowLabel(node, next, depth));
      paths.push(next);
      if (!outline.outlineReference(node) && outline.outlineShowsChildren(next)) {
        self.walkNodeLists(node, next, depth + 1, labels, paths);
      }
    }
  };

  this.walkNodeLists = function(node, path, depth, labels, paths) {
    if (!node || typeof node !== "object" || outline.outlineReference(node)) return;
    if (node.leading && Object.prototype.toString.call(node.leading) === "[object Array]") {
      self.walkKeyedList(node.leading, path, depth, labels, paths, true);
    }
    if (node.children && Object.prototype.toString.call(node.children) === "[object Array]") {
      self.walkKeyedList(node.children, path, depth, labels, paths, false);
    }
  };

  this.walkOutline = function(children, parent, depth, labels, paths) {
    self.walkKeyedList(children, parent, depth, labels, paths, false);
  };

  this.appendOutlineNode = function(path, depth, labels, paths) {
    var node = services.controlTree.nodeAt(path);
    labels.push(self.outlineRowLabel(node, path, depth));
    paths.push(path.slice());
    if (!outline.outlineReference(node) && outline.outlineShowsChildren(path)) {
      self.walkNodeLists(node, path, depth + 1, labels, paths);
    }
  };

  this.menuCaption = function(node) {
    var text = services.uiPreviewModel.itemText(node);
    if (text) return text;
    if (node && typeof node.label === "string") return services.uiPreviewModel.oneLine(node.label, 48);
    return "";
  };

  this.describeMenu = function(path) {
    var text = stores.editor.menuPath || "Menus";
    var i;
    var node;
    var name;
    if (!path) return text;
    for (i = 0; i < path.length; i++) {
      node = services.menuTree.at(path.slice(0, i + 1));
      name = self.menuCaption(node);
      text += " / " + (name || String(i + 1));
    }
    return text;
  };

  this.appendMenuItems = function(items, parent, depth, labels, paths) {
    var i;
    var item;
    var next;
    if (!items) return;
    for (i = 0; i < items.length; i++) {
      item = items[i];
      next = parent.concat([i]);
      if (services.menuTree.isContainer(item)) {
        labels.push(self.menuRowLabel("menu", self.menuCaption(item), next, depth));
        paths.push(next);
        if (outline.outlineShowsChildren(next)) {
          self.appendMenuItems(item.items, next, depth + 1, labels, paths);
        }
      } else {
        labels.push(self.menuRowLabel("item", self.menuCaption(item), next, depth));
        paths.push(next);
      }
    }
  };

  this.menuOutline = function(doc) {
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
        labels.push(self.menuRowLabel("menu", self.menuCaption(menu), [i], 0));
        paths.push([i]);
        if (menu && menu.items && Object.prototype.toString.call(menu.items) === "[object Array]" &&
            outline.outlineShowsChildren([i])) {
          self.appendMenuItems(menu.items, [i], 1, labels, paths);
        }
      }
    }
    splash = doc.ui.splash;
    if (splash && typeof splash === "object" && typeof splash.image === "string" && services.utilities.trim(splash.image)) {
      labels.push(self.menuRowLabel("splash", services.uiPreviewModel.oneLine(splash.image, 80), null, 0));
      paths.push(null);
    }
    if (!labels.length) {
      labels.push("(empty)");
      paths.push(null);
    }
    return { labels: labels, paths: paths };
  };

  this.pruneOutline = function(labels, paths) {
    var query = stores.designer.outlineQuery || "";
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
        else if (services.designController.pathInside(paths[i], paths[j])) keep[j] = true;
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

}
