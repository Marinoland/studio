function StudioHistoryPersistence(getProject, reportProblem, api, fileTextsFrom) {
  var workspaceApi = api;
  var queue = [];
  var running = false;
  var waiters = [];
  var failed = false;

  function textMap(list) {
    var map = {};
    var i;
    for (i = 0; i < list.length; i++) map[list[i].path] = list[i].text;
    return map;
  }

  this.textMap = textMap;

  function finishWaiters() {
    var pending = waiters;
    var hadFailure = failed;
    var i;
    waiters = [];
    failed = false;
    for (i = 0; i < pending.length; i++) pending[i](hadFailure);
  }

  function pump() {
    var job;
    if (running) return;
    job = queue.shift();
    if (!job) {
      finishWaiters();
      return;
    }
    running = true;
    function done(error) {
      running = false;
      if (error) {
        failed = true;
        reportProblem(error);
      }
      pump();
    }
    if (!workspaceApi.workspace) {
      done();
      return;
    }
    if (job.remove) {
      workspaceApi.workspace.remove(job.project, job.path).then(function() { done(); }, done);
      return;
    }
    if (job.bytes) {
      workspaceApi.workspace.writeBytes(job.project, job.path, job.bytes).then(function() { done(); }, done);
      return;
    }
    workspaceApi.workspace.write(job.project, job.path, job.text).then(function() { done(); }, done);
  }

  this.enqueueWrites = function(jobs) {
    var i;
    var j;
    var job;
    var queued;
    var replaced;
    var project;
    if (!jobs) return;
    project = getProject();
    if (!project) return;
    for (i = 0; i < jobs.length; i++) {
      if (!jobs[i] || !jobs[i].path) continue;
      job = {
        project: project,
        path: jobs[i].path,
        text: jobs[i].text,
        bytes: jobs[i].bytes,
        remove: jobs[i].remove
      };
      replaced = false;
      if (!job.bytes && !job.remove) {
        for (j = 0; j < queue.length; j++) {
          queued = queue[j];
          if (queued.project === job.project && queued.path === job.path && !queued.bytes && !queued.remove) {
            queue[j] = job;
            replaced = true;
            break;
          }
        }
      }
      if (!replaced) queue.push(job);
    }
    pump();
  };

  this.filesBetween = function(before, after, extra) {
    var beforeMap = textMap(fileTextsFrom(before));
    var afterMap = textMap(fileTextsFrom(after));
    var jobs = [];
    var undoFiles = [];
    var forwardFiles;
    var names = {};
    var path;
    for (path in beforeMap) {
      if (Object.prototype.hasOwnProperty.call(beforeMap, path)) names[path] = true;
    }
    for (path in afterMap) {
      if (Object.prototype.hasOwnProperty.call(afterMap, path)) names[path] = true;
    }
    for (path in names) {
      if (!Object.prototype.hasOwnProperty.call(names, path)) continue;
      if (beforeMap[path] === afterMap[path]) continue;
      if (Object.prototype.hasOwnProperty.call(beforeMap, path)) undoFiles.push({ path: path, text: beforeMap[path] });
      else undoFiles.push({ path: path, remove: true });
      if (Object.prototype.hasOwnProperty.call(afterMap, path)) jobs.push({ path: path, text: afterMap[path] });
      else jobs.push({ path: path, remove: true });
    }
    forwardFiles = jobs.slice();
    if (extra && extra.restoreBytes && extra.restoreBytes.path) {
      undoFiles.push({ path: extra.restoreBytes.path, bytes: extra.restoreBytes.data });
      forwardFiles.push({ path: extra.restoreBytes.path, remove: true });
    }
    return { undoFiles: undoFiles, forwardFiles: forwardFiles, jobs: jobs };
  };

  this.whenWritesDone = function(done) {
    if (!running && !queue.length) {
      done(false);
      return;
    }
    waiters.push(done);
  };

  this.dropQueued = function(shouldDrop) {
    var kept = [];
    var i;
    for (i = 0; i < queue.length; i++) {
      if (!shouldDrop(queue[i])) kept.push(queue[i]);
    }
    queue = kept;
  };
}
