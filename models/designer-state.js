function StudioDesignerState() {
  this.designFile = "";
  this.designRootIds = [];
  this.selectedPath = [];
  this.outlinePaths = [];
  this.outlineOpen = {};
  this.outlineQuery = "";
  this.outlineContextIndex = -1;
  this.outlinePickKey = "";
  this.outlineToggleKey = "";
  this.outlineToggleAt = 0;
  this.outlineAddPlace = "";
  this.outlineAddPath = null;
  this.addListOpen = false;
  this.addKinds = [
    "label", "button", "textField", "textArea", "checkbox", "slider",
    "comboBox", "list", "radioGroup", "group", "scrollPanel", "panel", "graphics",
    "image", "wireframe", "dialog"
  ];
  this.controlAddLabels = [
    "Label", "Button", "Text field", "Text area", "Checkbox", "Slider",
    "Combo box", "List", "Radio group", "Group", "Scroll panel", "Panel",
    "Graphics", "Image", "Wireframe", "Dialog"
  ];
  this.menuAddKinds = ["menu", "item", "submenu"];
  this.menuAddLabels = ["Menu", "Item", "Submenu"];
  this.pendingUiPlace = null;
  this.uiPlaceSerial = 0;
  this.uiPlaceStatus = "";
}
