var studio = {};
var studioStores = {};
var studioServices = {};

function studioBootstrap() {
  studioStores.workspace = new StudioWorkspaceState();
  studioStores.designer = new StudioDesignerState();
  studioStores.editor = new StudioEditorState();
  studioStores.shell = new StudioShellState();

  studioStores.editor.backTarget = "";
  studioStores.editor.backSceneIndex = null;
  studioStores.workspace.renamePath = "";
  studioStores.workspace.folderParent = null;
  studioStores.workspace.contextPath = null;
  studioStores.workspace.contextDirectory = false;
  studioStores.workspace.fileDragging = false;
  studioStores.workspace.fileDragPath = null;
  studioStores.workspace.fileDrop = null;
  studioStores.editor.undoStack = [];
  studioStores.editor.redoStack = [];
  studioStores.editor.undoLimit = 100;
  studioStores.editor.restoring = false;
  studioStores.workspace.projectSplitNote = "";
  studioStores.editor.scenePath = "";
  studioStores.editor.sceneText = "";
  studioStores.editor.sceneDoc = null;
  studioStores.editor.sceneIndex = -1;
  studioStores.editor.sceneOverrideKeys = [
    "x", "y", "z", "rotation", "rotationX", "rotationY", "rotationZ",
    "scaleX", "scaleY", "scaleZ",
    "width", "height", "depth", "color", "circle", "image"
  ];
  studioStores.editor.cameraKeys = ["x", "y", "z", "targetX", "targetY", "targetZ", "fov"];
  studioStores.editor.componentPath = "";
  studioStores.editor.componentText = "";
  studioStores.editor.componentDoc = null;

  studioServices.utilities = new StudioUtilities();
  studioServices.uiShell = new StudioUiShell(
    studioStores,
    studioServices,
    api,
    dom,
    studioServices.utilities
  );
  studioServices.visitHistory = new StudioBrowserVisitHistory(studioStores, studioServices, dom);
  studio.back = studioServices.visitHistory.back;
  studio.forward = studioServices.visitHistory.forward;
  studio.exit = studioServices.uiShell.exit;
  studio.showAbout = studioServices.uiShell.showAbout;

  studioServices.settingsController = new StudioSettingsController(studioStores, studioServices, api, dom);
  studio.showStudioSettings = studioServices.settingsController.showStudioSettings;
  studio.hideStudioSettings = studioServices.settingsController.hideStudioSettings;
  studio.indentTabsEdited = studioServices.settingsController.indentTabsEdited;
  studio.indentSpacesEdited = studioServices.settingsController.indentSpacesEdited;
  studio.viKeysEdited = studioServices.settingsController.viKeysEdited;

  studioServices.platformController = new StudioPlatformController(studioStores, studioServices, api, dom);
  studio.selectPlatform = studioServices.platformController.selectPlatform;
  studio.platformsEdited = studioServices.platformController.platformsEdited;
  studio.buildPlatformEdited = studioServices.platformController.buildPlatformEdited;

  studioServices.projectFileTree = new StudioProjectFileTree(studioStores, studioServices, api, dom);
  studioServices.fileCreation = new StudioFileCreation(studioStores, studioServices, api.workspace, dom, studio);
  studioServices.fileRenamer = new StudioFileRenamer(studioStores, studioServices, api.workspace, dom, studio);
  studioServices.fileDeletion = new StudioFileDeletion(studioStores, studioServices, api.workspace, dom, studio);
  studioServices.fileOpening = new StudioFileOpening(studioStores, studioServices, api, dom);
  studioServices.projectPaths = new StudioProjectPathReferences(studioStores, studioServices);
  studioServices.fileBrowser = new StudioFileBrowserController(studioStores, studioServices, dom);
  studio.fileChanged = studioServices.fileBrowser.fileChanged;
  studio.scriptEdited = studioServices.fileBrowser.scriptEdited;
  studioServices.fileFolderActions = new StudioFileFolderActions(studioStores, studioServices, api.workspace, dom);
  studio.fileContext = studioServices.fileFolderActions.fileContext;
  studio.beginNewFolder = studioServices.fileFolderActions.beginNewFolder;
  studio.cancelNewFolder = studioServices.fileFolderActions.cancelNewFolder;
  studio.confirmNewFolder = studioServices.fileFolderActions.confirmNewFolder;
  studioServices.fileDragDrop = new StudioFileDragDrop(studioStores, studioServices, dom);
  studio.fileReorder = studioServices.fileDragDrop.reorder;

  studioServices.uiIncludeFinder = new StudioUiIncludeFinder(studioServices.utilities);
  studioServices.projectLoader = new StudioProjectLoader(studioStores, studioServices, api, dom, studioServices.uiIncludeFinder);
  studio.start = studioServices.projectLoader.start;
  studio.save = studioServices.projectLoader.save;
  studioServices.openProjectDialog = new StudioOpenProjectDialog(studioStores, studioServices, api, dom, studioServices.projectLoader);
  studio.cancelOpenProject = studioServices.openProjectDialog.cancelOpenProject;
  studio.confirmOpenProject = studioServices.openProjectDialog.confirmOpenProject;
  studio.openProjectDialog = studioServices.openProjectDialog.openProjectDialog;

  studioServices.historySnapshot = new StudioHistorySnapshot(studioStores, studioServices);
  studioServices.historyPersistence = new StudioHistoryPersistence(
    function() { return studioStores.workspace.project; },
    function(error) { studioServices.uiShell.problem(error); },
    api,
    function(snapshot) { return studioServices.historySnapshot.fileTextsFrom(snapshot); }
  );
  studioServices.historyActions = new StudioHistoryActions(studioStores, studioServices, api, dom);
  studioServices.historyController = new StudioHistoryController(
    studioStores, studioServices, dom, studio, studioServices.historyPersistence
  );
  studio.undo = studioServices.historyController.undo;
  studio.redo = studioServices.historyController.redo;

  studioServices.viCommands = new StudioViCommandEngine(studioStores, studioServices);
  studioServices.viController = new StudioViController(studioStores, studioServices, dom, studio, studioServices.viCommands);
  if (!studioStores.editor.vi) studioStores.editor.vi = studioServices.viController.newVi();

  studioServices.projectEditor = new StudioProjectEditor(studioStores, studioServices, dom);
  studio.entryEdited = studioServices.projectEditor.entryEdited;
  studio.showProjectFile = studioServices.projectEditor.showProjectFile;
  studioServices.projectInterfaceMigration = new StudioProjectInterfaceMigration(studioStores, studioServices, api);

  studioServices.graphicsDocument = new StudioGraphicsDocument();
  studioServices.sceneDocument = new StudioSceneDocument(studioStores, studioServices);
  studioServices.sceneEditor = new StudioSceneEditor(
    studioStores, studioServices, api, dom, studioServices.graphicsDocument, studioServices.sceneDocument
  );
  studio.sceneEdited = studioServices.sceneEditor.sceneEdited;
  studio.sceneObjectChosen = studioServices.sceneEditor.sceneObjectChosen;
  studio.sceneAddObject = studioServices.sceneEditor.sceneAddObject;
  studio.sceneRemoveObject = studioServices.sceneEditor.sceneRemoveObject;

  studioServices.componentDocument = new StudioComponentDocument(studioServices.graphicsDocument);
  studioServices.componentEditor = new StudioComponentEditor(studioStores, studioServices, api, dom, studioServices.componentDocument);
  studio.componentEdited = studioServices.componentEditor.componentEdited;

  studioServices.uiTreeLinks = new StudioUiTreeLinks(studioServices.utilities);
  studioServices.uiDocumentParts = new StudioUiDocumentParts(studioStores, studioServices, api, studioServices.uiTreeLinks);

  studioServices.menuTree = new StudioMenuTree(studioStores, studioServices);
  studioServices.controlTree = new StudioControlTree(studioStores, studioServices);
  studioServices.designOutline = new StudioDesignOutline(studioStores, studioServices, dom);
  studioServices.outlineReordering = new StudioDesignOutlineReordering(studioStores, studioServices, dom);
  studioServices.designNodeActions = new StudioDesignNodeActions(studioStores, studioServices, dom);
  studioServices.designController = new StudioDesignController(studioStores, studioServices, dom);
  studioServices.outlineContextMenu = new StudioOutlineContextMenu(studioStores, studioServices, dom, studio, studioServices.designController);
  studio.outlineContext = studioServices.outlineContextMenu.outlineContext;
  studio.outlineFilter = studioServices.designController.outlineFilter;
  studio.deleteOutline = studioServices.outlineContextMenu.deleteOutline;
  studio.beginOutlineAdd = studioServices.outlineContextMenu.beginOutlineAdd;
  studio.addOutlineInside = studioServices.outlineContextMenu.addOutlineInside;
  studio.addOutlineAfter = studioServices.outlineContextMenu.addOutlineAfter;
  studio.moveOutline = studioServices.outlineContextMenu.moveOutline;
  studio.moveOutlineUp = studioServices.outlineContextMenu.moveOutlineUp;
  studio.moveOutlineDown = studioServices.outlineContextMenu.moveOutlineDown;
  studio.openOutline = studioServices.outlineContextMenu.openOutline;
  studio.outlineReorder = studioServices.outlineReordering.reorder;
  studio.outlineChanged = studioServices.designController.outlineChanged;
  studio.addControl = studioServices.designNodeActions.addControl;
  studio.toggleAddList = function() {
    studioStores.designer.outlineAddPlace = "";
    studioStores.designer.outlineAddPath = null;
    studioServices.designController.toggleAddList();
  };
  studio.addKind = studioServices.designController.addKind;
  studio.moveUp = function() { studioServices.designNodeActions.moveControl(-1); };
  studio.moveDown = function() { studioServices.designNodeActions.moveControl(1); };
  studio.deleteControl = studioServices.designNodeActions.deleteControl;

  studioServices.propertyFormHelpers = new StudioPropertyFormHelpers(studioStores, studioServices, api, dom);
  studioServices.menuProperties = new StudioMenuProperties(studioStores, studioServices, dom);
  studioServices.propertyValueReader = new StudioPropertyValueReader(studioStores, studioServices, dom);
  studioServices.propertySchema = new StudioControlPropertySchema();
  studioServices.propertyWriters = new StudioPropertyWriters(studioServices.utilities);
  studioServices.propertyCommitter = new StudioPropertyCommitter(studioStores, studioServices, dom, studioServices.propertyWriters);
  studioServices.propertyPanel = new StudioPropertyPanel(
    studioStores, studioServices, dom, studioServices.propertyFormHelpers, studioServices.propertySchema, studioServices.propertyCommitter
  );
  studio.propsEdited = studioServices.propertyPanel.propsEdited;
  studio.colorEdited = studioServices.propertyPanel.propsEdited;
  studio.pickSwatch = studioServices.propertyFormHelpers.pickSwatch;

  studioServices.assetEditor = new StudioAssetEditor(studioStores, studioServices, api, dom);
  studio.removeAsset = studioServices.assetEditor.removeAsset;
  studio.toggleResource = studioServices.assetEditor.toggleResource;
  studio.setIcon = studioServices.assetEditor.setIcon;
  studio.setSplash = studioServices.assetEditor.setSplash;
  studioServices.uiPreviewModel = new StudioUiPreviewModel(studioStores, studioServices, api);
  studioServices.menuPreview = new StudioMenuPreviewController(studioStores, studioServices, api);

  studioServices.consoleController = new StudioConsoleController(studioStores, studioServices, dom);
  studio.bottomTabChanged = studioServices.consoleController.bottomTabChanged;
  studio.showConsoleTab = studioServices.consoleController.showConsoleTab;
  studio.showSearchTab = studioServices.consoleController.showSearchTab;
  studio.toggleConsole = studioServices.consoleController.toggleConsole;

  studioServices.textSearch = new StudioTextSearchEngine(function() {
    return studioStores.shell.searchLimit;
  });
  studioServices.uiSearchParser = new StudioUiSearchParser();
  studioServices.uiSearchLocation = new StudioUiSearchLocation(studioStores, studioServices, studioServices.uiSearchParser);
  studioServices.searchNavigation = new StudioSearchNavigation(studioStores, studioServices, api, dom, studioServices.uiSearchLocation);
  studioServices.searchController = new StudioSearchController(
    studioStores, studioServices, api, dom, studio, studioServices.textSearch, studioServices.searchNavigation
  );
  studio.showFind = studioServices.searchController.showFind;
  studio.cancelFind = studioServices.searchController.cancelFind;
  studio.searchHit = studioServices.searchController.searchHit;
  studio.confirmFind = studioServices.searchController.confirmFind;

  studioServices.buildController = new StudioBuildController(studioStores, studioServices, api, dom);
  studio.previewUi = studioServices.buildController.previewUi;
  studio.buildProject = studioServices.buildController.buildProject;
  studio.runProject = studioServices.buildController.runProject;
  studio.stopProject = studioServices.buildController.stopProject;

  if (api.onKey) {
    api.onKey(function(event) {
      return studioServices.viController.viKey(event);
    });
    api.onKey(function(event) {
      if (!event) return false;
      if (event.key === "alt+ArrowLeft" || event.key === "MouseBack") {
        studio.back();
        return true;
      }
      if (event.key === "alt+ArrowRight" || event.key === "MouseForward") {
        studio.forward();
        return true;
      }
      if (event.key === "ctrl+s") {
        studio.save();
        return true;
      }
      if (event.key === "ctrl+z") {
        studio.undo();
        return true;
      }
      if (event.key === "ctrl+y") {
        studio.redo();
        return true;
      }
      if (event.key === "ctrl+shift+b") {
        studio.buildProject();
        return true;
      }
      if (event.key === "ctrl+r") {
        studio.runProject();
        return true;
      }
      if (event.key === "ctrl+shift+f") {
        studio.showFind();
        return true;
      }
      if (event.key === "Delete" && dom.focused() === "outline") {
        studio.deleteControl();
        return true;
      }
      return false;
    });
  }

  studio.start();
}

api.onReady(studioBootstrap);
