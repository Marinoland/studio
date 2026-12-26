function StudioProjectFileTree(stores, services, api, dom) {
  var workspace = api;
  var controls = dom;
  var self = this;

  this.collectFiles = function(dir, depth, nodes, files, done) {
    if (!stores.workspace.project || depth > 8) {
      done();
      return;
    }
    workspace.workspace.list(stores.workspace.project, dir).then(function(entries) {
      var index = 0;
      function next() {
        var item;
        var rel;
        var node;
        if (!entries || index >= entries.length) {
          nodes.sort(self.compareTreeNodes);
          done();
          return;
        }
        item = entries[index];
        index++;
        if (!item || !item.name || item.name.charAt(0) === ".") {
          next();
          return;
        }
        if (!dir && item.directory && item.name === "build") {
          next();
          return;
        }
        rel = dir ? dir + "/" + item.name : item.name;
        node = { name: item.name, path: rel, directory: !!item.directory };
        if (item.directory) {
          node.children = [];
          nodes.push(node);
          self.collectFiles(rel, depth + 1, node.children, files, next);
        } else {
          nodes.push(node);
          files.push(rel);
          next();
        }
      }
      next();
    }, function() {
      done();
    });
  };

  this.compareTreeNodes = function(a, b) {
    if (a.directory !== b.directory) return a.directory ? -1 : 1;
    if (a.name < b.name) return -1;
    if (a.name > b.name) return 1;
    return 0;
  };

  this.treeIndent = function(depth) {
    var text = "";
    var i;
    for (i = 0; i < depth; i++) text += "  ";
    return text;
  };

  this.treeOpen = function(path, depth) {
    if (Object.prototype.hasOwnProperty.call(stores.workspace.fileOpen, path)) return !!stores.workspace.fileOpen[path];
    return depth === 0;
  };

  this.findTreeNode = function(path) {
    function walk(nodes) {
      var i;
      var found;
      if (!nodes) return null;
      for (i = 0; i < nodes.length; i++) {
        if (nodes[i].path === path) return nodes[i];
        if (nodes[i].directory) {
          found = walk(nodes[i].children);
          if (found) return found;
        }
      }
      return null;
    }
    return walk(stores.workspace.fileTree);
  };

  this.revealFile = function(path) {
    var parts;
    var acc;
    var i;
    if (!path || path.indexOf("/") < 0) return;
    parts = path.split("/");
    acc = "";
    for (i = 0; i < parts.length - 1; i++) {
      acc = acc ? acc + "/" + parts[i] : parts[i];
      stores.workspace.fileOpen[acc] = true;
    }
  };

  this.appendFileRows = function(nodes, depth, labels) {
    var i;
    var node;
    var open;
    if (!nodes) return;
    for (i = 0; i < nodes.length; i++) {
      node = nodes[i];
      if (node.directory) {
        open = this.treeOpen(node.path, depth);
        labels.push(this.treeIndent(depth) + (open ? "\u25be " : "\u25b8 ") + node.name);
        stores.workspace.fileRows.push({ path: node.path, directory: true, depth: depth });
        if (open) this.appendFileRows(node.children, depth + 1, labels);
      } else {
        labels.push(this.treeIndent(depth) + "  " + node.name);
        stores.workspace.fileRows.push({ path: node.path, directory: false, depth: depth });
      }
    }
  };

  this.showFileTree = function(keepPath) {
    var labels = [];
    var index = 0;
    var i;
    stores.workspace.fileRows = [];
    this.appendFileRows(stores.workspace.fileTree, 0, labels);
    for (i = 0; i < stores.workspace.fileRows.length; i++) {
      if (keepPath && stores.workspace.fileRows[i].path === keepPath) index = i;
    }
    services.uiShell.setChoices("files", labels, index);
  };

  this.refreshFiles = function(done) {
    var files = [];
    var tree = [];
    var keepFile = stores.workspace.shownPath || stores.editor.scriptPath;
    this.collectFiles("", 0, tree, files, function() {
      files.sort();
      stores.workspace.filePaths = files;
      stores.workspace.fileTree = tree;
      if (keepFile) self.revealFile(keepFile);
      self.showFileTree(keepFile);
      if (stores.editor.assetPath && services.utilities.indexOf(files, stores.editor.assetPath) >= 0) services.assetEditor.showAsset(stores.editor.assetPath);
      else if (stores.editor.assetPath) {
        stores.editor.assetPath = "";
        controls.setText("asset-info", "No asset");
        services.assetEditor.clearPreview();
        services.uiShell.showPage("design");
      }
      if (done) done();
    });
  };
}
