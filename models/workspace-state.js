function StudioWorkspaceState() {
  this.project = "";
  this.entryPath = "";
  this.entry = null;
  this.projectNames = [];
  this.openProjectPaths = [];
  this.filePaths = [];
  this.fileTree = [];
  this.fileRows = [];
  this.fileOpen = {};
  this.treeTogglePath = "";
  this.treeToggleAt = 0;
  this.shownPath = "";
  this.searchNavPath = "";
  this.renamePath = "";
  this.renameDirectory = false;
  this.folderParent = null;
  this.contextPath = null;
  this.contextDirectory = false;
  this.fileDragging = false;
  this.fileDragPath = null;
  this.fileDrop = null;
  this.addFileCreating = false;
  this.newProjectOpen = false;
  this.projectSplitNote = "";
  this.platform = "linux";
  this.savedPlatforms = null;
  this.platformNames = ["linux", "windows", "android", "web"];
  this.platformLabels = ["Linux", "Windows", "Android", "Web"];
  this.fileKinds = [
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
}
