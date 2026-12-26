function StudioFileCreation(stores, services, workspace, dom, actions) {
  var controls = dom;
  var self = this;

  this.creatableFileKinds = function() {
    var kinds = [];
    var i;
    for (i = 0; i < stores.workspace.fileKinds.length; i++) {
      if (stores.workspace.fileKinds[i].create) kinds.push(stores.workspace.fileKinds[i]);
    }
    return kinds;
  };

  this.fileKindLabels = function() {
    var kinds = self.creatableFileKinds();
    var labels = [];
    var i;
    for (i = 0; i < kinds.length; i++) labels.push(kinds[i].label);
    return labels;
  };

  this.selectedFileKind = function() {
    var kinds = self.creatableFileKinds();
    var index = controls.getSelectedIndex("add-file-kinds");
    if (index < 0 || index >= kinds.length) return null;
    return kinds[index];
  };

  this.extensionMatches = function(path, kind) {
    var name = services.utilities.lower(path);
    var i;
    for (i = 0; i < kind.extensions.length; i++) {
      if (services.utilities.ends(name, kind.extensions[i])) return true;
    }
    return false;
  };

  this.placeDirectory = function() {
    var path = stores.editor.uiPath || "";
    if (!path || !services.utilities.isUi(path)) return "";
    return services.utilities.directoryOf(path);
  };

  this.placePath = function(name) {
    var base = services.utilities.projectName(name);
    var ext = services.fileBrowser.extensionOf(base);
    var stem;
    var dir;
    if (ext === ".png" || ext === ".jpg" || ext === ".jpeg" || ext === ".gif" || ext === ".wav") {
      return "assets/" + base;
    }
    if (ext === ".ui") {
      stem = base.substring(0, base.length - ext.length);
      return "ui/" + stem + "/" + base;
    }
    if (ext === ".js" || ext === ".json") {
      dir = self.placeDirectory();
      if (dir) return dir + "/" + base;
      stem = base.substring(0, base.length - ext.length);
      return "ui/" + stem + "/" + base;
    }
    if (ext === ".scene" || ext === ".component") {
      dir = self.placeDirectory();
      if (dir) return dir + "/" + base;
      return (ext === ".scene" ? "scenes/" : "components/") + base;
    }
    return base;
  };

  this.nameForKind = function(raw, kind) {
    var name = services.utilities.trim(raw).replace(/\\/g, "/");
    var ext;
    if (!name) return { error: "A file name is required." };
    if (name.indexOf("/") !== -1 || name.indexOf("..") !== -1 || name.charAt(0) === ".") {
      return { error: "The file name must be a single file name." };
    }
    ext = services.fileBrowser.extensionOf(name);
    if (!ext) name += kind.extensions[0];
    else if (!self.extensionMatches(name, kind)) {
      return { error: "Use a " + kind.extensions[0] + " file name." };
    }
    return { name: name };
  };

  this.newFileText = function(name, extension) {
    var base;
    var idName;
    var title;
    if (extension === ".scene") return services.sceneDocument.formatScene(services.sceneDocument.blankScene());
    if (extension === ".component") return services.componentDocument.format(services.componentDocument.blank());
    if (extension === ".js") {
      base = name.substring(0, name.length - 3);
      idName = base.replace(/[^A-Za-z0-9_]/g, "");
      if (!idName || !/^[A-Za-z_]/.test(idName)) idName = "script" + idName;
      return "function " + idName.charAt(0).toUpperCase() + idName.substring(1) + "() {\n" +
        "  this.start = function() {\n  };\n}\n\nvar " + idName + ";\n\n" +
        "api.onReady(function() {\n  " + idName + " = new " +
        idName.charAt(0).toUpperCase() + idName.substring(1) + "();\n});\n";
    }
    title = name.substring(0, name.length - extension.length);
    return JSON.stringify({
      ui: {
        window: {
          title: title,
          width: 800,
          height: 600,
          layout: {
            type: "vertical",
            spread: false,
            children: [{ id: "title", type: "label", text: title }]
          }
        },
        menus: []
      }
    }, null, 2) + "\n";
  };

  this.hideAddFile = function() {
    stores.workspace.addFileCreating = false;
    controls.suspendLayout();
    try {
      controls.setVisible("add-file-kinds", false);
      controls.setVisible("add-file-actions", false);
    } finally {
      controls.resumeLayout();
    }
  };

  this.showCreateFile = function() {
    if (!services.uiShell.needProject() || stores.shell.busy) return;
    if (stores.workspace.addFileCreating) {
      self.hideAddFile();
      return;
    }
    controls.suspendLayout();
    try {
      self.hideNewProject();
      stores.workspace.addFileCreating = true;
      controls.setValue("add-file-name", "");
      controls.setVisible("add-file-kinds", true);
      controls.setVisible("add-file-actions", true);
    } finally {
      controls.resumeLayout();
    }
  };

  this.showCreatedFile = function(name, text, extension) {
    controls.setValue("add-file-name", "");
    self.hideAddFile();
    stores.workspace.shownPath = name;
    services.projectFileTree.refreshFiles(function() {});
    if (extension === ".js") {
      stores.editor.scriptPath = name;
      stores.editor.scriptText = text;
      stores.shell.quiet++;
      controls.setText("script-path", name);
      controls.setValue("script-body", text);
      services.uiShell.applyScriptHighlight(name);
      stores.shell.quiet--;
      services.uiShell.showPage("script");
      if (services.viController && services.viController.viShowCursor) services.viController.viShowCursor();
      controls.setStatus("Created " + name + ".");
      return;
    }
    controls.setStatus("Created " + name + ".");
    if (extension === ".scene" || extension === ".component") {
      services.fileOpening.openFile(name);
      return;
    }
    services.fileOpening.openUi(name);
  };

  this.placeImported = function(result) {
    var source = services.utilities.trim(result && (result.path || result.name) || "");
    var dest = self.placePath(source);
    if (!source) {
      stores.shell.busy = false;
      services.uiShell.message("Import did not return a file.");
      return;
    }
    if (dest === source) {
      stores.shell.busy = false;
      self.finishImport(source);
      return;
    }
    if (services.utilities.indexOf(stores.workspace.filePaths, dest) >= 0) {
      workspace.remove(stores.workspace.project, source).then(function() {
        stores.shell.busy = false;
        services.uiShell.message("That file already exists.");
      }, function(error) {
        stores.shell.busy = false;
        services.uiShell.problem(error);
      });
      return;
    }
    if (!workspace.readBytes || !workspace.writeBytes) {
      stores.shell.busy = false;
      self.finishImport(source);
      return;
    }
    workspace.readBytes(stores.workspace.project, source).then(function(data) {
      workspace.writeBytes(stores.workspace.project, dest, data).then(function() {
        workspace.remove(stores.workspace.project, source).then(function() {
          stores.shell.busy = false;
          self.finishImport(dest);
        }, function(error) {
          stores.shell.busy = false;
          services.uiShell.problem(error);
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

  this.finishImport = function(path) {
    self.hideAddFile();
    stores.workspace.shownPath = path;
    services.projectFileTree.refreshFiles(function() {
      if (services.utilities.isAsset(path)) {
        services.assetEditor.selectAsset(path);
        services.uiShell.showPage("assets");
        controls.setStatus("Imported " + path + ".");
        return;
      }
      controls.setStatus("Imported " + path + ".");
      services.fileOpening.openFile(path);
    });
  };

  this.hideNewProject = function() {
    stores.workspace.newProjectOpen = false;
    controls.setVisible("new-project-row", false);
  };

  this.showNewProject = function() {
    if (stores.shell.busy) return;
    if (stores.workspace.newProjectOpen) {
      self.hideNewProject();
      return;
    }
    controls.suspendLayout();
    try {
      self.hideAddFile();
      stores.workspace.newProjectOpen = true;
      controls.setVisible("new-project-row", true);
    } finally {
      controls.resumeLayout();
    }
  };

  this.createProject = function() {
    var name = services.utilities.trim(controls.getValue("new-name"));
    if (stores.shell.busy) return;
    if (!name) {
      services.uiShell.message("A project name is required.");
      return;
    }
    stores.shell.busy = true;
    workspace.create(name).then(function(result) {
      stores.shell.busy = false;
      controls.setValue("new-name", "");
      self.hideNewProject();
      services.projectLoader.refreshProjects(result && result.path ? result.path : name);
    }, function(error) {
      stores.shell.busy = false;
      services.uiShell.problem(error);
    });
  };

  this.createAddedFile = function() {
    var kind = self.selectedFileKind();
    var named;
    var text;
    if (!services.uiShell.needProject() || stores.shell.busy || !stores.workspace.addFileCreating) return;
    if (!kind || !kind.create) return;
    named = self.nameForKind(controls.getValue("add-file-name"), kind);
    if (named.error) {
      services.uiShell.message(named.error);
      return;
    }
    named.path = self.placePath(named.name);
    if (services.utilities.indexOf(stores.workspace.filePaths, named.path) >= 0) {
      services.uiShell.message("That file already exists.");
      return;
    }
    text = self.newFileText(named.name, kind.extensions[0]);
    stores.shell.busy = true;
    stores.shell.uiSerial++;
    workspace.write(stores.workspace.project, named.path, text).then(function() {
      stores.shell.busy = false;
      self.showCreatedFile(named.path, text, kind.extensions[0]);
    }, function(error) {
      stores.shell.busy = false;
      services.uiShell.problem(error);
    });
  };

  this.importAddedFile = function() {
    if (!services.uiShell.needProject() || stores.shell.busy) return;
    self.hideAddFile();
    self.hideNewProject();
    stores.shell.busy = true;
    workspace.importFile(stores.workspace.project, "").then(function(result) {
      if (!result || result.canceled) {
        stores.shell.busy = false;
        controls.setStatus("Import canceled.");
        return;
      }
      self.placeImported(result);
    }, function(error) {
      stores.shell.busy = false;
      services.uiShell.problem(error);
    });
  };

  actions.showNewProject = self.showNewProject;
  actions.showCreateFile = self.showCreateFile;
  actions.createProject = self.createProject;
  actions.createAddedFile = self.createAddedFile;
  actions.importAddedFile = self.importAddedFile;
}
