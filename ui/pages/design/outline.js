function StudioDesignOutline(stores, services, dom) {
  var controls = dom;
  var self = this;

  this.outlineFile = function(node) {
    var id = "";
    var partState;
    if (typeof node === "string") id = node;
    else if (node && typeof node.id === "string") id = node.id;
    if (!id) return "";
    partState = stores.editor.uiPartState;
    if (partState && !partState.fragment && partState.idFile && partState.idFile[id]) return partState.idFile[id];
    return "";
  };

  this.outlineReference = function(node) {
    var file;
    var here;
    if (typeof node === "string") return true;
    if (!node || typeof node !== "object") return false;
    file = self.outlineFile(node);
    if (!file) return false;
    here = stores.designer.designFile || stores.editor.uiPath || "";
    return file !== here;
  };

  this.outlineStateKey = function(path) {
    var file = "";
    var node;
    var id = "";
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) {
      file = stores.editor.menuPath || "";
      id = "menu:" + services.controlTree.pathKey(path || []);
    } else {
      file = stores.designer.designFile || stores.editor.uiPath || "";
      if (!path || !path.length) id = "#window";
      else if (services.controlTree.nodeAt) {
        node = services.controlTree.nodeAt(path);
        if (typeof node === "string") id = "ref:" + node;
        else if (node && typeof node.id === "string" && node.id) id = "id:" + node.id;
      }
      if (!id) id = "path:" + services.controlTree.pathKey(path || []);
    }
    return file + "\n" + id;
  };

  this.outlineBranchOpen = function(path) {
    var key = self.outlineStateKey(path);
    /* A row the user has not collapsed stays open, so the outline does not
     * start folded. */
    if (!stores.designer.outlineOpen || !Object.prototype.hasOwnProperty.call(stores.designer.outlineOpen, key)) return true;
    return !!stores.designer.outlineOpen[key];
  };

  stores.designer.outlineQuery = "";

  this.closedOutlineKeys = function() {
    var keys = [];
    var key;
    var open = stores.designer.outlineOpen || {};
    for (key in open) {
      if (!Object.prototype.hasOwnProperty.call(open, key)) continue;
      if (open[key] === false) keys.push(key);
    }
    keys.sort();
    return keys;
  };

  this.setOutlineOpen = function(key, open) {
    var current;
    if (!stores.designer.outlineOpen) stores.designer.outlineOpen = {};
    current = Object.prototype.hasOwnProperty.call(stores.designer.outlineOpen, key) ? !!stores.designer.outlineOpen[key] : true;
    if (current === !!open) return false;
    stores.designer.outlineOpen[key] = !!open;
    return true;
  };

  this.rememberOutline = function() {
    if (services.settingsController && services.settingsController.saveStudioSettings) services.settingsController.saveStudioSettings();
  };

  this.outlineShowsChildren = function(path) {
    if (stores.designer.outlineQuery) return true;
    return self.outlineBranchOpen(path);
  };

  this.revealOutline = function(path) {
    var i;
    var changed = false;
    if (!path || !path.length) return;
    for (i = 0; i < path.length; i++) {
      if (self.setOutlineOpen(self.outlineStateKey(path.slice(0, i)), true)) changed = true;
    }
    if (changed) self.rememberOutline();
  };

  this.claimOutlinePick = function(path) {
    var key = self.outlineStateKey(path || []);
    var fresh = stores.designer.outlinePickKey !== key;
    stores.designer.outlinePickKey = key;
    return fresh;
  };

  this.outlineToggle = function(path) {
    var key = self.outlineStateKey(path);
    var now = Date.now();
    if (!stores.designer.outlineOpen) stores.designer.outlineOpen = {};
    if (stores.designer.outlineToggleKey === key && now - stores.designer.outlineToggleAt < 400) return false;
    stores.designer.outlineToggleKey = key;
    stores.designer.outlineToggleAt = now;
    self.setOutlineOpen(key, !self.outlineBranchOpen(path));
    self.rememberOutline();
    return true;
  };

  this.refreshMenuOutline = function() {
    var labels;
    var built;
    var paths;
    var key;
    var index = 0;
    var i;
    var matched = false;
    services.menuTree.array(false);
    self.revealOutline(stores.designer.selectedPath);
    if (stores.editor.menuNote) {
      labels = [stores.editor.menuNote];
      paths = [null];
    } else if (stores.editor.previewDoc) {
      built = self.menuOutline(stores.editor.previewDoc);
      labels = built.labels;
      paths = built.paths;
    } else {
      labels = ["(loading)"];
      paths = [null];
    }
    built = self.pruneOutline(labels, paths);
    labels = built.labels;
    paths = built.paths;
    stores.designer.outlinePaths = paths;
    key = services.controlTree.pathKey(stores.designer.selectedPath || []);
    for (i = 0; i < paths.length; i++) {
      if (paths[i] && services.controlTree.pathKey(paths[i]) === key) {
        index = i;
        matched = true;
      }
    }
    if (!matched) {
      for (i = 0; i < paths.length; i++) {
        if (paths[i] && paths[i].length) {
          stores.designer.selectedPath = paths[i].slice();
          index = i;
          matched = true;
          break;
        }
      }
    }
    if (!matched) stores.designer.selectedPath = [];
    services.uiShell.setChoices("outline", labels, index);
    controls.setText("form-path", stores.designer.selectedPath && stores.designer.selectedPath.length
      ? self.describeMenu(stores.designer.selectedPath)
      : (stores.editor.menuPath || "No interface"));
  };

  this.refreshOutline = function() {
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
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) {
      self.refreshMenuOutline();
      return;
    }
    if (!stores.editor.ui || !stores.editor.ui.ui || !stores.editor.ui.ui.window) {
      services.uiShell.setChoices("outline", ["(none)"], 0);
      stores.designer.outlinePaths = [];
      controls.setText("form-path", "No window");
      return;
    }
    self.revealOutline(stores.designer.selectedPath);
    rootIds = services.controlTree.designRootList();
    if (rootIds.length || stores.designer.designFile) {
      labels = [];
      paths = [];
      for (i = 0; i < rootIds.length; i++) {
        rootPath = services.controlTree.controlPath(rootIds[i]);
        if (rootPath) self.appendOutlineNode(rootPath, 0, labels, paths);
      }
      if (!labels.length) {
        stores.designer.outlinePaths = [];
        services.uiShell.setChoices("outline", ["(empty)"], 0);
        controls.setText("form-path", stores.designer.designFile || "No window");
        return;
      }
    } else if (self.outlineShowsChildren([])) {
      self.walkOutline(services.controlTree.layoutChildren(), [], 1, labels, paths);
    }
    if (!(rootIds && rootIds.length) && !stores.designer.designFile) {
      windowOpen = self.outlineBranchOpen([]) || !!stores.designer.outlineQuery;
      labels[0] = self.outlineTreeMark(true, windowOpen) + "Window" +
        self.outlineCollapsedCount(null, [], true, windowOpen);
    }
    built = self.pruneOutline(labels, paths);
    labels = built.labels;
    paths = built.paths;
    stores.designer.outlinePaths = paths;
    key = services.controlTree.pathKey(stores.designer.selectedPath);
    for (i = 0; i < paths.length; i++) {
      if (paths[i] && services.controlTree.pathKey(paths[i]) === key) {
        index = i;
        matched = true;
      }
    }
    if (!matched && paths[0]) stores.designer.selectedPath = paths[0].slice();
    services.uiShell.setChoices("outline", labels, index);
    controls.setText("form-path", services.controlTree.describe(stores.designer.selectedPath));
  };

  var projection = new StudioOutlineProjection(stores, services, this);
  this.outlineTreeMark = projection.outlineTreeMark;
  this.outlineIndent = projection.outlineIndent;
  this.menuIsBranch = projection.menuIsBranch;
  this.outlineIsBranch = projection.outlineIsBranch;
  this.outlineText = projection.outlineText;
  this.outlineChildCount = projection.outlineChildCount;
  this.outlineCollapsedCount = projection.outlineCollapsedCount;
  this.outlineRowLabel = projection.outlineRowLabel;
  this.menuRowLabel = projection.menuRowLabel;
  this.walkKeyedList = projection.walkKeyedList;
  this.walkNodeLists = projection.walkNodeLists;
  this.walkOutline = projection.walkOutline;
  this.appendOutlineNode = projection.appendOutlineNode;
  this.menuCaption = projection.menuCaption;
  this.describeMenu = projection.describeMenu;
  this.appendMenuItems = projection.appendMenuItems;
  this.menuOutline = projection.menuOutline;
  this.pruneOutline = projection.pruneOutline;

}
