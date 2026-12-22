studioState.findUi = function(doc, path, depth, seen, done) {
  var includes;
  var index;
  if (doc && doc.ui && doc.ui.window) {
    done(doc, path);
    return;
  }
  includes = doc && doc.includes;
  if (!includes || !includes.length || depth > 8) {
    done(null, "");
    return;
  }
  index = 0;
  function next() {
    var include;
    var child;
    if (index >= includes.length) {
      done(null, "");
      return;
    }
    include = includes[index];
    index++;
    if (typeof include !== "string") {
      next();
      return;
    }
    child = studioState.joinPath(path, include);
    if (seen[child]) {
      next();
      return;
    }
    seen[child] = true;
    api.workspace.read(studioState.project, child).then(function(text) {
      var parsed;
      try {
        parsed = JSON.parse(text);
      } catch (error) {
        next();
        return;
      }
      studioState.findUi(parsed, child, depth + 1, seen, function(found, foundPath) {
        if (found) done(found, foundPath);
        else next();
      });
    }, function() {
      next();
    });
  }
  next();
};

studioState.showWindowTitle = function() {
  var name = studioState.projectName(studioState.project || "");
  var title = "Marino Studio";
  if (name) title += " - " + name;
  dom.setTitle(title);
};

studioState.openProject = function(path) {
  var name = studioState.projectName(path);
  if (studioState.busy) return;
  studioState.busy = true;
  studioState.uiSerial++;
  studioState.uiPreviewPath = "";
  studioState.menuPath = "";
  studioState.menuNote = "";
  studioState.assetPath = "";
  studioState.shownPath = "";
  studioState.fileOpen = {};
  studioState.fileTree = [];
  studioState.fileRows = [];
  studioState.treeTogglePath = "";
  studioState.hideAddList();
  studioState.hideScriptChoices();
  studioState.hideAddFile();
  studioState.project = path;
  studioState.entry = null;
  studioState.ui = null;
  studioState.uiPath = "";
  studioState.projectUiPath = "";
  studioState.designFile = "";
  studioState.designRootIds = [];
  studioState.uiPartState = null;
  studioState.entryPath = name + ".mfproj";
  studioState.scriptPath = "";
  studioState.scriptText = "";
  studioState.selectedPath = [];
  if (studioState.clearUndo) studioState.clearUndo();
  if (studioState.resetBack) studioState.resetBack();
  studioState.quiet++;
  studioState.showWindowTitle();
  dom.setText("script-path", "No script");
  dom.setValue("script-body", "");
  if (studioState.applyScriptHighlight) studioState.applyScriptHighlight("");
  studioState.previewDoc = null;
  studioState.quiet--;
  api.workspace.read(path, studioState.entryPath).then(function(text) {
    try {
      studioState.entry = JSON.parse(text);
    } catch (error) {
      studioState.busy = false;
      studioState.project = "";
      studioState.showWindowTitle();
      studioState.problem(error);
      return;
    }
    function continueOpen() {
      studioState.findUi(studioState.entry, studioState.entryPath, 0, {}, function(found, foundPath) {
        studioState.attachUi(found, foundPath, function() {
        studioState.projectUiPath = foundPath || "";
        studioState.designFile = "";
        studioState.designRootIds = [];
        studioState.selectedPath = [];
        studioState.shownPath = studioState.entryPath;
        studioState.refreshFiles(function() {
          var supported;
          var opened;
          studioState.busy = false;
          studioState.rememberPlatforms();
          studioState.showPlatforms();
          supported = studioState.supportedPlatforms(studioState.entry);
          if (supported && studioState.indexOf(supported, studioState.platform) < 0) studioState.applyPlatform(supported[0], false);
          if (studioState.revealFile) studioState.revealFile(studioState.entryPath);
          if (studioState.showFileTree) studioState.showFileTree(studioState.entryPath);
          studioState.showPage("project");
          if (studioState.paintProject) studioState.paintProject();
          if (supported) {
            opened = "Opened " + path + ".";
            if (studioState.projectSplitNote) opened += " " + studioState.projectSplitNote;
            dom.setStatus(opened);
          } else dom.setStatus("This project's platforms are not valid.");
          studioState.rememberProject(path);
        });
        });
      });
    }
    if (studioState.separateProjectInterface) {
      studioState.separateProjectInterface(function(error) {
        if (error) {
          studioState.busy = false;
          studioState.project = "";
          studioState.showWindowTitle();
          studioState.problem(error);
          return;
        }
        continueOpen();
      });
    } else {
      continueOpen();
    }
  }, function(error) {
    studioState.busy = false;
    studioState.project = "";
    studioState.showWindowTitle();
    studioState.problem(error);
  });
};

studioState.reloadProjectUi = function() {
  var token;
  if (!studioState.project || !studioState.entry) return;
  studioState.busy = true;
  studioState.uiSerial++;
  token = studioState.uiSerial;
  studioState.findUi(studioState.entry, studioState.entryPath, 0, {}, function(found, foundPath) {
    if (token !== studioState.uiSerial) return;
    studioState.attachUi(found, foundPath, function() {
      if (token !== studioState.uiSerial) return;
      studioState.projectUiPath = foundPath || "";
      studioState.designFile = "";
      studioState.designRootIds = [];
      studioState.selectedPath = [];
      studioState.busy = false;
      studioState.paintDesigner();
      studioState.showPage("design");
    });
  });
};

studioState.rememberProject = function(name) {
  if (!api.file || !name) return;
  api.file.write("last-project", name).then(function() {}, function() {});
};

studioState.refreshProjects = function(selectName) {
  api.workspace.projects().then(function(names) {
    var index = 0;
    var i;
    var chosen;
    studioState.projectNames = names || [];
    if (selectName && studioState.indexOf(studioState.projectNames, selectName) < 0) studioState.projectNames.push(selectName);
    chosen = selectName || studioState.project;
    if (!studioState.projectNames.length) {
      dom.setStatus("Choose a project or create one.");
      return;
    }
    for (i = 0; i < studioState.projectNames.length; i++) if (studioState.projectNames[i] === chosen) index = i;
    if (selectName) studioState.openProject(selectName);
    else if (!studioState.project) studioState.openProject(studioState.projectNames[index]);
  }, studioState.problem);
};

studioState.pullScript = function() {
  if (studioState.keepEditorEdits) studioState.keepEditorEdits();
};

studioState.launchRequest = function(done) {
  if (!api.workspace || !api.workspace.read) {
    done("");
    return;
  }
  api.workspace.read("studio", ".launch-project").then(function(text) {
    var requested = studioState.trim(text);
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

studioState.start = function() {
  studioState.loadStudioSettings();
  studioState.hideAddList();
  studioState.hideScriptChoices();
  studioState.hideAddFile();
  studioState.hideNewProject();
  studioState.showPage("design");
  if (studioState.applyConsole) studioState.applyConsole();
  studioState.selectBuildPlatform();
  studioState.setChoices("add-file-kinds", studioState.fileKindLabels(), 0);
  function refresh(lastProject) {
    studioState.launchRequest(function(requested) {
      studioState.refreshProjects(requested || lastProject);
    });
  }
  if (!api.file) {
    refresh("");
    return;
  }
  api.file.read("last-project").then(function(text) {
    refresh(studioState.trim(text));
  }, function() {
    refresh("");
  });
};

studio.start = studioState.start;

studio.save = function() {
  if (!studioState.needProject() || studioState.busy) return;
  studioState.pullScript();
  studioState.whenWritesDone(function(failed) {
    if (!failed) dom.setStatus("Saved " + studioState.project + ".");
  });
};

studioState.showChosenProject = function(path) {
  studioState.shownPath = studioState.entryPath;
  if (studioState.revealFile) studioState.revealFile(studioState.entryPath);
  if (studioState.showFileTree) studioState.showFileTree(studioState.entryPath);
  studioState.showPage("project");
  if (studioState.paintProject) studioState.paintProject();
  dom.setStatus("Opened " + path + ".");
};

studioState.showOpenProjectList = function() {
  if (!api.workspace || !api.workspace.projects) {
    studioState.message("Open is unavailable.");
    return;
  }
  api.workspace.projects().then(function(names) {
    var labels = [];
    var index = 0;
    var i;
    studioState.openProjectPaths = names || [];
    if (!studioState.openProjectPaths.length) {
      studioState.message("Choose a project or create one.");
      return;
    }
    for (i = 0; i < studioState.openProjectPaths.length; i++) {
      labels.push(studioState.projectName(studioState.openProjectPaths[i]));
      if (studioState.openProjectPaths[i] === studioState.project) index = i;
    }
    studioState.setChoices("open-project-list", labels, index);
    dom.setVisible("open-project", true);
  }, studioState.problem);
};

studio.cancelOpenProject = function() {
  dom.setVisible("open-project", false);
  dom.setStatus("Open canceled.");
};

studio.confirmOpenProject = function() {
  var index;
  var path;
  if (studioState.busy) return;
  index = dom.getSelectedIndex("open-project-list");
  path = studioState.openProjectPaths && studioState.openProjectPaths[index];
  dom.setVisible("open-project", false);
  if (!path) {
    studioState.message("Choose a project.");
    return;
  }
  if (path === studioState.project) {
    studioState.showChosenProject(path);
    return;
  }
  studioState.refreshProjects(path);
};

studio.openProjectDialog = function() {
  if (studioState.busy) return;
  if (api.platform && api.platform() === "web") {
    studioState.showOpenProjectList();
    return;
  }
  if (!api.file || !api.file.open) {
    studioState.message("Open is unavailable.");
    return;
  }
  studioState.busy = true;
  api.file.open({
    title: "Open Project",
    filters: [{ name: "Marino project", extensions: ["mfproj"] }]
  }).then(function(result) {
    var filePath;
    var directory;
    var base;
    var dirName;
    studioState.busy = false;
    if (!result || result.canceled) {
      dom.setStatus("Open canceled.");
      return;
    }
    filePath = studioState.trim(result.path || "");
    directory = studioState.directoryOf(filePath);
    if (!directory) {
      studioState.message("Choose a project file inside its project directory.");
      return;
    }
    base = studioState.projectName(filePath);
    dirName = studioState.projectName(directory);
    if (studioState.lower(base) !== studioState.lower(dirName + ".mfproj")) {
      studioState.message("Choose the project's " + dirName + ".mfproj file.");
      return;
    }
    if (directory === studioState.project) {
      studioState.showChosenProject(directory);
      return;
    }
    studioState.refreshProjects(directory);
  }, function(error) {
    studioState.busy = false;
    studioState.problem(error);
  });
};
