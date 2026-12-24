#!/usr/bin/env bash
# Join the source files of one unit in the given order, as lyren build does.
#
#     bash .x/join.sh FILE... [-- FILE...]
#
# Every file is a module, so a header that names the module closes each file.
# The files behind -- form the last module together, which stays open. A unit
# without -- in which no file starts with an import has no headers. Run this
# from the root of the repository.
#
# The path of a module follows from the member of .config.lyr that holds the
# file, or else from the path of the file below the root. See
# lyren/build/packages.md#modules for the rules.
set -euo pipefail

awk '
# The text between the quotes behind the label in this row.
function field(label) {
    if (!match($0, label " := \"[^\"]*\"")) return ""
    return substr($0, RSTART + length(label) + 5, RLENGTH - length(label) - 6)
}

# Return the path of the module. Leave that of its package in package.
function locate(path, dir, best, last) {
    for (dir in member)
        if (index(path, dir "/") == 1 && length(dir) > length(best)) best = dir
    if (best != "") path = member[best] substr(path, length(best) + 1)
    sub(/^\./, "", path)
    sub(/\.lyr$/, "", path)
    gsub("/", ".", path)
    package = best == "" ? substr(path, 1, index(path, ".") - 1) : member[best]
    last = path
    sub(/.*\./, "", last)
    if (path ~ ("[.]" last "[.]" last "$")) sub(/[.][^.]*$/, "", path)
    return path
}

# The first file that stays open is the one behind --.
BEGIN {
    for (i = 1; i < ARGC; i++)
        if (ARGV[i] == "--") {
            open = i - 1
            modular = 1
            ARGV[i] = ""
        }
}

# The first file is the configuration of the workspace.
NR == FNR {
    dir = field("path")
    name = field("name")
    if ($1 == "member" && dir != "") member[dir] = name == "std" ? name : "deps." name
    next
}

FNR == 1 {
    first[++files] = NR
    module[files] = locate(FILENAME)
    top = 1
}

# The header that asks for memory opens the unit.
/^let env[.]memory :=/ {
    header = $0
    $0 = ""
}

# Imports stand before the first declaration.
top && /^let / {
    if ($0 ~ /^let ([{][^}]*[}] )?env[.]/) {
        modular = 1
        sub(/env[.]package/, "env." package)
    } else top = 0
}

{ line[NR] = $0 }

END {
    if (header != "") print header
    if (!open) open = files + 1
    first[files + 1] = NR + 1
    for (i = 1; i <= files; i++) {
        for (j = first[i]; j < first[i + 1]; j++) print line[j]
        if (modular && i < open) printf "\nlet env.module := env.%s\n\n", module[i]
    }
}
' .config.lyr "$@"
