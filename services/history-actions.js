function StudioHistoryActions(stores, services, api, dom) {
  this.historyRefreshesFiles = function(record) {
    var lists;
    var i;
    var j;
    var file;
    if (!record) return false;
    if (record.rename) return true;
    lists = [record.files || [], record.forward || []];
    for (i = 0; i < lists.length; i++) {
      for (j = 0; j < lists[i].length; j++) {
        file = lists[i][j];
        if (file && (file.remove || file.bytes)) return true;
      }
    }
    return false;
  };

  this.applyHistory = function(snapshot, files, status, refresh) {
    var keepScriptView;
    keepScriptView = !!(stores.editor.scriptPath &&
      snapshot &&
      snapshot.scriptPath === stores.editor.scriptPath);
    stores.editor.restoring = true;
    services.historySnapshot.installDocuments(snapshot);
    services.historyController.restoreEditor(keepScriptView);
    services.historyPersistence.enqueueWrites(files);
    stores.editor.restoring = false;
    if (services.visitHistory && services.visitHistory.noteVisit) services.visitHistory.noteVisit();
    dom.setStatus(status);
    if (refresh) {
      services.historyPersistence.whenWritesDone(function() {
        if (services.projectFileTree.refreshFiles) services.projectFileTree.refreshFiles(function() {});
      });
    }
  };

  this.revertRename = function(record, undoing) {
    var from = undoing ? record.rename.to : record.rename.from;
    var to = undoing ? record.rename.from : record.rename.to;
    var files = undoing ? (record.files || []) : (record.forward || []);
    var snapshot = undoing ? record.before : record.after;
    var status = undoing ? "Undid the last edit." : "Redid the last edit.";
    function fail(error) {
      stores.shell.busy = false;
      if (undoing) stores.editor.undoStack.push(record);
      else stores.editor.redoStack.push(record);
      services.uiShell.problem(error);
    }
    stores.shell.busy = true;
    if (!api.workspace || !api.workspace.rename) {
      fail(new Error("Rename is unavailable."));
      return;
    }
    api.workspace.rename(stores.workspace.project, from, to).then(function() {
      if (undoing) {
        stores.editor.redoStack.push(record);
        if (stores.editor.redoStack.length > stores.editor.undoLimit) stores.editor.redoStack.shift();
      } else {
        stores.editor.undoStack.push(record);
        if (stores.editor.undoStack.length > stores.editor.undoLimit) stores.editor.undoStack.shift();
      }
      services.projectPaths.remapOpenPaths(from, to);
      services.historyActions.applyHistory(snapshot, files, status, true);
      services.historyPersistence.whenWritesDone(function() {
        stores.shell.busy = false;
      });
    }, fail);
  };

  this.rememberFolder = function(path) {
    if (!path || !stores.editor.undoStack) return;
    stores.editor.undoStack.push({ mkdir: path });
    if (stores.editor.undoStack.length > stores.editor.undoLimit) stores.editor.undoStack.shift();
    stores.editor.redoStack = [];
  };

  this.revertFolder = function(record, undoing) {
    var path = record && record.mkdir;
    function fail(error) {
      stores.shell.busy = false;
      if (undoing) stores.editor.undoStack.push(record);
      else stores.editor.redoStack.push(record);
      services.uiShell.problem(error);
    }
    function finish() {
      if (undoing) {
        stores.editor.redoStack.push(record);
        if (stores.editor.redoStack.length > stores.editor.undoLimit) stores.editor.redoStack.shift();
      } else {
        stores.editor.undoStack.push(record);
        if (stores.editor.undoStack.length > stores.editor.undoLimit) stores.editor.undoStack.shift();
      }
      stores.shell.busy = false;
      if (services.projectFileTree.refreshFiles) services.projectFileTree.refreshFiles(function() {});
      dom.setStatus(undoing ? "Undid the last edit." : "Redid the last edit.");
    }
    if (!path || !api.workspace) {
      fail(new Error(undoing ? "Could not remove the folder." : "New folder is unavailable."));
      return;
    }
    stores.shell.busy = true;
    if (undoing) {
      if (!api.workspace.remove) {
        fail(new Error("Could not remove the folder."));
        return;
      }
      api.workspace.remove(stores.workspace.project, path).then(finish, fail);
      return;
    }
    if (!api.workspace.mkdir) {
      fail(new Error("New folder is unavailable."));
      return;
    }
    api.workspace.mkdir(stores.workspace.project, path).then(function() {
      if (!stores.workspace.fileOpen) stores.workspace.fileOpen = {};
      stores.workspace.fileOpen[path] = true;
      finish();
    }, fail);
  };

  this.revertRemove = function(record, undoing) {
    var dirs = record.remove && record.remove.dirs ? record.remove.dirs : [];
    var jobs = undoing ? (record.files || []) : (record.forward || []);
    var snapshot = undoing ? record.before : record.after;
    var status = undoing ? "Undid the last edit." : "Redid the last edit.";
    function fail(error) {
      stores.shell.busy = false;
      if (undoing) stores.editor.undoStack.push(record);
      else stores.editor.redoStack.push(record);
      services.uiShell.problem(error);
    }
    function remember() {
      if (undoing) {
        stores.editor.redoStack.push(record);
        if (stores.editor.redoStack.length > stores.editor.undoLimit) stores.editor.redoStack.shift();
      } else {
        stores.editor.undoStack.push(record);
        if (stores.editor.undoStack.length > stores.editor.undoLimit) stores.editor.undoStack.shift();
      }
    }
    stores.shell.busy = true;
    if (undoing) {
      services.fileDeletion.makeRemovedDirs(dirs, function(error) {
        if (error) {
          fail(error);
          return;
        }
        remember();
        services.historyActions.applyHistory(snapshot, jobs, status, true);
        services.historyPersistence.whenWritesDone(function() {
          stores.shell.busy = false;
        });
      });
      return;
    }
    remember();
    services.historyActions.applyHistory(snapshot, jobs, status, false);
    services.historyPersistence.whenWritesDone(function(failed) {
      if (failed) {
        stores.shell.busy = false;
        return;
      }
      services.fileDeletion.removePaths(dirs, function(error) {
        stores.shell.busy = false;
        if (error) services.uiShell.problem(error);
        if (services.projectFileTree.refreshFiles) services.projectFileTree.refreshFiles(function() {});
      });
    });
  };

}
