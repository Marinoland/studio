function StudioProjectInterfaceMigration(stores, services, api) {
this.takeEntryInterface = function(entry) {
  var taken;
  if (!entry || !entry.ui || typeof entry.ui !== "object") return null;
  taken = { doc: { ui: entry.ui } };
  delete entry.ui;
  delete entry.scripts;
  return taken;
};

this.relocateIncludes = function(includes, composerPath) {
  var out = [];
  var entryFile = stores.workspace.entryPath || "project.mfproj";
  var i;
  var absolute;
  for (i = 0; i < includes.length; i++) {
    absolute = services.utilities.joinPath(entryFile, includes[i]);
    out.push(services.utilities.relativePath(composerPath, absolute));
  }
  return out;
};

this.composerCandidate = function(includes) {
  var entryFile = stores.workspace.entryPath || "project.mfproj";
  var dir = "";
  var i;
  var absolute;
  for (i = 0; i < includes.length; i++) {
    if (services.utilities.ends(services.utilities.lower(includes[i]), ".ui")) {
      absolute = services.utilities.joinPath(entryFile, includes[i]);
      dir = services.utilities.directoryOf(absolute);
      break;
    }
  }
  if (!dir) dir = "ui";
  return dir + "/interface.ui";
};

this.interfacePathCandidates = function(includes) {
  var name = services.utilities.projectName(stores.workspace.project || "");
  var list = [];
  var i;
  function add(path) {
    if (!path || services.utilities.indexOf(list, path) >= 0 || services.utilities.indexOf(includes, path) >= 0) return;
    list.push(path);
  }
  if (name && /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(name)) add("ui/" + name + "/" + name + ".ui");
  add("ui/main-window/main-window.ui");
  add("ui/window/window.ui");
  for (i = 2; i <= 8; i++) add("ui/window/window-" + i + ".ui");
  return list;
};

this.composerCandidates = function(includes) {
  var base = services.projectInterfaceMigration.composerCandidate(includes);
  var dir = services.utilities.directoryOf(base);
  var list = [];
  var i;
  function add(path) {
    if (!path || services.utilities.indexOf(list, path) >= 0 || services.utilities.indexOf(includes, path) >= 0) return;
    list.push(path);
  }
  add(base);
  for (i = 2; i <= 8; i++) add((dir ? dir + "/" : "") + "interface-" + i + ".ui");
  return list;
};

this.unusedProjectPath = function(candidates, index, done) {
  var path;
  if (!candidates || index >= candidates.length) {
    done("");
    return;
  }
  path = candidates[index];
  api.workspace.read(stores.workspace.project, path).then(function() {
    services.projectInterfaceMigration.unusedProjectPath(candidates, index + 1, done);
  }, function() {
    done(path);
  });
};

this.writeEntryFile = function(done) {
  api.workspace.write(
    stores.workspace.project,
    stores.workspace.entryPath,
    JSON.stringify(stores.workspace.entry, null, 2) + "\n"
  ).then(function() {
    done();
  }, done);
};

this.separateProjectInterface = function(done) {
  var entry = stores.workspace.entry;
  var includes;
  var extracted;
  var changed = false;
  stores.workspace.projectSplitNote = "";
  if (!entry) {
    done();
    return;
  }
  extracted = services.projectInterfaceMigration.takeEntryInterface(entry);
  if (!extracted && entry.scripts) {
    delete entry.scripts;
    changed = true;
  }
  includes = services.projectEditor.stringIncludes(entry);

  function finishEntry(error) {
    if (error) {
      done(error);
      return;
    }
    if (!changed) {
      done();
      return;
    }
    stores.workspace.projectSplitNote = "Moved interface code out of the project file into a .ui file.";
    services.projectInterfaceMigration.writeEntryFile(done);
  }

  function foldIncludes(error) {
    var current;
    if (error) {
      done(error);
      return;
    }
    current = services.projectEditor.stringIncludes(entry);
    if (current.length < 2) {
      finishEntry();
      return;
    }
    services.projectInterfaceMigration.unusedProjectPath(services.projectInterfaceMigration.composerCandidates(current), 0, function(path) {
      var doc;
      if (!path) {
        done(new Error("Could not place an interface file for this project."));
        return;
      }
      doc = { includes: services.projectInterfaceMigration.relocateIncludes(current, path) };
      api.workspace.write(stores.workspace.project, path, JSON.stringify(doc, null, 2) + "\n").then(function() {
        entry.includes = [path];
        changed = true;
        finishEntry();
      }, done);
    });
  }

  if (!extracted) {
    foldIncludes();
    return;
  }
  services.projectInterfaceMigration.unusedProjectPath(services.projectInterfaceMigration.interfacePathCandidates(includes), 0, function(path) {
    if (!path) {
      done(new Error("Could not place an interface file for this project."));
      return;
    }
    api.workspace.write(stores.workspace.project, path, JSON.stringify(extracted.doc, null, 2) + "\n").then(function() {
      if (Object.prototype.toString.call(entry.includes) !== "[object Array]") entry.includes = [];
      entry.includes.push(path);
      changed = true;
      foldIncludes();
    }, done);
  });
};

}
