function StudioOpenProjectDialog(stores, services, api, dom, loader) {
  var controls = dom;
  var self = this;

  this.showOpenProjectList = function() {
    if (!api.workspace || !api.workspace.projects) {
      services.uiShell.message("Open is unavailable.");
      return;
    }
    api.workspace.projects().then(function(names) {
      var labels = [];
      var index = 0;
      var i;
      stores.workspace.openProjectPaths = names || [];
      if (!stores.workspace.openProjectPaths.length) {
        services.uiShell.message("Choose a project or create one.");
        return;
      }
      for (i = 0; i < stores.workspace.openProjectPaths.length; i++) {
        labels.push(services.utilities.projectName(stores.workspace.openProjectPaths[i]));
        if (stores.workspace.openProjectPaths[i] === stores.workspace.project) index = i;
      }
      services.uiShell.setChoices("open-project-list", labels, index);
      controls.setVisible("open-project", true);
    }, services.uiShell.problem);
  };

  this.cancelOpenProject = function() {
    controls.setVisible("open-project", false);
    controls.setStatus("Open canceled.");
  };

  this.confirmOpenProject = function() {
    var index;
    var path;
    if (stores.shell.busy) return;
    index = controls.getSelectedIndex("open-project-list");
    path = stores.workspace.openProjectPaths && stores.workspace.openProjectPaths[index];
    controls.setVisible("open-project", false);
    if (!path) {
      services.uiShell.message("Choose a project.");
      return;
    }
    if (path === stores.workspace.project) {
      loader.showChosenProject(path);
      return;
    }
    loader.refreshProjects(path);
  };

  this.openProjectDialog = function() {
    if (stores.shell.busy) return;
    if ((api.platform && api.platform() === "web") || !api.file || !api.file.open) {
      self.showOpenProjectList();
      return;
    }
    stores.shell.busy = true;
    api.file.open({
      title: "Open Project",
      filters: [{ name: "Marino project", extensions: ["mfproj"] }]
    }).then(function(result) {
      var filePath;
      var directory;
      var base;
      var dirName;
      stores.shell.busy = false;
      if (!result || result.canceled) {
        controls.setStatus("Open canceled.");
        return;
      }
      filePath = services.utilities.trim(result.path || "");
      directory = services.utilities.directoryOf(filePath);
      if (!directory) {
        services.uiShell.message("Choose a project file inside its project directory.");
        return;
      }
      base = services.utilities.projectName(filePath);
      dirName = services.utilities.projectName(directory);
      if (services.utilities.lower(base) !== services.utilities.lower(dirName + ".mfproj")) {
        services.uiShell.message("Choose the project's " + dirName + ".mfproj file.");
        return;
      }
      if (directory === stores.workspace.project) {
        loader.showChosenProject(directory);
        return;
      }
      loader.refreshProjects(directory);
    }, function(error) {
      stores.shell.busy = false;
      services.uiShell.problem(error);
    });
  };
}
