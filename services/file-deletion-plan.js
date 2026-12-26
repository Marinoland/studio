function StudioFileDeletionPlan(stores, services, workspace) {

  this.pathRemoved = function(path, files, dirs) {
    var i;
    if (!path) return false;
    if (files) {
      for (i = 0; i < files.length; i++) if (files[i] === path) return true;
    }
    if (dirs) {
      for (i = 0; i < dirs.length; i++) if (services.fileDragDrop.fileInside(path, dirs[i])) return true;
    }
    return false;
  };

  this.collectDeleteTree = function(path, directory, done) {
    var files = [];
    var dirs = [];
    function rejectProject(rel) {
      return rel === stores.workspace.entryPath || services.fileDragDrop.fileInside(stores.workspace.entryPath, rel);
    }
    function walk(dir, next) {
      workspace.list(stores.workspace.project, dir, true).then(function(entries) {
        var index = 0;
        function step(error) {
          var item;
          var rel;
          if (error) {
            next(error);
            return;
          }
          if (!entries || index >= entries.length) {
            next();
            return;
          }
          item = entries[index];
          index++;
          if (!item || !item.name) {
            step();
            return;
          }
          rel = dir ? dir + "/" + item.name : item.name;
          if (rejectProject(rel)) {
            step(new Error("The project file cannot be deleted."));
            return;
          }
          if (item.directory) {
            walk(rel, function(walkError) {
              if (walkError) {
                step(walkError);
                return;
              }
              dirs.push(rel);
              step();
            });
            return;
          }
          files.push(rel);
          step();
        }
        step();
      }, next);
    }
    if (!directory) {
      done(null, { files: [path], dirs: [] });
      return;
    }
    if (rejectProject(path)) {
      done(new Error("The project file cannot be deleted."));
      return;
    }
    walk(path, function(error) {
      if (error) {
        done(error);
        return;
      }
      dirs.push(path);
      done(null, { files: files, dirs: dirs });
    });
  };

  this.captureDeleteFiles = function(paths, done) {
    var captured = [];
    var index = 0;
    function next(error) {
      var path;
      if (error) {
        done(error);
        return;
      }
      if (!paths || index >= paths.length) {
        done(null, captured);
        return;
      }
      path = paths[index];
      index++;
      if (services.projectPaths.isProjectText(path)) {
        workspace.read(stores.workspace.project, path).then(function(text) {
          captured.push({ path: path, text: text == null ? "" : String(text) });
          next();
        }, next);
        return;
      }
      if (!workspace.readBytes) {
        next(new Error("Removing a file is unavailable."));
        return;
      }
      workspace.readBytes(stores.workspace.project, path).then(function(data) {
        captured.push({ path: path, bytes: data == null ? "" : String(data) });
        next();
      }, next);
    }
    next();
  };
}
