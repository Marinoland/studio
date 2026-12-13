studioState.platformLabel = function(name) {
  var index = studioState.indexOf(studioState.platformNames, name);
  return index < 0 ? "" : studioState.platformLabels[index];
};

studioState.applyPlatform = function(name, announce) {
  var label = studioState.platformLabel(name);
  if (!label) return false;
  studioState.platform = name;
  if (dom.setMenuChoice) dom.setMenuChoice("platform", label);
  studioState.quiet++;
  if (dom.setValue) dom.setValue("build-platform", label);
  studioState.quiet--;
  if (announce) dom.setStatus("Platform set to " + label + ".");
  return true;
};

studioState.supportedPlatforms = function(record) {
  var listed;
  var found = [];
  var i;
  var name;
  if (!record || !Object.prototype.hasOwnProperty.call(record, "platforms")) {
    return studioState.platformNames.slice();
  }
  listed = record.platforms;
  if (Object.prototype.toString.call(listed) !== "[object Array]" || !listed.length) return null;
  for (i = 0; i < listed.length; i++) {
    name = listed[i];
    if (studioState.indexOf(studioState.platformNames, name) < 0 || studioState.indexOf(listed, name) !== i) return null;
  }
  for (i = 0; i < studioState.platformNames.length; i++) {
    name = studioState.platformNames[i];
    if (studioState.indexOf(listed, name) >= 0) found.push(name);
  }
  return found.length ? found : null;
};

studioState.platformsChanged = function() {
  if (!studioState.entry) return false;
  return !studioState.sameList(studioState.savedPlatforms, studioState.supportedPlatforms(studioState.entry));
};

studioState.rememberPlatforms = function() {
  var supported = studioState.entry ? studioState.supportedPlatforms(studioState.entry) : null;
  studioState.savedPlatforms = supported ? supported.slice() : null;
};

studioState.showPlatforms = function() {
  var supported = studioState.entry ? studioState.supportedPlatforms(studioState.entry) : studioState.platformNames.slice();
  var i;
  if (!supported) supported = [];
  studioState.quiet++;
  for (i = 0; i < studioState.platformNames.length; i++) {
    dom.setChecked("platform-" + studioState.platformNames[i], studioState.indexOf(supported, studioState.platformNames[i]) >= 0);
  }
  studioState.quiet--;
};

studioState.platformAllowed = function(name) {
  var supported;
  if (studioState.indexOf(studioState.platformNames, name) < 0) return false;
  if (!studioState.entry) return true;
  supported = studioState.supportedPlatforms(studioState.entry);
  return !!supported && studioState.indexOf(supported, name) >= 0;
};

studioState.unsupportedText = function(name) {
  if (studioState.entry && !studioState.supportedPlatforms(studioState.entry)) return "This project's platforms are not valid.";
  return studioState.platformLabel(name) + " is not supported by this project.";
};

studioState.selectBuildPlatform = function() {
  var name = api.platform ? api.platform() : "";
  if (!studioState.applyPlatform(name, false)) studioState.applyPlatform("linux", false);
};

studio.selectPlatform = function(name) {
  var previous = studioState.platform;
  if (!studioState.platformLabel(name)) {
    studioState.message("A platform is required.");
    studioState.applyPlatform(previous, false);
    return;
  }
  if (!studioState.platformAllowed(name)) {
    studioState.message(studioState.unsupportedText(name));
    studioState.applyPlatform(previous, false);
    return;
  }
  studioState.applyPlatform(name, true);
};

studio.platformsEdited = function() {
  var chosen = [];
  var i;
  var name;
  var before;
  if (studioState.quiet || studioState.restoring) return;
  if (!studioState.entry || studioState.busy) {
    studioState.showPlatforms();
    return;
  }
  for (i = 0; i < studioState.platformNames.length; i++) {
    name = studioState.platformNames[i];
    if (dom.getChecked("platform-" + name)) chosen.push(name);
  }
  if (!chosen.length) {
    studioState.message("A project needs at least one platform.");
    studioState.showPlatforms();
    dom.setStatus("A project needs at least one platform.");
    return;
  }
  before = studioState.beginChange();
  studioState.entry.platforms = chosen;
  studioState.finishChange(before);
  if (studioState.indexOf(chosen, studioState.platform) < 0) studioState.applyPlatform(chosen[0], true);
};

studio.buildPlatformEdited = function() {
  var label;
  var index;
  if (studioState.quiet || studioState.busy) return;
  label = dom.getValue("build-platform");
  index = studioState.indexOf(studioState.platformLabels, label);
  if (index < 0) return;
  studio.selectPlatform(studioState.platformNames[index]);
};

studio.showProjectSettings = function() {
  if (studio.showProjectFile) studio.showProjectFile();
};
