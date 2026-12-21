//! Standalone bootstrap test. Run from the repository root.
#[path = "../../lyren/compiler/b0/image.rs"]
mod image;
#[path = "../../lyren/compiler/b0/machine.rs"]
mod machine;

use std::{
    fs,
    io::{Read, Write},
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    time::Instant,
};

const C0: &[u8] = include_bytes!("../../lyren/bootstrap/c0/core/compiler.b0");
const SOURCE: &[u8] = include_bytes!("mix.lr");
const NATIVE: &[u8] = concat!(
    include_str!("../../lyren/bootstrap/c0/core/compiler.lr"),
    "\n",
    include_str!("../../lyren/compiler/backends/native/linux_x64.lr"),
    "\n",
    include_str!("../../lyren/compiler/backends/native/compile_entry.lr")
)
.as_bytes();

fn run(image: &[u8], input: &[u8]) -> Vec<u8> {
    let ops = image::decode(image).unwrap();
    let mut result = vec![];
    let status = machine::execute(
        &ops,
        5_000_000_000,
        &mut vec![0; 1 << 20],
        input,
        &mut result,
    );
    assert_eq!(
        status,
        Ok(vec![]),
        "prefix {:?}",
        &result[..result.len().min(32)]
    );
    result
}

// Wider arithmetic avoids relying on the implementations' wrapping operations.
fn expected(seed: u8) -> [u8; 4] {
    let mut h = u64::from(seed);
    for n in (1..=1_000_000).rev() {
        h = (h * 1664525 + n + (h >> 16)) & 0xffff_ffff;
    }
    (h as u32).to_le_bytes()
}

struct Probe {
    name: &'static str,
    exe: PathBuf,
    times: Vec<u128>,
    peaks: Vec<u64>,
}

fn available(tool: &str, flag: &str) -> bool {
    match Command::new(tool)
        .arg(flag)
        .env("GOTOOLCHAIN", "local")
        .output()
    {
        Ok(out) => {
            assert!(out.status.success(), "{tool} {flag} failed");
            println!("{tool} {}", String::from_utf8_lossy(&out.stdout).trim());
            true
        }
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => {
            println!("SKIP {tool} unavailable");
            false
        }
        Err(err) => panic!("{tool}: {err}"),
    }
}

fn build(dir: &Path, name: &'static str) -> Probe {
    let exe = dir.join(name);
    if name == "lyren" {
        use std::os::unix::fs::PermissionsExt;
        let native = run(C0, NATIVE);
        let elf = run(&native, SOURCE);
        assert_eq!(&elf[..7], b"\x7fELF\x02\x01\x01");
        fs::write(&exe, elf).unwrap();
        fs::set_permissions(&exe, fs::Permissions::from_mode(0o700)).unwrap();
    } else {
        let status = match name {
            "rust" => Command::new("rustc")
                .args([
                    "--edition=2021",
                    "-O",
                    "-Cstrip=symbols",
                    "tests/bench/mix.rs",
                    "-o",
                ])
                .arg(&exe)
                .status(),
            "go" => Command::new("go")
                .env("GOTOOLCHAIN", "local")
                .env("GOPROXY", "off")
                .args(["build", "-trimpath", "-ldflags=-s -w", "-o"])
                .arg(&exe)
                .arg("tests/bench/mix.go")
                .status(),
            "zig" => Command::new("zig")
                .args([
                    "build-exe",
                    "-O",
                    "ReleaseFast",
                    "-fstrip",
                    "-lc",
                    "tests/bench/mix.zig",
                ])
                .arg(format!("-femit-bin={}", exe.display()))
                .status(),
            _ => unreachable!(),
        }
        .unwrap();
        assert!(status.success(), "{name} build failed");
    }
    Probe {
        name,
        exe,
        times: vec![],
        peaks: vec![],
    }
}

#[cfg(all(target_os = "linux", target_arch = "x86_64"))]
fn finish(child: &mut Child) -> Option<u64> {
    use std::os::unix::process::ExitStatusExt;
    unsafe extern "C" {
        fn wait4(pid: i32, status: *mut i32, options: i32, usage: *mut i64) -> i32;
    }
    // Linux x86-64 rusage: two timeval pairs followed by maxrss and
    // thirteen counters. Only this specific child is reaped.
    let mut usage = [0_i64; 18];
    let mut status = 0;
    let pid = child.id() as i32;
    loop {
        // SAFETY: pointers address writable, aligned storage for both outputs.
        let rc = unsafe { wait4(pid, &mut status, 0, usage.as_mut_ptr()) };
        if rc == pid {
            break;
        }
        let err = std::io::Error::last_os_error();
        assert_eq!(err.kind(), std::io::ErrorKind::Interrupted, "{err}");
    }
    assert!(std::process::ExitStatus::from_raw(status).success());
    (usage[4] > 0).then_some(usage[4] as u64)
}

#[cfg(not(all(target_os = "linux", target_arch = "x86_64")))]
fn finish(child: &mut Child) -> Option<u64> {
    assert!(child.wait().unwrap().success());
    None
}

impl Probe {
    fn measure(&mut self, seed: u8, want: [u8; 4], warmup: bool) {
        let start = Instant::now();
        let mut child = Command::new(&self.exe)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        child.stdin.take().unwrap().write_all(&[seed]).unwrap();
        let mut bytes = Vec::new();
        child
            .stdout
            .take()
            .unwrap()
            .read_to_end(&mut bytes)
            .unwrap();
        let peak = finish(&mut child);
        let elapsed = start.elapsed().as_nanos();
        assert_eq!(bytes, want, "{} seed {seed}", self.name);
        if !warmup {
            self.times.push(elapsed);
            self.peaks.extend(peak);
        }
    }
}

#[test]
fn compare() {
    let root = Path::new(".x/bench/.out");
    fs::create_dir_all(root).unwrap();
    let dir = root.join(format!(
        "run-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    fs::create_dir(&dir).unwrap();
    println!("host {} {}", std::env::consts::OS, std::env::consts::ARCH);
    let b0 = run(C0, SOURCE);
    assert_eq!(run(&b0, &[0]), expected(0));
    println!("B0 bytecode {} bytes, seed zero verified", b0.len());
    let mut probes = vec![];
    let lr = build(&dir, "lyren");
    if cfg!(all(target_os = "linux", target_arch = "x86_64")) {
        probes.push(lr);
    } else {
        println!(
            "SKIP Lyren execution requires Linux x86-64. Generated ELF {} bytes",
            fs::metadata(lr.exe).unwrap().len()
        );
    }
    for (lang, cmd, flag) in [
        ("rust", "rustc", "--version"),
        ("go", "go", "version"),
        ("zig", "zig", "version"),
    ] {
        if available(cmd, flag) {
            probes.push(build(&dir, lang));
        }
    }
    assert!(!probes.is_empty());
    for (i, seed) in [42, 0, 1, 17, 98, 128, 203, 255].into_iter().enumerate() {
        let want = expected(seed);
        for probe in &mut probes {
            probe.measure(seed, want, i == 0);
        }
        probes.rotate_left(1);
    }
    println!("language,bytes,median_wall_ns,min_wall_ns,max_wall_ns,peak_rss_kib,samples");
    for mut p in probes {
        p.times.sort_unstable();
        let rss = p.peaks.iter().max().map_or("NA".to_owned(), u64::to_string);
        println!(
            "{},{},{},{},{},{},{}",
            p.name,
            fs::metadata(p.exe).unwrap().len(),
            p.times[3],
            p.times[0],
            p.times[6],
            rss,
            p.times.len()
        );
    }
}
