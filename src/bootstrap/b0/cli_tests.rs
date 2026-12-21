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
        assert_eq!(short.stderr, b"b0: trap: Fuel\n");
        fs::write(&path, b"LB0\x01\0").unwrap();
        let invalid = invoke("3");
        assert_eq!(invalid.status.code(), Some(1));
        assert!(invalid.stdout.is_empty());
        assert_eq!(invalid.stderr, b"b0: invalid image: Size\n");
        fs::remove_file(path).unwrap();
        fs::remove_dir(cwd).unwrap();
    }
    fs::remove_dir(dir).unwrap();
}
