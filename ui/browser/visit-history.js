function StudioBrowserVisitHistory(stores, services, dom) {
  var controls = dom;
  var backStack = [];
  var forwardStack = [];
  var backLimit = 50;
  var backQuiet = 0;
  var backCurrent = null;
  var backMenuText = "Back  Alt+Left";
  var forwardMenuText = "Forward  Alt+Right";
  var self = this;

  this.captureVisit = function() {
    var controlId = "";
    var node;
    var path = stores.designer.selectedPath || [];
    if (stores.shell.page === "design" && path.length && services.controlTree.nodeAt) {
      node = services.controlTree.nodeAt(path);
      if (typeof node === "string") controlId = node;
      else if (node && typeof node.id === "string") controlId = node.id;
    }
    return {
      page: stores.shell.page || "design",
      shownPath: stores.workspace.shownPath || "",
      uiPath: stores.editor.uiPath || "",
      designFile: stores.designer.designFile || "",
      designRootIds: stores.designer.designRootIds ? stores.designer.designRootIds.slice() : [],
      controlId: controlId,
      selectedPath: path.slice(),
      scriptPath: stores.editor.scriptPath || "",
      scenePath: stores.editor.scenePath || "",
      sceneIndex: typeof stores.editor.sceneIndex === "number" ? stores.editor.sceneIndex : -1,
      componentPath: stores.editor.componentPath || "",
      assetPath: stores.editor.assetPath || "",
      uiPreviewPath: stores.editor.uiPreviewPath || "",
      menuPath: services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile() ? stores.editor.menuPath : ""
    };
  };

  this.visitKey = function(visit) {
    if (!visit) return "";
    if (visit.page === "design") {
      return ["design", visit.uiPath || "", visit.designFile || "", visit.controlId || ""].join("\n");
    }
    if (visit.page === "script") return "script\n" + (visit.scriptPath || "");
    if (visit.page === "scene") return ["scene", visit.scenePath || "", String(visit.sceneIndex)].join("\n");
    if (visit.page === "component") return "component\n" + (visit.componentPath || "");
    if (visit.page === "assets") return "assets\n" + (visit.assetPath || "");
    if (visit.page === "ui") return "ui\n" + (visit.uiPreviewPath || "");
    return (visit.page || "") + "\n" + (visit.shownPath || "");
  };

  this.refreshBackControls = function() {
    var canBack = !!backStack.length;
    var canForward = !!forwardStack.length;
    if (controls.setVisible) {
      controls.suspendLayout();
      try {
        controls.setVisible("back", canBack);
        controls.setVisible("forward", canForward);
        controls.setVisible("back-row", canBack || canForward);
      } finally {
        controls.resumeLayout();
      }
    }
    if (controls.setMenuEnabled) {
      controls.setMenuEnabled(backMenuText, canBack);
      controls.setMenuEnabled(forwardMenuText, canForward);
    }
  };

  this.trackVisit = function() {
    var here = self.captureVisit();
    var key = self.visitKey(here);
    if (backQuiet || stores.editor.restoring) {
      if (key === stores.editor.backTarget) stores.editor.backTarget = "";
      backCurrent = here;
      self.refreshBackControls();
      return;
    }
    if (stores.editor.backTarget) {
      if (key === stores.editor.backTarget) {
        stores.editor.backTarget = "";
        backCurrent = here;
        self.refreshBackControls();
        return;
      }
      stores.editor.backTarget = "";
    }
    if (!backCurrent) {
      backCurrent = here;
      self.refreshBackControls();
      return;
    }
    if (self.visitKey(backCurrent) === key) {
      backCurrent = here;
      return;
    }
    backStack.push(backCurrent);
    if (backStack.length > backLimit) backStack.shift();
    forwardStack = [];
    backCurrent = here;
    self.refreshBackControls();
  };

  this.noteVisit = function() {
    if (backQuiet) return;
    backCurrent = self.captureVisit();
  };

  this.noteSceneSelection = function() {
    if (!backCurrent || backCurrent.page !== "scene") return;
    backCurrent.sceneIndex = stores.editor.sceneIndex;
  };

  this.renameVisitControl = function(oldId, newId) {
    var i;
    var j;
    function rename(visit) {
      if (!visit) return;
      if (visit.controlId === oldId) visit.controlId = newId;
      if (!visit.designRootIds) return;
      for (j = 0; j < visit.designRootIds.length; j++) {
        if (visit.designRootIds[j] === oldId) visit.designRootIds[j] = newId;
      }
    }
    if (!oldId || oldId === newId) return;
    rename(backCurrent);
    for (i = 0; i < backStack.length; i++) rename(backStack[i]);
    for (i = 0; i < forwardStack.length; i++) rename(forwardStack[i]);
  };

  this.remapVisits = function(oldPath, newPath) {
    var i;
    function mapVisit(visit) {
      if (!visit || !services.projectPaths.mappedPath) return;
      visit.shownPath = services.projectPaths.mappedPath(visit.shownPath, oldPath, newPath);
      visit.uiPath = services.projectPaths.mappedPath(visit.uiPath, oldPath, newPath);
      visit.designFile = services.projectPaths.mappedPath(visit.designFile, oldPath, newPath);
      visit.scriptPath = services.projectPaths.mappedPath(visit.scriptPath, oldPath, newPath);
      visit.scenePath = services.projectPaths.mappedPath(visit.scenePath, oldPath, newPath);
      visit.componentPath = services.projectPaths.mappedPath(visit.componentPath, oldPath, newPath);
      visit.assetPath = services.projectPaths.mappedPath(visit.assetPath, oldPath, newPath);
      visit.uiPreviewPath = services.projectPaths.mappedPath(visit.uiPreviewPath, oldPath, newPath);
      visit.menuPath = services.projectPaths.mappedPath(visit.menuPath, oldPath, newPath);
    }
    mapVisit(backCurrent);
    for (i = 0; i < backStack.length; i++) mapVisit(backStack[i]);
    for (i = 0; i < forwardStack.length; i++) mapVisit(forwardStack[i]);
  };

  this.reset = function() {
    backStack = [];
    forwardStack = [];
    backCurrent = null;
    stores.editor.backTarget = "";
    stores.editor.backSceneIndex = null;
    self.refreshBackControls();
  };

  this.locateControl = function(visit) {
    var located = null;
    var node;
    var id;
    if (!visit || !visit.controlId) return [];
    if (services.controlTree.controlPath) located = services.controlTree.controlPath(visit.controlId);
    if (located) return located.slice();
    if (visit.selectedPath && visit.selectedPath.length && services.controlTree.nodeAt) {
      node = services.controlTree.nodeAt(visit.selectedPath);
      id = typeof node === "string" ? node : (node && node.id);
      if (id === visit.controlId) return visit.selectedPath.slice();
    }
    if (visit.designFile && visit.designRootIds && visit.designRootIds.length && services.controlTree.controlPath) {
      located = services.controlTree.controlPath(visit.designRootIds[0]);
      if (located) return located.slice();
    }
    return [];
  };

  this.restore = function(visit) {
    if (!visit) return;
    backQuiet++;
    stores.editor.backTarget = self.visitKey(visit);
    stores.workspace.shownPath = visit.shownPath || "";
    if (visit.page === "design" && visit.menuPath && services.menuPreview && services.menuPreview.loadUiPreview) {
      services.menuPreview.loadUiPreview(visit.menuPath);
    } else if (visit.page === "design") {
      stores.editor.menuPath = "";
      stores.designer.designFile = visit.designFile || "";
      stores.designer.designRootIds = visit.designRootIds ? visit.designRootIds.slice() : [];
      stores.designer.selectedPath = self.locateControl(visit);
      services.uiShell.showPage("design");
      if (services.designController && services.designController.paintDesigner) services.designController.paintDesigner();
    } else if (visit.page === "project") {
      services.uiShell.showPage("project");
      if (services.projectEditor && services.projectEditor.paintProject) services.projectEditor.paintProject();
    } else if (visit.page === "script") {
      if (visit.scriptPath && visit.scriptPath !== stores.editor.scriptPath && services.fileOpening && services.fileOpening.loadScript) {
        stores.shell.busy = true;
        services.fileOpening.loadScript(visit.scriptPath);
      } else {
        services.uiShell.showPage("script");
      }
    } else if (visit.page === "scene") {
      if (visit.scenePath && visit.scenePath !== stores.editor.scenePath && services.sceneEditor && services.sceneEditor.loadScene) {
        stores.editor.backSceneIndex = visit.sceneIndex;
        services.sceneEditor.loadScene(visit.scenePath);
      } else {
        if (typeof visit.sceneIndex === "number") stores.editor.sceneIndex = visit.sceneIndex;
        services.uiShell.showPage("scene");
        if (services.sceneEditor && services.sceneEditor.paintScene) services.sceneEditor.paintScene();
      }
    } else if (visit.page === "component") {
      if (visit.componentPath && visit.componentPath !== stores.editor.componentPath && services.componentEditor && services.componentEditor.loadComponent) {
        services.componentEditor.loadComponent(visit.componentPath);
      } else {
        services.uiShell.showPage("component");
        if (services.componentEditor && services.componentEditor.paintComponent) services.componentEditor.paintComponent();
      }
    } else if (visit.page === "assets") {
      if (visit.assetPath && services.assetEditor && services.assetEditor.selectAsset) services.assetEditor.selectAsset(visit.assetPath);
      stores.workspace.shownPath = visit.shownPath || visit.assetPath || "";
      services.uiShell.showPage("assets");
    } else if (visit.page === "ui") {
      if (visit.uiPreviewPath && services.menuPreview && services.menuPreview.loadUiPreview) services.menuPreview.loadUiPreview(visit.uiPreviewPath);
      else services.uiShell.showPage("design");
    } else {
      services.uiShell.showPage(visit.page || "design");
    }
    if (services.projectFileTree.refreshFiles) services.projectFileTree.refreshFiles(function() {});
    backQuiet--;
    self.refreshBackControls();
  };

  this.back = function() {
    var visit;
    if (stores.shell.busy || stores.editor.restoring) return;
    if (!backStack.length) return;
    if (backCurrent) {
      forwardStack.push(backCurrent);
      if (forwardStack.length > backLimit) forwardStack.shift();
    }
    visit = backStack.pop();
    self.restore(visit);
  };

  this.forward = function() {
    var visit;
    if (stores.shell.busy || stores.editor.restoring) return;
    if (!forwardStack.length) return;
    if (backCurrent) {
      backStack.push(backCurrent);
      if (backStack.length > backLimit) backStack.shift();
    }
    visit = forwardStack.pop();
    self.restore(visit);
  };
}
