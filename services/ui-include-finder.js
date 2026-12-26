function StudioUiIncludeFinder(utilities) {
  var self = this;

  this.find = function(workspace, project, doc, path, depth, seen, done) {
    var includes;
    var index;
    if (doc && doc.ui && doc.ui.window) {
      done(doc, path);
      return;
    }
    includes = doc && doc.includes;
    if (!includes || !includes.length || depth > 8) {
      done(null, "");
      return;
    }
    index = 0;
    function next() {
      var include;
      var child;
      if (index >= includes.length) {
        done(null, "");
        return;
      }
      include = includes[index];
      index++;
      if (typeof include !== "string") {
        next();
        return;
      }
      child = utilities.joinPath(path, include);
      if (seen[child]) {
        next();
        return;
      }
      seen[child] = true;
      workspace.read(project, child).then(function(text) {
        var parsed;
        try {
          parsed = JSON.parse(text);
        } catch (error) {
          next();
          return;
        }
        self.find(workspace, project, parsed, child, depth + 1, seen, function(found, foundPath) {
          if (found) done(found, foundPath);
          else next();
        });
      }, function() {
        next();
      });
    }
    next();
  };
}
