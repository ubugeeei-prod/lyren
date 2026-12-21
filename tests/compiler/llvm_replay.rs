//! Run from the repository root. Clang is an optional external consumer.
#[path = "../../lyren/compiler/b0/image.rs"]
mod image;
#[path = "../../lyren/compiler/b0/machine.rs"]
mod machine;

use std::{
    fs,
    io::Write,
    path::PathBuf,
    process::{Command, Stdio},
};

const C0: &[u8] = include_bytes!("../../lyren/bootstrap/c0/core/compiler.b0");
const LOWER: &[u8] = include_bytes!("../../lyren/compiler/backends/llvm/lower.lr");
const FUEL: u64 = 5_000_000_000;

fn image(records: &[(u8, u32)]) -> Vec<u8> {
    let mut bytes = image::HEADER.to_vec();
    for (op, arg) in records {
        bytes.push(*op);
        bytes.extend(arg.to_le_bytes());
    }
    bytes
}

fn run(code: &[u8], input: &[u8]) -> (bool, Vec<u8>) {
    let ops = image::decode(code).unwrap();
    let mut output = vec![];
    let status = machine::execute(&ops, FUEL, &mut vec![0; 1 << 20], input, &mut output);
    (status.is_ok(), output)
}

fn success(code: &[u8], input: &[u8]) -> Vec<u8> {
    let (valid, bytes) = run(code, input);
    assert!(valid, "output prefix {:?}", &bytes[..bytes.len().min(24)]);
    bytes
}

struct Consumer(PathBuf);

impl Consumer {
    fn detect() -> Option<Self> {
        match Command::new("clang").arg("--version").output() {
            Ok(version) => {
                assert!(version.status.success());
                println!(
                    "{}",
                    String::from_utf8_lossy(&version.stdout)
                        .lines()
                        .next()
                        .unwrap()
                );
            }
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
                println!("SKIP external IR execution, clang unavailable");
                return None;
            }
            Err(e) => panic!("{e}"),
        }
        let parent = PathBuf::from("lyren/compiler/backends/llvm/.out");
        fs::create_dir_all(&parent).unwrap();
        let dir = parent.join(format!(
            "run-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir(&dir).unwrap();
        Some(Self(dir))
    }

    fn execute(&self, ir: &[u8], input: &[u8]) -> (bool, Vec<u8>) {
        let exe = self.0.join("sample");
        let file = self.0.join("sample.ll");
        fs::write(&file, ir).unwrap();
        let status = Command::new("clang")
            .args(["-O1", "-Wno-override-module"])
            .arg(&file)
            .arg("-o")
            .arg(&exe)
            .status()
            .unwrap();
        assert!(status.success());
        let mut child = Command::new(exe)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        child.stdin.take().unwrap().write_all(input).unwrap();
        let out = child.wait_with_output().unwrap();
        assert!(matches!(out.status.code(), Some(0 | 1)));
        (out.status.success(), out.stdout)
    }
}

#[test]
fn compare() {
    let lower = success(C0, LOWER);
    for bad in [
        vec![],
        image(&[]),
        vec![0; 9],
        vec![76, 66, 48, 1, 1],
        image(&[(0, 0), (20, 0)]),
        image(&[(0, 0), (19, 1)]),
        image(&[(12, 1)]),
        image(&[(13, 1)]),
        image(&[(14, 1)]),
        image(&vec![(0, 0); 65537]),
    ] {
        assert!(image::decode(&bad).is_err());
        assert_eq!(run(&lower, &bad), (false, vec![]));
    }

    let consumer = Consumer::detect();
    let check = |program: &[u8], input: &[u8], expected: Option<&[u8]>| {
        let reference = run(program, input);
        assert_eq!(reference.0, expected.is_some());
        if let Some(bytes) = expected {
            assert_eq!(reference.1, bytes);
        }
        let ir = success(&lower, program);
        let text = std::str::from_utf8(&ir).unwrap();
        assert!(text.contains("define i32 @main()"));
        assert_eq!(
            text.matches("call void @tick()").count(),
            (program.len() - 4) / 5
        );
        if let Some(cc) = consumer.as_ref() {
            assert_eq!(cc.execute(&ir, input), reference);
        }
    };

    let mut math = vec![];
    for (op, left, right) in [
        (5, u32::MAX, 3),
        (6, 2, 1),
        (7, 0x80000001, 6),
        (8, 220, 3),
        (9, u32::MAX, 256),
        (10, 2, 2),
        (11, u32::MAX, 1),
    ] {
        math.extend([(1, left), (1, right), (op, 0), (19, 0)]);
    }
    math.push((0, 0));
    check(&image(&math), b"", Some(&[2, 1, 6, 73, 255, 1, 0]));
    let flow = image(&[
        (18, 0),
        (13, 4),
        (1, 65),
        (12, 5),
        (1, 66),
        (14, 7),
        (0, 0),
        (3, 0),
        (19, 0),
        (19, 0),
        (15, 0),
    ]);
    check(&flow, &[0], Some(b"BB"));
    check(&flow, &[1], Some(b"AA"));
    check(
        &image(&[(18, 0), (1, u32::MAX), (10, 0), (19, 0), (0, 0)]),
        b"",
        Some(&[1]),
    );
    check(
        &image(&[
            (1, 7),
            (2, 0),
            (1, 223),
            (1, 1048575),
            (4, 0),
            (17, 0),
            (1, 1048575),
            (16, 0),
            (19, 0),
            (0, 0),
        ]),
        b"",
        Some(&[223]),
    );
    for trap in [
        vec![(2, 0)],
        vec![(15, 0)],
        vec![(1, 0)],
        vec![(1, 256), (19, 0)],
        vec![(1, 1), (1, 0), (8, 0)],
        vec![(1, 1048576), (16, 0)],
        vec![(14, 0)],
        vec![(1, 0), (12, 0)],
        vec![(1, 65), (19, 0), (4, 0)],
    ] {
        check(&image(&trap), b"", None);
    }
    let example = success(C0, include_bytes!("../../lyren/compiler/examples/example.lr"));
    check(&example, b"", Some(b"A\n"));
    assert!(success(&lower, &example) == success(&lower, &example));
}
