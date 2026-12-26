function StudioDesignController(stores, services, dom) {
  var controls = dom;
  var self = this;

  this.hideAddList = function() {
    stores.designer.addListOpen = false;
    stores.designer.outlineAddPlace = "";
    stores.designer.outlineAddPath = null;
    controls.setVisible("add-kinds", false);
  };

  this.paintDesigner = function() {
    var placeStatus;
    if (services.uiSearchLocation && services.uiSearchLocation.takePendingUiPlace) services.uiSearchLocation.takePendingUiPlace();
    services.designOutline.refreshOutline();
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) {
      if (stores.designer.selectedPath && stores.designer.selectedPath.length && services.menuProperties && services.menuProperties.fill) {
        services.menuProperties.fill();
      } else services.propertyPanel.clearProps();
    } else if (!stores.editor.ui || !stores.editor.ui.ui || !stores.editor.ui.ui.window) {
      services.propertyPanel.clearProps();
    } else {
      services.propertyPanel.fillProperties();
    }
    // Filling the fields reports each value. Put the match location back afterward.
    placeStatus = stores.designer.uiPlaceStatus || "";
    stores.designer.uiPlaceStatus = "";
    if (placeStatus) controls.setStatus(placeStatus);
  };

  this.toggleAddList = function() {
    var menuFile = services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile();
    if (!menuFile && !services.uiShell.needUi()) return;
    if (menuFile && !services.uiShell.needProject()) return;
    if (!stores.designer.addListOpen) {
      if (menuFile) {
        if (controls.setText) controls.setText("add-kinds", "Menu");
        services.uiShell.setChoices("add-kinds", stores.designer.menuAddLabels, 0);
      } else {
        if (controls.setText) controls.setText("add-kinds", "Control");
        services.uiShell.setChoices("add-kinds", stores.designer.controlAddLabels, 0);
      }
    }
    if (stores.designer.addListOpen) {
      stores.designer.outlineAddPlace = "";
      stores.designer.outlineAddPath = null;
    }
    stores.designer.addListOpen = !stores.designer.addListOpen;
    controls.setVisible("add-kinds", stores.designer.addListOpen);
  };

  this.showAddList = function() {
    var menuFile;
    if (stores.designer.addListOpen) return;
    menuFile = services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile();
    if (!menuFile && !services.uiShell.needUi()) return;
    if (menuFile && !services.uiShell.needProject()) return;
    self.toggleAddList();
  };

  this.addKind = function() {
    var index;
    var menuFile;
    var kinds;
    if (stores.shell.quiet || !stores.designer.addListOpen) return;
    index = controls.getSelectedIndex("add-kinds");
    menuFile = services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile();
    kinds = menuFile ? stores.designer.menuAddKinds : stores.designer.addKinds;
    if (index < 0 || !kinds || index >= kinds.length) return;
    if (menuFile) services.designNodeActions.addMenuNode(kinds[index]);
    else services.designNodeActions.addControl(kinds[index]);
    self.hideAddList();
  };

  this.openDesignControl = function(file, id) {
    var located;
    var roots;
    if (!file || !id) {
      services.uiShell.message("That control's file could not be found.");
      return;
    }
    if (file !== stores.editor.uiPath && !services.controlTree.partFile(file)) {
      services.uiShell.message("That control's file is not part of this interface.");
      return;
    }
    stores.designer.designFile = file === stores.editor.uiPath ? "" : file;
    if (!stores.designer.designFile) stores.designer.designRootIds = [];
    else stores.designer.designRootIds = services.controlTree.outerPartIds(file);
    located = services.controlTree.controlPath(id);
    if (!located && stores.designer.designRootIds.length) {
      roots = stores.designer.designRootIds;
      located = services.controlTree.controlPath(roots[0]);
    }
    stores.designer.selectedPath = located ? located.slice() : [];
    stores.workspace.shownPath = file;
    services.uiShell.showPage("design");
    self.paintDesigner();
    if (services.projectFileTree.refreshFiles) services.projectFileTree.refreshFiles(function() {});
  };

  this.pathsEqual = function(a, b) {
    return services.controlTree.pathKey(a || []) === services.controlTree.pathKey(b || []);
  };

  this.pathInside = function(path, outer) {
    var i;
    if (!outer || !outer.length || !path || path.length < outer.length) return false;
    for (i = 0; i < outer.length; i++) {
      if (path[i] !== outer[i]) return false;
    }
    return true;
  };

  this.outlineChanged = function() {
    var index;
    var path;
    var node;
    var id;
    var same;
    if (stores.shell.quiet) return;
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) {
      index = controls.getSelectedIndex("outline");
      if (index < 0 || !stores.designer.outlinePaths[index]) {
        stores.designer.selectedPath = [];
        services.propertyPanel.clearProps();
        controls.setText("form-path", stores.editor.menuPath || "Menus");
        return;
      }
      path = stores.designer.outlinePaths[index];
      same = self.pathsEqual(stores.designer.selectedPath, path);
      if (same && services.designOutline.claimOutlinePick(path)) {
        stores.designer.selectedPath = path.slice();
        if (services.menuProperties && services.menuProperties.fill) services.menuProperties.fill();
        controls.setText("form-path", services.designOutline.describeMenu(stores.designer.selectedPath));
        if (services.visitHistory && services.visitHistory.trackVisit) services.visitHistory.trackVisit();
        return;
      }
      if (same && services.designOutline.menuIsBranch(path) && services.designOutline.outlineToggle(path)) {
        services.designOutline.refreshOutline();
        if (services.menuProperties && services.menuProperties.fill) services.menuProperties.fill();
        if (services.visitHistory && services.visitHistory.trackVisit) services.visitHistory.trackVisit();
        return;
      }
      if (!same) services.designOutline.claimOutlinePick(path);
      stores.designer.selectedPath = path.slice();
      if (services.menuProperties && services.menuProperties.fill) services.menuProperties.fill();
      controls.setText("form-path", services.designOutline.describeMenu(stores.designer.selectedPath));
      if (services.visitHistory && services.visitHistory.trackVisit) services.visitHistory.trackVisit();
      return;
    }
    if (!stores.editor.ui) return;
    index = controls.getSelectedIndex("outline");
    if (index < 0 || !stores.designer.outlinePaths[index]) return;
    path = stores.designer.outlinePaths[index];
    node = path.length ? services.controlTree.nodeAt(path) : null;
    if (node && services.designOutline.outlineReference(node)) {
      id = typeof node === "string" ? node : node.id;
      self.openDesignControl(services.designOutline.outlineFile(node), id);
    } else {
      same = self.pathsEqual(stores.designer.selectedPath, path);
      if (same && services.designOutline.claimOutlinePick(path)) {
        stores.designer.selectedPath = path.slice();
        services.propertyPanel.fillProperties();
        controls.setText("form-path", services.controlTree.describe(stores.designer.selectedPath));
        if (services.visitHistory && services.visitHistory.trackVisit) services.visitHistory.trackVisit();
        return;
      }
      if (same && services.designOutline.outlineIsBranch(node, path) && services.designOutline.outlineToggle(path)) {
        services.designOutline.refreshOutline();
        services.propertyPanel.fillProperties();
        if (services.visitHistory && services.visitHistory.trackVisit) services.visitHistory.trackVisit();
        return;
      }
      if (!same) services.designOutline.claimOutlinePick(path);
      stores.designer.selectedPath = path.slice();
      services.propertyPanel.fillProperties();
      controls.setText("form-path", services.controlTree.describe(stores.designer.selectedPath));
    }
    if (services.visitHistory && services.visitHistory.trackVisit) services.visitHistory.trackVisit();
  };

  this.selectOutline = function(path) {
    if (!path) return;
    services.designOutline.claimOutlinePick(path);
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) {
      stores.designer.selectedPath = path.slice();
      if (services.menuProperties && services.menuProperties.fill) services.menuProperties.fill();
      if (controls.setText) controls.setText("form-path", services.designOutline.describeMenu(stores.designer.selectedPath));
      if (services.visitHistory && services.visitHistory.trackVisit) services.visitHistory.trackVisit();
      return;
    }
    if (!stores.editor.ui) return;
    stores.designer.selectedPath = path.slice();
    services.propertyPanel.fillProperties();
    if (controls.setText) controls.setText("form-path", services.controlTree.describe(stores.designer.selectedPath));
    if (services.visitHistory && services.visitHistory.trackVisit) services.visitHistory.trackVisit();
  };

  this.outlineFilter = function() {
    var value = "";
    if (stores.shell.quiet) return;
    try { value = controls.getValue("outline-filter") || ""; } catch (error) { return; }
    stores.designer.outlineQuery = String(value).replace(/^\s+|\s+$/g, "").toLowerCase();
    if (services.designOutline.refreshOutline) services.designOutline.refreshOutline();
  };
}
