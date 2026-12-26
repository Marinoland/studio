function StudioPropertyFormHelpers(stores, services, api, dom) {
  var controls = dom;
  var self = this;

  this.iconNames = [
    "add", "apply", "assets", "back", "delete", "design", "down",
    "edit", "embed", "forward", "import", "open", "preview", "save", "script", "settings", "up"
  ];
  this.borderStyles = ["(default)", "solid", "dashed", "dotted", "none"];
  this.alignments = ["(default)", "start", "center", "end"];
  this.orientations = ["(default)", "landscape", "portrait"];
  this.propValueIds = [
    "prop-id", "prop-text", "prop-clicked", "prop-label", "prop-value",
    "prop-placeholder", "prop-autocomplete", "prop-options", "prop-selected",
    "prop-min", "prop-max", "prop-width", "prop-height", "prop-margin",
    "prop-padding", "prop-font", "prop-max-width", "prop-aspect",
    "prop-bg", "prop-fg", "prop-theme-bg", "prop-theme-fg",
    "prop-border-color", "prop-border-width", "prop-media", "prop-layout-media",
    "prop-scene", "prop-action-fn", "prop-enter-fn"
  ];
  this.propCheckIds = [
    "prop-password", "prop-checked", "prop-highlight", "prop-readonly", "prop-follow",
    "prop-center", "prop-spread", "prop-fullscreen", "prop-status"
  ];
  this.propFieldIds = [
    "prop-id", "prop-text", "prop-clicked", "prop-icon-field", "prop-label", "prop-value",
    "prop-placeholder", "prop-autocomplete", "prop-password", "prop-options", "prop-selected",
    "prop-checked", "prop-min", "prop-max", "prop-highlight", "prop-readonly", "prop-follow",
    "prop-width", "prop-height", "prop-margin", "prop-padding", "prop-font", "prop-max-width",
    "prop-aspect", "prop-center", "prop-bg-field", "prop-fg-field", "prop-theme-bg-field",
    "prop-theme-fg-field", "prop-border-style", "prop-border-color-field", "prop-border-width",
    "prop-media", "prop-layout", "prop-spread", "prop-align", "prop-layout-media", "prop-scene",
    "prop-fullscreen", "prop-status", "prop-orientation", "prop-action-fn",
    "prop-enter-fn"
  ];

  this.showPropFields = function(ids) {
    var shown = {};
    var i;
    for (i = 0; i < ids.length; i++) shown[ids[i]] = true;
    controls.suspendLayout();
    try {
      for (i = 0; i < self.propFieldIds.length; i++) {
        controls.setVisible(self.propFieldIds[i], !!shown[self.propFieldIds[i]]);
      }
    } finally {
      controls.resumeLayout();
    }
  };

  this.choiceList = function(base, current) {
    var list = base.slice();
    if (current && services.utilities.indexOf(list, current) < 0) list.push(current);
    return list;
  };

  this.setChoice = function(id, base, current) {
    var list = self.choiceList(base, current);
    var index = current ? services.utilities.indexOf(list, current) : 0;
    if (index < 0) index = 0;
    stores.shell.quiet++;
    controls.setOptions(id, list, index);
    stores.shell.quiet--;
  };

  this.readChoice = function(id, base, current) {
    var list = self.choiceList(base, current);
    var index = controls.getSelectedIndex(id);
    if (typeof index !== "number" || index < 0 || index >= list.length) return list[0];
    return list[index];
  };

  this.layoutOptions = function(allowCenter, current) {
    var list = allowCenter ? ["vertical", "horizontal", "center"] : ["vertical", "horizontal"];
    if (current && current !== "center" && services.utilities.indexOf(list, current) < 0) list = list.concat([current]);
    if (current === "center" && allowCenter && services.utilities.indexOf(list, current) < 0) list.push(current);
    return list;
  };

  this.setLayoutChoice = function(type, allowCenter) {
    var list = self.layoutOptions(!!allowCenter, type);
    var index = type ? services.utilities.indexOf(list, type) : 0;
    if (index < 0) index = 0;
    stores.shell.quiet++;
    controls.setOptions("prop-layout", list, index);
    stores.shell.quiet--;
  };

  this.layoutChoice = function(allowCenter, current) {
    var list = self.layoutOptions(!!allowCenter, current);
    var index = controls.getSelectedIndex("prop-layout");
    if (typeof index !== "number" || index < 0 || index >= list.length) return "vertical";
    return list[index];
  };

  this.paintSwatch = function(fieldId, swatchId) {
    var text = services.utilities.trim(controls.getValue(fieldId));
    if (/^#[0-9A-Fa-f]{6}$/.test(text)) controls.setBackground(swatchId, text);
    else controls.setBackground(swatchId, "");
  };

  this.paintColorSwatches = function() {
    self.paintSwatch("prop-bg", "prop-bg-swatch");
    self.paintSwatch("prop-fg", "prop-fg-swatch");
    self.paintSwatch("prop-border-color", "prop-border-swatch");
    self.paintSwatch("prop-theme-bg", "prop-theme-bg-swatch");
    self.paintSwatch("prop-theme-fg", "prop-theme-fg-swatch");
  };

  this.pickSwatch = function(fieldId) {
    var current = services.utilities.trim(controls.getValue(fieldId));
    if (!/^#[0-9A-Fa-f]{6}$/.test(current)) current = "#000000";
    api.pickColor(current).then(function(chosen) {
      var existing;
      if (typeof chosen !== "string" || !/^#[0-9A-Fa-f]{6}$/.test(chosen)) return;
      existing = services.utilities.trim(controls.getValue(fieldId));
      if (existing.toLowerCase() === chosen.toLowerCase()) return;
      stores.shell.quiet++;
      try {
        controls.setValue(fieldId, chosen.toLowerCase());
      } finally {
        stores.shell.quiet--;
      }
      services.propertyPanel.propsEdited();
    });
  };

  this.paintIconPreview = function() {
    var node = null;
    var current = "";
    var name;
    if (stores.designer.selectedPath && stores.designer.selectedPath.length) {
      node = services.controlTree.nodeAt(stores.designer.selectedPath);
    }
    if (node && typeof node === "object" && typeof node.icon === "string") current = node.icon;
    name = self.readChoice("prop-icon", ["(none)"].concat(self.iconNames), current);
    if (!name || name === "(none)") name = "";
    controls.setIcon("prop-icon-preview", name);
  };

  this.primaryEvent = function(node) {
    if (!node || typeof node !== "object") return "";
    if (node.type === "button") return "click";
    if (node.type === "checkbox" || node.type === "comboBox" || node.type === "radioGroup" || node.type === "list") {
      return "change";
    }
    if (node.type === "textField" || node.type === "textArea" || node.type === "slider") return "input";
    return "";
  };

  this.mediaText = function(value) {
    if (!value) return "";
    try {
      return JSON.stringify(value, null, 2);
    } catch (error) {
      return "";
    }
  };

  this.setCheckedDefault = function(id, value) {
    controls.setChecked(id, value !== false);
  };
}
