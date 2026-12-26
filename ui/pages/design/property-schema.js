function StudioControlPropertySchema() {
  var placed = [
    "prop-id", "prop-width", "prop-height", "prop-margin", "prop-padding",
    "prop-max-width", "prop-aspect", "prop-center", "prop-media"
  ];
  var chrome = [
    "prop-font", "prop-bg-field", "prop-fg-field", "prop-border-style",
    "prop-border-color-field", "prop-border-width"
  ];
  var surface = [
    "prop-bg-field", "prop-border-style", "prop-border-color-field", "prop-border-width"
  ];
  var fixed = {
    window: [
      "prop-text", "prop-width", "prop-height", "prop-bg-field", "prop-fg-field",
      "prop-theme-bg-field", "prop-theme-fg-field", "prop-layout", "prop-spread",
      "prop-align", "prop-layout-media", "prop-fullscreen", "prop-status", "prop-orientation"
    ],
    link: ["prop-id"],
    dialog: ["prop-id", "prop-label", "prop-bg-field", "prop-fg-field"],
    graphics: [
      "prop-id", "prop-width", "prop-height", "prop-margin", "prop-max-width",
      "prop-aspect", "prop-center", "prop-bg-field", "prop-media", "prop-scene"
    ]
  };
  var extras = {
    label: ["prop-text"],
    button: ["prop-text", "prop-clicked", "prop-icon-field", "prop-action-fn"],
    textField: [
      "prop-label", "prop-value", "prop-placeholder", "prop-autocomplete",
      "prop-password", "prop-action-fn", "prop-enter-fn"
    ],
    textArea: ["prop-label", "prop-value", "prop-highlight", "prop-readonly", "prop-follow", "prop-action-fn"],
    checkbox: ["prop-label", "prop-checked", "prop-action-fn"],
    slider: ["prop-label", "prop-min", "prop-max", "prop-value", "prop-action-fn"],
    comboBox: ["prop-label", "prop-options", "prop-selected", "prop-action-fn"],
    list: ["prop-label", "prop-options", "prop-selected", "prop-action-fn"],
    radioGroup: ["prop-label", "prop-options", "prop-selected", "prop-action-fn"],
    group: ["prop-layout", "prop-spread", "prop-align", "prop-layout-media"],
    scrollPanel: ["prop-label"],
    panel: []
  };
  var requiredLabels = {
    textArea: true,
    checkbox: true,
    slider: true,
    comboBox: true,
    list: true,
    radioGroup: true,
    scrollPanel: true,
    dialog: true
  };

  this.fieldsFor = function(kind) {
    var extra;
    if (Object.prototype.hasOwnProperty.call(fixed, kind)) return fixed[kind].slice();
    if (kind === "image" || kind === "wireframe") return placed.concat(surface);
    extra = Object.prototype.hasOwnProperty.call(extras, kind) ? extras[kind] : [];
    return extra.concat(placed, chrome);
  };

  this.needsLabel = function(kind) {
    return Object.prototype.hasOwnProperty.call(requiredLabels, kind) && !!requiredLabels[kind];
  };
}
