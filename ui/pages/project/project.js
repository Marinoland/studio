studioState.componentNames = [
  "accelerometer", "ads", "crypto", "file", "graphics", "http", "oauth", "sound", "workspace"
];

studioState.projectSplitNote = "";

studioState.assignText = function(obj, key, value) {
  if (value) obj[key] = value;
  else delete obj[key];
};

studioState.projectIconError = function(icon) {
  if (!icon) return "";
  if (icon.charAt(0) === "/" || icon.indexOf("\\") !== -1 || icon.indexOf("..") !== -1) {
    return "The icon path has to stay inside the project.";
  }
  if (!studioState.isImage(icon)) return "The icon is a PNG, JPEG, or GIF file.";
  return "";
};

studioState.checkedComponents = function(previous, isChecked) {
  var next = [];
  var known = {};
  var i;
  var name;
  if (Object.prototype.toString.call(previous) !== "[object Array]") previous = [];
  for (i = 0; i < studioState.componentNames.length; i++) known[studioState.componentNames[i]] = true;
  for (i = 0; i < previous.length; i++) {
    name = previous[i];
    if (typeof name !== "string" || !name || studioState.indexOf(next, name) >= 0) continue;
    if (known[name]) {
      if (isChecked(name)) next.push(name);
    } else {
      next.push(name);
    }
  }
  for (i = 0; i < studioState.componentNames.length; i++) {
    name = studioState.componentNames[i];
    if (isChecked(name) && studioState.indexOf(next, name) < 0) next.push(name);
  }
  return next;
};

studioState.stringIncludes = function(entry) {
  var listed;
  var out = [];
  var i;
  if (!entry || Object.prototype.toString.call(entry.includes) !== "[object Array]") return out;
  listed = entry.includes;
  for (i = 0; i < listed.length; i++) {
    if (typeof listed[i] === "string" && listed[i]) out.push(listed[i]);
  }
  return out;
};

studioState.takeEntryInterface = function(entry) {
  var taken;
  if (!entry || !entry.ui || typeof entry.ui !== "object") return null;
  taken = { doc: { ui: entry.ui }, scripts: null };
  delete entry.ui;
  taken.scripts = studioState.takeEntryScripts(entry);
  return taken;
};

studioState.takeEntryScripts = function(entry) {
  var scripts;
  var out = [];
  var i;
  if (!entry || Object.prototype.toString.call(entry.scripts) !== "[object Array]" || !entry.scripts.length) return null;
  scripts = entry.scripts;
  for (i = 0; i < scripts.length; i++) {
    if (typeof scripts[i] === "string" && scripts[i]) out.push(scripts[i]);
  }
  if (!out.length) return null;
  delete entry.scripts;
  return out;
};

studioState.relocateIncludes = function(includes, composerPath) {
  var out = [];
  var entryFile = studioState.entryPath || "project.mfproj";
  var i;
  var absolute;
  for (i = 0; i < includes.length; i++) {
    absolute = studioState.joinPath(entryFile, includes[i]);
    out.push(studioState.relativePath(composerPath, absolute));
  }
  return out;
};

studioState.composerCandidate = function(includes) {
  var entryFile = studioState.entryPath || "project.mfproj";
  var dir = "";
  var i;
  var absolute;
  for (i = 0; i < includes.length; i++) {
    if (studioState.ends(studioState.lower(includes[i]), ".ui")) {
      absolute = studioState.joinPath(entryFile, includes[i]);
      dir = studioState.directoryOf(absolute);
      break;
    }
  }
  if (!dir) dir = "ui";
  return dir + "/interface.ui";
};

studioState.interfacePathCandidates = function(includes) {
  var name = studioState.projectName(studioState.project || "");
  var list = [];
  var i;
  function add(path) {
    if (!path || studioState.indexOf(list, path) >= 0 || studioState.indexOf(includes, path) >= 0) return;
    list.push(path);
  }
  if (name && /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(name)) add("ui/" + name + "/" + name + ".ui");
  add("ui/main-window/main-window.ui");
  add("ui/window/window.ui");
  for (i = 2; i <= 8; i++) add("ui/window/window-" + i + ".ui");
  return list;
};

studioState.composerCandidates = function(includes) {
  var base = studioState.composerCandidate(includes);
  var dir = studioState.directoryOf(base);
  var list = [];
  var i;
  function add(path) {
    if (!path || studioState.indexOf(list, path) >= 0 || studioState.indexOf(includes, path) >= 0) return;
    list.push(path);
  }
  add(base);
  for (i = 2; i <= 8; i++) add((dir ? dir + "/" : "") + "interface-" + i + ".ui");
  return list;
};

studioState.appendScriptList = function(doc, scripts, ownerPath) {
  var listed;
  var i;
  var relative;
  var changed = false;
  if (!doc || typeof doc !== "object") return false;
  listed = Object.prototype.toString.call(doc.scripts) === "[object Array]" ? doc.scripts.slice() : [];
  for (i = 0; i < scripts.length; i++) {
    relative = studioState.relativePath(ownerPath, scripts[i]);
    if (!relative || studioState.indexOf(listed, relative) >= 0) continue;
    listed.push(relative);
    changed = true;
  }
  if (listed.length) doc.scripts = listed;
  return changed;
};

studioState.unusedProjectPath = function(candidates, index, done) {
  var path;
  if (!candidates || index >= candidates.length) {
    done("");
    return;
  }
  path = candidates[index];
  api.workspace.read(studioState.project, path).then(function() {
    studioState.unusedProjectPath(candidates, index + 1, done);
  }, function() {
    done(path);
  });
};

studioState.writeEntryFile = function(done) {
  api.workspace.write(
    studioState.project,
    studioState.entryPath,
    JSON.stringify(studioState.entry, null, 2) + "\n"
  ).then(function() {
    done();
  }, done);
};

studioState.separateProjectInterface = function(done) {
  var entry = studioState.entry;
  var includes;
  var extracted;
  var scripts;
  var changed = false;
  studioState.projectSplitNote = "";
  if (!entry) {
    done();
    return;
  }
  extracted = studioState.takeEntryInterface(entry);
  scripts = extracted ? null : studioState.takeEntryScripts(entry);
  includes = studioState.stringIncludes(entry);

  function finishEntry(error) {
    if (error) {
      done(error);
      return;
    }
    if (!changed) {
      done();
      return;
    }
    studioState.projectSplitNote = "Moved interface code out of the project file into a .ui file.";
    studioState.writeEntryFile(done);
  }

  function foldIncludes(error) {
    var current;
    if (error) {
      done(error);
      return;
    }
    current = studioState.stringIncludes(entry);
    if (current.length < 2) {
      finishEntry();
      return;
    }
    studioState.unusedProjectPath(studioState.composerCandidates(current), 0, function(path) {
      var doc;
      if (!path) {
        done(new Error("Could not place an interface file for this project."));
        return;
      }
      doc = { includes: studioState.relocateIncludes(current, path) };
      api.workspace.write(studioState.project, path, JSON.stringify(doc, null, 2) + "\n").then(function() {
        entry.includes = [path];
        changed = true;
        finishEntry();
      }, done);
    });
  }

  function moveScripts(error) {
    var owner;
    if (error) {
      done(error);
      return;
    }
    if (!scripts) {
      foldIncludes();
      return;
    }
    owner = "";
    if (includes.length && studioState.ends(studioState.lower(includes[0]), ".ui")) owner = includes[0];
    if (!owner) {
      done(new Error("The project file lists scripts and has no interface file."));
      return;
    }
    api.workspace.read(studioState.project, owner).then(function(text) {
      var doc;
      try {
        doc = JSON.parse(text);
      } catch (parseError) {
        done(parseError);
        return;
      }
      if (studioState.appendScriptList(doc, scripts, owner)) {
        api.workspace.write(studioState.project, owner, JSON.stringify(doc, null, 2) + "\n").then(function() {
          changed = true;
          foldIncludes();
        }, done);
        return;
      }
      changed = true;
      foldIncludes();
    }, done);
  }

  if (!extracted) {
    moveScripts();
    return;
  }
  studioState.unusedProjectPath(studioState.interfacePathCandidates(includes), 0, function(path) {
    if (!path) {
      done(new Error("Could not place an interface file for this project."));
      return;
    }
    if (extracted.scripts) studioState.appendScriptList(extracted.doc, extracted.scripts, path);
    api.workspace.write(studioState.project, path, JSON.stringify(extracted.doc, null, 2) + "\n").then(function() {
      if (Object.prototype.toString.call(entry.includes) !== "[object Array]") entry.includes = [];
      entry.includes.push(path);
      changed = true;
      moveScripts();
    }, done);
  });
};

studioState.paintProject = function() {
  var entry = studioState.entry || {};
  var app = entry.application && typeof entry.application === "object" ? entry.application : {};
  var includes = studioState.stringIncludes(entry);
  var listed = entry.components;
  var i;
  var name;
  studioState.quiet++;
  dom.setText("project-path", studioState.entryPath || "No project");
  dom.setValue("app-name", app.name || "");
  dom.setValue("app-id", app.id || "");
  dom.setValue("app-domain", app.domain || "");
  dom.setValue("app-description", app.description || "");
  dom.setValue("app-icon", app.icon || "");
  dom.setText("project-interface", includes.length ? "Interface: " + includes.join(", ") : "Interface: none");
  if (studioState.showPlatforms) studioState.showPlatforms();
  if (studioState.applyPlatform) studioState.applyPlatform(studioState.platform, false);
  if (Object.prototype.toString.call(listed) !== "[object Array]") listed = [];
  for (i = 0; i < studioState.componentNames.length; i++) {
    name = studioState.componentNames[i];
    dom.setChecked("component-" + name, studioState.indexOf(listed, name) >= 0);
  }
  studioState.quiet--;
};

studio.entryEdited = function() {
  var before;
  var app;
  var name;
  var icon;
  var iconError;
  var components;
  if (studioState.quiet || studioState.restoring) return;
  if (!studioState.entry || studioState.busy) {
    studioState.paintProject();
    return;
  }
  name = studioState.trim(dom.getValue("app-name"));
  if (!name) {
    studioState.message("An application name is required.");
    studioState.paintProject();
    dom.setStatus("An application name is required.");
    return;
  }
  icon = studioState.trim(dom.getValue("app-icon"));
  iconError = studioState.projectIconError(icon);
  if (iconError) {
    studioState.message(iconError);
    studioState.paintProject();
    dom.setStatus(iconError);
    return;
  }
  before = studioState.beginChange();
  app = studioState.entry.application;
  if (!app || typeof app !== "object") {
    app = {};
    studioState.entry.application = app;
  }
  app.name = name;
  studioState.assignText(app, "id", studioState.trim(dom.getValue("app-id")));
  studioState.assignText(app, "domain", studioState.trim(dom.getValue("app-domain")));
  studioState.assignText(app, "description", studioState.trim(dom.getValue("app-description")));
  studioState.assignText(app, "icon", icon);
  components = studioState.checkedComponents(studioState.entry.components, function(component) {
    return !!dom.getChecked("component-" + component);
  });
  if (components.length) studioState.entry.components = components;
  else delete studioState.entry.components;
  studioState.finishChange(before);
};

studio.showProjectFile = function() {
  if (!studioState.needProject() || studioState.busy) return;
  studioState.shownPath = studioState.entryPath;
  if (studioState.revealFile) studioState.revealFile(studioState.entryPath);
  if (studioState.showFileTree) studioState.showFileTree(studioState.entryPath);
  studioState.showPage("project");
  studioState.paintProject();
};
