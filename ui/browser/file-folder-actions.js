function StudioFileFolderActions(stores, services, workspace, dom) {
  var controls = dom;
  var self = this;

  this.menuItem = function(text, message, fn) {
    return {
      text: text,
      message: message,
      action: { function: fn }
    };
  };

  this.contextItems = function() {
    var items = [self.menuItem("New folder", "New folder", "studio.beginNewFolder()")];
    var path = stores.workspace.contextPath;
    var name;
    if (!path || path === stores.workspace.entryPath) return items;
    name = services.utilities.projectName(path);
    items.push(self.menuItem("Rename", "Rename", "studio.beginRenameFile()"));
    items.push(self.menuItem("Delete " + name, "Delete " + name, "studio.deleteFile()"));
    return items;
  };

  this.fileContext = function(event) {
    var index;
    var row;
    function show(items) {
      if (!controls.setContextMenu) return;
      try { controls.setContextMenu("files", items); } catch (error) {}
    }
    stores.workspace.folderParent = "";
    stores.workspace.contextPath = "";
    stores.workspace.contextDirectory = false;
    if (!event || typeof event.index !== "number") {
      show(self.contextItems());
      return;
    }
    index = event.index;
    if (index < 0 || index !== Math.floor(index)) {
      show(self.contextItems());
      return;
    }
    row = stores.workspace.fileRows && stores.workspace.fileRows[index];
    if (!row || !row.path) {
      show(self.contextItems());
      return;
    }
    stores.workspace.contextPath = row.path;
    stores.workspace.contextDirectory = !!row.directory;
    if (row.directory) stores.workspace.folderParent = row.path;
    else stores.workspace.folderParent = services.utilities.directoryOf(row.path);
    show(self.contextItems());
  };

  this.beginNewFolder = function() {
    if (stores.shell.quiet || stores.shell.busy) return;
    if (!services.uiShell.needProject()) return;
    if (typeof stores.workspace.folderParent !== "string") {
      services.uiShell.message("Choose a folder.");
      return;
    }
    stores.shell.quiet++;
    controls.setValue("new-folder-name", "");
    stores.shell.quiet--;
    controls.setVisible("new-folder", true);
  };

  this.cancelNewFolder = function() {
    controls.setVisible("new-folder", false);
    controls.setStatus("New folder canceled.");
  };

  this.confirmNewFolder = function() {
    var named;
    var parent;
    var path;
    if (stores.shell.quiet || stores.shell.busy) return;
    if (!services.uiShell.needProject()) return;
    if (typeof stores.workspace.folderParent !== "string") {
      services.uiShell.message("Choose a folder.");
      return;
    }
    named = services.fileBrowser.singleFileName(controls.getValue("new-folder-name"));
    if (named.error) {
      services.uiShell.message(named.error);
      return;
    }
    parent = stores.workspace.folderParent;
    if (!parent && named.name === "build") {
      services.uiShell.message("The build folder is reserved.");
      return;
    }
    path = parent ? parent + "/" + named.name : named.name;
    if (services.utilities.indexOf(stores.workspace.filePaths, path) >= 0 || services.projectFileTree.findTreeNode(path)) {
      services.uiShell.message("That file already exists.");
      return;
    }
    if (!workspace || !workspace.mkdir) {
      services.uiShell.message("New folder is unavailable.");
      return;
    }
    controls.setVisible("new-folder", false);
    stores.shell.busy = true;
    workspace.mkdir(stores.workspace.project, path).then(function() {
      stores.shell.busy = false;
      if (services.historyActions && services.historyActions.rememberFolder) services.historyActions.rememberFolder(path);
      if (parent) stores.workspace.fileOpen[parent] = true;
      stores.workspace.fileOpen[path] = true;
      services.projectFileTree.refreshFiles(function() {
        services.projectFileTree.showFileTree(path);
        controls.setStatus("Created folder " + path + ".");
      });
    }, function(error) {
      stores.shell.busy = false;
      services.uiShell.problem(error);
    });
  };
}
