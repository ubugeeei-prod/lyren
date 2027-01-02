# Programs of Coda on Windows

[Windows](../../../../coda/system/README.md#windows) starts no tool of this repository yet, so
the programs for it come from Linux. Suites 90 and 91 have the same cases as
[suites 69 and 87](../linux/README.md) and the same [programs.lyr](../linux/programs.lyr).
[keeping.lyr](keeping.lyr) stands in the place of [running.lyr](../linux/running.lyr). It starts
nothing. It keeps each program with its input, and with what the interpreter or a table
says about its output, its line on stderr and its status.

The workflow [windows-programs](../../../../.github/workflows/windows_programs.yml) runs both
suites on Linux and hands all programs to a machine with Windows. That one starts each of them itself,
without WSL, and compares. It also gives some of them pipes in the place of files, and
closes the pipe that a program writes to. It runs for each pull request that changes what
these programs come from, on main for the newest push that does, and once a week.

| Table | Contents |
| --- | --- |
| [imports.txt](imports.txt) | Calls of [functions of Windows](../../../../coda/system/README.md#functions-of-windows), in the module [win32](../graph/modules/win32.coda) |
| [streams.txt](streams.txt) | What `send` answers if there is no such stream |
| [refused.txt](refused.txt) | Imports that get no program |
| [x64_windows.wrong.txt](x64_windows.wrong.txt), [x64_windows.features.wrong.txt](x64_windows.features.wrong.txt) | [Mistakes](../linux/README.md#mistakes) in what only Windows has. Suite 69 has those in all other code |

For the [full-dialect programs](../../program/README.md), copy each source
except `replay.lyr` to a private directory. Use `lyr fix --dialect full --write`
on the copies to add imports. A scratch path may otherwise select S0.

Build each copy with
`lyr build --dialect full --target x64_windows --memory 16 FILE --out NAME.exe`.
Compare the name and first unsupported import with [units.txt](units.txt).
The [Windows lifter](../../../../coda/lift/README.md#on-windows) lowers only
process exit and standard I/O. Changes to the order of reachable calls can
change which unsupported import it reports first.

On Windows, compare stdout, stderr and exit status with `NAME.out`. When that
file reports an exhausted fuel budget use `NAME.256.out` for the Coda program.
Keep [lines.lyr](../../../stdlib/host/lines.lyr) separate from the program of
the same name above. Build it as `lines-input.exe` and check that it echoes
empty input, two lines and 500,000 bytes after printing the byte count.

The strange system of these suites fills all registers with garbage that the convention of
Windows lets a function change, also `xmm0` to `xmm5` and the upper halves of the others.

To run the suites and to keep the programs in `$dir/suite-90` and `$dir/suite-91`:

```bash
bash .x/first_stage.sh . && dir=$(mktemp -d)
bash .x/join.sh --used tests/compiler/runner.lyr | ./bind | ./link > replay
chmod 700 replay
./replay lyren/bootstrap/b0/native/linux0.static "$dir" --only "90 91" "$(nproc)"
```
