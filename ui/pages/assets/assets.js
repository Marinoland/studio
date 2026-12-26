function StudioAssetEditor(stores, services, api, dom) {
  var controls = dom;
  var self = this;

  this.clearPreview = function() {
    controls.setImage("asset-preview", "");
  };

  this.showAsset = function(path) {
    var resources = stores.workspace.entry && stores.workspace.entry.resources;
    var icon = stores.workspace.entry && stores.workspace.entry.application && stores.workspace.entry.application.icon;
    var splash = stores.editor.ui && stores.editor.ui.ui && stores.editor.ui.ui.splash && stores.editor.ui.ui.splash.image;
    var info = path;
    var token;
    info += "    Embedded: " + (resources && services.utilities.indexOf(resources, path) >= 0 ? "yes" : "no");
    info += "    Icon: " + (icon === path ? "yes" : "no");
    info += "    Splash: " + (splash === path ? "yes" : "no");
    controls.setText("asset-info", info);
    stores.shell.previewSerial++;
    token = stores.shell.previewSerial;
    self.clearPreview();
    if (!services.utilities.isImage(path)) return;
    api.workspace.readBytes(stores.workspace.project, path).then(function(data) {
      if (token !== stores.shell.previewSerial) return;
      controls.setImage("asset-preview", data);
    }, function(error) {
      if (token !== stores.shell.previewSerial) return;
      self.clearPreview();
      services.uiShell.problem(error);
    });
  };

  this.selectedAsset = function() {
    return stores.editor.assetPath;
  };

  this.selectAsset = function(path) {
    stores.editor.assetPath = path;
    stores.workspace.shownPath = path;
    self.showAsset(path);
  };

  this.removeAsset = function() {
    var path = self.selectedAsset();
    if (!services.uiShell.needProject() || stores.shell.busy) return;
    if (!path) {
      services.uiShell.message("Select an asset.");
      return;
    }
    if (!api.workspace.readBytes) {
      services.uiShell.message("Removing a file is unavailable.");
      return;
    }
    stores.shell.busy = true;
    api.workspace.readBytes(stores.workspace.project, path).then(function(data) {
      var before = services.historySnapshot.beginChange();
      api.workspace.remove(stores.workspace.project, path).then(function() {
        var at;
        stores.shell.busy = false;
        if (stores.workspace.entry.resources && Object.prototype.toString.call(stores.workspace.entry.resources) === "[object Array]") {
          at = services.utilities.indexOf(stores.workspace.entry.resources, path);
          if (at >= 0) stores.workspace.entry.resources.splice(at, 1);
          if (!stores.workspace.entry.resources.length) delete stores.workspace.entry.resources;
        }
        if (stores.workspace.entry.application && stores.workspace.entry.application.icon === path) {
          delete stores.workspace.entry.application.icon;
        }
        if (stores.editor.ui && stores.editor.ui.ui && stores.editor.ui.ui.splash && stores.editor.ui.ui.splash.image === path) {
          delete stores.editor.ui.ui.splash;
        }
        services.historyController.finishChange(before, { restoreBytes: { path: path, data: data } });
        services.projectFileTree.refreshFiles(function() {
          controls.setStatus("Removed " + path + ".");
        });
      }, function(error) {
        stores.shell.busy = false;
        services.uiShell.problem(error);
      });
    }, function(error) {
      stores.shell.busy = false;
      services.uiShell.problem(error);
    });
  };

  this.toggleResource = function() {
    var path = self.selectedAsset();
    var at;
    var before;
    if (!services.uiShell.needProject()) return;
    if (!path) {
      services.uiShell.message("Select an asset.");
      return;
    }
    before = services.historySnapshot.beginChange();
    if (!stores.workspace.entry.resources || Object.prototype.toString.call(stores.workspace.entry.resources) !== "[object Array]") {
      stores.workspace.entry.resources = [];
    }
    at = services.utilities.indexOf(stores.workspace.entry.resources, path);
    if (at >= 0) stores.workspace.entry.resources.splice(at, 1);
    else stores.workspace.entry.resources.push(path);
    if (!stores.workspace.entry.resources.length) delete stores.workspace.entry.resources;
    services.historyController.finishChange(before);
    self.showAsset(path);
  };

  this.setIcon = function() {
    var path = self.selectedAsset();
    var before;
    if (!services.uiShell.needProject()) return;
    if (!path || !services.utilities.isImage(path)) {
      services.uiShell.message("Select a JPEG, PNG, or GIF file.");
      return;
    }
    before = services.historySnapshot.beginChange();
    if (!stores.workspace.entry.application || typeof stores.workspace.entry.application !== "object") stores.workspace.entry.application = {};
    stores.workspace.entry.application.icon = path;
    services.historyController.finishChange(before);
    self.showAsset(path);
  };

  this.setSplash = function() {
    var path = self.selectedAsset();
    var before;
    if (!services.uiShell.needUi()) return;
    if (!path || !services.utilities.isImage(path)) {
      services.uiShell.message("Select a JPEG, PNG, or GIF file.");
      return;
    }
    before = services.historySnapshot.beginChange();
    if (!stores.editor.ui.ui.splash || typeof stores.editor.ui.ui.splash !== "object") stores.editor.ui.ui.splash = {};
    stores.editor.ui.ui.splash.image = path;
    services.historyController.finishChange(before);
    self.showAsset(path);
  };
}
