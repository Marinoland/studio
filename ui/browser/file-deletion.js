function StudioFileDeletion(stores, services, workspace, dom, actions) {
  var controls = dom;
  var self = this;
  var deletePlan = new StudioFileDeletionPlan(stores, services, workspace);

  this.pathRemoved = deletePlan.pathRemoved;
  this.collectDeleteTree = deletePlan.collectDeleteTree;
  this.captureDeleteFiles = deletePlan.captureDeleteFiles;

  this.removePaths = function(paths, done) {
    var removed = [];
    var index = 0;
    function next(error) {
      var path;
      if (error) {
        done(error, removed);
        return;
      }
      if (!paths || index >= paths.length) {
        done(null, removed);
        return;
      }
      path = paths[index];
      index++;
      workspace.remove(stores.workspace.project, path).then(function() {
        removed.push(path);
        next();
      }, next);
    }
    next();
  };

  this.makeRemovedDirs = function(dirs, done) {
    var index = dirs ? dirs.length - 1 : -1;
    function next(error) {
      var path;
      var text;
      if (error) {
        done(error);
        return;
      }
      if (index < 0) {
        done(null);
        return;
      }
      path = dirs[index];
      index--;
      if (!path) {
        next();
        return;
      }
      if (!workspace || !workspace.mkdir) {
        next(new Error("Could not restore the folder."));
        return;
      }
      workspace.mkdir(stores.workspace.project, path).then(function() {
        next();
      }, function(error) {
        text = error && error.message ? error.message : String(error);
        if (text === "That file already exists.") next();
        else next(error);
      });
    }
    next();
  };

  this.dropQueuedPaths = function(files, dirs) {
    if (!services.historyPersistence) return;
    services.historyPersistence.dropQueued(function(job) {
      return job && job.path && self.pathRemoved(job.path, files, dirs);
    });
  };

  this.dropDeletedReferences = function(files, dirs) {
    var resources;
    var i;
    if (stores.workspace.entry && stores.workspace.entry.resources &&
        Object.prototype.toString.call(stores.workspace.entry.resources) === "[object Array]") {
      resources = stores.workspace.entry.resources;
      for (i = resources.length - 1; i >= 0; i--) {
        if (self.pathRemoved(resources[i], files, dirs)) resources.splice(i, 1);
      }
      if (!resources.length) delete stores.workspace.entry.resources;
    }
    if (stores.workspace.entry && stores.workspace.entry.application &&
        self.pathRemoved(stores.workspace.entry.application.icon, files, dirs)) {
      delete stores.workspace.entry.application.icon;
    }
    if (stores.editor.ui && stores.editor.ui.ui && stores.editor.ui.ui.splash &&
        self.pathRemoved(stores.editor.ui.ui.splash.image, files, dirs)) {
      delete stores.editor.ui.ui.splash;
    }
  };

  this.removedUiFile = function(files, dirs) {
    var partState = stores.editor.uiPartState;
    var keys;
    var i;
    if (self.pathRemoved(stores.editor.uiPath, files, dirs)) return true;
    if (self.pathRemoved(stores.editor.projectUiPath, files, dirs)) return true;
    if (self.pathRemoved(stores.designer.designFile, files, dirs)) return true;
    if (!partState || !partState.files || (!services.utilities || !services.utilities.keysOf)) return false;
    keys = services.utilities.keysOf(partState.files);
    for (i = 0; i < keys.length; i++) {
      if (self.pathRemoved(keys[i], files, dirs)) return true;
    }
    return false;
  };

  this.forgetRemovedEditors = function(files, dirs) {
    var unloadUi = self.removedUiFile(files, dirs);
    var partState = stores.editor.uiPartState;
    var clearMenu = self.pathRemoved(stores.editor.menuPath, files, dirs) ||
      self.pathRemoved(stores.editor.uiPreviewPath, files, dirs) ||
      !!(partState && self.pathRemoved(partState.menusFile, files, dirs));
    var open = {};
    var key;
    if (self.pathRemoved(stores.editor.scriptPath, files, dirs)) {
      stores.editor.scriptPath = "";
      stores.editor.scriptText = "";
      if (services.viController && services.viController.viReset) services.viController.viReset();
    }
    if (self.pathRemoved(stores.editor.scenePath, files, dirs)) {
      stores.editor.scenePath = "";
      stores.editor.sceneText = "";
      stores.editor.sceneDoc = null;
    }
    if (self.pathRemoved(stores.editor.componentPath, files, dirs)) {
      stores.editor.componentPath = "";
      stores.editor.componentText = "";
      stores.editor.componentDoc = null;
    }
    if (self.pathRemoved(stores.editor.assetPath, files, dirs)) {
      stores.editor.assetPath = "";
      if (controls.setText) controls.setText("asset-info", "No asset");
      if (services.assetEditor && services.assetEditor.clearPreview) services.assetEditor.clearPreview();
      if (stores.shell.page === "assets" && services.uiShell && services.uiShell.showPage) services.uiShell.showPage("design");
    }
    if (self.pathRemoved(stores.workspace.shownPath, files, dirs)) stores.workspace.shownPath = "";
    if (clearMenu) {
      stores.editor.menuPath = "";
      stores.editor.menuNote = "";
      stores.editor.previewDoc = null;
      stores.editor.uiPreviewPath = "";
      if (partState && self.pathRemoved(partState.menusFile, files, dirs)) {
        partState.menusFile = "";
        partState.menus = null;
      }
    }
    if (unloadUi) {
      stores.editor.ui = null;
      stores.editor.uiPath = "";
      stores.editor.uiPartState = null;
      stores.designer.designFile = "";
      stores.designer.designRootIds = [];
      stores.designer.selectedPath = [];
      stores.editor.projectUiPath = "";
      stores.editor.menuPath = "";
      stores.editor.menuNote = "";
      stores.editor.previewDoc = null;
      stores.editor.uiPreviewPath = "";
    }
    if (!stores.workspace.fileOpen) return;
    for (key in stores.workspace.fileOpen) {
      if (!Object.prototype.hasOwnProperty.call(stores.workspace.fileOpen, key)) continue;
      if (!self.pathRemoved(key, files, dirs)) open[key] = stores.workspace.fileOpen[key];
    }
    stores.workspace.fileOpen = open;
  };

  this.deleteFileJobs = function(captured, beforeSnap) {
    var beforeMap = services.historyPersistence.textMap(services.historySnapshot.fileTextsFrom(beforeSnap));
    var afterMap = services.historyPersistence.textMap(services.historySnapshot.collectFileTexts());
    var undoFiles = [];
    var redoFiles = [];
    var immediate = [];
    var removed = {};
    var names = {};
    var i;
    var item;
    var path;
    var beforeText;
    for (i = 0; i < captured.length; i++) {
      item = captured[i];
      removed[item.path] = true;
      if (Object.prototype.hasOwnProperty.call(item, "text")) {
        beforeText = Object.prototype.hasOwnProperty.call(beforeMap, item.path) ? beforeMap[item.path] : item.text;
        undoFiles.push({ path: item.path, text: beforeText });
      } else {
        undoFiles.push({ path: item.path, bytes: item.bytes });
      }
      redoFiles.push({ path: item.path, remove: true });
    }
    for (path in beforeMap) {
      if (Object.prototype.hasOwnProperty.call(beforeMap, path)) names[path] = true;
    }
    for (path in afterMap) {
      if (Object.prototype.hasOwnProperty.call(afterMap, path)) names[path] = true;
    }
    for (path in names) {
      if (!Object.prototype.hasOwnProperty.call(names, path)) continue;
      if (removed[path]) continue;
      if (beforeMap[path] === afterMap[path]) continue;
      if (Object.prototype.hasOwnProperty.call(beforeMap, path) &&
          Object.prototype.hasOwnProperty.call(afterMap, path)) {
        undoFiles.push({ path: path, text: beforeMap[path] });
        redoFiles.push({ path: path, text: afterMap[path] });
        immediate.push({ path: path, text: afterMap[path] });
      } else if (Object.prototype.hasOwnProperty.call(afterMap, path)) {
        undoFiles.push({ path: path, remove: true });
        redoFiles.push({ path: path, text: afterMap[path] });
        immediate.push({ path: path, text: afterMap[path] });
      }
    }
    return { undoFiles: undoFiles, redoFiles: redoFiles, immediate: immediate };
  };

  this.rememberDelete = function(dirs, captured, beforeSnap) {
    var jobs = self.deleteFileJobs(captured, beforeSnap);
    stores.editor.undoStack.push({
      remove: { dirs: dirs },
      before: beforeSnap,
      after: services.historySnapshot.cloneDocuments(),
      files: jobs.undoFiles,
      forward: jobs.redoFiles
    });
    if (stores.editor.undoStack.length > stores.editor.undoLimit) stores.editor.undoStack.shift();
    stores.editor.redoStack = [];
    return jobs.immediate;
  };

  this.deleteFile = function() {
    var path;
    var directory;
    function stop(error) {
      stores.shell.quiet--;
      stores.shell.busy = false;
      if (error) services.uiShell.problem(error);
    }
    if (stores.shell.quiet || stores.shell.busy) return;
    if (!services.uiShell.needProject()) return;
    path = stores.workspace.contextPath;
    if (typeof path !== "string" || !path) {
      services.uiShell.message("Choose a file.");
      return;
    }
    if (path === stores.workspace.entryPath) {
      services.uiShell.message("The project file cannot be deleted.");
      return;
    }
    if (!workspace || !workspace.remove) {
      services.uiShell.message("Delete is unavailable.");
      return;
    }
    directory = !!stores.workspace.contextDirectory;
    stores.workspace.contextPath = "";
    stores.workspace.contextDirectory = false;
    stores.shell.busy = true;
    if (services.projectLoader && services.projectLoader.pullScript) services.projectLoader.pullScript();
    stores.shell.quiet++;
    services.historyPersistence.whenWritesDone(function(failed) {
      if (failed) {
        stop(new Error("Could not save the project before deleting."));
        return;
      }
      self.collectDeleteTree(path, directory, function(listError, tree) {
        if (listError) {
          stop(listError);
          return;
        }
        self.captureDeleteFiles(tree.files, function(readError, captured) {
          var beforeSnap;
          if (readError) {
            stop(readError);
            return;
          }
          beforeSnap = services.historySnapshot.cloneDocuments();
          self.dropQueuedPaths(tree.files, tree.dirs);
          services.historyPersistence.whenWritesDone(function() {
            self.removePaths(tree.files, function(removeError, removedFiles) {
              var removedSet = {};
              var kept = [];
              var i;
              for (i = 0; i < removedFiles.length; i++) removedSet[removedFiles[i]] = true;
              for (i = 0; i < captured.length; i++) {
                if (removedSet[captured[i].path]) kept.push(captured[i]);
              }
              function finish(dirError, removedDirs) {
                var immediate;
                if (!kept.length && (!removedDirs || !removedDirs.length)) {
                  stop(removeError || dirError);
                  return;
                }
                self.dropDeletedReferences(removedFiles, removedDirs || []);
                self.forgetRemovedEditors(removedFiles, removedDirs || []);
                immediate = self.rememberDelete(removedDirs || [], kept, beforeSnap);
                if (immediate && immediate.length) services.historyPersistence.enqueueWrites(immediate);
                services.historyController.restoreEditor(false);
                if (services.visitHistory && services.visitHistory.noteVisit) services.visitHistory.noteVisit();
                services.historyPersistence.whenWritesDone(function(writeFailed) {
                  services.projectFileTree.refreshFiles(function() {
                    stores.shell.quiet--;
                    stores.shell.busy = false;
                    if (removeError || dirError) services.uiShell.problem(removeError || dirError);
                    else if (writeFailed) services.uiShell.message("Could not update the project after deleting.");
                    else controls.setStatus("Removed " + path + ".");
                  });
                });
              }
              if (removeError) {
                finish(null, []);
                return;
              }
              self.removePaths(tree.dirs, finish);
            });
          });
        });
      });
    });
  };

  actions.deleteFile = self.deleteFile;
}
