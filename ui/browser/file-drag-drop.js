function StudioFileDragDrop(stores, services, dom) {
  var controls = dom;
  var self = this;

  this.fileInside = function(path, folder) {
    if (!path || !folder) return false;
    if (path === folder) return true;
    return path.length > folder.length &&
      path.substring(0, folder.length) === folder &&
      path.charAt(folder.length) === "/";
  };

  this.canDrag = function(index) {
    var row;
    stores.workspace.fileDragPath = null;
    stores.workspace.fileDrop = null;
    stores.workspace.fileDragging = false;
    if (stores.shell.quiet || stores.shell.busy || !stores.workspace.project) return false;
    if (!stores.workspace.fileRows || index < 0 || index >= stores.workspace.fileRows.length) return false;
    row = stores.workspace.fileRows[index];
    if (!row || !row.path || row.path === stores.workspace.entryPath) return false;
    stores.workspace.fileDragPath = row.path;
    stores.workspace.fileDragging = true;
    return true;
  };

  this.dropTarget = function(fromIndex, overIndex, place) {
    var fromPath = stores.workspace.fileDragPath;
    var rows = stores.workspace.fileRows;
    var over;
    var destDir;
    var name;
    var newPath;
    if (!fromPath) {
      if (!rows || fromIndex < 0 || fromIndex >= rows.length || !rows[fromIndex]) return null;
      fromPath = rows[fromIndex].path;
    }
    if (!fromPath || fromPath === stores.workspace.entryPath) return null;
    if (!rows || overIndex < 0 || overIndex >= rows.length) return null;
    over = rows[overIndex];
    if (!over || !over.path) return null;
    if (place === "into") {
      if (!over.directory) return null;
      destDir = over.path;
    } else if (place === "before" || place === "after") {
      destDir = services.utilities.directoryOf(over.path);
    } else {
      return null;
    }
    if (self.fileInside(destDir, fromPath)) return null;
    name = services.utilities.projectName(fromPath);
    if (!name || name === "." || name === "..") return null;
    newPath = destDir ? destDir + "/" + name : name;
    if (newPath === fromPath) return null;
    if (services.utilities.indexOf(stores.workspace.filePaths || [], newPath) >= 0) return null;
    if (services.projectFileTree.findTreeNode(newPath)) return null;
    return {
      path: fromPath,
      newPath: newPath,
      mark: overIndex,
      markPlace: place
    };
  };

  this.previewDrop = function(fromIndex, overIndex, place) {
    var drop = self.dropTarget(fromIndex, overIndex, place);
    stores.workspace.fileDrop = drop;
    if (controls.setDropMark) {
      if (drop) controls.setDropMark("files", drop.mark, drop.markPlace);
      else controls.setDropMark("files", -1, "");
    }
  };

  this.finishDrop = function() {
    var drop = stores.workspace.fileDrop;
    var oldPath;
    var newPath;
    stores.workspace.fileDrop = null;
    stores.workspace.fileDragPath = null;
    stores.workspace.fileDragging = false;
    if (controls.setDropMark) controls.setDropMark("files", -1, "");
    if (!drop || stores.shell.busy || !stores.workspace.project) return;
    oldPath = drop.path;
    newPath = drop.newPath;
    if (!oldPath || !newPath || oldPath === newPath) return;
    if (oldPath === stores.workspace.entryPath) return;
    if (services.utilities.indexOf(stores.workspace.filePaths || [], newPath) >= 0) return;
    if (services.projectFileTree.findTreeNode(newPath)) return;
    stores.shell.busy = true;
    services.fileRenamer.renameProjectPath(oldPath, newPath, function(error) {
      stores.shell.busy = false;
      if (error) services.uiShell.problem(error);
      else controls.setStatus("Renamed " + oldPath + " to " + newPath + ".");
    });
  };

  this.reorder = function(event) {
    var place = event && typeof event.place === "string" ? event.place : "";
    var index = event && typeof event.index === "number" ? event.index : -1;
    var from = event && typeof event.from === "number" ? event.from : -1;
    if (place === "start") return self.canDrag(index);
    if (place === "cancel") {
      stores.workspace.fileDrop = null;
      stores.workspace.fileDragPath = null;
      stores.workspace.fileDragging = false;
      if (controls.setDropMark) controls.setDropMark("files", -1, "");
      return false;
    }
    if (place === "before" || place === "after" || place === "into") {
      self.previewDrop(from, index, place);
      return false;
    }
    if (place === "drop") {
      self.finishDrop();
      return false;
    }
    return false;
  };
}
