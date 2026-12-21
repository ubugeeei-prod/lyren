// Compile this test next to the b0 executable.
use std::{env, fs, process::Command};

#[test]
fn replay() {
    let exe = env::current_exe().unwrap().with_file_name("b0");
    let dir = env::temp_dir().join(format!("b0 replay {}", std::process::id()));
    fs::create_dir(&dir).unwrap();
    for name in ["first", "fresh path"] {
        let cwd = dir.join(name);
        fs::create_dir(&cwd).unwrap();
        let path = cwd.join("example.b0");
        // Const 65, Write, Halt
        fs::write(&path, b"LB0\x01\x01A\0\0\0\x13\0\0\0\0\0\0\0\0\0").unwrap();
        let invoke = |fuel: &str| {
            Command::new(&exe)
                .current_dir(&cwd)
                .args(["example.b0", fuel])
                .output()
                .unwrap()
        };
        let ok = invoke("3");
        assert!(ok.status.success());
        assert_eq!(ok.stdout, b"A");
        assert!(ok.stderr.is_empty());
        let short = invoke("1");
        assert_eq!(short.status.code(), Some(1));
        assert!(short.stdout.is_empty());
        assert!(!short.stderr.is_empty());
        fs::write(&path, b"LB0\x01\0").unwrap();
        let invalid = invoke("3");
        assert_eq!(invalid.status.code(), Some(1));
        assert!(invalid.stdout.is_empty());
        assert!(!invalid.stderr.is_empty());
        fs::remove_file(path).unwrap();
        fs::remove_dir(cwd).unwrap();
    }
    fs::remove_dir(dir).unwrap();
}

#[test]
fn freestanding_streams_and_limits() {
    use std::{io::Write, process::Stdio};
    let exe = env::current_exe().unwrap().with_file_name("b0");
    let dir = env::temp_dir().join(format!("b0 limits {}", std::process::id()));
    fs::create_dir(&dir).unwrap();
    let path = dir.join("input.b0");
    let run = |input: &[u8], fuel: &str| {
        let mut child = Command::new(&exe)
            .arg(&path)
            .arg(fuel)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        child.stdin.take().unwrap().write_all(input).unwrap();
        child.wait_with_output().unwrap()
    };
    fs::write(&path, include_bytes!("../c0/decimal.b0")).unwrap();
    let compiled = run(b"4294967295", "10000");
    assert!(compiled.status.success());
    assert_eq!(compiled.stdout, b"LB0\x01\x01\xff\xff\xff\xff\0\0\0\0\0");
    let rejected = run(b"4294967296", "10000");
    assert!(rejected.status.success());
    assert!(rejected.stdout.is_empty());

    // Read, Write, Halt. Exhaust fuel after writing to test observable output.
    fs::write(&path, b"LB0\x01\x12\0\0\0\0\x13\0\0\0\0\0\0\0\0\0").unwrap();
    let ok = run(&[255], "18446744073709551615");
    assert!(ok.status.success());
    assert_eq!(ok.stdout, [255]);
    let late = run(&[0], "2");
    assert_eq!(late.status.code(), Some(1));
    assert_eq!(late.stdout, [0]);
    for fuel in ["", "-1", "18446744073709551616", "0"] {
        assert_eq!(run(&[], fuel).status.code(), Some(1));
    }

    let mut full = b"LB0\x01".to_vec();
    full.resize(4 + 5 * 65536, 0);
    fs::write(&path, &full).unwrap();
    assert!(run(&[], "1").status.success());
    full.push(0);
    fs::write(&path, full).unwrap();
    assert_eq!(run(&[], "1").status.code(), Some(1));
    fs::remove_file(path).unwrap();
    fs::remove_dir(dir).unwrap();
}

#[test]
fn native_self_build() {
    use std::io::Write;
    use std::process::Stdio;
    let exe = env::current_exe().unwrap().with_file_name("b0");
    let dir = env::temp_dir().join(format!("c0 build {}", std::process::id()));
    fs::create_dir(&dir).unwrap();
    let path = dir.join("stage.b0");
    let invoke = |image: &[u8], source: &[u8]| {
        fs::write(&path, image).unwrap();
        let mut child = Command::new(&exe)
            .arg(&path)
            .arg("5000000000")
            .current_dir(&dir)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        child.stdin.take().unwrap().write_all(source).unwrap();
        child.wait_with_output().unwrap()
    };
    let success = |image: &[u8], source: &[u8]| {
        let result = invoke(image, source);
        assert!(
            result.status.success(),
            "{}",
            String::from_utf8_lossy(&result.stderr)
        );
        assert!(result.stderr.is_empty());
        result.stdout
    };
    let seed = include_bytes!("../../../lyren/bootstrap/c0/core/compiler.b0");
    let source = concat!(
        include_str!("../../../lyren/bootstrap/c0/core/compiler.lr"),
        "\n",
        include_str!("../../../lyren/bootstrap/c0/core/b0_entry.lr")
    )
    .as_bytes();
    let second = success(seed, source);
    assert!(second == seed);
    let third = success(&second, source);
    assert!(third == seed);

    let example = success(&third, include_bytes!("../../../lyren/compiler/examples/example.lr"));
    assert_eq!(success(&example, b""), b"A\n");

    let invalid = invoke(&third, b"let main : u32 -> u32 = | _ -> false");
    assert_eq!(invalid.status.code(), Some(1));
    assert_eq!(invalid.stdout, b"E11@36\n");
    assert!(String::from_utf8_lossy(&invalid.stderr).contains("trap: Byte"));

    let division = success(&third, b"let main : u32 -> u32 = | _ -> 1 / 0");
    let trapped = invoke(&division, b"");
    assert_eq!(trapped.status.code(), Some(1));
    assert!(trapped.stdout.is_empty());
    assert!(String::from_utf8_lossy(&trapped.stderr).contains("trap: DivideByZero"));
    fs::remove_file(path).unwrap();
    fs::remove_dir(dir).unwrap();
}
