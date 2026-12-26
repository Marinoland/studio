function StudioDesignOutlineReordering(stores, services, dom) {
  var controls = dom;
  var dragPath = null;
  var drop = null;

  function outlineRow(path) {
    var paths = stores.designer.outlinePaths || [];
    var key = services.controlTree.pathKey(path || []);
    var i;
    for (i = 0; i < paths.length; i++) {
      if (paths[i] && services.controlTree.pathKey(paths[i]) === key) return i;
    }
    return -1;
  }

  function lastOutlineRow(path) {
    var paths = stores.designer.outlinePaths || [];
    var best = outlineRow(path);
    var i;
    for (i = 0; i < paths.length; i++) {
      if (paths[i] && services.designController.pathInside(paths[i], path)) best = i;
    }
    return best;
  }

  function childList(parentPath, create) {
    var menu = services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile();
    var node;
    var layout;
    if (menu) {
      if (!parentPath || !parentPath.length) return services.menuTree.array(!!create);
      node = services.menuTree.at(parentPath);
      if (!node || typeof node !== "object") return null;
      if (!node.items || Object.prototype.toString.call(node.items) !== "[object Array]") {
        if (!create) return null;
        node.items = [];
      }
      return node.items;
    }
    if (!stores.editor.ui || !stores.editor.ui.ui || !stores.editor.ui.ui.window) return null;
    if (!parentPath || !parentPath.length) {
      layout = stores.editor.ui.ui.window.layout;
      if (!layout) return null;
      if (!layout.children || Object.prototype.toString.call(layout.children) !== "[object Array]") {
        if (!create) return null;
        layout.children = [];
      }
      return layout.children;
    }
    node = services.controlTree.nodeAt(parentPath);
    if (!node || typeof node !== "object") return null;
    if (!node.children || Object.prototype.toString.call(node.children) !== "[object Array]") {
      if (!create) return null;
      node.children = [];
    }
    return node.children;
  }

  function canEnter(path) {
    var node;
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) {
      if (!path || !path.length) return false;
      node = services.menuTree.at(path);
      return path.length === 1 || services.menuTree.isContainer(node);
    }
    if (!path || !path.length) return true;
    node = services.controlTree.nodeAt(path);
    if (!node || typeof node !== "object" || services.designOutline.outlineReference(node)) return false;
    return services.controlTree.isContainerNode(node);
  }

  function canDrag(index) {
    var path = stores.designer.outlinePaths && stores.designer.outlinePaths[index];
    var menu;
    var node;
    dragPath = null;
    drop = null;
    if (!path || !path.length) return false;
    if (services.controlTree.pathLeading(path)) return false;
    menu = services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile();
    if (menu) {
      if (!services.menuTree.at(path)) return false;
    } else {
      if (!stores.editor.ui || !stores.editor.ui.ui || !stores.editor.ui.ui.window) return false;
      node = services.controlTree.nodeAt(path);
      if (node === undefined || node === null) return false;
    }
    dragPath = path.slice();
    return true;
  }

  function dropTarget(fromIndex, overIndex, place) {
    var fromPath = dragPath
      ? dragPath.slice()
      : (stores.designer.outlinePaths && stores.designer.outlinePaths[fromIndex]
        ? stores.designer.outlinePaths[fromIndex].slice() : null);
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
    if (!stores.designer.outlinePaths || overIndex < 0 || overIndex >= stores.designer.outlinePaths.length) return null;
    overPath = stores.designer.outlinePaths[overIndex];
    if (!overPath) return null;
    if (services.controlTree.pathLeading(fromPath) || services.controlTree.pathLeading(overPath)) return null;
    menu = services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile();
    if (place === "into") {
      if (!canEnter(overPath)) return null;
      if (services.designController.pathInside(overPath, fromPath)) return null;
      if (menu && fromPath.length === 1) return null;
      parentPath = overPath.slice();
      fromList = childList(parentPath, false);
      destIndex = fromList ? fromList.length : 0;
    } else if (place === "before" || place === "after") {
      if (!overPath.length) return null;
      if (menu && fromPath.length === 1 && overPath.length !== 1) return null;
      if (menu && fromPath.length > 1 && overPath.length === 1) return null;
      if (services.designController.pathInside(overPath, fromPath)) return null;
      parentPath = overPath.slice(0, overPath.length - 1);
      if (services.designController.pathInside(parentPath, fromPath)) return null;
      destIndex = overPath[overPath.length - 1] + (place === "after" ? 1 : 0);
    } else {
      return null;
    }
    fromParent = fromPath.slice(0, fromPath.length - 1);
    fromAt = fromPath[fromPath.length - 1];
    fromList = childList(fromParent, false);
    if (menu && fromPath.length > 1 && fromList && fromList.length <= 1 &&
        !services.designController.pathsEqual(parentPath, fromParent)) {
      return null;
    }
    if (services.designController.pathsEqual(parentPath, fromParent) &&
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
      row = outlineRow(next);
      if (row >= 0) {
        mark = row;
        markPlace = "before";
      } else {
        mark = lastOutlineRow(overPath);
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
  }

  function expandDrop(overIndex, place) {
    var path;
    var key;
    var next;
    var sourceRow;
    if (place !== "into") return overIndex;
    if (!stores.designer.outlinePaths || overIndex < 0 || overIndex >= stores.designer.outlinePaths.length) return overIndex;
    path = stores.designer.outlinePaths[overIndex];
    if (!path || !canEnter(path) || services.designOutline.outlineBranchOpen(path)) return overIndex;
    key = services.designOutline.outlineStateKey(path);
    if (services.designOutline.setOutlineOpen(key, true)) services.designOutline.rememberOutline();
    services.designOutline.refreshOutline();
    next = outlineRow(path);
    if (controls.setDragSource && dragPath) {
      sourceRow = outlineRow(dragPath);
      if (sourceRow >= 0) {
        try { controls.setDragSource("outline", sourceRow); } catch (error) {}
      }
    }
    return next >= 0 ? next : overIndex;
  }

  function previewDrop(fromIndex, overIndex, place) {
    overIndex = expandDrop(overIndex, place);
    drop = dropTarget(fromIndex, overIndex, place);
    if (controls.setDropMark) {
      if (drop) controls.setDropMark("outline", drop.mark, drop.markPlace);
      else controls.setDropMark("outline", -1, "");
    }
  }

  function finishDrop() {
    var currentDrop = drop;
    var fromPath;
    var fromParent;
    var fromList;
    var destList;
    var fromIndex;
    var destIndex;
    var node;
    var same;
    var before;
    drop = null;
    dragPath = null;
    if (controls.setDropMark) controls.setDropMark("outline", -1, "");
    if (!currentDrop) return;
    fromPath = currentDrop.fromPath;
    fromParent = fromPath.slice(0, fromPath.length - 1);
    fromList = childList(fromParent, false);
    destList = childList(currentDrop.parentPath, true);
    if (!fromList || !destList) return;
    fromIndex = fromPath[fromPath.length - 1];
    if (fromIndex < 0 || fromIndex >= fromList.length) return;
    destIndex = currentDrop.index;
    if (destIndex < 0) destIndex = 0;
    if (destIndex > destList.length) destIndex = destList.length;
    same = fromList === destList;
    if (same && (destIndex === fromIndex || destIndex === fromIndex + 1)) return;
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile() &&
        fromPath.length > 1 && fromList.length <= 1 && !same) {
      return;
    }
    before = services.historySnapshot.beginChange();
    node = fromList.splice(fromIndex, 1)[0];
    if (same && fromIndex < destIndex) destIndex--;
    if (destIndex > destList.length) destIndex = destList.length;
    destList.splice(destIndex, 0, node);
    stores.designer.selectedPath = currentDrop.parentPath.concat([destIndex]);
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) services.menuTree.syncBaseline();
    else if (stores.designer.designFile && services.controlTree.outerPartIds) {
      stores.designer.designRootIds = services.controlTree.outerPartIds(stores.designer.designFile);
    }
    services.historyController.finishChange(before);
    services.designController.paintDesigner();
  }

  this.canEnter = canEnter;

  this.reorder = function(event) {
    var place = event && typeof event.place === "string" ? event.place : "";
    var index = event && typeof event.index === "number" ? event.index : -1;
    var from = event && typeof event.from === "number" ? event.from : -1;
    if (place === "start") return canDrag(index);
    if (place === "cancel") {
      drop = null;
      dragPath = null;
      if (controls.setDropMark) controls.setDropMark("outline", -1, "");
      return false;
    }
    if (place === "before" || place === "after" || place === "into") {
      previewDrop(from, index, place);
      return false;
    }
    if (place === "drop") {
      finishDrop();
      return false;
    }
    return false;
  };
}
