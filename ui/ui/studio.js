api.onReady(function() {
  if (api.onKey) {
    api.onKey(function(event) {
      if (!event) return false;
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
      if (event.key === "ctrl+b") {
        studio.buildProject();
        return true;
      }
      if (event.key === "ctrl+r") {
        studio.runProject();
        return true;
      }
      return false;
    });
  }
  studio.start();
});
