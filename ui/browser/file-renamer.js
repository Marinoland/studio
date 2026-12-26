function StudioFileRenamer(stores, services, workspace, dom, actions) {
  var controls = dom;
  var self = this;

  this.showRenamedFile = function() {
    if (stores.editor.scriptPath && controls.setText) {
      controls.setText("script-path", stores.editor.scriptPath);
      services.uiShell.applyScriptHighlight(stores.editor.scriptPath);
    }
    if (stores.editor.scenePath && controls.setText) controls.setText("scene-path", stores.editor.scenePath);
    if (stores.editor.componentPath && controls.setText) controls.setText("component-path", stores.editor.componentPath);
    if (services.projectEditor && services.projectEditor.paintProject) services.projectEditor.paintProject();
    if (services.sceneEditor && services.sceneEditor.paintScene) services.sceneEditor.paintScene();
    if (services.componentEditor && services.componentEditor.paintComponent) services.componentEditor.paintComponent();
    if (stores.editor.ui && services.designController && services.designController.paintDesigner) services.designController.paintDesigner();
    if (stores.editor.assetPath && services.assetEditor && services.assetEditor.showAsset && stores.shell.page === "assets") {
      services.assetEditor.showAsset(stores.editor.assetPath);
    }
    if (stores.workspace.shownPath) services.projectFileTree.revealFile(stores.workspace.shownPath);
    services.projectFileTree.refreshFiles(function() {});
  };

  this.collectRenameEdits = function(files, oldPath, newPath, done) {
    var disk = [];
    var memory = services.historyPersistence.textMap(services.historySnapshot.collectFileTexts());
    var index = 0;
    function next(error) {
      var path;
      var rewritten;
      if (error) {
        done(error);
        return;
      }
      if (index >= files.length) {
        done(null, disk);
        return;
      }
      path = files[index];
      index++;
      if (Object.prototype.hasOwnProperty.call(memory, path) || !services.projectPaths.isProjectText(path)) {
        next();
        return;
      }
      workspace.read(stores.workspace.project, path).then(function(text) {
        rewritten = services.projectPaths.rewriteQuotedText(text, path, oldPath, newPath);
        if (rewritten !== text) {
          disk.push({
            path: path,
            before: text,
            after: rewritten,
            target: services.projectPaths.mappedPath(path, oldPath, newPath)
          });
        }
        next();
      }, next);
    }
    next();
  };

  this.rememberRename = function(oldPath, newPath, captured, beforeMemory, beforeSnap) {
    var undoFiles = [];
    var redoFiles = [];
    var afterMemory = services.historyPersistence.textMap(services.historySnapshot.collectFileTexts());
    var names = {};
    var path;
    var target;
    var i;
    var change;
    for (path in beforeMemory) {
      if (Object.prototype.hasOwnProperty.call(beforeMemory, path)) names[path] = true;
    }
    for (path in afterMemory) {
      if (Object.prototype.hasOwnProperty.call(afterMemory, path)) names[path] = true;
    }
    for (path in names) {
      if (!Object.prototype.hasOwnProperty.call(names, path)) continue;
      if (beforeMemory[path] === afterMemory[path]) continue;
      target = services.projectPaths.mappedPath(path, oldPath, newPath);
      if (Object.prototype.hasOwnProperty.call(beforeMemory, path)) {
        undoFiles.push({ path: path, text: beforeMemory[path] });
      } else undoFiles.push({ path: path, remove: true });
      if (Object.prototype.hasOwnProperty.call(afterMemory, path)) {
        redoFiles.push({ path: target, text: afterMemory[path] });
      } else redoFiles.push({ path: target, remove: true });
    }
    for (i = 0; i < captured.length; i++) {
      change = captured[i];
      if (Object.prototype.hasOwnProperty.call(beforeMemory, change.path)) continue;
      undoFiles.push({ path: change.path, text: change.before });
      redoFiles.push({ path: change.target, text: change.after });
    }
    services.projectPaths.remapOpenPaths(oldPath, newPath);
    stores.editor.undoStack.push({
      rename: { from: oldPath, to: newPath },
      before: beforeSnap,
      after: services.historySnapshot.cloneDocuments(),
      files: undoFiles,
      forward: redoFiles
    });
    if (stores.editor.undoStack.length > stores.editor.undoLimit) stores.editor.undoStack.shift();
    stores.editor.redoStack = [];
    return redoFiles;
  };

  this.renameProjectPath = function(oldPath, newPath, done) {
    var files;
    if (!workspace || !workspace.rename) {
      done(new Error("Rename is unavailable."));
      return;
    }
    services.projectLoader.pullScript();
    services.historyPersistence.whenWritesDone(function(failed) {
      if (failed) {
        done(new Error("Could not save the project before renaming."));
        return;
      }
      files = stores.workspace.filePaths ? stores.workspace.filePaths.slice() : [];
      if (services.utilities.indexOf(files, oldPath) < 0) files.push(oldPath);
      self.collectRenameEdits(files, oldPath, newPath, function(error, captured) {
        if (error) {
          done(error);
          return;
        }
        services.projectLoader.pullScript();
        services.historyPersistence.whenWritesDone(function(flushFailed) {
          var beforeSnap;
          var beforeMemory;
          if (flushFailed) {
            done(new Error("Could not save the project before renaming."));
            return;
          }
          beforeSnap = services.historySnapshot.cloneDocuments();
          beforeMemory = services.historyPersistence.textMap(services.historySnapshot.collectFileTexts());
          workspace.rename(stores.workspace.project, oldPath, newPath).then(function() {
            var redoFiles;
            services.projectPaths.rewriteLoadedReferences(oldPath, newPath);
            redoFiles = self.rememberRename(oldPath, newPath, captured, beforeMemory, beforeSnap);
            services.historyPersistence.enqueueWrites(redoFiles);
            services.historyPersistence.whenWritesDone(function(writeFailed) {
              self.showRenamedFile();
              done(writeFailed ? new Error("Could not update references after renaming.") : null);
            });
          }, done);
        });
      });
    });
  };

  this.beginRenameFile = function() {
    var index;
    var row;
    var node;
    if (stores.shell.quiet || stores.shell.busy) return;
    if (!services.uiShell.needProject()) return;
    index = controls.getSelectedIndex("files");
    row = stores.workspace.fileRows && stores.workspace.fileRows[index];
    if (!row) {
      services.uiShell.message("Choose a file.");
      return;
    }
    if (row.path === stores.workspace.entryPath) {
      services.uiShell.message("The project file name has to match the project directory.");
      return;
    }
    node = services.projectFileTree.findTreeNode(row.path);
    stores.workspace.renamePath = row.path;
    stores.workspace.renameDirectory = !!(row.directory || (node && node.directory));
    stores.shell.quiet++;
    controls.setValue("rename-file-name", services.utilities.projectName(row.path));
    stores.shell.quiet--;
    controls.setVisible("rename-file", true);
  };

  this.cancelRenameFile = function() {
    stores.workspace.renamePath = "";
    controls.setVisible("rename-file", false);
    controls.setStatus("Rename canceled.");
  };

  this.confirmRenameFile = function() {
    var named;
    var oldPath;
    var dir;
    var newPath;
    if (stores.shell.quiet || stores.shell.busy) return;
    if (!services.uiShell.needProject()) return;
    oldPath = stores.workspace.renamePath;
    if (!oldPath) {
      services.uiShell.message("Choose a file.");
      return;
    }
    named = services.fileBrowser.singleFileName(controls.getValue("rename-file-name"));
    if (named.error) {
      services.uiShell.message(named.error);
      return;
    }
    dir = services.utilities.directoryOf(oldPath);
    newPath = dir ? dir + "/" + named.name : named.name;
    if (newPath === oldPath) {
      stores.workspace.renamePath = "";
      controls.setVisible("rename-file", false);
      controls.setStatus("Name unchanged.");
      return;
    }
    if (services.utilities.indexOf(stores.workspace.filePaths, newPath) >= 0 || services.projectFileTree.findTreeNode(newPath)) {
      services.uiShell.message("That file already exists.");
      return;
    }
    stores.workspace.renamePath = "";
    controls.setVisible("rename-file", false);
    stores.shell.busy = true;
    self.renameProjectPath(oldPath, newPath, function(error) {
      stores.shell.busy = false;
      if (error) services.uiShell.problem(error);
      else controls.setStatus("Renamed " + oldPath + " to " + newPath + ".");
    });
  };

  actions.beginRenameFile = self.beginRenameFile;
  actions.cancelRenameFile = self.cancelRenameFile;
  actions.confirmRenameFile = self.confirmRenameFile;
}
