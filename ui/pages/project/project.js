function StudioProjectEditor(stores, services, dom) {
  var controls = dom;
  var self = this;

  this.componentNames = [
    "accelerometer", "ads", "crypto", "file", "graphics", "http", "oauth", "sound", "workspace"
  ];

  this.assignText = function(obj, key, value) {
    if (value) obj[key] = value;
    else delete obj[key];
  };

  this.projectIconError = function(icon) {
    if (!icon) return "";
    if (icon.charAt(0) === "/" || icon.indexOf("\\") !== -1 || icon.indexOf("..") !== -1) {
      return "The icon path has to stay inside the project.";
    }
    if (!services.utilities.isImage(icon)) return "The icon is a PNG, JPEG, or GIF file.";
    return "";
  };

  this.checkedComponents = function(previous, isChecked) {
    var next = [];
    var known = {};
    var i;
    var name;
    if (Object.prototype.toString.call(previous) !== "[object Array]") previous = [];
    for (i = 0; i < self.componentNames.length; i++) known[self.componentNames[i]] = true;
    for (i = 0; i < previous.length; i++) {
      name = previous[i];
      if (typeof name !== "string" || !name || services.utilities.indexOf(next, name) >= 0) continue;
      if (known[name]) {
        if (isChecked(name)) next.push(name);
      } else {
        next.push(name);
      }
    }
    for (i = 0; i < self.componentNames.length; i++) {
      name = self.componentNames[i];
      if (isChecked(name) && services.utilities.indexOf(next, name) < 0) next.push(name);
    }
    return next;
  };

  this.stringIncludes = function(entry) {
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

  this.paintProject = function() {
    var entry = stores.workspace.entry || {};
    var app = entry.application && typeof entry.application === "object" ? entry.application : {};
    var includes = self.stringIncludes(entry);
    var listed = entry.components;
    var i;
    var name;
    stores.shell.quiet++;
    controls.setText("project-path", stores.workspace.entryPath || "No project");
    controls.setValue("app-name", app.name || "");
    controls.setValue("app-id", app.id || "");
    controls.setValue("app-domain", app.domain || "");
    controls.setValue("app-description", app.description || "");
    controls.setValue("app-icon", app.icon || "");
    controls.setText("project-interface", includes.length ? "Interface: " + includes.join(", ") : "Interface: none");
    if (services.platformController && services.platformController.showPlatforms) services.platformController.showPlatforms();
    if (services.platformController && services.platformController.applyPlatform) services.platformController.applyPlatform(stores.workspace.platform, false);
    if (Object.prototype.toString.call(listed) !== "[object Array]") listed = [];
    for (i = 0; i < self.componentNames.length; i++) {
      name = self.componentNames[i];
      controls.setChecked("component-" + name, services.utilities.indexOf(listed, name) >= 0);
    }
    stores.shell.quiet--;
  };

  this.entryEdited = function() {
    var before;
    var app;
    var name;
    var icon;
    var iconError;
    var components;
    if (stores.shell.quiet || stores.editor.restoring) return;
    if (!stores.workspace.entry || stores.shell.busy) {
      self.paintProject();
      return;
    }
    name = services.utilities.trim(controls.getValue("app-name"));
    if (!name) {
      services.uiShell.message("An application name is required.");
      self.paintProject();
      controls.setStatus("An application name is required.");
      return;
    }
    icon = services.utilities.trim(controls.getValue("app-icon"));
    iconError = self.projectIconError(icon);
    if (iconError) {
      services.uiShell.message(iconError);
      self.paintProject();
      controls.setStatus(iconError);
      return;
    }
    before = services.historySnapshot.beginChange();
    app = stores.workspace.entry.application;
    if (!app || typeof app !== "object") {
      app = {};
      stores.workspace.entry.application = app;
    }
    app.name = name;
    self.assignText(app, "id", services.utilities.trim(controls.getValue("app-id")));
    self.assignText(app, "domain", services.utilities.trim(controls.getValue("app-domain")));
    self.assignText(app, "description", services.utilities.trim(controls.getValue("app-description")));
    self.assignText(app, "icon", icon);
    components = self.checkedComponents(stores.workspace.entry.components, function(component) {
      return !!controls.getChecked("component-" + component);
    });
    if (components.length) stores.workspace.entry.components = components;
    else delete stores.workspace.entry.components;
    services.historyController.finishChange(before);
  };

  this.showProjectFile = function() {
    if (!services.uiShell.needProject() || stores.shell.busy) return;
    stores.workspace.shownPath = stores.workspace.entryPath;
    if (services.projectFileTree.revealFile) services.projectFileTree.revealFile(stores.workspace.entryPath);
    if (services.projectFileTree.showFileTree) services.projectFileTree.showFileTree(stores.workspace.entryPath);
    services.uiShell.showPage("project");
    self.paintProject();
  };
}
