function StudioEditorState() {
  this.ui = null;
  this.uiPath = "";
  this.projectUiPath = "";
  this.uiPartState = null;
  this.uiPreviewPath = "";
  this.uiControlFiles = null;
  this.previewDoc = null;
  this.menuPath = "";
  this.menuNote = "";
  this.scriptPath = "";
  this.scriptText = "";
  this.scenePath = "";
  this.sceneText = "";
  this.sceneDoc = null;
  this.sceneIndex = -1;
  this.sceneOverrideKeys = [
    "x", "y", "z", "rotation", "rotationX", "rotationY", "rotationZ",
    "scaleX", "scaleY", "scaleZ",
    "width", "height", "depth", "color", "circle", "image"
  ];
  this.cameraKeys = ["x", "y", "z", "targetX", "targetY", "targetZ", "fov"];
  this.componentPath = "";
  this.componentText = "";
  this.componentDoc = null;
  this.componentPrefab = false;
  this.assetPath = "";
  this.vi = null;
  this.viKeys = false;
  this.indentTabs = false;
  this.indentSpaces = 2;
  this.undoStack = [];
  this.redoStack = [];
  this.undoLimit = 100;
  this.restoring = false;
  this.backTarget = "";
  this.backSceneIndex = null;
}
