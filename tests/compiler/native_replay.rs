//! Linux integration checks. This host harness is never linked into generated programs.
use std::{
    env, fs,
    io::Write,
    os::unix::fs::PermissionsExt,
    path::{Path, PathBuf},
    process::{Command, Output, Stdio},
};

struct Workspace(PathBuf);

impl Workspace {
    fn new(name: &str) -> Self {
        let dir = env::temp_dir().join(format!("lyren {name} {}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        Self(dir)
    }

    fn executable(&self, name: &str, bytes: &[u8]) -> PathBuf {
        let exe = self.0.join(name);
        fs::write(&exe, bytes).unwrap();
        fs::set_permissions(&exe, fs::Permissions::from_mode(0o700)).unwrap();
        exe
    }

    fn interpret(&self, image: &[u8], input: &[u8]) -> Output {
        let file = self.0.join("run.b0");
        fs::write(&file, image).unwrap();
        let exe = env::current_exe().unwrap().with_file_name("b0");
        run(Command::new(exe).arg(&file).arg("5000000000"), input)
    }
}

impl Drop for Workspace {
    fn drop(&mut self) {
        fs::remove_dir_all(&self.0).unwrap();
    }
}

fn run(command: &mut Command, input: &[u8]) -> Output {
    let mut child = command
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    child.stdin.take().unwrap().write_all(input).unwrap();
    child.wait_with_output().unwrap()
}

fn success(out: Output) -> Vec<u8> {
    assert!(
        out.status.success(),
        "{:?}: {}",
        out.status,
        String::from_utf8_lossy(&out.stderr)
    );
    assert!(out.stderr.is_empty());
    out.stdout
}

fn inspect(path: &Path) {
    let headers = success(
        Command::new("readelf")
            .args(["-lW", "-dW"])
            .arg(path)
            .output()
            .unwrap(),
    );
    let text = String::from_utf8(headers).unwrap();
    for unwanted in ["INTERP", "DYNAMIC", "NEEDED", "RWE"] {
        assert!(!text.contains(unwanted), "{text}");
    }
    assert_eq!(text.matches("LOAD").count(), 2);
    assert!(text.contains("GNU_STACK"));
}

const COMPILER: &[u8] = include_bytes!("../../lyren/bootstrap/c0/core/compiler.b0");
const REFERENCE_LOWER: &[u8] = include_bytes!("../bootstrap/lower.b0");
const C0_SOURCE: &[u8] = concat!(
    include_str!("../../lyren/bootstrap/c0/core/compiler.lr"),
    "\n",
    include_str!("../../lyren/bootstrap/c0/core/b0_entry.lr")
)
.as_bytes();
const DIRECT_SOURCE: &[u8] = concat!(
    include_str!("../../lyren/bootstrap/c0/core/compiler.lr"),
    "\n",
    include_str!("../../lyren/compiler/backends/native/linux_x64.lr"),
    "\n",
    include_str!("../../lyren/compiler/backends/native/compile_entry.lr")
)
.as_bytes();
const CHECK_SOURCE: &[u8] = concat!(
    include_str!("../../lyren/bootstrap/c0/core/compiler.lr"),
    "\n",
    include_str!("../../lyren/compiler/check_entry.lr")
)
.as_bytes();
const BACKEND: &[u8] = concat!(
    include_str!("../../lyren/compiler/backends/native/linux_x64.lr"),
    "\n",
    include_str!("../../lyren/compiler/backends/native/lower_entry.lr")
)
.as_bytes();

fn image(ops: &[(u8, u32)]) -> Vec<u8> {
    let mut code = b"LB0\x01".to_vec();
    for &(op, arg) in ops {
        code.push(op);
        code.extend(arg.to_le_bytes());
    }
    code
}

fn compare(
    ws: &Workspace,
    backend: &[u8],
    program: &[u8],
    input: &[u8],
    status: i32,
    expected: &[u8],
) {
    let reference = ws.interpret(program, input);
    assert_eq!(reference.status.code(), Some(status));
    assert_eq!(reference.stdout, expected);
    let object = success(ws.interpret(backend, program));
    let exe = ws.executable("program", &object);
    inspect(&exe);
    let actual = run(&mut Command::new(exe), input);
    assert_eq!(
        actual.status.code(),
        reference.status.code(),
        "source: {:?}",
        &program[..program.len().min(40)]
    );
    assert_eq!(actual.stdout, reference.stdout);
    assert!(actual.stderr.is_empty());
}

#[test]
fn examples() {
    let ws = Workspace::new("examples");
    let reference = include_bytes!("../reference.lr");
    let backend = success(ws.interpret(COMPILER, BACKEND));
    for (src, out) in [
        (&include_bytes!("../../lyren/compiler/examples/tree.lr")[..], &b"A"[..]),
        (include_bytes!("../../spec/s0/examples.lr"), b"A"),
        (include_bytes!("../../lyren/compiler/examples/example.lr"), b"A\n"),
        (reference, b"62\n65536\n10000\n36\n"),
    ] {
        let program = success(ws.interpret(COMPILER, src));
        compare(&ws, &backend, &program, b"", 0, out);
    }
}

#[test]
fn operations() {
    let ws = Workspace::new("operations");
    let backend = success(ws.interpret(COMPILER, BACKEND));
    for (op, x, y, out) in [
        (5, u32::MAX, 2, 1),
        (6, 10, 7, 3),
        (7, 1 << 31, 2, 0),
        (8, 200, 9, 22),
        (9, 200, 9, 2),
        (10, 255, 255, 1),
        (11, u32::MAX, 1, 0),
        (11, 0, 1, 1),
    ] {
        compare(
            &ws,
            &backend,
            &image(&[(1, x), (1, y), (op, 0), (19, 0), (0, 0)]),
            b"",
            0,
            &[out],
        );
    }
    compare(
        &ws,
        &backend,
        &image(&[
            (18, 0),
            (19, 0),
            (18, 0),
            (19, 0),
            (18, 0),
            (1, u32::MAX),
            (10, 0),
            (19, 0),
            (0, 0),
        ]),
        &[0, 255],
        0,
        &[0, 255, 1],
    );
    compare(
        &ws,
        &backend,
        &image(&[
            (1, 1048575),
            (3, 0),
            (1, 42),
            (17, 0),
            (16, 0),
            (19, 0),
            (0, 0),
        ]),
        b"",
        0,
        &[42],
    );
}

#[test]
fn slot_aliasing_and_stack_peak() {
    let ws = Workspace::new("slots");
    let backend = success(ws.interpret(COMPILER, BACKEND));
    let cases = concat!(
        include_str!("../../lyren/bootstrap/c0/core/compiler.lr"),
        "\n",
        include_str!("../../lyren/compiler/backends/native/slot_cases.lr")
    );
    let generator = success(ws.interpret(COMPILER, cases.as_bytes()));
    for (mode, status, output) in [
        (0, 0, &b"X\x01"[..]),
        (1, 0, b"X\x01"),
        (2, 1, b"X"),
        (3, 1, b"X"),
        (4, 0, b"X\x01"),
        (5, 0, b"X\x01"),
        (6, 1, b"X"),
        (7, 1, b"X"),
        (8, 0, b"X\x01"),  // offset alias
        (9, 0, b"X\x01"),  // wrapping address
        (10, 0, b"X\x01"), // last valid word
        (11, 1, b"X"),     // word crosses memory limit
        (12, 1, b"X"),     // final store entered with 256
        (13, 1, b"X"),     // missing load operand
        (14, 0, b"X\x01"), // call into load
        (15, 0, b"X\x01"), // exact load peak
        (16, 1, b"X"),     // load overflow
    ] {
        let program = success(ws.interpret(&generator, &[mode]));
        compare(&ws, &backend, &program, b"", status, output);
    }
}

#[test]
fn traps() {
    let ws = Workspace::new("traps");
    let backend = success(ws.interpret(COMPILER, BACKEND));
    for ops in [
        &[(2, 0)][..],
        &[(15, 0)],
        &[(1, 256), (19, 0)],
        &[(1, 1048576), (16, 0)],
        &[(1, 3), (1, 0), (8, 0)],
        &[(1, 3), (1, 0), (9, 0)],
        &[(1, 0), (1, 256), (17, 0)],
        &[(1, u32::MAX), (1, 0), (17, 0)],
        &[(14, 0)],
        &[(1, 1), (12, 0)],
        &[(1, 1)],
    ] {
        compare(&ws, &backend, &image(ops), b"", 1, b"");
    }
    compare(
        &ws,
        &backend,
        &image(&[(1, 65), (19, 0), (2, 0)]),
        b"",
        1,
        b"A",
    );
}

fn identical(name: &str, a: &[u8], b: &[u8]) {
    assert_eq!(a.len(), b.len(), "{name} size");
    if let Some(pos) = a.iter().zip(b).position(|(x, y)| x != y) {
        panic!("{name} differs at byte {pos}: {} vs {}", a[pos], b[pos]);
    }
    println!("{name} verified ({} bytes)", a.len());
}

#[test]
fn native_compiler_fixed_point() {
    let ws = Workspace::new("self build");
    let backend = success(ws.interpret(COMPILER, BACKEND));
    identical("seed-built lower.b0", REFERENCE_LOWER, &backend);
    let compiler_exe = success(ws.interpret(&backend, COMPILER));
    let backend_exe = success(ws.interpret(&backend, &backend));

    let mut compiler = ws.executable("compiler-1", &compiler_exe);
    let mut lower = ws.executable("lower-1", &backend_exe);
    for stage in 2..=3 {
        inspect(&compiler);
        inspect(&lower);
        let compiler_image = success(run(&mut Command::new(&compiler), C0_SOURCE));
        let backend_image = success(run(&mut Command::new(&compiler), BACKEND));
        identical("compiler.b0", COMPILER, &compiler_image);
        identical("linux_x64.b0", &backend, &backend_image);
        let next_compiler = success(run(&mut Command::new(&lower), &compiler_image));
        let next_lower = success(run(&mut Command::new(&lower), &backend_image));
        identical("C0 ELF", &compiler_exe, &next_compiler);
        identical("backend ELF", &backend_exe, &next_lower);
        compiler = ws.executable(&format!("compiler-{stage}"), &next_compiler);
        lower = ws.executable(&format!("lower-{stage}"), &next_lower);
    }

    let sample = include_bytes!("../../lyren/compiler/examples/tree.lr");
    let image = success(run(&mut Command::new(compiler), sample));
    identical("tree.b0", &success(ws.interpret(COMPILER, sample)), &image);
    let native = success(run(&mut Command::new(lower), &image));
    identical(
        "tree ELF",
        &success(ws.interpret(&backend, &image)),
        &native,
    );
    let program = ws.executable("tree", &native);
    assert_eq!(success(run(&mut Command::new(program), b"")), b"A");
}

#[test]
fn direct_compiler_reproduces_its_own_elf() {
    let ws = Workspace::new("direct compiler");
    let intermediate = success(ws.interpret(COMPILER, DIRECT_SOURCE));
    let backend = success(ws.interpret(COMPILER, BACKEND));
    let first = success(ws.interpret(&backend, &intermediate));
    let mut compiler = ws.executable("direct-1", &first);
    for generation in 2..=3 {
        inspect(&compiler);
        let next = success(run(&mut Command::new(&compiler), DIRECT_SOURCE));
        identical("direct compiler ELF", &first, &next);
        compiler = ws.executable(&format!("direct-{generation}"), &next);
    }
    let tree = include_bytes!("../../lyren/compiler/examples/tree.lr");
    let native = success(run(&mut Command::new(&compiler), tree));
    let b0 = success(ws.interpret(COMPILER, tree));
    identical(
        "direct tree ELF",
        &success(ws.interpret(&backend, &b0)),
        &native,
    );
    let program = ws.executable("direct tree", &native);
    assert_eq!(success(run(&mut Command::new(program), b"")), b"A");
    let invalid = run(
        &mut Command::new(compiler),
        b"let main : u32 -> u32 = | _ -> false",
    );
    assert_eq!(invalid.status.code(), Some(1));
    assert_eq!(invalid.stdout, b"E11@36\n");
}

#[test]
fn standalone_aot() {
    let ws = Workspace::new("standalone");
    let empty = ws.0.join("empty");
    fs::create_dir(&empty).unwrap();
    let invoke = |exe: &Path, input: &[u8]| {
        run(
            Command::new(exe)
                .current_dir(&empty)
                .env_clear()
                .env("PATH", ""),
            input,
        )
    };

    // Reconstruct the backend from Lyren source before entering native code.
    let seed = ws.executable("seed", include_bytes!("../../lyren/bootstrap/b0/b0-linux-x86_64"));
    let interpret = |name: &str, image: &[u8], input: &[u8]| {
        let path = ws.0.join(name);
        fs::write(&path, image).unwrap();
        success(run(Command::new(&seed).arg(path).arg("5000000000"), input))
    };
    let image = interpret("compiler.b0", COMPILER, BACKEND);
    let backend = interpret("lower.b0", &image, &image);
    let lower = ws.executable("lower", &backend);
    inspect(&lower);
    let c0 = ws.executable("c0", &success(invoke(&lower, COMPILER)));
    inspect(&c0);
    identical("compiler.b0", COMPILER, &success(invoke(&c0, C0_SOURCE)));
    identical("lower.b0", &image, &success(invoke(&c0, BACKEND)));

    let build = |name, source: &[u8]| {
        let unit = success(invoke(&c0, source));
        let elf = success(invoke(&lower, &unit));
        let path = ws.executable(name, &elf);
        inspect(&path);
        path
    };
    let compiler = build("lyrenc", DIRECT_SOURCE);
    let checker = build("lyren-check", CHECK_SOURCE);
    for (exe, source) in [(&compiler, DIRECT_SOURCE), (&checker, CHECK_SOURCE)] {
        identical(
            exe.file_name().unwrap().to_str().unwrap(),
            &fs::read(exe).unwrap(),
            &success(invoke(&compiler, source)),
        );
    }

    let example = include_bytes!("../../lyren/compiler/examples/example.lr");
    let fragment = include_bytes!("../bootstrap/c0/digit.lr");
    assert!(success(invoke(&checker, example)).is_empty());
    assert!(success(invoke(&checker, fragment)).is_empty());
    let program = ws.executable("example", &success(invoke(&compiler, example)));
    inspect(&program);
    assert_eq!(success(invoke(&program, b"")), b"A\n");

    let probe = include_bytes!("../bootstrap/probe.lr");
    assert!(success(invoke(&checker, probe)).is_empty());
    let echo = ws.executable("echo", &success(invoke(&compiler, probe)));
    assert_eq!(success(invoke(&echo, b"Z")), b"Z");
    let eof = invoke(&echo, b"");
    assert_eq!(eof.status.code(), Some(1));
    assert!(eof.stdout.is_empty() && eof.stderr.is_empty());

    let missing = invoke(&compiler, fragment);
    assert_eq!(missing.status.code(), Some(1));
    assert_eq!(
        missing.stdout,
        format!("E22@{}\n", fragment.len()).as_bytes()
    );
    assert!(missing.stderr.is_empty());
    for exe in [&compiler, &checker] {
        let bad = invoke(exe, b"let main : u32 -> u32 = | _ -> false");
        assert_eq!(bad.status.code(), Some(1));
        assert_eq!(bad.stdout, b"E11@36\n");
        assert!(bad.stderr.is_empty());
    }

    // Only an explicit packaging run retains the two verified tools.
    if let Some(dir) = env::var_os("LYREN_AOT_OUT").map(PathBuf::from) {
        fs::create_dir(&dir).unwrap();
        for exe in [&compiler, &checker] {
            fs::copy(exe, dir.join(exe.file_name().unwrap())).unwrap();
        }
    }
}
