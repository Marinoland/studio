function StudioBuildController(stores, services, api, dom) {
  var controls = dom;

  this.previewUi = function() {
    var path;
    var host;
    var label;
    if (!services.uiShell.needProject() || stores.shell.busy) return;
    if (!api.workspace || !api.workspace.preview) {
      services.consoleController.refuseConsole("Preview is unavailable.");
      return;
    }
    host = api.platform ? api.platform() : "";
    if (!host) {
      services.consoleController.refuseConsole("Preview is unavailable.");
      return;
    }
    path = stores.designer.designFile || stores.editor.uiPath;
    if (!path || !services.utilities.isUi(path)) {
      services.uiShell.message("Select an interface.");
      return;
    }
    label = services.platformController.platformLabel(host) || host;
    if (services.projectLoader && services.projectLoader.pullScript) services.projectLoader.pullScript();
    stores.shell.busy = true;
    services.historyPersistence.whenWritesDone(function(failed) {
      if (failed || !stores.workspace.project) {
        stores.shell.busy = false;
        return;
      }
      services.consoleController.beginConsole("Building a preview of " + path + " for " + label + ".");
      controls.setStatus("Building a preview of " + path + " for " + label + ".");
      api.workspace.preview(stores.workspace.project, path, function(text) {
        services.consoleController.noteConsole(text);
      }).then(function(result) {
        stores.shell.busy = false;
        services.consoleController.finishConsole(result && result.output ? result.output : "");
        controls.setStatus("Preview opened. It is removed when the window closes.");
      }, function(error) {
        stores.shell.busy = false;
        services.consoleController.consoleProblem(error);
      });
    });
  };

  this.buildProject = function() {
    var target;
    var project;
    if (!services.uiShell.needProject() || stores.shell.busy) return;
    if (!api.workspace || !api.workspace.build) {
      services.consoleController.refuseConsole("Build is unavailable.");
      return;
    }
    target = stores.workspace.platform;
    if (!target) {
      services.consoleController.refuseConsole("A platform is required.");
      return;
    }
    if (!services.platformController.platformAllowed(target)) {
      services.consoleController.refuseConsole(services.platformController.unsupportedText(target));
      return;
    }
    project = stores.workspace.project;
    stores.shell.busy = true;
    services.historyPersistence.whenWritesDone(function(failed) {
      if (failed || stores.workspace.project !== project) {
        stores.shell.busy = false;
        return;
      }
      services.consoleController.beginConsole("Building " + project + " for " + target + ".");
      controls.setStatus("Building " + project + " for " + target + ".");
      api.workspace.build(project, target, function(text) {
        services.consoleController.noteConsole(text);
      }).then(function(result) {
        stores.shell.busy = false;
        services.consoleController.finishConsole(result && result.output ? result.output : "");
        controls.setStatus("Built " + project + " for " + target + ".");
      }, function(error) {
        stores.shell.busy = false;
        services.consoleController.consoleProblem(error);
      });
    });
  };

  this.runProject = function() {
    var target;
    var project;
    if (!services.uiShell.needProject() || stores.shell.busy) return;
    if (!api.workspace || !api.workspace.run) {
      services.consoleController.refuseConsole("Run is unavailable.");
      return;
    }
    target = stores.workspace.platform;
    if (!target) {
      services.consoleController.refuseConsole("A platform is required.");
      return;
    }
    if (!services.platformController.platformAllowed(target)) {
      services.consoleController.refuseConsole(services.platformController.unsupportedText(target));
      return;
    }
    project = stores.workspace.project;
    stores.shell.busy = true;
    services.historyPersistence.whenWritesDone(function(failed) {
      if (failed || stores.workspace.project !== project) {
        stores.shell.busy = false;
        return;
      }
      services.consoleController.beginConsole("Building " + project + " for " + target + ".");
      controls.setStatus("Building " + project + " for " + target + ".");
      api.workspace.run(project, target, function(text) {
        services.consoleController.noteConsole(text);
      }).then(function(result) {
        var output = result && result.output ? String(result.output) : "";
        var parts = output.split("\n");
        var line = "";
        var i;
        stores.shell.busy = false;
        services.consoleController.finishConsole(output);
        for (i = parts.length - 1; i >= 0; i--) {
          if (parts[i].indexOf("Serving ") >= 0) {
            line = services.utilities.trim(parts[i]);
            break;
          }
        }
        if (line) controls.setStatus(line);
        else controls.setStatus("Running " + project + " for " + target + ".");
      }, function(error) {
        stores.shell.busy = false;
        services.consoleController.consoleProblem(error);
      });
    });
  };

  this.stopProject = function() {
    var target;
    if (!services.uiShell.needProject() || stores.shell.busy) return;
    if (!api.workspace || !api.workspace.stop) {
      services.consoleController.refuseConsole("Stop is unavailable.");
      return;
    }
    target = stores.workspace.platform;
    if (!target) {
      services.consoleController.refuseConsole("A platform is required.");
      return;
    }
    stores.shell.busy = true;
    services.consoleController.beginConsole("Stopping " + stores.workspace.project + " for " + target + ".");
    controls.setStatus("Stopping " + stores.workspace.project + " for " + target + ".");
    api.workspace.stop(stores.workspace.project, target, function(text) {
      services.consoleController.noteConsole(text);
    }).then(function(result) {
      var output = result && result.output ? String(result.output) : "";
      var parts = output.split("\n");
      var line = "";
      var i;
      stores.shell.busy = false;
      services.consoleController.finishConsole(output);
      for (i = parts.length - 1; i >= 0; i--) {
        if (services.utilities.trim(parts[i])) {
          line = services.utilities.trim(parts[i]);
          break;
        }
      }
      if (line) controls.setStatus(line);
      else controls.setStatus("Stopped " + stores.workspace.project + " for " + target + ".");
    }, function(error) {
      stores.shell.busy = false;
      services.consoleController.consoleProblem(error);
    });
  };
}
