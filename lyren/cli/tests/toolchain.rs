// Replay the packed CLI in isolated workspaces using only local executables.
use std::{
    env, fs,
    os::unix::fs::{symlink, PermissionsExt},
    path::{Path, PathBuf},
    process::{Command, Output},
};

const LR: &str = env!("LR_BIN");
const PROBE: &str = env!("LR_PROBE");
const ROOT: &str = r#"let env.workspace.schema.(workspace, tool, task, action)

let demo : workspace = (
  extension = "lr",
  repository = "local/demo",
)
"#;

fn pin(id: &str, version: &str) -> String {
    format!("\nlet {id} : tool = (\n  version = \"{version}\",\n)\n")
}

struct Project {
    dir: PathBuf,
    home: PathBuf,
}

impl Project {
    fn new(name: &str, declarations: &str) -> Self {
        let base = env::temp_dir().join(format!("lr-{}-{name}", std::process::id()));
        fs::create_dir(&base).unwrap();
        let dir = base.join("workspace");
        fs::create_dir_all(dir.join("member/sub")).unwrap();
        fs::write(dir.join(".config.lr"), format!("{ROOT}{declarations}")).unwrap();
        fs::write(
            dir.join("member/.config.lr"),
            "let env.workspace.schema.(package, edition)\n\nlet demo : package = (\n  edition = edition.s0_6,\n)\n",
        ).unwrap();
        Self {
            dir,
            home: base.join("tool home"),
        }
    }

    fn bin(&self, id: &str, release: &str) -> PathBuf {
        self.home.join("tools").join(id).join(release).join("bin")
    }

    fn executable(&self, id: &str, release: &str, source: &str) -> PathBuf {
        let bin = self.bin(id, release);
        fs::create_dir_all(&bin).unwrap();
        let path = bin.join(id);
        fs::copy(source, &path).unwrap();
        path
    }

    fn command(&self) -> Command {
        let mut cmd = Command::new(LR);
        cmd.current_dir(self.dir.join("member/sub"))
            .env("LR_HOME", &self.home)
            .env("PATH", "/usr/bin:/bin");
        cmd
    }

    fn run(&self, args: &[&str]) -> Output {
        self.command().args(args).output().unwrap()
    }

    fn ok(&self, args: &[&str]) -> String {
        let result = self.run(args);
        assert!(result.status.success(), "{args:?} {result:?}");
        String::from_utf8(result.stdout).unwrap()
    }
}

#[test]
fn exact_path_order_arguments_and_reentry() {
    let tasks = r#"
let probe : task = (
  action = action.exec,
  argv = ["inspect", "PATH"],
)

let literal : task = (
  action = action.exec,
  argv = ["say", "one argument", "$HOME", ";", ""],
)
"#;
    let p = Project::new(
        "path",
        &(pin("inspect", "2.1") + &pin("lr", "local") + &pin("say", "1") + tasks),
    );
    p.executable("lr", "local", LR);
    p.executable("say", "1", PROBE);
    p.executable("inspect", "2.1", PROBE);
    p.executable("inspect", "2.0", PROBE);
    p.executable("inspect", "bad..version", PROBE);
    // A sibling executable must not shadow the declared say tool.
    fs::copy(LR, p.bin("inspect", "2.1").join("say")).unwrap();
    let list = p.ok(&["toolchain", "list"]);
    assert!(list.contains("lr\ts0_7\tbundled\n"));
    assert!(!list.contains("bad..version"));
    assert!(list.find("inspect\t2.0\t").unwrap() < list.find("inspect\t2.1\t").unwrap());
    let show = p.ok(&["toolchain", "show"]);
    assert!(show
        .lines()
        .next()
        .unwrap()
        .ends_with("workspace/.config.lr"));
    assert!(show.contains("inspect\t2.1\t") && !show.contains("2.0"));
    assert_eq!(p.ok(&["toolchain", "verify"]), "");
    assert_eq!(
        p.ok(&["run", "probe"]),
        format!(
            "{}:{}:{}:/usr/bin:/bin\n",
            p.bin("inspect", "2.1").display(),
            p.bin("lr", "local").display(),
            p.bin("say", "1").display()
        )
    );
    assert_eq!(
        p.ok(&["run", "literal"]),
        "[\"one argument\", \"$HOME\", \";\", \"\"]\n"
    );
    assert_eq!(
        p.ok(&["run", "probe", "--dry-run"]),
        "probe\texec\tinspect\tPATH\n"
    );
}

#[test]
fn inspection_never_launches_the_driver_and_delegation_preserves_argv() {
    let p = Project::new("delegate", &pin("lr", "s0_6"));
    let exe = p.executable("lr", "s0_6", PROBE);
    assert!(p.ok(&["toolchain", "show"]).contains(exe.to_str().unwrap()));
    assert_eq!(p.ok(&["toolchain", "verify"]), "");
    assert_eq!(
        p.ok(&["--ai", "run", "demo", "--dry-run"]),
        "--ai run demo --dry-run\n"
    );
    assert_eq!(p.run(&["run", "fail"]).status.code(), Some(23));
    assert_eq!(
        Path::new(p.ok(&["run", "cwd"]).trim()),
        p.dir.join("member/sub").canonicalize().unwrap()
    );
    assert!(p.ok(&["help", "toolchain"]).contains("show|list|verify"));
    assert!(!p.run(&["toolchain", "verify", "extra"]).status.success());
    assert!(!p.run(&["toolchain", "install"]).status.success());
}

#[test]
fn verify_every_pin_before_any_execution() {
    let p = Project::new("missing", &(pin("lr", "other") + &pin("echo", "1")));
    p.executable("lr", "other", PROBE);
    assert!(p.ok(&["toolchain", "show"]).contains("echo\t1\tmissing"));
    for args in [
        &["toolchain", "verify"][..],
        &["tasks"],
        &["pkg", "lock"],
        &["run", "demo"],
    ] {
        let result = p.run(args);
        assert!(
            !result.status.success() && result.stdout.is_empty(),
            "{result:?}"
        );
        assert!(String::from_utf8_lossy(&result.stderr).contains("echo 1"));
    }
    assert!(!p.dir.join("lyren.lock").exists());
    let missing = Project::new("wrong", &pin("lr", "s0_5"));
    assert!(!missing.run(&["tasks"]).status.success());
    let no_pins = Project::new("default", "");
    assert_eq!(no_pins.ok(&["tasks"]), "");
}

#[test]
fn bundled_driver_and_nearest_workspace() {
    let tasks = r#"
let nested : task = (
  action = action.exec,
  argv = ["lr", "toolchain", "show"],
)
"#;
    let p = Project::new("nested", &(pin("lr", "s0_7") + tasks));
    let selected = p.ok(&["toolchain", "show"]);
    assert!(selected.ends_with("lr\ts0_7\tbundled\n"));
    assert_eq!(p.ok(&["run", "nested"]), selected);
    let inner = p.dir.join("member/sub/.config.lr");
    fs::write(&inner, format!("{ROOT}{}", pin("lr", "absent"))).unwrap();
    assert!(p
        .ok(&["toolchain", "show"])
        .ends_with("lr\tabsent\tmissing\n"));
    assert!(!p.run(&["run", "nested"]).status.success());
    assert!(p
        .command()
        .current_dir(&p.dir)
        .arg("tasks")
        .output()
        .unwrap()
        .status
        .success());
}

#[test]
fn invalid_tasks_and_invalid_driver_do_not_use_a_shell() {
    let tasks = r#"
let attempt : task = (
  action = action.exec,
  argv = ["echo"],
)
"#;
    let p = Project::new("bad-exec", &(pin("echo", "local") + tasks));
    let bin = p.bin("echo", "local");
    fs::create_dir_all(&bin).unwrap();
    let exe = bin.join("echo");
    fs::write(&exe, b"\n").unwrap();
    fs::set_permissions(&exe, fs::Permissions::from_mode(0o700)).unwrap();
    assert!(!p.run(&["run", "attempt"]).status.success());
    let q = Project::new("bad-driver", &pin("lr", "other"));
    let bin = q.bin("lr", "other");
    fs::create_dir_all(&bin).unwrap();
    fs::copy(exe, bin.join("lr")).unwrap();
    assert!(!q.run(&["tasks"]).status.success());
}

#[test]
fn invalid_local_entries_never_fall_back() {
    let p = Project::new("invalid", &pin("lr", "s0_6"));
    let bin = p.bin("lr", "s0_6");
    fs::create_dir_all(&bin).unwrap();
    assert!(!p.run(&["tasks"]).status.success());
    let exe = bin.join("lr");
    fs::write(&exe, b"not executable").unwrap();
    assert!(!p.run(&["toolchain", "verify"]).status.success());
    fs::write(&exe, []).unwrap();
    fs::set_permissions(&exe, fs::Permissions::from_mode(0o700)).unwrap();
    assert!(!p.run(&["tasks"]).status.success());
    let other = Project::new("link", &pin("lr", "other"));
    let bin = other.bin("lr", "other");
    fs::create_dir_all(&bin).unwrap();
    symlink(Path::new("/bin/echo"), bin.join("lr")).unwrap();
    assert!(!other.run(&["tasks"]).status.success());
    let writable = Project::new("writable", &pin("lr", "other"));
    writable.executable("lr", "other", PROBE);
    fs::set_permissions(
        writable.bin("lr", "other"),
        fs::Permissions::from_mode(0o775),
    )
    .unwrap();
    assert!(!writable.run(&["toolchain", "verify"]).status.success());
    for bad in ["relative", "/tmp/unsafe:path", ""] {
        assert!(!other
            .command()
            .env("LR_HOME", bad)
            .arg("tasks")
            .output()
            .unwrap()
            .status
            .success());
    }
}

#[test]
fn filters_receive_the_selected_path_and_binary_stdin() {
    let p = Project::new("filter", &pin("validator", "1"));
    p.executable("validator", "1", PROBE);
    let root = ROOT.replace(
        "workspace, tool",
        "workspace, member, profile, backend, tool",
    );
    let declarations = r#"
let app : member = (
  path = "app",
)

let web : profile = (
  backend = backend.wasm1,
  features = (
    simd = false,
  ),
)

let validate_wasm : task = (
  action = action.exec,
  argv = ["validator", "validate"],
)
"#;
    fs::write(
        p.dir.join(".config.lr"),
        root + &pin("validator", "1") + declarations,
    )
    .unwrap();
    let app = p.dir.join("app");
    fs::create_dir(&app).unwrap();
    fs::write(
        app.join(".config.lr"),
        r#"let env.workspace.schema.(package, edition, binary)

let app : package = (
  edition = edition.s0_6,
)

let main : binary = (
  source = "main.lr",
)
"#,
    )
    .unwrap();
    fs::write(app.join("main.lr"), "let main : u32 -> u32 =\n  | _ -> 0\n").unwrap();
    p.ok(&["build", "//app:main", "--profile", "web"]);
    assert!(p.dir.join(".work/web/app/main.wasm").is_file());
}
