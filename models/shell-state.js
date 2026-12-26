function StudioShellState() {
  this.page = "design";
  this.quiet = 0;
  this.busy = false;
  this.previewSerial = 0;
  this.uiSerial = 0;
  this.consoleText = "";
  this.consoleStreamed = false;
  this.consoleOpen = false;
  this.bottomTab = "console";
  this.searchHits = [];
  this.searchSerial = 0;
  this.searchLimit = 500;
}
