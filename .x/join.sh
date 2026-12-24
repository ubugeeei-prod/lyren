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
# file, or else from the path of the file below the root. NAME.VARIANT.lyr is
# the module NAME, and a unit holds one file for each module. See
# lyren/build/packages.md#modules for the rules.
#
# A list names the files of one tool. The modules of lyren/std that a file
# imports, and those that these import, come right before it without being
# listed. That is the order of lyren build, so both make the same image.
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
    sub(/([.][^.\/]*)?[.]lyr$/, "", path)
    gsub("/", ".", path)
    package = best == "" ? substr(path, 1, index(path, ".") - 1) : member[best]
    last = path
    sub(/.*\./, "", last)
    if (path ~ ("[.]" last "[.]" last "$")) sub(/[.][^.]*$/, "", path)
    return path
}

# Return the file of the module of std that this row imports, or nothing.
function library(row, path, probe) {
    if (row !~ /^let ([{][^}]*[}] )?env[.]std[.]/) return ""
    sub(/^let ([{][^}]*[}] )?env[.]std[.]/, "", row)
    sub(/[.]?[^a-z0-9_.].*$/, "", row)
    path = row
    gsub(/[.]/, "/", path)
    sub(/.*[.]/, "", row)
    if ((getline probe < ("lyren/std/" path ".lyr")) < 0) path = path "/" row
    else close("lyren/std/" path ".lyr")
    return "lyren/std/" path ".lyr"
}

# Collect the modules of std that a file imports, each behind its own imports.
function follow(path, row, file) {
    while ((getline row < path) > 0) {
        if (row !~ /^let /) continue
        if (row !~ /^let ([{][^}]*[}] )?env[.]/) break
        if (path ~ /^lyren\/std\//) sub(/env[.]package/, "env.std", row)
        file = library(row)
        if (file == "" || file in known) continue
        known[file] = 1
        follow(file)
        unit[++units] = file
    }
    close(path)
}

# The first file that stays open is the one behind --. No module can come
# between the open files.
BEGIN {
    for (i = 2; i < ARGC; i++) known[ARGV[i]] = 1
    for (i = 2; i < ARGC; i++) {
        if (ARGV[i] == "--") {
            for (j = i + 1; j < ARGC; j++) follow(ARGV[j])
            open = units + 1
            modular = 1
        } else {
            if (!open) follow(ARGV[i])
            unit[++units] = ARGV[i]
        }
    }
    for (i = 1; i <= units; i++) ARGV[i + 1] = unit[i]
    ARGC = units + 2
}

# The first file is the configuration of the workspace.
NR == FNR {
    dir = field("path")
    owner = field("name")
    if ($1 == "member" && dir != "") member[dir] = owner == "std" ? owner : "deps." owner
    next
}

FNR == 1 {
    first[++files] = NR
    name[files] = FILENAME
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

# A unit has one file for each module, so it holds one variant of a module.
function check_paths(i) {
    for (i = 1; i < open; i++) {
        if (module[i] in holder) {
            print ".x/join.sh: " holder[module[i]] " and " name[i] \
                " are one module" > "/dev/stderr"
            exit 1
        }
        holder[module[i]] = name[i]
    }
}

END {
    if (header != "") print header
    if (!open) open = files + 1
    if (modular) check_paths()
    first[files + 1] = NR + 1
    for (i = 1; i <= files; i++) {
        for (j = first[i]; j < first[i + 1]; j++) print line[j]
        if (modular && i < open) printf "\nlet env.module := env.%s\n\n", module[i]
    }
}
' .config.lyr "$@"
