# Files

[path.lyr](path.lyr) is the module `env.std.fs.path`. It works on the text of
a path and never asks the system. So `a/../b` becomes `b` even where `a` is
a symbolic link to another place.

| Function | Answer |
| --- | --- |
| `clean path` | The shortest path to the same file: `a//b/./../c/` becomes `a/c`, and the empty path becomes `.` |
| `below parts` | The parts of a list below each other, as one clean path |
| `resolved base path` | A path as a file in `base` reads it. A path from the root stays. |
| `name path`, `directory path` | The last name and what stands before it, as `basename` and `dirname` do |
| `extension path`, `stem path` | `.gz` and `a.tar` for `a.tar.gz`. A dot at the start of a name does not count. |
| `origin_of path` | `root` or `here`, for where the path starts |
