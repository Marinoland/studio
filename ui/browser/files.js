function StudioFileBrowserController(stores, services, dom) {
  var controls = dom;

  this.extensionOf = function(name) {
    var dot = name.lastIndexOf(".");
    if (dot <= 0) return "";
    return services.utilities.lower(name.substring(dot));
  };

  this.singleFileName = function(raw) {
    var name = services.utilities.trim(raw).replace(/\\/g, "/");
    if (!name) return { error: "A file name is required." };
    if (name === "." || name === ".." || name.indexOf("/") !== -1 || name.charAt(0) === ".") {
      return { error: "The file name must be a single file name." };
    }
    return { name: name };
  };

  this.fileChanged = function() {
    var index;
    var row;
    var path;
    var now;
    if (stores.shell.quiet || stores.shell.busy || stores.workspace.fileDragging) return;
    index = controls.getSelectedIndex("files");
    if (index < 0 || !stores.workspace.fileRows || !stores.workspace.fileRows[index]) return;
    row = stores.workspace.fileRows[index];
    if (row.directory) {
      /* A double-click selects the row and then activates it. Keep one toggle. */
      now = Date.now();
      if (stores.workspace.treeTogglePath === row.path && now - stores.workspace.treeToggleAt < 400) return;
      stores.workspace.treeTogglePath = row.path;
      stores.workspace.treeToggleAt = now;
      stores.workspace.fileOpen[row.path] = !services.projectFileTree.treeOpen(row.path, row.depth);
      services.projectFileTree.showFileTree(row.path);
      return;
    }
    path = row.path;
    if (stores.workspace.searchNavPath && path === stores.workspace.searchNavPath) return;
    stores.workspace.searchNavPath = "";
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
    if (path === stores.editor.scriptPath) {
      services.uiShell.showPage("script");
      return;
    }
    if (path === stores.editor.scenePath) {
      services.uiShell.showPage("scene");
      return;
    }
    if (path === stores.editor.componentPath) {
      services.uiShell.showPage("component");
      return;
    }
    services.fileOpening.openFile(path);
  };

  this.scriptEdited = function() {
    var current;
    var before;
    if (stores.editor.restoring || stores.shell.quiet || !stores.editor.scriptPath) return;
    current = controls.getValue("script-body");
    if (current === stores.editor.scriptText) return;
    before = services.historySnapshot.beginChange();
    stores.editor.scriptText = current;
    services.historyController.finishChange(before);
  };
}
