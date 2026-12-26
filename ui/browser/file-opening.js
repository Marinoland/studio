function StudioFileOpening(stores, services, api, dom) {
  this.loadScript = function(path, done) {
    api.workspace.read(stores.workspace.project, path).then(function(text) {
      stores.shell.busy = false;
      stores.editor.scriptPath = path;
      stores.editor.scriptText = text;
      stores.shell.quiet++;
      dom.setText("script-path", path);
      dom.setValue("script-body", text);
      services.uiShell.applyScriptHighlight(path);
      stores.shell.quiet--;
      if (services.viController && services.viController.viReset) services.viController.viReset();
      services.uiShell.showPage("script");
      if (services.viController && services.viController.viShowCursor) services.viController.viShowCursor();
      if (done) done(text);
    }, function(error) {
      stores.shell.busy = false;
      stores.editor.backTarget = "";
      services.uiShell.problem(error);
    });
  };

  this.showDesignFile = function(path) {
    var roots;
    var first;
    stores.designer.designFile = path === stores.editor.uiPath ? "" : path;
    if (!stores.designer.designFile) {
      stores.designer.designRootIds = [];
      stores.designer.selectedPath = [];
    } else {
      roots = services.controlTree.outerPartIds(path);
      stores.designer.designRootIds = roots;
      first = roots.length ? services.controlTree.controlPath(roots[0]) : null;
      stores.designer.selectedPath = first ? first.slice() : [];
    }
    services.designController.paintDesigner();
    services.uiShell.showPage("design");
  };

  this.loadDesignDocument = function(path) {
    var token;
    if (!services.uiShell.needProject()) return;
    stores.shell.busy = true;
    stores.shell.uiSerial++;
    token = stores.shell.uiSerial;
    api.workspace.read(stores.workspace.project, path).then(function(text) {
      var doc;
      if (token !== stores.shell.uiSerial) return;
      try {
        doc = services.utilities.omitScripts(JSON.parse(text));
      } catch (error) {
        stores.shell.busy = false;
        services.uiShell.problem(error);
        return;
      }
      if (!doc || !doc.ui) {
        if (doc && Object.prototype.toString.call(doc.includes) === "[object Array]" && doc.includes.length) {
          services.projectLoader.findUi(doc, path, 0, {}, function(found, foundPath) {
            if (token !== stores.shell.uiSerial) return;
            stores.shell.busy = false;
            if (!found || !foundPath || foundPath === path) {
              services.uiShell.message("This file has no interface.");
              return;
            }
            services.fileOpening.loadDesignDocument(foundPath);
          });
          return;
        }
        stores.shell.busy = false;
        services.uiShell.message("This file has no interface.");
        return;
      }
      if (doc.ui.window) {
        services.uiDocumentParts.attachUi(doc, path, function() {
          if (token !== stores.shell.uiSerial) return;
          stores.shell.busy = false;
          stores.designer.designFile = "";
          stores.designer.designRootIds = [];
          stores.designer.selectedPath = [];
          services.designController.paintDesigner();
          services.uiShell.showPage("design");
        });
        return;
      }
      if (doc.ui.controls && typeof doc.ui.controls === "object" && services.utilities.keysOf(doc.ui.controls).length) {
        services.uiDocumentParts.installFragment(doc, path);
        stores.shell.busy = false;
        services.designController.paintDesigner();
        services.uiShell.showPage("design");
        return;
      }
      stores.shell.busy = false;
      services.menuPreview.showMenuFile(path, doc);
    }, function(error) {
      if (token !== stores.shell.uiSerial) return;
      stores.shell.busy = false;
      services.uiShell.problem(error);
    });
  };

  this.openUi = function(path) {
    var partState;
    if (!path || stores.shell.busy) return;
    stores.workspace.shownPath = path;
    partState = stores.editor.uiPartState;
    if (partState && partState.fragment && path === stores.editor.uiPath) {
      stores.designer.designFile = path;
      services.designController.paintDesigner();
      services.uiShell.showPage("design");
      return;
    }
    if (path === stores.editor.uiPath || services.controlTree.partFile(path)) {
      services.fileOpening.showDesignFile(path);
      return;
    }
    if (partState && partState.menusFile === path) {
      services.menuPreview.showMenuFile(path, services.menuPreview.menuSource(path, { ui: { menus: partState.menus || [] } }));
      return;
    }
    if (path === stores.editor.projectUiPath) {
      services.projectLoader.reloadProjectUi();
      return;
    }
    services.fileOpening.loadDesignDocument(path);
  };

  this.openFile = function(path) {
    stores.workspace.shownPath = path;
    if (path === stores.workspace.entryPath) {
      services.uiShell.showPage("project");
      if (services.projectEditor && services.projectEditor.paintProject) services.projectEditor.paintProject();
      return;
    }
    if (services.utilities.isUi(path)) {
      services.fileOpening.openUi(path);
      return;
    }
    if (services.utilities.isAsset(path)) {
      services.assetEditor.selectAsset(path);
      services.uiShell.showPage("assets");
      return;
    }
    if (services.utilities.isScene(path)) {
      services.sceneEditor.loadScene(path);
      return;
    }
    if (services.utilities.isComponent(path)) {
      services.componentEditor.loadComponent(path);
      return;
    }
    stores.shell.uiSerial++;
    stores.shell.busy = true;
    services.fileOpening.loadScript(path);
  };

}
