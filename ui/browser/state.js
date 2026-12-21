var studioState = {};

var studio = {};



studioState.project = "";

studioState.entryPath = "";

studioState.entry = null;

studioState.uiPath = "";

studioState.projectUiPath = "";

studioState.designFile = "";

studioState.designRootIds = [];

studioState.ui = null;

studioState.scriptPath = "";

studioState.scriptText = "";

studioState.selectedPath = [];

studioState.outlinePaths = [];

studioState.outlineOpen = {};

studioState.outlineContextIndex = -1;

studioState.outlinePickKey = "";

studioState.outlineAddPlace = "";

studioState.outlineAddPath = null;

studioState.projectNames = [];

studioState.filePaths = [];

studioState.fileTree = [];

studioState.fileRows = [];

studioState.fileOpen = {};

studioState.treeTogglePath = "";

studioState.treeToggleAt = 0;

studioState.assetPath = "";

studioState.shownPath = "";

studioState.quiet = 0;

studioState.busy = false;

studioState.consoleText = "";

studioState.consoleStreamed = false;

studioState.consoleOpen = false;

studioState.bottomTab = "console";

studioState.searchHits = [];

studioState.searchSerial = 0;

studioState.searchLimit = 500;

studioState.previewSerial = 0;

studioState.uiSerial = 0;

studioState.uiPreviewPath = "";

studioState.menuPath = "";

studioState.menuNote = "";

studioState.previewDoc = null;

studioState.page = "design";

studioState.indentTabs = false;

studioState.indentSpaces = 2;

studioState.viKeys = false;

studioState.scriptChoicesOpen = false;

studioState.scriptChoiceOwner = "";

studioState.uiScriptPaths = [];

studioState.scriptChoicePaths = [];

studioState.platform = "linux";

studioState.platformNames = ["linux", "windows", "android", "web"];

studioState.platformLabels = ["Linux", "Windows", "Android", "Web"];

studioState.savedPlatforms = null;

studioState.addKinds = [
  "label", "button", "textField", "textArea", "checkbox", "slider",
  "comboBox", "list", "radioGroup", "group", "scrollPanel", "panel", "graphics",
  "image", "wireframe", "dialog"
];

studioState.controlAddLabels = [
  "Label", "Button", "Text field", "Text area", "Checkbox", "Slider",
  "Combo box", "List", "Radio group", "Group", "Scroll panel", "Panel",
  "Graphics", "Image", "Wireframe", "Dialog"
];

studioState.menuAddKinds = ["menu", "item", "submenu"];

studioState.menuAddLabels = ["Menu", "Item", "Submenu"];

studioState.addListOpen = false;

studioState.fileKinds = [
  { label: "JavaScript", extensions: [".js"], create: true },
  { label: "JSON", extensions: [".json"], create: false },
  { label: "UI", extensions: [".ui"], create: true },
  { label: "Scene", extensions: [".scene"], create: true },
  { label: "Component", extensions: [".component"], create: true },
  { label: "PNG", extensions: [".png"], create: false },
  { label: "JPEG", extensions: [".jpg", ".jpeg"], create: false },
  { label: "GIF", extensions: [".gif"], create: false },
  { label: "WAV", extensions: [".wav"], create: false },
  { label: "Project", extensions: [".mfproj"], create: false }
];

studioState.addFileCreating = false;
