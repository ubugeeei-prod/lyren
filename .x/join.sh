#!/usr/bin/env bash
# Join the source files of one unit in the given order, as lyr build does.
#
#     bash .x/join.sh [--raw] [--tools DIR] FILE... [-- FILE...]
#     bash .x/join.sh [--tools DIR] --files FILE... [-- FILE...]
#
# With --files it prints a line for each file of the unit instead, in their order: the
# path, the name of the module and that of its package. With --raw it skips lowering
# full-dialect modules (used when hashing unit inputs before writer tools exist).
# With --tools DIR it takes lsp_parse, next_groups, lsp_check, lsp_settle and
# next_module from DIR to lower full-dialect modules to S0.
#
# Every file is a module, so a header that names the module closes each file.
# The files behind -- form the last module together, which stays open. Run this
# from the root of the repository.
#
# An older unit has no -- and its last file imports nothing. It gets no headers
# and all its names are in one scope. A file of it can already import names, as
# in let env.path.(name), and that import goes.
#
# The path of a module follows from the member of .config.lyr that holds the
# file, or else from the path of the file below the root. A .x directory is a
# package of its own, called x. NAME.VARIANT.lyr is the module NAME, and a unit
# holds one file for each module. A package can also name directories whose own
# directories are variants. Then the unit takes all files from the variant of the
# one that is listed. See lyren/build/packages.md#modules for the rules.
#
# FILE may also be a list, a file whose name ends in .files. Each of its lines
# names a source or another list from the root of the repository, or starts with
# // and is a comment. The sources of the list stand in its place, in its order.
#
# A unit names the files of one tool, or only its last one. The modules that
# a file imports from its package, another member or std, and those that these
# import, come right before it without being listed. That is the order of
# lyr build, so both make the same image.
#
# A line that holds only a comment comes out empty. C0 reads a limited number of
# bytes, and every line keeps its number. The lines of a multiline string stay.
set -euo pipefail
[ -f .config.lyr ] || { echo ".x/join.sh: no .config.lyr here" >&2; exit 1; }

# Build the five full-dialect module writer filters once into .work/next-tools when
# neither --tools, LYREN_NEXT_TOOLS, LYREN_TOOLS nor .work/boot-path provides them
# (for example in native replay jobs that start from .x/first_stage.sh without ./x boot).
build_next_tools() {
    local dest=.work/next-tools lock=.work/next-tools.lock tmp c=lyren/bootstrap/c0/core
    mkdir -p .work
    while ! mkdir "$lock" 2>/dev/null; do
        [ -x "$dest/next_module" ] && return 0
        sleep 0.1
    done
    trap 'rmdir "$lock" 2>/dev/null || true' RETURN
    if [ -x "$dest/next_module" ]; then
        return 0
    fi
    if [ ! -x ./c0 ] || [ ! -x ./filter ]; then
        echo ".x/join.sh: no next_module tools and no ./c0 + ./filter to build them" >&2
        return 1
    fi
    tmp=$(mktemp -d "$PWD/.work/next-tools.XXXXXX")
    bash .x/join.sh --raw "$c/layout_wide.lyr" \
        "$c"/{lexer,modules,image,signatures,expressions,variants,emit,clauses,b0_entry}.lyr \
        | ./c0 | ./filter > "$tmp/c0_wide"
    chmod 700 "$tmp/c0_wide"
    local spec name files pids=""
    for spec in \
        "lsp_parse:lyren/elaborate/parse.files" \
        "next_groups:lyren/elaborate/groups.files" \
        "lsp_check:lyren/elaborate/check.files" \
        "lsp_settle:lyren/elaborate/settle.files" \
        "next_module:lyren/modules/module.files"
    do
        name=${spec%%:*}
        files=${spec#*:}
        (
            bash .x/join.sh --raw "$files" | "$tmp/c0_wide" | ./filter > "$tmp/$name"
            chmod 700 "$tmp/$name"
        ) &
        pids="$pids $!"
    done
    local pid status=0
    for pid in $pids; do
        wait "$pid" || status=$?
    done
    if [ "$status" -ne 0 ]; then
        rm -rf "$tmp"
        return "$status"
    fi
    rm -rf "$dest"
    mv "$tmp" "$dest"
}

find_next_tools() {
    local given=$1 driver dir
    if [ -n "$given" ] && [ ! -x "$given/next_module" ] && [ -x "$given/fast/next_module" ]; then
        given="$given/fast"
    fi
    if [ -n "$given" ] && [ -x "$given/next_module" ]; then
        printf '%s\n' "$given"
        return 0
    fi
    if [ -n "${LYREN_NEXT_TOOLS:-}" ] && [ -x "$LYREN_NEXT_TOOLS/next_module" ]; then
        printf '%s\n' "$LYREN_NEXT_TOOLS"
        return 0
    fi
    if [ -n "${LYREN_TOOLS:-}" ] && [ -x "$LYREN_TOOLS/next_module" ]; then
        printf '%s\n' "$LYREN_TOOLS"
        return 0
    fi
    if [ -f .work/boot-path ]; then
        driver=$(cat .work/boot-path 2>/dev/null || true)
        dir=${driver%/lyr}/workspace-tools
        if [ -n "$driver" ] && [ -x "$dir/next_module" ]; then
            printf '%s\n' "$dir"
            return 0
        fi
    fi
    build_next_tools >&2
    printf '%s\n' ".work/next-tools"
}

lower_full_file() {
    local tools_arg=$1 file=$2 tools groups settled dep mod
    shift 2
    tools=$(find_next_tools "$tools_arg")
    lower_work=$(mktemp -d "${TMPDIR:-/tmp}/lyren-join.XXXXXX")
    trap 'rm -rf "${lower_work:-}"' EXIT
    : > "$lower_work/unit.lyr"
    while [ $# -ge 2 ]; do
        dep=$1
        mod=$2
        shift 2
        cat "$dep" >> "$lower_work/unit.lyr"
        printf '\nlet env.module := env.%s\n\n' "$mod" >> "$lower_work/unit.lyr"
    done
    cat "$file" >> "$lower_work/unit.lyr"
    printf I | cat - "$lower_work/unit.lyr" | "$tools/lsp_parse" > "$lower_work/tree"
    groups=$(printf W | cat - "$lower_work/tree" | "$tools/next_groups")
    if [[ $groups != accepted* ]]; then
        echo ".x/join.sh: next_groups refused $file: $groups" >&2
        exit 1
    fi
    printf M | cat - "$lower_work/tree" | "$tools/lsp_check" > "$lower_work/marked"
    settled=$(printf W | cat - "$lower_work/marked" "$lower_work/tree" | "$tools/lsp_settle")
    if [[ $settled != accepted* ]]; then
        echo ".x/join.sh: lsp_settle refused $file: $settled" >&2
        exit 1
    fi
    cat "$lower_work/marked" "$lower_work/tree" | "$tools/next_module"
}

if [ "${1:-}" = "--lower-file" ] || [ "${1:-}" = "--lower-full" ]; then
    shift
    lower_full_file "$@"
    exit 0
fi

listing=0
raw=${LYREN_JOIN_RAW:-0}
tools_dir=""
while [ $# -gt 0 ]; do
    case "$1" in
        --files) listing=1; shift ;;
        --raw)   raw=1; shift ;;
        --tools) tools_dir=$2; shift 2 ;;
        *)       break ;;
    esac
done

awk -v listing="$listing" -v raw_mode="$raw" -v tools_dir="$tools_dir" '
# The text between the quotes behind the label in a row.
function field(row, label) {
    if (!match(row, label " := \"[^\"]*\"")) return ""
    return substr(row, RSTART + length(label) + 5, RLENGTH - length(label) - 6)
}

# Read the directories with variants of the package in dir, which stand on one line
# of its configuration.
function declare(dir, row, path) {
    if (dir == "" || dir in declared) return
    declared[dir] = 1
    path = dir "/.config.lyr"
    while ((getline row < path) > 0) {
        if (!match(row, /variants +:= \[[^]]*/)) continue
        row = substr(row, RSTART, RLENGTH)
        while (match(row, /"[^"]*"/)) {
            group[dir "/" substr(row, RSTART + 1, RLENGTH - 2) "/"] = dir
            row = substr(row, RSTART + RLENGTH)
        }
    }
    close(path)
}

# Return the path of the module. Leave that of its package in package, and the
# development directory around the file, or nothing, in scope. The directory with
# variants that holds the file is left in all, and the one of its variant in one.
function locate(path, dir, best, last) {
    scope = match(path, /^(.*\/)?[.]x\//) ? substr(path, 1, RLENGTH) : ""
    if (scope != "") path = "x/" substr(path, RLENGTH + 1)
    else for (dir in member)
        if (index(path, dir "/") == 1) {
            declare(dir)
            if (length(dir) > length(best)) best = dir
        }
    all = one = ""
    for (dir in group)
        if (index(path, dir) == 1 && match(substr(path, length(dir) + 1), "/")) {
            all = dir
            one = substr(path, 1, length(dir) + RSTART)
        }
    if (one != "") path = all substr(path, length(one) + 1)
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

function exists(path, row) {
    if ((getline row < path) < 0) return 0
    close(path)
    return 1
}

# Whether the first declaration of a file is an import.
function starts_import(path, row) {
    while ((getline row < path) > 0)
        if (row ~ /^let / && row !~ /^let env[.]memory :=/) break
    close(path)
    return row ~ /^let ([{][^}]*[}] )?env[.]/
}

# Return the file of the module that this row of a file imports, or nothing.
# Its path starts with the name of a member, which alone means the root file of
# that package. Outside of the members, the package is a directory of the root,
# and x is the development directory around the file, if there is one.
function imported(row, around, dir, path, last, place, own) {
    if (row !~ /^let ([{][^}]*[}] )?env[.]/) return ""
    sub(/^let ([{][^}]*[}] )?env[.]/, "", row)
    sub(/[.]?[^a-z0-9_.].*$/, "", row)
    last = row
    sub(/.*[.]/, "", last)
    path = row
    for (dir in member)
        if (index(row ".", member[dir] ".") == 1) {
            path = dir substr(row, length(member[dir]) + 1)
            break
        }
    gsub(/[.]/, "/", path)
    if (around != "") sub(/^x\//, around, path)
    for (place in chosen)
        if (index(path, place) == 1) {
            own = chosen[place] substr(path, length(place) + 1)
            if (exists(own ".lyr")) return own ".lyr"
            if (exists(own "/" last ".lyr")) return own "/" last ".lyr"
        }
    if (row != member[dir] && exists(path ".lyr")) return path ".lyr"
    path = path "/" last ".lyr"
    return exists(path) ? path : ""
}

# A listed file says from which variant the unit takes the files of a directory.
function choose(path) {
    locate(path)
    if (one == "") return
    if (all in chosen && chosen[all] != one) {
        print ".x/join.sh: " leader[all] " and " path " are of two variants" \
            > "/dev/stderr"
        failed = 1
        exit 1
    }
    chosen[all] = one
    leader[all] = path
}

# Collect the modules that a file imports, each behind its own imports. A
# listed variant stands for its module.
function follow(path, row, file, own, around) {
    locate(path)
    own = package
    around = scope
    while ((getline row < path) > 0) {
        if (row !~ /^let /) continue
        if (row !~ /^let ([{][^}]*[}] )?env[.]/) break
        sub(/env[.]package/, "env." own, row)
        file = imported(row, around)
        if (file == "" || locate(file) in known) continue
        known[locate(file)] = 1
        follow(file)
        unit[++units] = file
    }
    close(path)
}

# Put a file into the arguments, or the files that a list names in place of the
# list. Say which list names a file that is not there.
function expand(path, list, row, state) {
    if (list != "" && path != "--" && !exists(path)) {
        print ".x/join.sh: " list " names " path ", which cannot be read" \
            > "/dev/stderr"
        failed = 1
        exit 1
    }
    if (path !~ /[.]files$/) {
        given[++givens] = path
        return
    }
    while ((state = (getline row < path)) > 0)
        if (row != "" && row !~ /^\/\//) expand(row, path)
    close(path)
    if (state < 0) {
        print ".x/join.sh: cannot read " path > "/dev/stderr"
        failed = 1
        exit 1
    }
}

# Follow the multiline strings of a file through a row. Behind it, depth of them
# are open, and width has the number of quotes that ends each. A string opens in
# another one only in a hole, and a raw string has no holes.
function follow_strings(row, count, hole) {
    gsub(/^[ \t]+|\r$/, "", row)
    if (depth && match(row, /^"""+/) && RLENGTH == width[depth] &&
        substr(row, RLENGTH + 1) ~ /^([]),;} \t]|$)/) {
        row = substr(row, RLENGTH + 1)
        depth--
        hole = row !~ /[}]/
    }
    if (!match(row, /"""+$/)) return
    count = RLENGTH
    row = substr(row, 1, RSTART - 1)
    if (depth) {
        if (row ~ /(^|[^\\])[$][{][^}]*$/) hole = !raw[depth]
        if (!hole) return
    } else {
        gsub(/"([^"\\]|\\.)*("|$)/, "", row)
        if (row ~ /\/\//) return
    }
    width[++depth] = count
    raw[depth] = row ~ /(^|[^A-Za-z0-9_])raw[ \t]*$/
}

# Single-quote a string for POSIX sh.
function sq(s) {
    gsub(/\x27/, "\x27\\\x27\x27", s)
    return "\x27" s "\x27"
}

# Directory part of a path, or "." for a bare filename.
function dir_of(path, d) {
    d = path
    if (sub(/\/[^\/]*$/, "", d)) return d
    return "."
}

# Dialect declared in dir/.config.lyr or an ancestor, matching lyren/build/dialect.lyr.
function dir_dialect(dir, cfg, row, found) {
    if (dir in dialect_cache) return dialect_cache[dir]
    cfg = (dir == "." ? ".config.lyr" : dir "/.config.lyr")
    found = ""
    if (exists(cfg)) {
        while ((getline row < cfg) > 0) {
            if (row ~ /^[ \t]*\/\//) continue
            if (row ~ /dialect[ \t]*:=[ \t]*full([^a-zA-Z0-9_]|$)/) { found = "full"; break }
            if (row ~ /dialect[ \t]*:=[ \t]*s0([^a-zA-Z0-9_]|$)/) { found = "s0"; break }
        }
        close(cfg)
    }
    if (found == "") found = (dir == "." ? "s0" : dir_dialect(dir_of(dir)))
    dialect_cache[dir] = found
    return found
}

function is_full(path) {
    if (path ~ /(^|\/)[.]config[.]lyr$/) return 0
    return dir_dialect(dir_of(path)) == "full"
}

# The configuration of the workspace names the members. The first file that
# stays open is the one behind --. No module can come between the open files.
BEGIN {
    for (i = 1; i < ARGC; i++) expand(ARGV[i])
    for (i = 1; i <= givens; i++) ARGV[i] = given[i]
    ARGC = givens + 1
    while ((getline row < ".config.lyr") > 0) {
        dir = field(row, "path")
        owner = field(row, "name")
        if (row ~ /^ *member / && dir != "") member[dir] = owner == "std" ? owner : "deps." owner
    }
    for (i = 1; i < ARGC; i++) choose(ARGV[i])
    for (i = 1; i < ARGC; i++) known[locate(ARGV[i])] = 1
    modular = starts_import(ARGV[ARGC - 1])
    for (i = 1; i < ARGC; i++) {
        if (ARGV[i] == "--") {
            for (j = i + 1; j < ARGC; j++) follow(ARGV[j])
            open = units + 1
            modular = 1
        } else {
            if (!open) follow(ARGV[i])
            unit[++units] = ARGV[i]
        }
    }
    if (listing) {
        for (i = 1; i <= units; i++) print unit[i], locate(unit[i]), package
        exit
    }
    for (i = 1; i <= units; i++) ARGV[i] = unit[i]
    ARGC = units + 1
}

FNR == 1 {
    first[++files] = NR
    name[files] = FILENAME
    module[files] = locate(FILENAME)
    top = 1
    depth = 0
}

# The number of this line stays free, so END prints an empty one.
!depth && /^[ \t]*\/\// { next }

# The header that asks for memory opens the unit.
/^let env[.]memory :=/ {
    header = $0
    $0 = ""
}

# Imports stand before the first declaration.
top && /^let / {
    if ($0 !~ /^let ([{][^}]*[}] )?env[.]/) top = 0
    else if (modular) sub(/env[.]package/, "env." package)
    else if ($0 ~ /[.][(]/) listed = 1
    else {
        print ".x/join.sh: " FILENAME " imports a module in an older unit" \
            > "/dev/stderr"
        failed = 1
        exit 1
    }
}

# The list of an import can take more than one line.
listed {
    if ($0 ~ /[)]/) listed = 0
    $0 = ""
}

depth || /"""/ { follow_strings($0) }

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
    if (failed) exit 1
    if (listing) exit
    if (header != "") print header
    if (!open) open = files + 1
    if (modular) check_paths()
    first[files + 1] = NR + 1
    for (i = 1; i <= files; i++) {
        if (!raw_mode && is_full(name[i])) {
            cmd = "bash .x/join.sh --lower-file " sq(tools_dir) " " sq(name[i])
            while ((rc = (cmd | getline row)) > 0) {
                if (row ~ /^[ \t]*\/\//) print ""
                else print row
            }
            if (rc < 0 || close(cmd) != 0) exit 1
        } else {
            for (j = first[i]; j < first[i + 1]; j++) print line[j]
        }
        if (modular && i < open) printf "\nlet env.module := env.%s\n\n", module[i]
    }
}
' "$@"
