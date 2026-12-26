function StudioSearchController(stores, services, api, dom, actions, textSearch, navigation) {
  var controls = dom;
  var self = this;

  this.showFind = function() {
    var selected;
    if (stores.shell.busy) return;
    selected = navigation.codeSelection();
    stores.shell.quiet++;
    if (selected) controls.setValue("find-text", selected);
    stores.shell.quiet--;
    controls.setVisible("find-in-files", true);
  };

  this.cancelFind = function() {
    controls.setVisible("find-in-files", false);
  };

  this.showSearchList = function(labels) {
    var rows = labels && labels.length ? labels : ["(no matches)"];
    stores.shell.quiet++;
    controls.setOptions("search-results", rows, 0);
    stores.shell.quiet--;
  };

  this.searchHit = function() {
    var index;
    var hit;
    if (stores.shell.quiet || stores.shell.busy) return;
    index = controls.getSelectedIndex("search-results");
    if (index < 0 || !stores.shell.searchHits || index >= stores.shell.searchHits.length) return;
    hit = stores.shell.searchHits[index];
    navigation.openSearchHit(hit);
  };

  this.finishSearch = function(serial, hits, more) {
    var labels = [];
    var i;
    var text;
    if (serial !== stores.shell.searchSerial) return;
    stores.shell.searchHits = hits;
    for (i = 0; i < hits.length; i++) labels.push(hits[i].label);
    self.showSearchList(labels);
    actions.showSearchTab();
    if (!hits.length) text = "No matches.";
    else if (hits.length === 1) text = more ? "1 match. There are more." : "1 match.";
    else text = hits.length + " matches" + (more ? ". There are more." : ".");
    controls.setStatus(text);
  };

  this.runSearch = function(serial, project, pattern, wholeWord) {
    var files = stores.workspace.filePaths ? stores.workspace.filePaths.slice() : [];
    function scan(list) {
      var hits = [];
      var index = 0;
      function step() {
        var path;
        var text;
        if (serial !== stores.shell.searchSerial || stores.workspace.project !== project) return;
        while (index < list.length && hits.length < stores.shell.searchLimit) {
          path = list[index];
          index++;
          if (!path || !services.projectPaths.isProjectText(path)) continue;
          if (path === stores.editor.scriptPath) {
            text = navigation.editorText();
            if (textSearch.collectHits(path, text, pattern, wholeWord, hits)) {
              self.finishSearch(serial, hits, true);
              return;
            }
            continue;
          }
          api.workspace.read(project, path).then(function(body) {
            var capped;
            if (serial !== stores.shell.searchSerial || stores.workspace.project !== project) return;
            capped = textSearch.collectHits(path, body == null ? "" : String(body), pattern, wholeWord, hits);
            if (capped) self.finishSearch(serial, hits, true);
            else step();
          }, function() {
            if (serial !== stores.shell.searchSerial) return;
            step();
          });
          return;
        }
        self.finishSearch(serial, hits, false);
      }
      step();
    }
    if (files.length) {
      scan(files);
      return;
    }
    files = [];
    services.projectFileTree.collectFiles("", 0, [], files, function() {
      if (serial !== stores.shell.searchSerial || stores.workspace.project !== project) return;
      scan(files);
    });
  };

  this.confirmFind = function() {
    var query;
    var caseSensitive;
    var wholeWord;
    var regex;
    var pattern;
    if (stores.shell.quiet) return;
    query = services.utilities.trim(controls.getValue("find-text"));
    caseSensitive = !!controls.getChecked("find-case");
    wholeWord = !!controls.getChecked("find-word");
    regex = !!controls.getChecked("find-regex");
    if (!query) {
      services.uiShell.message("Enter text to find.");
      return;
    }
    pattern = textSearch.pattern(query, caseSensitive, regex);
    if (!pattern) {
      services.uiShell.message("That regular expression is not valid.");
      return;
    }
    if (!services.uiShell.needProject()) return;
    controls.setVisible("find-in-files", false);
    stores.shell.searchSerial++;
    stores.shell.searchHits = [];
    self.showSearchList(["Searching..."]);
    actions.showSearchTab();
    controls.setStatus("Searching...");
    self.runSearch(stores.shell.searchSerial, stores.workspace.project, pattern, wholeWord);
  };
}
