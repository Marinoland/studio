function StudioSettingsController(stores, services, api, dom) {
this.saveStudioSettings = function() {
  if (!api.file || !api.file.write) return;
  api.file.write("studio-settings", JSON.stringify({
    useTabs: !!stores.editor.indentTabs,
    spaces: stores.editor.indentSpaces,
    viKeys: !!stores.editor.viKeys,
    outlineClosed: services.designOutline.closedOutlineKeys ? services.designOutline.closedOutlineKeys() : []
  }) + "\n").then(function() {}, function() {});
};

this.readStudioSettings = function(text) {
  var doc;
  var spaces;
  try {
    doc = JSON.parse(text);
  } catch (error) {
    return;
  }
  if (!doc || typeof doc !== "object") return;
  if (typeof doc.useTabs === "boolean") stores.editor.indentTabs = doc.useTabs;
  spaces = doc.spaces;
  if (typeof spaces === "number" && spaces >= 1 && spaces <= 8 && spaces === Math.floor(spaces)) {
    stores.editor.indentSpaces = spaces;
  }
  if (typeof doc.viKeys === "boolean") stores.editor.viKeys = doc.viKeys;
  if (Object.prototype.toString.call(doc.outlineClosed) === "[object Array]") {
    var closed = {};
    var index;
    var key;
    for (index = 0; index < doc.outlineClosed.length; index++) {
      key = doc.outlineClosed[index];
      if (typeof key === "string" && key.indexOf("\n") > 0) closed[key] = false;
    }
    stores.designer.outlineOpen = closed;
  }
};

this.applyViKeys = function(announce) {
  if (!stores.editor.vi && services.viController && services.viController.newVi) stores.editor.vi = services.viController.newVi();
  if (services.viController && services.viController.viReset) services.viController.viReset();
  if (dom.setViKeys) dom.setViKeys(!!stores.editor.viKeys);
  try {
    if (stores.editor.viKeys && services.viController && services.viController.viShowCursor && dom.focused && dom.focused() === "script-body") {
      services.viController.viShowCursor();
    } else if (!stores.editor.viKeys && services.viController && services.viController.viCollapseBlock) {
      services.viController.viCollapseBlock();
    }
  } catch (error) {}
  if (announce && dom.setStatus) {
    dom.setStatus(stores.editor.viKeys ? "Vi command" : "Vi keys off");
  }
};

this.loadStudioSettings = function() {
  services.uiShell.applyScriptIndent();
  services.settingsController.applyViKeys(false);
  if (!api.file || !api.file.read) return;
  api.file.read("studio-settings").then(function(text) {
    services.settingsController.readStudioSettings(text);
    services.uiShell.applyScriptIndent();
    services.settingsController.applyViKeys(false);
  }, function() {});
};

this.showStudioSettings = function() {
  if (stores.shell.busy) return;
  stores.shell.quiet++;
  dom.setChecked("indent-tabs", !!stores.editor.indentTabs);
  dom.setValue("indent-spaces", String(stores.editor.indentSpaces));
  dom.setChecked("vi-keys", !!stores.editor.viKeys);
  stores.shell.quiet--;
  dom.setVisible("studio-settings", true);
};

this.hideStudioSettings = function() {
  stores.shell.quiet++;
  dom.setChecked("indent-tabs", !!stores.editor.indentTabs);
  dom.setValue("indent-spaces", String(stores.editor.indentSpaces));
  dom.setChecked("vi-keys", !!stores.editor.viKeys);
  stores.shell.quiet--;
  dom.setVisible("studio-settings", false);
};

this.indentTabsEdited = function() {
  if (stores.shell.quiet) return;
  stores.editor.indentTabs = !!dom.getChecked("indent-tabs");
  services.uiShell.applyScriptIndent();
  services.settingsController.saveStudioSettings();
};

this.indentSpacesEdited = function() {
  var text;
  var spaces;
  if (stores.shell.quiet) return;
  text = services.utilities.trim(dom.getValue("indent-spaces"));
  if (!/^\d+$/.test(text)) return;
  spaces = parseInt(text, 10);
  if (spaces < 1 || spaces > 8) {
    services.uiShell.message("Spaces must be from 1 to 8.");
    stores.shell.quiet++;
    dom.setValue("indent-spaces", String(stores.editor.indentSpaces));
    stores.shell.quiet--;
    return;
  }
  if (spaces === stores.editor.indentSpaces) return;
  stores.editor.indentSpaces = spaces;
  services.uiShell.applyScriptIndent();
  services.settingsController.saveStudioSettings();
};

this.viKeysEdited = function() {
  if (stores.shell.quiet) return;
  stores.editor.viKeys = !!dom.getChecked("vi-keys");
  services.settingsController.applyViKeys(true);
  services.settingsController.saveStudioSettings();
};

}
