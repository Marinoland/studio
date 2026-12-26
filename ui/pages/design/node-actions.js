function StudioDesignNodeActions(stores, services, dom) {
  this.blankMenu = function(kind) {
    if (kind === "menu") return { label: "Menu", items: [{ text: "Item", message: "Item" }] };
    if (kind === "submenu") return { text: "Menu", items: [{ text: "Item", message: "Item" }] };
    return { text: "Item", message: "Item" };
  };

  this.addMenuNode = function(kind) {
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
    if (!services.uiShell.needProject()) return;
    menus = services.menuTree.array(true);
    if (!menus) {
      services.uiShell.message("This file has no menus.");
      return;
    }
    place = stores.designer.outlineAddPlace || "";
    path = place && stores.designer.outlineAddPath ? stores.designer.outlineAddPath.slice()
      : (stores.designer.selectedPath ? stores.designer.selectedPath.slice() : []);
    selected = path.length ? services.menuTree.at(path) : null;
    node = services.designNodeActions.blankMenu(kind);
    if (place === "inside") {
      if (!selected || (path.length !== 1 && !services.menuTree.isContainer(selected))) {
        services.uiShell.message("Choose a menu.");
        return;
      }
      if (kind === "menu") {
        services.uiShell.message("Add a menu with Add after.");
        return;
      }
      if (!selected.items || Object.prototype.toString.call(selected.items) !== "[object Array]") selected.items = [];
      list = selected.items;
      index = list.length;
      parentPath = path.slice();
    } else if (place === "after") {
      if (!path.length) {
        services.uiShell.message("Select a menu item.");
        return;
      }
      if (path.length === 1) {
        if (kind !== "menu") {
          services.uiShell.message("Choose Add inside to add an item.");
          return;
        }
        list = menus;
        index = path[0] + 1;
        parentPath = [];
      } else if (kind === "menu") {
        services.uiShell.message("A menu belongs at the top.");
        return;
      } else {
        list = services.menuTree.parentList(path);
        if (!list) return;
        index = path[path.length - 1] + 1;
        parentPath = path.slice(0, path.length - 1);
      }
    } else if (kind === "menu") {
      list = menus;
      index = path.length ? path[0] + 1 : list.length;
      parentPath = [];
    } else if (selected && (path.length === 1 || services.menuTree.isContainer(selected))) {
      if (!selected.items || Object.prototype.toString.call(selected.items) !== "[object Array]") selected.items = [];
      list = selected.items;
      index = list.length;
      parentPath = path.slice();
    } else if (path.length) {
      list = services.menuTree.parentList(path);
      if (!list) return;
      index = path[path.length - 1] + 1;
      parentPath = path.slice(0, path.length - 1);
    } else if (menus.length && menus[menus.length - 1] && services.menuTree.isContainer(menus[menus.length - 1])) {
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
    before = services.historySnapshot.beginChange();
    list.splice(index, 0, node);
    stores.designer.selectedPath = parentPath.concat([index]);
    services.menuTree.syncBaseline();
    services.historyController.finishChange(before);
    services.designController.paintDesigner();
    name = kind === "menu" ? "menu" : (kind === "submenu" ? "submenu" : "item");
    dom.setStatus("Added " + name + ".");
  };

  this.addControl = function(type) {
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
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) {
      services.designNodeActions.addMenuNode("item");
      return;
    }
    if (!services.uiShell.needUi()) return;
    node = services.controlTree.blank(type);
    if (!node) return;
    place = stores.designer.outlineAddPlace || "";
    path = place && stores.designer.outlineAddPath ? stores.designer.outlineAddPath.slice()
      : (stores.designer.selectedPath ? stores.designer.selectedPath.slice() : []);
    leading = false;
    if (place === "inside") {
      if (!path.length) {
        list = services.controlTree.layoutChildren();
        index = list.length;
        parentPath = [];
      } else {
        selected = services.controlTree.nodeAt(path);
        if (!selected || services.designOutline.outlineReference(selected) || !services.controlTree.isContainerNode(selected)) {
          services.uiShell.message("Choose a container.");
          return;
        }
        if (!selected.children) selected.children = [];
        list = selected.children;
        index = list.length;
        parentPath = path.slice();
      }
    } else if (place === "after") {
      if (!path.length) {
        services.uiShell.message("Choose a control.");
        return;
      }
      raw = path[path.length - 1];
      leading = raw < 0;
      list = services.controlTree.parentList(path);
      if (!list) return;
      index = services.controlTree.pathSlot(raw) + 1;
      parentPath = path.slice(0, path.length - 1);
    } else if (!path.length) {
      list = services.controlTree.layoutChildren();
      index = list.length;
      parentPath = [];
    } else {
      selected = services.controlTree.nodeAt(path);
      raw = path[path.length - 1];
      leading = raw < 0;
      if (!leading && services.controlTree.isContainerNode(selected)) {
        if (!selected.children) selected.children = [];
        list = selected.children;
        index = list.length;
        parentPath = path.slice();
      } else {
        list = services.controlTree.parentList(path);
        if (!list) return;
        index = services.controlTree.pathSlot(raw) + 1;
        parentPath = path.slice(0, path.length - 1);
      }
    }
    if (index > list.length) index = list.length;
    before = services.historySnapshot.beginChange();
    list.splice(index, 0, node);
    stores.designer.selectedPath = parentPath.concat([services.controlTree.pathCode(index, leading)]);
    services.historyController.finishChange(before);
    services.designController.paintDesigner();
    dom.setStatus("Added " + type + ".");
  };

  this.removedOutlineText = function(path) {
    var node;
    var caption;
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) {
      node = services.menuTree.at(path);
      caption = services.designOutline.menuCaption(node);
      if (path.length > 1 && !services.menuTree.isContainer(node)) return caption ? "item " + caption : "item";
      return caption ? "menu " + caption : "menu";
    }
    node = path && path.length ? services.controlTree.nodeAt(path) : null;
    return services.designOutline.outlineText(node);
  };

  this.deleteMenuNode = function() {
    var path;
    var list;
    var index;
    var before;
    var removed;
    if (!services.uiShell.needProject()) return;
    path = stores.designer.selectedPath ? stores.designer.selectedPath.slice() : [];
    if (!path.length) {
      services.uiShell.message("Select a menu item to delete.");
      return;
    }
    list = services.menuTree.parentList(path);
    index = path[path.length - 1];
    if (!list || index < 0 || index >= list.length) return;
    if (path.length > 1 && list.length <= 1) {
      services.uiShell.message("A menu needs an item.");
      return;
    }
    removed = services.designNodeActions.removedOutlineText(path);
    before = services.historySnapshot.beginChange();
    list.splice(index, 1);
    stores.designer.selectedPath = path.slice(0, path.length - 1);
    services.menuTree.syncBaseline();
    services.historyController.finishChange(before);
    services.designController.paintDesigner();
    dom.setStatus("Removed " + removed + ".");
  };

  this.deleteControl = function() {
    var list;
    var index;
    var before;
    var removed;
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) {
      services.designNodeActions.deleteMenuNode();
      return;
    }
    if (!services.uiShell.needUi()) return;
    if (!stores.designer.selectedPath.length) {
      services.uiShell.message("Select a control to delete.");
      return;
    }
    list = services.controlTree.parentList(stores.designer.selectedPath);
    index = services.controlTree.pathSlot(stores.designer.selectedPath[stores.designer.selectedPath.length - 1]);
    if (!list || index < 0 || index >= list.length) return;
    removed = services.designNodeActions.removedOutlineText(stores.designer.selectedPath);
    before = services.historySnapshot.beginChange();
    list.splice(index, 1);
    stores.designer.selectedPath = stores.designer.selectedPath.slice(0, stores.designer.selectedPath.length - 1);
    services.historyController.finishChange(before);
    services.designController.paintDesigner();
    dom.setStatus("Removed " + removed + ".");
  };

  this.moveMenuNode = function(delta) {
    var path;
    var list;
    var index;
    var next;
    var item;
    var before;
    if (!services.uiShell.needProject()) return;
    path = stores.designer.selectedPath ? stores.designer.selectedPath.slice() : [];
    if (!path.length) return;
    list = services.menuTree.parentList(path);
    index = path[path.length - 1];
    next = index + delta;
    if (!list || next < 0 || next >= list.length) return;
    before = services.historySnapshot.beginChange();
    item = list[index];
    list[index] = list[next];
    list[next] = item;
    path[path.length - 1] = next;
    stores.designer.selectedPath = path;
    services.menuTree.syncBaseline();
    services.historyController.finishChange(before);
    services.designController.paintDesigner();
  };

  this.moveControl = function(delta) {
    var list;
    var index;
    var next;
    var item;
    var before;
    var raw;
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) {
      services.designNodeActions.moveMenuNode(delta);
      return;
    }
    if (!services.uiShell.needUi() || !stores.designer.selectedPath.length) return;
    list = services.controlTree.parentList(stores.designer.selectedPath);
    raw = stores.designer.selectedPath[stores.designer.selectedPath.length - 1];
    index = services.controlTree.pathSlot(raw);
    next = index + delta;
    if (!list || next < 0 || next >= list.length) return;
    before = services.historySnapshot.beginChange();
    item = list[index];
    list[index] = list[next];
    list[next] = item;
    stores.designer.selectedPath = stores.designer.selectedPath.slice();
    stores.designer.selectedPath[stores.designer.selectedPath.length - 1] = services.controlTree.pathCode(next, raw < 0);
    services.historyController.finishChange(before);
    services.designController.paintDesigner();
  };

}
