function StudioOutlineContextMenu(stores, services, dom, actions, design) {
  var controls = dom;
  var self = this;

  /* Right-click selects the row and does not expand, collapse, or open a
   * reference. An empty click clears the recorded row. */
  this.menuItem = function(text, message, fn) {
    return {
      text: text,
      message: message,
      action: { function: fn }
    };
  };

  this.contextItems = function(path) {
    var items = [];
    var menu = !!(services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile());
    var node;
    var list;
    var index;
    var name;
    if (!path || !path.length) {
      if (!menu && path && !path.length && services.outlineReordering.canEnter(path)) {
        items.push(self.menuItem("Add inside", "Add inside", "studio.addOutlineInside()"));
      }
      return items;
    }
    if (services.outlineReordering.canEnter(path)) {
      items.push(self.menuItem("Add inside", "Add inside", "studio.addOutlineInside()"));
    }
    items.push(self.menuItem("Add after", "Add after", "studio.addOutlineAfter()"));
    if (menu) {
      list = services.menuTree.parentList(path);
      index = path[path.length - 1];
    } else {
      list = services.controlTree.parentList(path);
      index = services.controlTree.pathSlot(path[path.length - 1]);
    }
    if (list && index > 0) {
      items.push(self.menuItem("Move up", "Move up", "studio.moveOutlineUp()"));
    }
    if (list && index >= 0 && index < list.length - 1) {
      items.push(self.menuItem("Move down", "Move down", "studio.moveOutlineDown()"));
    }
    if (!menu) {
      node = services.controlTree.nodeAt(path);
      if (node && services.designOutline.outlineReference(node)) {
        items.push(self.menuItem("Open", "Open", "studio.openOutline()"));
      }
      name = services.designOutline.outlineText(node);
    } else {
      node = services.menuTree.at(path);
      name = services.designOutline.menuCaption(node) || "item";
    }
    items.push(self.menuItem("Delete " + name, "Delete " + name, "studio.deleteOutline()"));
    return items;
  };

  this.outlineContext = function(event) {
    var index;
    var path;
    function show(items) {
      if (!controls.setContextMenu) return;
      try { controls.setContextMenu("outline", items); } catch (error) {}
    }
    stores.designer.outlineContextIndex = -1;
    if (!event || typeof event.index !== "number") {
      show([]);
      return;
    }
    index = event.index;
    if (index < 0 || index !== Math.floor(index) ||
        !stores.designer.outlinePaths || index >= stores.designer.outlinePaths.length) {
      show([]);
      return;
    }
    path = stores.designer.outlinePaths[index];
    if (!path) {
      show([]);
      return;
    }
    stores.designer.outlineContextIndex = index;
    design.selectOutline(path);
    show(self.contextItems(path));
  };

  this.takeContext = function(emptyMessage) {
    var index = stores.designer.outlineContextIndex;
    var path;
    stores.designer.outlineContextIndex = -1;
    if (typeof index !== "number" || index < 0 ||
        !stores.designer.outlinePaths || !stores.designer.outlinePaths[index]) {
      services.uiShell.message(emptyMessage);
      return null;
    }
    path = stores.designer.outlinePaths[index];
    return path.slice();
  };

  this.deleteOutline = function() {
    var index;
    var path;
    var menu;
    if (stores.shell.quiet || stores.shell.busy) return;
    menu = !!(services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile());
    index = stores.designer.outlineContextIndex;
    stores.designer.outlineContextIndex = -1;
    if (typeof index !== "number" || index < 0 ||
        !stores.designer.outlinePaths || !stores.designer.outlinePaths[index]) {
      services.uiShell.message(menu ? "Select a menu item to delete." : "Select a control to delete.");
      return;
    }
    path = stores.designer.outlinePaths[index];
    if (!design.pathsEqual(stores.designer.selectedPath, path)) design.selectOutline(path);
    actions.deleteControl();
  };

  this.beginOutlineAdd = function(place) {
    var menu;
    var path;
    if (stores.shell.quiet || stores.shell.busy) return;
    menu = !!(services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile());
    path = self.takeContext(menu ? "Select a menu item." : "Select a control.");
    if (!path) return;
    if (place === "inside") {
      if (!services.outlineReordering.canEnter(path)) {
        services.uiShell.message(menu ? "Choose a menu." : "Choose a container.");
        return;
      }
    } else if (!path.length) {
      services.uiShell.message(menu ? "Select a menu item." : "Choose a control.");
      return;
    }
    stores.designer.outlineAddPlace = place;
    stores.designer.outlineAddPath = path.slice();
    design.selectOutline(path);
    design.showAddList();
    if (!stores.designer.addListOpen) {
      stores.designer.outlineAddPlace = "";
      stores.designer.outlineAddPath = null;
    }
  };

  this.addOutlineInside = function() {
    self.beginOutlineAdd("inside");
  };

  this.addOutlineAfter = function() {
    self.beginOutlineAdd("after");
  };

  this.moveOutline = function(delta) {
    var menu;
    var path;
    if (stores.shell.quiet || stores.shell.busy) return;
    menu = !!(services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile());
    path = self.takeContext(menu ? "Select a menu item to move." : "Select a control to move.");
    if (!path) return;
    if (!path.length) {
      services.uiShell.message(menu ? "Select a menu item to move." : "Select a control to move.");
      return;
    }
    design.selectOutline(path);
    if (delta < 0) actions.moveUp();
    else actions.moveDown();
  };

  this.moveOutlineUp = function() {
    self.moveOutline(-1);
  };

  this.moveOutlineDown = function() {
    self.moveOutline(1);
  };

  this.openOutline = function() {
    var path;
    var node;
    var id;
    if (stores.shell.quiet || stores.shell.busy) return;
    path = self.takeContext("Select a referenced control.");
    if (!path) return;
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) {
      services.uiShell.message("Select a referenced control.");
      return;
    }
    node = path.length ? services.controlTree.nodeAt(path) : null;
    if (!node || !services.designOutline.outlineReference(node)) {
      services.uiShell.message("Select a referenced control.");
      return;
    }
    id = typeof node === "string" ? node : node.id;
    design.openDesignControl(services.designOutline.outlineFile(node), id);
  };
}
