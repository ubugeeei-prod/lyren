#!/usr/bin/env bash
# Join the source files of one unit in the given order, as lyr build does.
#
#     bash .x/join.sh [--raw] [--tools DIR] [--list TO] [--lowered DIR] FILE... [-- FILE...]
#     bash .x/join.sh [--tools DIR] --files FILE... [-- FILE...]
#
# With --files it prints a line for each file of the unit instead, in their order: the
# path, the name of the module and that of its package. With --raw it skips lowering
# full-dialect modules.
# With --tools DIR it takes lsp_parse, next_groups, lsp_check, lsp_settle and
# next_module from DIR to lower full-dialect modules to S0.
#
# --list TO records each source, each list and each script of a line --NAME in TO.
# For each full-dialect module a `full PATH` line replaces / with + in its path.
# If there are any such lines the last line is `full`. The text stays the same
# until a listed file or configuration changes, or a source comes or goes.
#
# Modules in lyren/bootstrap/pinned come from the S0 there, also with --raw.
#
# With --lowered DIR it keeps the S0 of each such module in DIR under that name, and takes
# it from there if it finds it. Without a directory of this name it does nothing else.
# So does the directory lowered in that of --tools, since a suite has no room to name it.
#
# Every file is a module, so a header that names the module closes each file.
# The files behind -- form the last module together, which stays open. Run this
# from the root of the repository. An older unit has no -- and its last file imports
# nothing. It gets no headers and all its names are in one scope. A file of it can
# already import names, as in let env.path.(name), and that import goes.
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
# // and is a comment. The sources of the list stand in its place, in its order. A line
# --used or --called hands the unit to .x/used.awk or .x/called.awk, see there, and
# --flat makes it an older unit, whatever its last file imports.
#
# A unit can name just its last file. As in lyr build, imports from the package,
# other members and std precede their first users. C0 supplies env.core and
# env.s0 names such as u32 and write without any source files.
#
# A line that holds only a comment comes out empty, as do imports of these names, since
# C0 reads a limited number of bytes. Every line keeps its number, also in a string.
set -euo pipefail
[ -f .config.lyr ] || { echo ".x/join.sh: no .config.lyr here" >&2; exit 1; }

# Build the five full-dialect module writer filters once into .work/next-tools when
# neither --tools, LYREN_NEXT_TOOLS, LYREN_TOOLS nor .work/boot-path provides them
# (for example in native replay jobs that start from .x/first_stage.sh without ./x boot).
build_next_tools() (
    local dest=.work/next-tools lock=.work/next-tools.lock tmp=""
    [ ! -x "$dest/next_module" ] || return 0
    mkdir -p .work || return 1
    while ! mkdir "$lock" 2>/dev/null; do
        [ -x "$dest/next_module" ] && return 0
        sleep 0.1
    done
    # Only the shell that acquired the lock releases it, including on early exit.
    trap '[ -z "$tmp" ] || rm -rf "$tmp"; rmdir "$lock" 2>/dev/null || true' EXIT
    [ ! -x "$dest/next_module" ] || return 0
    if [ ! -x ./c0 ] || [ ! -x ./filter ]; then
        echo ".x/join.sh: no next_module tools and no ./c0 + ./filter to build them" >&2
        return 1
    fi
    tmp=$(mktemp -d "$PWD/.work/next-tools.XXXXXX") || return 1
    source .x/first_stage.sh
    compiler wide "$c/b0_entry.lyr" | dense | ./c0 | ./filter > "$tmp/c0_wide" &&
        chmod 700 "$tmp/c0_wide" || return 1
    local spec name files pids="" pid status=0
    for spec in \
        "lsp_parse:lyren/elaborate/parse.files" \
        "next_groups:lyren/elaborate/groups.files" \
        "lsp_check:lyren/elaborate/check.files" \
        "lsp_settle:lyren/elaborate/settle.files" \
        "next_module:lyren/modules/module.files"; do
        name=${spec%%:*} files=${spec#*:}
        (
            bash .x/join.sh --raw "$files" | "$tmp/c0_wide" |
                ./filter > "$tmp/$name" || exit 1
            chmod 700 "$tmp/$name"
        ) &
        pids="$pids $!"
    done
    for pid in $pids; do wait "$pid" || status=$?; done
    [ "$status" -eq 0 ] || return "$status"
    rm -rf "$dest" && mv "$tmp" "$dest" || return 1
    tmp=""
)

find_next_tools() {
    local given=$1 driver dir
    if [ -n "$given" ] && [ ! -x "$given/next_module" ] && [ -x "$given/fast/next_module" ]; then
        given="$given/fast"
    fi
    driver=$(cat .work/boot-path 2>/dev/null || true)
    for dir in "$given" "${LYREN_NEXT_TOOLS:-}" "${LYREN_TOOLS:-}" \
        "${driver:+${driver%/lyr}/workspace-tools}"
    do
        if [ -n "$dir" ] && [ -x "$dir/next_module" ]; then
            printf '%s\n' "$dir"
            return 0
        fi
    done
    build_next_tools >&2 || return 1
    printf '%s\n' ".work/next-tools"
}

lower_full_file() {
    local file=$2 tools groups settled
    tools=$(find_next_tools "$1") || exit 1
    shift 2
    lower_work=$(mktemp -d "${TMPDIR:-/tmp}/lyren-join.XXXXXX")
    trap 'rm -rf "${lower_work:-}"' EXIT
    : > "$lower_work/unit.lyr"
    while [ $# -ge 2 ]; do
        cat "$1" >> "$lower_work/unit.lyr"
        printf '\nlet env.module := env.%s\n\n' "$2" >> "$lower_work/unit.lyr"
        shift 2
    done
    cat "$file" >> "$lower_work/unit.lyr"
    printf I | cat - "$lower_work/unit.lyr" | "$tools/lsp_parse" > "$lower_work/tree"
    groups=$(printf W | cat - "$lower_work/tree" | "$tools/next_groups")
    [[ $groups == accepted* ]] ||
        { echo ".x/join.sh: next_groups refused $file: $groups" >&2; exit 1; }
    printf M | cat - "$lower_work/tree" | "$tools/lsp_check" > "$lower_work/marked"
    # The next two end before the last byte, and a pipe from cat would fail.
    cat "$lower_work/tree" >> "$lower_work/marked"
    printf W | cat - "$lower_work/marked" > "$lower_work/request"
    settled=$("$tools/lsp_settle" < "$lower_work/request")
    [[ $settled == accepted* ]] ||
        { echo ".x/join.sh: lsp_settle refused $file: $settled" >&2; exit 1; }
    "$tools/next_module" < "$lower_work/marked"
}

# Lower the module with the name $3 into the directory $1, with the tools of $2. Several
# joins can do so at once.
lower_once() {
    local new
    [ ! -f "$1/$3" ] || return 0
    new=$(mktemp "$1/new.XXXXXXXX")
    (lower_full_file "$2" "${3//+//}" "${@:4}") > "$new" || { rm "$new"; return 1; }
    mv -f "$new" "$1/$3"
}

# The packer has only a cache key when it compares a previous build.
# Resolve that source as a unit so its imports reach the writer too.
if [ "${1:-}" = "--lower-once" ]; then
    [ ! -f "$2/$4" ] || exit 0
    exec bash .x/join.sh --lowered "$2" --tools "$3" "${4//+//}" > /dev/null
fi

case "${1:-}" in
    --store-module) lower_once "${@:2}"; exit 0 ;;
    --lower-file|--lower-full) lower_full_file "${@:2}"; exit 0 ;;
esac

listing=0 raw=0 tools_dir="" list_to="" lowered=""
while [ $# -gt 0 ]; do
    case "$1" in
        --files) listing=1; shift ;;
        --raw)   raw=1; shift ;;
        --tools) tools_dir=$2; shift 2 ;;
        --list)  list_to=$2; shift 2 ;;
        --lowered) [ ! -d "$2" ] || lowered=$2; shift 2 ;;
        *)       break ;;
    esac
done
if [ -z "$lowered" ] && [ -n "$tools_dir" ] && [ -d "$tools_dir/lowered" ]; then
    lowered=$tools_dir/lowered
fi

# Some awk versions lose the exit status of a pipe in close. Keep the joined
# text on the original stdout (4) and capture only a failure of a script (3).
exec 4>&1
failed=$(awk -v listing="$listing" -v raw_mode="$raw" -v tools_dir="$tools_dir" \
    -v list_to="$list_to" -v lowered="$lowered" '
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

# Remember the module, package and enclosing .x directory by source path.
# choose reads the variant group and directory from all and one right away.
function locate(original, path, dir, best, last, scope) {
    path = original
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
    scope_of[original] = scope
    if (best == "") owner_of[original] = substr(path, 1, index(path, ".") - 1)
    else owner_of[original] = member[best]
    if (match(path, /[.][^.]+$/)) {
        last = substr(path, RSTART)
        if (RSTART > RLENGTH && substr(path, RSTART - RLENGTH, RLENGTH) == last)
            path = substr(path, 1, RSTART - 1)
    }
    logical[original] = path
}

function exists(path, row) {
    if ((getline row < path) < 0) return 0
    close(path)
    return 1
}

# Read each import header while checking that the source exists.
# Keep resolution until every variant has been chosen.
function scan(path, row, state, n) {
    if (path in header_count) return 1
    while ((state = (getline row < path)) > 0) {
        if (row !~ /^let / || row ~ /^let env[.](memory :=|core[.]|s0[.])/) continue
        if (row !~ /^let ([{][^}]*[}] )?env[.]/) break
        header_row[path, ++n] = whole(path, row)
    }
    close(path)
    if (state < 0) return 0
    header_count[path] = n + 0
    return 1
}

# Return the file of the module that this row of a file imports, or nothing.
# Its path starts with the name of a member, which alone means the root file of
# that package. Outside of the members, the package is a directory of the root,
# and x is the development directory around the file, if there is one.
function imported(row, around) {
    if (!sub(/^let ([{][^}]*[}] )?env[.]/, "", row)) return ""
    sub(/[.]?[^a-z0-9_.].*$/, "", row)
    # All variants are chosen before the first lookup. Keep hits and misses
    # for this join alone. The same x import can name another local file.
    if (!((around, row) in resolved)) resolved[around, row] = search(row, around)
    return resolved[around, row]
}

function search(row, around, dir, path, last, place, own) {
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
    known[logical[path]] = 1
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

# Follow imports in dependency order. C0 supplies core and s0 without files.
function follow(path, row, rows, i, n, file, own, around, found, r) {
    own = owner_of[path]
    around = scope_of[path]
    if (!scan(path)) return
    for (r = 1; r <= header_count[path]; r++) {
        n = split(flat(header_row[path, r]), rows, "\n")
        for (i = 1; i <= n; i++) {
            row = rows[i]
            sub(/env[.]package/, "env." own, row)
            file = imported(row, around)
            if (file == "") continue
            if (!(file in logical)) locate(file)
            found = logical[file]
            imports[path, ++import_count[path]] = found
            if (found in known) continue
            known[found] = 1
            follow(file)
            unit[++units] = file
        }
    }
}

# An import with the lines that its list takes, without comments and blanks.
function whole(path, row, text, depth) {
    do {
        sub(/\/\/.*/, "", row)
        depth += gsub(/[(]/, "(", row) - gsub(/[)]/, ")", row)
        text = text row
    } while (depth > 0 && (getline row < path) > 0)
    sub(/^let ([{][^}]*[}] *)?/, "", text)
    gsub(/[ \t\r]/, "", text)
    return text
}

# A line for each module in the list of an import, as in env.std.(map, text.(ascii)), and
# in the lists in it. A plain name stands for a module only behind env, env.core, env.std
# and env.deps.
function flat(text, open, front, list, i, c, depth, part, rows, start) {
    open = index(text, ".(")
    if (!open) return "let " text
    front = substr(text, 1, open - 1)
    list = substr(text, open + 2)
    # Plain names in a module all import that module. A package may name
    # a different module in each position, so keep expanding those lists.
    if (front !~ /^env([.](core|std|deps))?$/ &&
        list ~ /^[a-z0-9_]+(,[a-z0-9_]+)*,?[)]$/) return "let " front
    for (i = start = 1; i <= length(list) && depth >= 0; i++) {
        c = substr(list, i, 1)
        if (c == "(") depth++
        if (c == ")") depth--
        if (depth > 0 || (depth == 0 && c != ",")) continue
        part = substr(list, start, i - start)
        start = i + 1
        sub(/^[a-z0-9_]*:=/, "", part)
        if (part ~ /[.]/ || front ~ /^env([.](core|std|deps))?$/)
            rows = rows (part == "" ? "" : flat(front "." part) "\n")
        else if (part != "") rows = rows "let " front "\n"
    }
    return rows
}

# Expand nested lists. A missing source or list names its parent.
function expand(path, list, row, state) {
    if (path == "--flat") { older = 1; return }
    if (path ~ /^--(used|called)$/) {
        opened[++lists] = path = ".x/" substr(path, 3) ".awk"
        run = (run ? run " | " : "") "{ awk -f " path " || { echo 1 >&3; exit 1; }; }"
        return
    } else if (path ~ /[.]files$/) {
        opened[++lists] = path
        while ((state = (getline row < path)) > 0)
            if (row != "" && row !~ /^\/\//) expand(row, path)
        close(path)
        if (state >= 0) return
    } else if (list == "" || path == "--" || scan(path)) {
        given[++givens] = path
        return
    }
    if (list != "") path = list " names " path ", which cannot be read"
    else path = "cannot read " path
    print ".x/join.sh: " path > "/dev/stderr"
    failed = 1
    exit 1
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
    return sub(/\/[^\/]*$/, "", d) ? d : "."
}

# Dialect declared in dir/.config.lyr or an ancestor, matching lyren/build/dialect.lyr.
# A raw_text of the root has a dialect as well, which is that of the text alone.
function dir_dialect(dir, cfg, row, text, found) {
    if (dir in dialect_cache) return dialect_cache[dir]
    cfg = (dir == "." ? ".config.lyr" : dir "/.config.lyr")
    text = found = ""
    if (exists(cfg)) {
        while ((getline row < cfg) > 0) {
            gsub(/"[^"]*"/, "", row)
            sub(/\/\/.*/, "", row)
            text = text " " row
        }
        close(cfg)
    }
    gsub(/raw_text[ \t]*\([^()]*\)/, "", text)
    if (match(text, /dialect[ \t]*:=[ \t]*(full|s0)([^a-zA-Z0-9_]|$)/))
        found = (substr(text, RSTART, RLENGTH) ~ /full/ ? "full" : "s0")
    else if (dir == "." || text ~ /(^|[^a-zA-Z0-9_])workspace[ \t]*\(/) found = "full"
    else found = dir_dialect(dir_of(dir))
    return dialect_cache[dir] = found
}

function is_full(path) {
    if (path ~ /(^|\/)[.]config[.]lyr$/) return 0
    return dir_dialect(dir_of(path)) == "full"
}

# The name of a file for the S0 of a module.
function file_name(path) {
    gsub("/", "+", path)
    return path
}

# The file in the tree that keeps the S0 of a module, or nothing.
function pin_of(path, pin) {
    pin = "lyren/bootstrap/pinned/" file_name(path)
    return sub(/[.]lyr$/, ".s0", pin) && exists(pin) ? pin : ""
}

# Write what the text of the unit comes from.
function write_list(i, full, pin) {
    for (i = 1; i <= lists; i++) print opened[i] > list_to
    for (i = 1; i <= units; i++) {
        print unit[i] > list_to
        if ((pin = pin_of(unit[i])) != "") print pin > list_to
        else if (is_full(unit[i])) full = full "full " file_name(unit[i]) "\n"
    }
    if (full != "") print full needs "full" > list_to
    close(list_to)
}

# Write a part of the unit, or hand it to the scripts that its lists name.
function put(part) { if (run) printf "%s", part | run; else printf "%s", part }

# Files after -- stay open together. No module can come between them.
BEGIN {
    for (i = 1; i < ARGC; i++) expand(ARGV[i])
    for (i = 1; i <= givens; i++) ARGV[i] = given[i]
    ARGC = givens + 1
    while ((getline row < ".config.lyr") > 0) {
        dir = field(row, "path")
        owner = field(row, "name")
        if (row ~ /^ *member / && dir != "") member[dir] = owner == "std" ? owner : "deps." owner
    }
    # Every listed path is known before the first import is followed.
    for (i = 1; i < ARGC; i++) choose(ARGV[i])
    modular = !older && scan(ARGV[ARGC - 1]) && header_count[ARGV[ARGC - 1]] > 0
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
        for (i = 1; i <= units; i++) print unit[i], logical[unit[i]], owner_of[unit[i]]
        exit
    }
    for (i = 1; i <= units; i++) ARGV[i] = unit[i]
    ARGC = units + 1
}

# Empty files have no first row. Give them the next block offset too.
function start_files(path) {
    flush_lines()
    while (files < units) {
        first[++files] = blocks + 1
        name[files] = unit[files]
        module[files] = logical[name[files]]
        if (name[files] == path) break
    }
}

FNR == 1 { start_files(FILENAME); top = 1; depth = parens = listed = 0 }

# A comment leaves an empty line. A memory request opens the unit.
!depth {
    if (index($0, "//") && /^[ \t]*\/\//) $0 = ""
    else if (index($0, "let env.memory :=") == 1) {
        header = $0
        $0 = ""
    }
}

# Leave imports of S0 words to the checker in files of the full dialect.
top && /^let env[.](core|s0)[.]/ && !is_full(FILENAME) { listed = 1 }
top && !listed && /^let / {
    if ($0 !~ /^let ([{][^}]*[}] )?env[.]/) top = 0
    else if (modular) sub(/env[.]package/, "env." owner_of[FILENAME])
    else if ($0 ~ /[.][(]/) listed = 1
    else {
        print ".x/join.sh: " FILENAME " imports a module in an older unit" \
            > "/dev/stderr"
        failed = 1
        exit 1
    }
}

# Drop through the outer closing parenthesis, ignoring comments as whole does.
listed {
    sub(/\/\/.*/, "")
    parens += gsub(/[(]/, "(") - gsub(/[)]/, ")")
    if (parens <= 0) parens = listed = 0
    $0 = ""
}

# Both opening and closing a multiline string take at least three quotes.
index($0, "\"\"\"") { follow_strings($0) }

# Buffer blocks by file until END since the last file may supply the header.
{
    pending = pending $0 "\n"
    if (length(pending) >= 512) flush_lines()
}

function flush_lines() {
    if (pending != "") block[++blocks] = pending
    pending = ""
}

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

# A cached module must see its own import order even if another part of the
# unit reached a shared dependency first. Match the walk of --lower-once.
function dependencies(at, r, j) {
    for (r = 1; r <= import_count[name[at]]; r++) {
        j = earlier[imports[name[at], r]]
        if (!j || j >= at || sent[j] == key) continue
        sent[j] = key
        dependencies(j)
        deps = deps " " sq(name[j]) " " sq(module[j])
        needs = needs "needs " key " " name[j] "\n"
    }
}

# S0 of the dialect puts an imported module in front of its names. Where both share one
# scope, that import goes and so do these words, except in a text.
function shared(row, before, word, part) {
    if (row ~ /^let env[.][a-z0-9_.]+$/ && (word = substr(row, 9)) in earlier) {
        if (modular && earlier[word] < open) return row
        sub(/.*[.]/, "", word)
        beside[word] = 1
        return ""
    }
    while (match(row, /"([^"\\]|\\.)*"|[a-z0-9_.]+[.]/)) {
        split(word = substr(row, RSTART, RLENGTH), part, ".")
        if (part[1] in beside) word = substr(word, length(part[1]) + 2)
        before = before substr(row, 1, RSTART - 1) word
        row = substr(row, RSTART + RLENGTH)
    }
    return before row
}

END {
    if (failed) exit 1
    if (listing) exit
    if (header != "") put(header "\n")
    start_files("")
    if (!open) open = files + 1
    if (modular) check_paths()
    first[files + 1] = blocks + 1
    for (i = 1; i <= files; i++) {
        stored = pin_of(name[i])
        if (stored != "" || !raw_mode && is_full(name[i])) {
            key = file_name(name[i])
            deps = ""
            if (stored == "") dependencies(i)
            earlier[module[i]] = i
            split("", beside)
            cmd = stored
            if (stored == "" && lowered != "") {
                # Close a failed probe before the writer publishes this file.
                cmd = stored = lowered "/" key
                if (!exists(cmd)) {
                    close(cmd)
                    store = "bash .x/join.sh --store-module " sq(lowered)
                    if (system(store " " sq(tools_dir) " " sq(key) deps) != 0) exit 1
                }
            } else if (stored == "") {
                cmd = "bash .x/join.sh --lower-file " sq(tools_dir) " " sq(name[i]) deps
                # Some awk versions lose the status of the writer. A unit separator tells it.
                cmd = cmd " || printf " sq("\\n\\037\\n")
            }
            for (;;) {
                rc = stored == "" ? (cmd | getline row) : (getline row < cmd)
                if (rc <= 0) break
                if (row == "\037") exit 1
                if (!modular || i >= open) row = shared(row)
                if (!modular) sub(/^let [{]pub[}] /, "let ", row)
                put(row ~ /^[ \t]*\/\/|^let env[.](core|s0)[.]/ ? "\n" : row "\n")
            }
            if (rc < 0 || close(cmd) != 0) exit 1
        } else {
            for (j = first[i]; j < first[i + 1]; j++) put(block[j])
        }
        if (modular && i < open) put("\nlet env.module := env." module[i] "\n\n")
    }
    if (run && close(run) != 0) exit 1
    if (list_to != "") write_list()
}
' "$@" 3>&1 >&4)
[[ -z $failed ]]
