function StudioPropertyCommitter(stores, services, dom, writers) {
  var controls = dom;

  function applyCommon(node, report) {
    var type = node.type;
    var text = controls.getValue("prop-text");
    var clicked = controls.getValue("prop-clicked");
    var label = services.utilities.trim(controls.getValue("prop-label"));
    var value = controls.getValue("prop-value");
    var width = services.propertyValueReader.readDimension("prop-width", "Width", report);
    var height = services.propertyValueReader.readDimension("prop-height", "Height", report);
    var margin = services.propertyValueReader.readNonNegative("prop-margin", "Margin", report);
    var padding = services.propertyValueReader.readNonNegative("prop-padding", "Padding", report);
    var font = services.propertyValueReader.readFontSize("prop-font", report);
    var maxWidth = services.propertyValueReader.readPositiveInt("prop-max-width", "Max width", report);
    var aspect = services.propertyValueReader.readPositiveNumber("prop-aspect", "Aspect ratio", report);
    var bg = services.propertyValueReader.readColor("prop-bg", report);
    var fg = services.propertyValueReader.readColor("prop-fg", report);
    var borderColor = services.propertyValueReader.readColor("prop-border-color", report);
    var borderWidth = services.propertyValueReader.readNonNegative("prop-border-width", "Border width", report);
    var media = services.propertyValueReader.readControlMedia("prop-media", report);
    var scenePath = null;
    var primary = { ok: true, empty: true };
    var enter = { ok: true, empty: true };
    var options;
    var selected;
    var minimum;
    var maximum;
    var slider;
    var layoutType;
    var align;
    var layoutMedia = { ok: true, empty: true };
    var icon;
    var placeholder;
    var autocomplete;
    var borderStyle;
    if (!width.ok || !height.ok || !margin.ok || !padding.ok || !font.ok || !maxWidth.ok || !aspect.ok) return false;
    if (!bg.ok || !fg.ok || !borderColor.ok || !borderWidth.ok || !media.ok) return false;
    if (type === "graphics" && services.sceneEditor && services.sceneEditor.readScenePath) {
      scenePath = services.sceneEditor.readScenePath("prop-scene", report);
      if (!scenePath.ok) return false;
    }
    if (type === "label" && services.utilities.trim(text) === "") {
      if (report) services.uiShell.message("Label text is required.");
      return false;
    }
    if (type === "button") {
      if (!text || text.length === 0) {
        if (report) services.uiShell.message("Button text is required.");
        return false;
      }
      if (!clicked || clicked.length === 0) {
        if (report) services.uiShell.message("Clicked text is required.");
        return false;
      }
      icon = services.propertyFormHelpers.readChoice("prop-icon", ["(none)"].concat(services.propertyFormHelpers.iconNames), node.icon);
    }
    if (services.propertySchema.needsLabel(type) && !label) {
      if (report) services.uiShell.message("A label is required.");
      return false;
    }
    if (type === "slider") {
      minimum = services.propertyValueReader.readInt("prop-min", "Minimum", report);
      maximum = services.propertyValueReader.readInt("prop-max", "Maximum", report);
      slider = services.propertyValueReader.readInt("prop-value", "Value", report);
      if (!minimum.ok || !maximum.ok || !slider.ok) return false;
      if (minimum.value >= maximum.value) {
        if (report) services.uiShell.message("Slider minimum must be less than maximum.");
        return false;
      }
      if (slider.value < minimum.value || slider.value > maximum.value) {
        if (report) services.uiShell.message("Slider value must be inside the range.");
        return false;
      }
    }
    if (type === "comboBox" || type === "list" || type === "radioGroup") {
      options = services.propertyValueReader.splitOptions(controls.getValue("prop-options"));
      if (!options.length) {
        if (report) services.uiShell.message("Add at least one option.");
        return false;
      }
      selected = services.propertyValueReader.readInt("prop-selected", "Selected index", report);
      if (!selected.ok || selected.value < 0 || selected.value >= options.length) {
        if (report) services.uiShell.message("Selected index must point at an option.");
        return false;
      }
    }
    if (type === "group") {
      layoutType = services.propertyFormHelpers.layoutChoice(false, node.layout && node.layout.type);
      align = services.propertyFormHelpers.readChoice("prop-align", services.propertyFormHelpers.alignments, node.layout && node.layout.align);
      if (layoutType !== "center") {
        layoutMedia = services.propertyValueReader.readLayoutMedia("prop-layout-media", report);
        if (!layoutMedia.ok) return false;
      }
    }
    if (services.propertyFormHelpers.primaryEvent(node)) {
      primary = services.propertyValueReader.readActionFunction("prop-action-fn", report);
      if (!primary.ok) return false;
    }
    if (type === "textField") {
      enter = services.propertyValueReader.readActionFunction("prop-enter-fn", report);
      if (!enter.ok) return false;
    }
    borderStyle = services.propertyFormHelpers.readChoice("prop-border-style", services.propertyFormHelpers.borderStyles, node.borderStyle);
    if (type === "label") node.text = text;
    if (type === "button") {
      node.text = text;
      node.clickedText = clicked;
      writers.assignChoice(node, "icon", icon);
    }
    if (type === "textField") {
      placeholder = services.utilities.trim(controls.getValue("prop-placeholder"));
      autocomplete = services.utilities.trim(controls.getValue("prop-autocomplete"));
      if (label) node.label = label;
      else delete node.label;
      node.value = value == null ? "" : String(value);
      if (placeholder) node.placeholder = placeholder;
      else delete node.placeholder;
      if (autocomplete) node.autocomplete = autocomplete;
      else delete node.autocomplete;
      writers.assignTrue(node, "password", !!controls.getChecked("prop-password"));
    }
    if (type === "textArea") {
      node.label = label;
      node.value = value == null ? "" : String(value);
      if (controls.getChecked("prop-highlight")) node.highlight = "javascript";
      else if (node.highlight === "javascript") delete node.highlight;
      writers.assignTrue(node, "readOnly", !!controls.getChecked("prop-readonly"));
      writers.assignTrue(node, "followEnd", !!controls.getChecked("prop-follow"));
    }
    if (services.propertySchema.needsLabel(type) && type !== "textArea") node.label = label;
    if (type === "checkbox") node.checked = !!controls.getChecked("prop-checked");
    if (type === "slider") {
      node.min = minimum.value;
      node.max = maximum.value;
      node.value = slider.value;
    }
    if (type === "comboBox" || type === "list" || type === "radioGroup") {
      node.options = options;
      node.selectedIndex = selected.value;
    }
    if (type === "group") {
      writers.applyLayout(node, layoutType, !!controls.getChecked("prop-spread"), align, layoutMedia);
    }
    if ((type === "group" || type === "panel" || type === "scrollPanel" || type === "dialog") && !node.children) {
      node.children = [];
    }
    if (type === "scrollPanel" && height.empty) node.height = 160;
    else writers.assignOptional(node, "height", height);
    writers.assignOptional(node, "width", width);
    writers.assignOptional(node, "margin", margin);
    writers.assignOptional(node, "padding", padding);
    writers.assignOptional(node, "fontSize", font);
    writers.assignOptional(node, "maxWidth", maxWidth);
    if (type === "graphics" && aspect.empty) aspect = { ok: true, empty: false, value: 1.6 };
    writers.assignOptional(node, "aspectRatio", aspect);
    writers.assignTrue(node, "center", !!controls.getChecked("prop-center"));
    writers.assignOptional(node, "backgroundColor", bg);
    writers.assignOptional(node, "foregroundColor", fg);
    writers.assignChoice(node, "borderStyle", borderStyle);
    writers.assignOptional(node, "borderColor", borderColor);
    writers.assignOptional(node, "borderWidth", borderWidth);
    if (media.empty) delete node.media;
    else if (!writers.sameJson(node.media, media.value)) node.media = media.value;
    if (scenePath) writers.assignOptional(node, "scene", scenePath);
    if (services.propertyFormHelpers.primaryEvent(node)) writers.writeAction(node, services.propertyFormHelpers.primaryEvent(node), primary);
    if (type === "textField") writers.writeAction(node, "enter", enter);
    return true;
  }

  function commitWindow(report) {
    var win = stores.editor.ui.ui.window;
    var text = services.utilities.trim(controls.getValue("prop-text"));
    var width = services.propertyValueReader.readPositiveInt("prop-width", "Width", report);
    var height = services.propertyValueReader.readPositiveInt("prop-height", "Height", report);
    var bg = services.propertyValueReader.readColor("prop-bg", report);
    var fg = services.propertyValueReader.readColor("prop-fg", report);
    var themeBg = services.propertyValueReader.readColor("prop-theme-bg", report);
    var themeFg = services.propertyValueReader.readColor("prop-theme-fg", report);
    var currentType = win.layout && win.layout.type;
    var layoutType = services.propertyFormHelpers.layoutChoice(true, currentType);
    var align = services.propertyFormHelpers.readChoice("prop-align", services.propertyFormHelpers.alignments, win.layout && win.layout.align);
    var orientation = services.propertyFormHelpers.readChoice("prop-orientation", services.propertyFormHelpers.orientations, win.orientation);
    var media = { ok: true, empty: true };
    if (!text) {
      if (report) services.uiShell.message("The window title is required.");
      return false;
    }
    if (!width.ok || !height.ok || !bg.ok || !fg.ok || !themeBg.ok || !themeFg.ok) return false;
    if (width.empty || height.empty) {
      if (report) services.uiShell.message("Window width and height are required.");
      return false;
    }
    if (layoutType !== "center") {
      media = services.propertyValueReader.readLayoutMedia("prop-layout-media", report);
      if (!media.ok) return false;
    }
    win.title = text;
    win.width = width.value;
    win.height = height.value;
    writers.assignOptional(win, "backgroundColor", bg);
    writers.assignOptional(win, "foregroundColor", fg);
    if (!win.layout || typeof win.layout !== "object" || writers.isArray(win.layout)) {
      win.layout = { type: "vertical", children: [] };
    }
    writers.applyLayout(win, layoutType, !!controls.getChecked("prop-spread"), align, media);
    writers.assignTrue(win, "fullscreen", !!controls.getChecked("prop-fullscreen"));
    writers.assignDefaultTrue(win, "status", !!controls.getChecked("prop-status"));
    writers.assignChoice(win, "orientation", orientation);
    writers.applyTheme(stores.editor.ui.ui, themeBg, themeFg);
    return true;
  }

  this.commitProps = function(report) {
    var id;
    var node;
    var list;
    if (services.menuPreview && services.menuPreview.showingMenuFile && services.menuPreview.showingMenuFile()) return false;
    if (!stores.editor.ui || !stores.editor.ui.ui || !stores.editor.ui.ui.window || !stores.editor.ui.ui.window.layout) {
      if (report) services.uiShell.message("This project has no window layout.");
      return false;
    }
    if (!stores.designer.selectedPath.length) {
      if (stores.editor.uiPartState && stores.editor.uiPartState.fragment) return true;
      return commitWindow(report);
    }
    node = services.controlTree.nodeAt(stores.designer.selectedPath);
    if (node === undefined) return false;
    if (typeof node === "string") {
      id = services.utilities.trim(controls.getValue("prop-id"));
      list = services.controlTree.parentList(stores.designer.selectedPath);
      if (!id || !list) {
        if (report) services.uiShell.message("A link id is required.");
        return false;
      }
      list[services.controlTree.pathSlot(stores.designer.selectedPath[stores.designer.selectedPath.length - 1])] = id;
      return true;
    }
    id = services.utilities.trim(controls.getValue("prop-id"));
    if (!id) {
      if (report) services.uiShell.message("An id is required.");
      return false;
    }
    if (id !== node.id && services.controlTree.usedIds()[id]) {
      if (report) services.uiShell.message("That id is already used.");
      return false;
    }
    if (!applyCommon(node, report)) return false;
    if (id !== node.id) {
      writers.renameLinks(services.controlTree.layoutChildren(), node.id, id);
      services.uiDocumentParts.noteUiIdRename(node.id, id);
      node.id = id;
    }
    return true;
  };
}
