# Studio

Marino Framework Studio edits Marino Framework projects. Open a project, change its windows, scripts, scenes, and files, and build or run it for Linux, Windows, Android, and Web.

Studio is itself a Marino application. The interface is JSON under `ui/`, and the editor behavior is JavaScript beside those files.

## Building

This repository describes the application. It does not contain a native toolkit. [Marino Framework](https://github.com/Marinoland/marino-framework) reads `studio.mfproj` and builds the Linux, Windows, Android, and Web applications from these files. Clone that repository and set `MARINO_FRAMEWORK_HOME` to it.

From the framework directory:

```sh
./bin/marino build "$HOME/code/marino_apps/studio" linux
./bin/marino run "$HOME/code/marino_apps/studio" linux
```

Use `windows`, `android`, or `web` in place of `linux`. On Windows, run `bin\marino.bat build` and `bin\marino.bat run` the same way. `studio.sh` and `studio.bat` in this repository launch Studio through the framework and can pass a project to open.
