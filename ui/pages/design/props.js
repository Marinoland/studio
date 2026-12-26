function StudioPropertyPanel(stores, services, dom, helpers, schema, committer) {
  var controls = dom;
  var self = this;

  this.clearProps = function() {
    var i;
    stores.shell.quiet++;
    try {
      for (i = 0; i < helpers.propValueIds.length; i++) controls.setValue(helpers.propValueIds[i], "");
      for (i = 0; i < helpers.propCheckIds.length; i++) controls.setChecked(helpers.propCheckIds[i], false);
      helpers.setLayoutChoice("vertical", true);
      helpers.setChoice("prop-icon", ["(none)"].concat(helpers.iconNames), "");
      helpers.paintIconPreview();
      helpers.setChoice("prop-border-style", helpers.borderStyles, "");
      helpers.setChoice("prop-align", helpers.alignments, "");
      helpers.setChoice("prop-orientation", helpers.orientations, "");
      helpers.showPropFields([]);
      helpers.paintColorSwatches();
    } finally {
      stores.shell.quiet--;
    }
  };

  this.fillControl = function(node) {
    var eventName;
    var action;
    if (controls.setText) controls.setText("prop-clicked", "Clicked text");
    controls.setValue("prop-id", node.id || "");
    if (typeof node.text === "string") controls.setValue("prop-text", node.text);
    if (typeof node.clickedText === "string") controls.setValue("prop-clicked", node.clickedText);
    helpers.setChoice("prop-icon", ["(none)"].concat(helpers.iconNames), node.icon);
    helpers.paintIconPreview();
    if (typeof node.label === "string") controls.setValue("prop-label", node.label);
    if (node.value !== undefined && node.value !== null) controls.setValue("prop-value", String(node.value));
    if (typeof node.placeholder === "string") controls.setValue("prop-placeholder", node.placeholder);
    if (typeof node.autocomplete === "string") controls.setValue("prop-autocomplete", node.autocomplete);
    controls.setChecked("prop-password", node.password === true);
    if (node.options && node.options.join) controls.setValue("prop-options", node.options.join(", "));
    if (typeof node.selectedIndex === "number") controls.setValue("prop-selected", String(node.selectedIndex));
    if (typeof node.checked === "boolean") controls.setChecked("prop-checked", node.checked);
    if (typeof node.min === "number") controls.setValue("prop-min", String(node.min));
    if (typeof node.max === "number") controls.setValue("prop-max", String(node.max));
    controls.setChecked("prop-highlight", node.highlight === "javascript");
    controls.setChecked("prop-readonly", node.readOnly === true);
    controls.setChecked("prop-follow", node.followEnd === true);
    if (node.width !== undefined) controls.setValue("prop-width", String(node.width));
    if (node.height !== undefined) controls.setValue("prop-height", String(node.height));
    if (typeof node.margin === "number") controls.setValue("prop-margin", String(node.margin));
    if (typeof node.padding === "number") controls.setValue("prop-padding", String(node.padding));
    if (node.fontSize !== undefined) controls.setValue("prop-font", String(node.fontSize));
    if (typeof node.maxWidth === "number") controls.setValue("prop-max-width", String(node.maxWidth));
    if (typeof node.aspectRatio === "number") controls.setValue("prop-aspect", String(node.aspectRatio));
    else if (node.type === "graphics") controls.setValue("prop-aspect", "1.6");
    controls.setChecked("prop-center", node.center === true);
    if (typeof node.backgroundColor === "string") controls.setValue("prop-bg", node.backgroundColor);
    if (typeof node.foregroundColor === "string") controls.setValue("prop-fg", node.foregroundColor);
    helpers.setChoice("prop-border-style", helpers.borderStyles, node.borderStyle);
    if (typeof node.borderColor === "string") controls.setValue("prop-border-color", node.borderColor);
    if (typeof node.borderWidth === "number") controls.setValue("prop-border-width", String(node.borderWidth));
    controls.setValue("prop-media", helpers.mediaText(node.media));
    if (node.type === "group") {
      helpers.setLayoutChoice(node.layout && node.layout.type, false);
      helpers.setCheckedDefault("prop-spread", node.layout && node.layout.spread);
      helpers.setChoice("prop-align", helpers.alignments, node.layout && node.layout.align);
      controls.setValue("prop-layout-media", helpers.mediaText(node.layout && node.layout.media));
    }
    if (typeof node.scene === "string") controls.setValue("prop-scene", node.scene);
    eventName = helpers.primaryEvent(node);
    if (eventName && node.actions && node.actions[eventName]) {
      action = node.actions[eventName];
      if (typeof action["function"] === "string") controls.setValue("prop-action-fn", action["function"]);
    }
    if (node.type === "textField" && node.actions && node.actions.enter) {
      action = node.actions.enter;
      if (typeof action["function"] === "string") controls.setValue("prop-enter-fn", action["function"]);
    }
    helpers.paintColorSwatches();
  };

  this.fillProperties = function() {
    var node;
    var win;
    var theme;
    stores.shell.quiet++;
    try {
      self.clearProps();
      if (!stores.editor.ui || !stores.editor.ui.ui || !stores.editor.ui.ui.window) return;
      if (!stores.designer.selectedPath.length) {
        if (stores.editor.uiPartState && stores.editor.uiPartState.fragment) return;
        win = stores.editor.ui.ui.window;
        if (controls.setText) {
          controls.setText("prop-text", "Title");
          controls.setText("prop-clicked", "Clicked text");
        }
        controls.setValue("prop-text", win.title || "");
        if (win.width !== undefined) controls.setValue("prop-width", String(win.width));
        if (win.height !== undefined) controls.setValue("prop-height", String(win.height));
        if (typeof win.backgroundColor === "string") controls.setValue("prop-bg", win.backgroundColor);
        if (typeof win.foregroundColor === "string") controls.setValue("prop-fg", win.foregroundColor);
        theme = stores.editor.ui.ui.theme;
        if (theme && typeof theme === "object") {
          if (typeof theme.backgroundColor === "string") controls.setValue("prop-theme-bg", theme.backgroundColor);
          if (typeof theme.foregroundColor === "string") controls.setValue("prop-theme-fg", theme.foregroundColor);
        }
        helpers.setLayoutChoice(win.layout && win.layout.type, true);
        helpers.setCheckedDefault("prop-spread", win.layout && win.layout.spread);
        helpers.setChoice("prop-align", helpers.alignments, win.layout && win.layout.align);
        controls.setValue("prop-layout-media", helpers.mediaText(win.layout && win.layout.media));
        controls.setChecked("prop-fullscreen", win.fullscreen === true);
        helpers.setCheckedDefault("prop-status", win.status);
        helpers.setChoice("prop-orientation", helpers.orientations, win.orientation);
        helpers.paintColorSwatches();
        helpers.showPropFields(schema.fieldsFor("window"));
        return;
      }
      node = services.controlTree.nodeAt(stores.designer.selectedPath);
      if (node === undefined) return;
      if (controls.setText) controls.setText("prop-text", "Text");
      if (typeof node === "string") {
        controls.setValue("prop-id", node);
        helpers.showPropFields(schema.fieldsFor("link"));
        return;
      }
      self.fillControl(node);
      helpers.showPropFields(schema.fieldsFor(node.type));
    } finally {
      stores.shell.quiet--;
    }
  };

  this.propsEdited = function() {
    var before;
    if (stores.shell.quiet || stores.editor.restoring) return;
    helpers.paintColorSwatches();
    helpers.paintIconPreview();
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) {
      if (!stores.designer.selectedPath || !stores.designer.selectedPath.length) return;
      before = services.historySnapshot.beginChange();
      if (services.menuProperties.commit(false)) services.menuTree.syncBaseline();
      services.historyController.finishChange(before);
      services.designOutline.refreshOutline();
      return;
    }
    if (!stores.editor.ui || !stores.editor.ui.ui || !stores.editor.ui.ui.window) return;
    if (stores.editor.uiPartState && stores.editor.uiPartState.fragment && !stores.designer.selectedPath.length) return;
    before = services.historySnapshot.beginChange();
    committer.commitProps(false);
    services.historyController.finishChange(before);
    services.designOutline.refreshOutline();
  };
}
