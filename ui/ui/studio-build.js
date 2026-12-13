studio.previewUi = function() {
  var path;
  var host;
  var label;
  if (!studioState.needProject() || studioState.busy) return;
  if (!api.workspace || !api.workspace.preview) {
    studioState.refuseConsole("Preview is unavailable.");
    return;
  }
  host = api.platform ? api.platform() : "";
  if (!host) {
    studioState.refuseConsole("Preview is unavailable.");
    return;
  }
  if (studioState.page === "ui") path = studioState.uiPreviewPath;
  else path = studioState.designFile || studioState.uiPath;
  if (!path || !studioState.isUi(path)) {
    studioState.message("Select an interface.");
    return;
  }
  label = studioState.platformLabel(host) || host;
  if (studioState.pullScript) studioState.pullScript();
  studioState.busy = true;
  studioState.whenWritesDone(function(failed) {
    if (failed || !studioState.project) {
      studioState.busy = false;
      return;
    }
    studioState.beginConsole("Building a preview of " + path + " for " + label + ".");
    dom.setStatus("Building a preview of " + path + " for " + label + ".");
    api.workspace.preview(studioState.project, path, function(text) {
      studioState.noteConsole(text);
    }).then(function(result) {
      studioState.busy = false;
      studioState.finishConsole(result && result.output ? result.output : "");
      dom.setStatus("Preview opened. It is removed when the window closes.");
    }, function(error) {
      studioState.busy = false;
      studioState.consoleProblem(error);
    });
  });
};

studio.buildProject = function() {
  var target;
  var project;
  if (!studioState.needProject() || studioState.busy) return;
  if (!api.workspace || !api.workspace.build) {
    studioState.refuseConsole("Build is unavailable.");
    return;
  }
  target = studioState.platform;
  if (!target) {
    studioState.refuseConsole("A platform is required.");
    return;
  }
  if (!studioState.platformAllowed(target)) {
    studioState.refuseConsole(studioState.unsupportedText(target));
    return;
  }
  project = studioState.project;
  studioState.busy = true;
  studioState.whenWritesDone(function(failed) {
    if (failed || studioState.project !== project) {
      studioState.busy = false;
      return;
    }
    studioState.beginConsole("Building " + project + " for " + target + ".");
    dom.setStatus("Building " + project + " for " + target + ".");
    api.workspace.build(project, target, function(text) {
      studioState.noteConsole(text);
    }).then(function(result) {
      studioState.busy = false;
      studioState.finishConsole(result && result.output ? result.output : "");
      dom.setStatus("Built " + project + " for " + target + ".");
    }, function(error) {
      studioState.busy = false;
      studioState.consoleProblem(error);
    });
  });
};

studio.runProject = function() {
  var target;
  var project;
  if (!studioState.needProject() || studioState.busy) return;
  if (!api.workspace || !api.workspace.run) {
    studioState.refuseConsole("Run is unavailable.");
    return;
  }
  target = studioState.platform;
  if (!target) {
    studioState.refuseConsole("A platform is required.");
    return;
  }
  if (!studioState.platformAllowed(target)) {
    studioState.refuseConsole(studioState.unsupportedText(target));
    return;
  }
  project = studioState.project;
  studioState.busy = true;
  studioState.whenWritesDone(function(failed) {
    if (failed || studioState.project !== project) {
      studioState.busy = false;
      return;
    }
    studioState.beginConsole("Building " + project + " for " + target + ".");
    dom.setStatus("Building " + project + " for " + target + ".");
    api.workspace.run(project, target, function(text) {
      studioState.noteConsole(text);
    }).then(function(result) {
    var output = result && result.output ? String(result.output) : "";
    var parts = output.split("\n");
    var line = "";
    var i;
    studioState.busy = false;
    studioState.finishConsole(output);
    for (i = parts.length - 1; i >= 0; i--) {
      if (parts[i].indexOf("Serving ") >= 0) {
        line = studioState.trim(parts[i]);
        break;
      }
    }
    if (line) dom.setStatus(line);
    else dom.setStatus("Running " + project + " for " + target + ".");
  }, function(error) {
    studioState.busy = false;
    studioState.consoleProblem(error);
  });
  });
};

studio.stopProject = function() {
  var target;
  if (!studioState.needProject() || studioState.busy) return;
  if (!api.workspace || !api.workspace.stop) {
    studioState.refuseConsole("Stop is unavailable.");
    return;
  }
  target = studioState.platform;
  if (!target) {
    studioState.refuseConsole("A platform is required.");
    return;
  }
  studioState.busy = true;
  studioState.beginConsole("Stopping " + studioState.project + " for " + target + ".");
  dom.setStatus("Stopping " + studioState.project + " for " + target + ".");
  api.workspace.stop(studioState.project, target, function(text) {
    studioState.noteConsole(text);
  }).then(function(result) {
    var output = result && result.output ? String(result.output) : "";
    var parts = output.split("\n");
    var line = "";
    var i;
    studioState.busy = false;
    studioState.finishConsole(output);
    for (i = parts.length - 1; i >= 0; i--) {
      if (studioState.trim(parts[i])) {
        line = studioState.trim(parts[i]);
        break;
      }
    }
    if (line) dom.setStatus(line);
    else dom.setStatus("Stopped " + studioState.project + " for " + target + ".");
  }, function(error) {
    studioState.busy = false;
    studioState.consoleProblem(error);
  });
};
