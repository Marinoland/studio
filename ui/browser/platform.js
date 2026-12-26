function StudioPlatformController(stores, services, api, dom) {
  var controls = dom;
  var self = this;

  this.platformLabel = function(name) {
    var index = services.utilities.indexOf(stores.workspace.platformNames, name);
    return index < 0 ? "" : stores.workspace.platformLabels[index];
  };

  this.applyPlatform = function(name, announce) {
    var label = self.platformLabel(name);
    if (!label) return false;
    stores.workspace.platform = name;
    if (controls.setMenuChoice) controls.setMenuChoice("platform", label);
    stores.shell.quiet++;
    if (controls.setValue) controls.setValue("build-platform", label);
    stores.shell.quiet--;
    if (announce) controls.setStatus("Platform set to " + label + ".");
    return true;
  };

  this.supportedPlatforms = function(record) {
    var listed;
    var found = [];
    var i;
    var name;
    if (!record || !Object.prototype.hasOwnProperty.call(record, "platforms")) {
      return stores.workspace.platformNames.slice();
    }
    listed = record.platforms;
    if (Object.prototype.toString.call(listed) !== "[object Array]" || !listed.length) return null;
    for (i = 0; i < listed.length; i++) {
      name = listed[i];
      if (services.utilities.indexOf(stores.workspace.platformNames, name) < 0 || services.utilities.indexOf(listed, name) !== i) return null;
    }
    for (i = 0; i < stores.workspace.platformNames.length; i++) {
      name = stores.workspace.platformNames[i];
      if (services.utilities.indexOf(listed, name) >= 0) found.push(name);
    }
    return found.length ? found : null;
  };

  this.platformsChanged = function() {
    if (!stores.workspace.entry) return false;
    return !services.utilities.sameList(stores.workspace.savedPlatforms, self.supportedPlatforms(stores.workspace.entry));
  };

  this.rememberPlatforms = function() {
    var supported = stores.workspace.entry ? self.supportedPlatforms(stores.workspace.entry) : null;
    stores.workspace.savedPlatforms = supported ? supported.slice() : null;
  };

  this.showPlatforms = function() {
    var supported = stores.workspace.entry ? self.supportedPlatforms(stores.workspace.entry) : stores.workspace.platformNames.slice();
    var i;
    if (!supported) supported = [];
    stores.shell.quiet++;
    for (i = 0; i < stores.workspace.platformNames.length; i++) {
      controls.setChecked("platform-" + stores.workspace.platformNames[i], services.utilities.indexOf(supported, stores.workspace.platformNames[i]) >= 0);
    }
    stores.shell.quiet--;
  };

  this.platformAllowed = function(name) {
    var supported;
    if (services.utilities.indexOf(stores.workspace.platformNames, name) < 0) return false;
    if (!stores.workspace.entry) return true;
    supported = self.supportedPlatforms(stores.workspace.entry);
    return !!supported && services.utilities.indexOf(supported, name) >= 0;
  };

  this.unsupportedText = function(name) {
    if (stores.workspace.entry && !self.supportedPlatforms(stores.workspace.entry)) return "This project's platforms are not valid.";
    return self.platformLabel(name) + " is not supported by this project.";
  };

  this.selectBuildPlatform = function() {
    var name = api.platform ? api.platform() : "";
    if (!self.applyPlatform(name, false)) self.applyPlatform("linux", false);
  };

  this.selectPlatform = function(name) {
    var previous = stores.workspace.platform;
    if (!self.platformLabel(name)) {
      services.uiShell.message("A platform is required.");
      self.applyPlatform(previous, false);
      return;
    }
    if (!self.platformAllowed(name)) {
      services.uiShell.message(self.unsupportedText(name));
      self.applyPlatform(previous, false);
      return;
    }
    self.applyPlatform(name, true);
  };

  this.platformsEdited = function() {
    var chosen = [];
    var i;
    var name;
    var before;
    if (stores.shell.quiet || stores.editor.restoring) return;
    if (!stores.workspace.entry || stores.shell.busy) {
      self.showPlatforms();
      return;
    }
    for (i = 0; i < stores.workspace.platformNames.length; i++) {
      name = stores.workspace.platformNames[i];
      if (controls.getChecked("platform-" + name)) chosen.push(name);
    }
    if (!chosen.length) {
      services.uiShell.message("A project needs at least one platform.");
      self.showPlatforms();
      controls.setStatus("A project needs at least one platform.");
      return;
    }
    before = services.historySnapshot.beginChange();
    stores.workspace.entry.platforms = chosen;
    services.historyController.finishChange(before);
    if (services.utilities.indexOf(chosen, stores.workspace.platform) < 0) self.applyPlatform(chosen[0], true);
  };

  this.buildPlatformEdited = function() {
    var label;
    var index;
    if (stores.shell.quiet || stores.shell.busy) return;
    label = controls.getValue("build-platform");
    index = services.utilities.indexOf(stores.workspace.platformLabels, label);
    if (index < 0) return;
    self.selectPlatform(stores.workspace.platformNames[index]);
  };
}
