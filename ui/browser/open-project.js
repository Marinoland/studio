function StudioProjectLoader(stores, services, api, dom, includeFinder) {
  var controls = dom;
  var self = this;

  this.findUi = function(doc, path, depth, seen, done) {
    includeFinder.find(api.workspace, stores.workspace.project, doc, path, depth, seen, done);
  };

  this.showWindowTitle = function() {
    var name = services.utilities.projectName(stores.workspace.project || "");
    var title = "Marino Studio";
    if (name) title += " - " + name;
    controls.setTitle(title);
  };

  this.openProject = function(path) {
    var name = services.utilities.projectName(path);
    if (stores.shell.busy) return;
    stores.shell.busy = true;
    stores.shell.uiSerial++;
    stores.editor.uiPreviewPath = "";
    stores.editor.menuPath = "";
    stores.editor.menuNote = "";
    stores.editor.assetPath = "";
    stores.workspace.shownPath = "";
    stores.workspace.fileOpen = {};
    stores.workspace.fileTree = [];
    stores.workspace.fileRows = [];
    stores.workspace.treeTogglePath = "";
    services.designController.hideAddList();
    services.fileCreation.hideAddFile();
    stores.workspace.project = path;
    stores.workspace.entry = null;
    stores.editor.ui = null;
    stores.editor.uiPath = "";
    stores.editor.projectUiPath = "";
    stores.designer.designFile = "";
    stores.designer.designRootIds = [];
    stores.editor.uiPartState = null;
    stores.workspace.entryPath = name + ".mfproj";
    stores.editor.scriptPath = "";
    stores.editor.scriptText = "";
    stores.designer.selectedPath = [];
    if (services.historyController && services.historyController.clearUndo) services.historyController.clearUndo();
    if (services.visitHistory && services.visitHistory.reset) services.visitHistory.reset();
    stores.shell.quiet++;
    self.showWindowTitle();
    controls.setText("script-path", "No script");
    controls.setValue("script-body", "");
    if (services.uiShell && services.uiShell.applyScriptHighlight) services.uiShell.applyScriptHighlight("");
    stores.editor.previewDoc = null;
    stores.shell.quiet--;
    api.workspace.read(path, stores.workspace.entryPath).then(function(text) {
      try {
        stores.workspace.entry = services.utilities.omitScripts(JSON.parse(text));
      } catch (error) {
        stores.shell.busy = false;
        stores.workspace.project = "";
        self.showWindowTitle();
        services.uiShell.problem(error);
        return;
      }
      function continueOpen() {
        self.findUi(stores.workspace.entry, stores.workspace.entryPath, 0, {}, function(found, foundPath) {
          services.uiDocumentParts.attachUi(found, foundPath, function() {
            stores.editor.projectUiPath = foundPath || "";
            stores.designer.designFile = "";
            stores.designer.designRootIds = [];
            stores.designer.selectedPath = [];
            stores.workspace.shownPath = stores.workspace.entryPath;
            services.projectFileTree.refreshFiles(function() {
              var supported;
              var opened;
              stores.shell.busy = false;
              services.platformController.rememberPlatforms();
              services.platformController.showPlatforms();
              supported = services.platformController.supportedPlatforms(stores.workspace.entry);
              if (supported && services.utilities.indexOf(supported, stores.workspace.platform) < 0) {
                services.platformController.applyPlatform(supported[0], false);
              }
              if (services.projectFileTree.revealFile) services.projectFileTree.revealFile(stores.workspace.entryPath);
              if (services.projectFileTree.showFileTree) services.projectFileTree.showFileTree(stores.workspace.entryPath);
              services.uiShell.showPage("project");
              if (services.projectEditor && services.projectEditor.paintProject) services.projectEditor.paintProject();
              if (supported) {
                opened = "Opened " + path + ".";
                if (stores.workspace.projectSplitNote) opened += " " + stores.workspace.projectSplitNote;
                controls.setStatus(opened);
              } else controls.setStatus("This project's platforms are not valid.");
              self.rememberProject(path);
            });
          });
        });
      }
      if (services.projectInterfaceMigration && services.projectInterfaceMigration.separateProjectInterface) {
        services.projectInterfaceMigration.separateProjectInterface(function(error) {
          if (error) {
            stores.shell.busy = false;
            stores.workspace.project = "";
            self.showWindowTitle();
            services.uiShell.problem(error);
            return;
          }
          continueOpen();
        });
      } else {
        continueOpen();
      }
    }, function(error) {
      stores.shell.busy = false;
      stores.workspace.project = "";
      self.showWindowTitle();
      services.uiShell.problem(error);
    });
  };

  this.reloadProjectUi = function() {
    var token;
    if (!stores.workspace.project || !stores.workspace.entry) return;
    stores.shell.busy = true;
    stores.shell.uiSerial++;
    token = stores.shell.uiSerial;
    self.findUi(stores.workspace.entry, stores.workspace.entryPath, 0, {}, function(found, foundPath) {
      if (token !== stores.shell.uiSerial) return;
      services.uiDocumentParts.attachUi(found, foundPath, function() {
        if (token !== stores.shell.uiSerial) return;
        stores.editor.projectUiPath = foundPath || "";
        stores.designer.designFile = "";
        stores.designer.designRootIds = [];
        stores.designer.selectedPath = [];
        stores.shell.busy = false;
        services.designController.paintDesigner();
        services.uiShell.showPage("design");
      });
    });
  };

  this.rememberProject = function(name) {
    if (!api.file || !name) return;
    api.file.write("last-project", name).then(function() {}, function() {});
  };

  this.refreshProjects = function(selectName) {
    api.workspace.projects().then(function(names) {
      var index = 0;
      var i;
      var chosen;
      stores.workspace.projectNames = names || [];
      if (selectName && services.utilities.indexOf(stores.workspace.projectNames, selectName) < 0) stores.workspace.projectNames.push(selectName);
      chosen = selectName || stores.workspace.project;
      if (!stores.workspace.projectNames.length) {
        controls.setStatus("Choose a project or create one.");
        return;
      }
      for (i = 0; i < stores.workspace.projectNames.length; i++) if (stores.workspace.projectNames[i] === chosen) index = i;
      if (selectName) self.openProject(selectName);
      else if (!stores.workspace.project) self.openProject(stores.workspace.projectNames[index]);
    }, services.uiShell.problem);
  };

  this.pullScript = function() {
    if (services.historyController && services.historyController.keepEditorEdits) services.historyController.keepEditorEdits();
  };

  this.launchRequest = function(done) {
    if (!api.workspace || !api.workspace.read) {
      done("");
      return;
    }
    api.workspace.read("studio", ".launch-project").then(function(text) {
      var requested = services.utilities.trim(text);
      function finish() { done(requested); }
      if (api.workspace.remove) {
        api.workspace.remove("studio", ".launch-project").then(finish, finish);
      } else {
        finish();
      }
    }, function() {
      done("");
    });
  };

  this.start = function() {
    services.settingsController.loadStudioSettings();
    services.designController.hideAddList();
    services.fileCreation.hideAddFile();
    services.fileCreation.hideNewProject();
    services.uiShell.showPage("design");
    if (services.consoleController && services.consoleController.applyConsole) services.consoleController.applyConsole();
    services.platformController.selectBuildPlatform();
    services.uiShell.setChoices("add-file-kinds", services.fileCreation.fileKindLabels(), 0);
    function refresh(lastProject) {
      self.launchRequest(function(requested) {
        self.refreshProjects(requested || lastProject);
      });
    }
    if (!api.file) {
      refresh("");
      return;
    }
    api.file.read("last-project").then(function(text) {
      refresh(services.utilities.trim(text));
    }, function() {
      refresh("");
    });
  };

  this.save = function() {
    if (!services.uiShell.needProject() || stores.shell.busy) return;
    self.pullScript();
    services.historyPersistence.whenWritesDone(function(failed) {
      if (!failed) controls.setStatus("Saved " + stores.workspace.project + ".");
    });
  };

  this.showChosenProject = function(path) {
    stores.workspace.shownPath = stores.workspace.entryPath;
    if (services.projectFileTree.revealFile) services.projectFileTree.revealFile(stores.workspace.entryPath);
    if (services.projectFileTree.showFileTree) services.projectFileTree.showFileTree(stores.workspace.entryPath);
    services.uiShell.showPage("project");
    if (services.projectEditor && services.projectEditor.paintProject) services.projectEditor.paintProject();
    controls.setStatus("Opened " + path + ".");
  };
}
