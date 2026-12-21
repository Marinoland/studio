api.onReady(function() {
  if (api.onKey) {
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
      // Same path as the outline Delete button, and only while that list has focus.
      if (event.key === "Delete" && dom.focused() === "outline") {
        studio.deleteControl();
        return true;
      }
      return false;
    });
  }
  studio.start();
});
