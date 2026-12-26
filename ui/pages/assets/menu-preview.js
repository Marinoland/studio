function StudioMenuPreviewController(stores, services, api) {
  var self = this;

  this.showingMenuFile = function() {
    return !!(stores.editor.menuPath && stores.designer.designFile === stores.editor.menuPath);
  };

  this.menuSource = function(path, fallback) {
    var partState = stores.editor.uiPartState;
    if (partState && partState.menusFile === path && stores.editor.ui && stores.editor.ui.ui) {
      if (!stores.editor.ui.ui.menus || Object.prototype.toString.call(stores.editor.ui.ui.menus) !== "[object Array]") {
        stores.editor.ui.ui.menus = partState.menus ? JSON.parse(JSON.stringify(partState.menus)) : [];
      }
      return { ui: { menus: stores.editor.ui.ui.menus } };
    }
    return fallback || null;
  };

  this.showMenuFile = function(path, doc) {
    stores.editor.menuPath = path || "";
    stores.editor.uiPreviewPath = path || "";
    stores.editor.previewDoc = doc || null;
    stores.editor.menuNote = doc ? "" : "(loading)";
    stores.editor.uiControlFiles = null;
    stores.workspace.shownPath = path || stores.workspace.shownPath;
    stores.designer.designFile = path || "";
    stores.designer.designRootIds = [];
    stores.designer.selectedPath = [];
    if (services.designController && services.designController.hideAddList) services.designController.hideAddList();
    services.uiShell.showPage("design");
    if (services.designController && services.designController.paintDesigner) services.designController.paintDesigner();
  };

  this.loadUiPreview = function(path) {
    var token;
    var partState = stores.editor.uiPartState;
    if (partState && partState.menusFile === path) {
      self.showMenuFile(path, self.menuSource(path, { ui: { menus: partState.menus || [] } }));
      return;
    }
    self.showMenuFile(path, null);
    token = stores.shell.uiSerial;
    api.workspace.read(stores.workspace.project, path).then(function(text) {
      var doc;
      if (token !== stores.shell.uiSerial || stores.editor.menuPath !== path) return;
      try {
        doc = services.utilities.omitScripts(JSON.parse(text));
      } catch (error) {
        stores.editor.menuNote = "(invalid ui)";
        stores.editor.previewDoc = null;
        if (services.designController && services.designController.paintDesigner) services.designController.paintDesigner();
        services.uiShell.problem(error);
        return;
      }
      if (token !== stores.shell.uiSerial || stores.editor.menuPath !== path) return;
      stores.editor.previewDoc = doc;
      stores.editor.menuNote = "";
      if (services.designController && services.designController.paintDesigner) services.designController.paintDesigner();
    }, function(error) {
      if (token !== stores.shell.uiSerial || stores.editor.menuPath !== path) return;
      stores.editor.menuNote = "(unreadable)";
      stores.editor.previewDoc = null;
      if (services.designController && services.designController.paintDesigner) services.designController.paintDesigner();
      services.uiShell.problem(error);
    });
  };
}
