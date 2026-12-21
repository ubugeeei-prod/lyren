//! Bootstrap filesystem and process adapter. Language decisions live in Lyren.
mod lsp;
#[path = "../bootstrap/b0/image.rs"]
mod image;
#[path = "../bootstrap/b0/machine.rs"]
mod machine;

use std::{
    env, fs,
    io::{self, Write},
    path::{Path, PathBuf},
    process::{Command, ExitCode},
    sync::OnceLock,
};
type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;
const C0: &[u8] = include_bytes!("../bootstrap/c0/core/compiler.b0");
const CONFIG: &str = concat!(
    include_str!("manifest.lr"),
    "\n",
    include_str!("config.lr"),
    "\n",
    include_str!("config_entry.lr")
);
const TASKS: &str = concat!(
    include_str!("manifest.lr"),
    "\n",
    include_str!("config.lr"),
    "\n",
    include_str!("tasks.lr")
);
const DRIVER: &str = concat!(
    include_str!("../bootstrap/c0/core/compiler.lr"),
    "\n",
    include_str!("../bootstrap/native/linux_x64.lr"),
    "\n",
    include_str!("build_entry.lr")
);
const CHECK: &str = concat!(
    include_str!("../bootstrap/c0/core/compiler.lr"),
    "\n",
    include_str!("../bootstrap/c0/core/check_entry.lr")
);

fn run(image: &[u8], input: &[u8]) -> Result<Vec<u8>> {
    let mut code = vec![image::Op::Halt; image::LIMIT];
    let code = image::decode_into(image, &mut code).map_err(|e| format!("bad B0 image {e:?}"))?;
    let mut bytes = input.iter();
    let mut out = Vec::new();
    let mut operands = [0; machine::DEPTH];
    let result = machine::run_vm(
        code,
        5_000_000_000,
        &mut vec![0; 1 << 20],
        &mut operands,
        &mut [0; machine::DEPTH],
        || Ok(bytes.next().copied().map_or(u32::MAX, u32::from)),
        |x| {
            if out.len() >= 16 << 20 {
                #[cfg(test)]
                return Err(std::io::ErrorKind::Other);
                #[cfg(not(test))]
                return Err(1);
            }
            out.push(x);
            Ok(())
        },
    );
    match result {
        Ok([]) => Ok(out),
        Ok(_) => Err("unconsumed B0 operands".into()),
        Err(e) => Err(format!(
            "{e:?} {}",
            String::from_utf8_lossy(&out[..out.len().min(4096)]).trim_end()
        )
        .into()),
    }
}

macro_rules! tool {
    ($name:literal,$src:expr) => {{
        static IMAGE: OnceLock<Vec<u8>> = OnceLock::new();
        if IMAGE.get().is_none() {
            let compiled = run(C0, $src.as_bytes())?;
            let _ = IMAGE.set(compiled);
        }
        IMAGE.get().unwrap().as_slice()
    }};
}
fn records(src: &str) -> Result<String> {
    Ok(String::from_utf8(run(
        tool!("config", CONFIG),
        src.as_bytes(),
    )?)?)
}

struct Workspace {
    dir: PathBuf,
    source: String,
    graph: String,
    files: Vec<PathBuf>,
}

fn inside(root: &Path, relative: &str) -> Result<PathBuf> {
    let path = root
        .join(relative)
        .canonicalize()
        .map_err(|e| format!("{relative}: {e}"))?;
    if !path.starts_with(root) {
        return Err(format!("outside workspace: {relative}").into());
    }
    Ok(path)
}

impl Workspace {
    fn load() -> Result<Self> {
        for dir in env::current_dir()?.ancestors() {
            let manifest = dir.join(".config.lr");
            if !manifest.try_exists()? {
                continue;
            }
            let source = fs::read_to_string(&manifest)?;
            let root = records(&source).map_err(|e| format!("{}: {e}", manifest.display()))?;
            if !root.starts_with("workspace\t") {
                continue;
            }
            let mut graph = root.clone();
            let mut files = vec![manifest];
            for line in root.lines() {
                if let ["member", name, path] = line.split('\t').collect::<Vec<_>>().as_slice() {
                    let config = inside(dir, &format!("{path}/.config.lr"))?;
                    let member = records(&fs::read_to_string(&config)?)
                        .map_err(|e| format!("{}: {e}", config.display()))?;
                    if !member.starts_with(&format!("package\t{name}\t")) {
                        return Err(format!("member name mismatch in {path}").into());
                    }
                    files.push(config);
                    for record in member.lines() {
                        if let ["binary" | "library", _, file] =
                            record.split('\t').collect::<Vec<_>>().as_slice()
                        {
                            files.push(inside(dir, &format!("{path}/{file}"))?);
                        }
                    }
                    graph.push_str(&member);
                }
            }
            files.sort();
            files.dedup();
            return Ok(Self {
                dir: dir.to_owned(),
                source,
                graph,
                files,
            });
        }
        Err("no workspace .config.lr in this directory or its parents".into())
    }

    fn plan(&self, target: &str, profile: &str) -> Result<(u8, Vec<PathBuf>)> {
        if !target
            .bytes()
            .all(|x| x.is_ascii_alphanumeric() || b"/:_".contains(&x))
            || !valid_name(profile)
        {
            return Err("invalid label or profile".into());
        }
        let input = format!("{target}\t{profile}\n{}", self.graph);
        let plan = String::from_utf8(run(
            tool!("plan", include_str!("plan.lr")),
            input.as_bytes(),
        )?)?;
        let (mode, paths) = plan.split_once('\n').ok_or("empty plan")?;
        let files = paths
            .lines()
            .map(|file| inside(&self.dir, file))
            .collect::<Result<Vec<_>>>()?;
        Ok((mode.as_bytes()[0], files))
    }

    fn build(&self, target: &str, profile: &str) -> Result<PathBuf> {
        let (mode, files) = self.plan(target, profile)?;
        let mut input = vec![mode];
        for file in files {
            input.push(b'\n');
            input.extend(fs::read(file)?);
        }
        let image = run(tool!("build", DRIVER), &input)?;
        let (pkg, name) = target
            .strip_prefix("//")
            .and_then(|s| s.split_once(':'))
            .ok_or("expected //member:target")?;
        if !valid_name(pkg) || !valid_name(name) {
            return Err("invalid target".into());
        }
        let mut dir = self.dir.clone();
        for part in [".work", profile, pkg] {
            dir.push(part);
            if !dir.try_exists()? {
                fs::create_dir(&dir)?
            }
            if dir.symlink_metadata()?.file_type().is_symlink() {
                return Err("output directory symlink".into());
            }
        }
        let path = dir.join(if mode == b'B' {
            format!("{name}.b0")
        } else {
            name.to_owned()
        });
        if fs::read(&path).ok().as_deref() != Some(&image) {
            let temp = dir.join(format!(".{name}.{}", std::process::id()));
            let mut out = fs::File::create_new(&temp)?;
            out.write_all(&image)?;
            #[cfg(unix)]
            if mode == b'E' {
                use std::os::unix::fs::PermissionsExt;
                out.set_permissions(fs::Permissions::from_mode(0o755))?;
            }
            fs::rename(temp, &path)?;
        }
        eprintln!("{}  {} bytes", path.display(), image.len());
        Ok(path)
    }

    fn test(&self, target: &str) -> Result<()> {
        if target.ends_with(".lr") {
            return suite(&inside(&self.dir, target)?);
        }
        let file = self.build(target, "dev")?;
        io::stdout().write_all(&run(&fs::read(file)?, b"")?)?;
        Ok(())
    }

    fn tasks(&self, name: &str, dry: bool) -> Result<()> {
        if !name.is_empty() && !valid_name(name) {
            return Err("invalid task name".into());
        }
        let request = format!("{name}\n{}", self.source);
        let plan = String::from_utf8(run(tool!("tasks", TASKS), request.as_bytes())?)?;
        if name.is_empty() || dry {
            print!("{plan}");
            return Ok(());
        }
        let rows = plan
            .lines()
            .map(|row| row.split('\t').collect::<Vec<_>>())
            .collect::<Vec<_>>();
        for row in &rows {
            match row.as_slice() {
                [_, "build", label, profile] => {
                    self.plan(label, profile)?;
                }
                [_, "test", label] if label.ends_with(".lr") => {
                    inside(&self.dir, label)?;
                }
                [_, "test", label] => {
                    self.plan(label, "dev")?;
                }
                _ => {}
            }
        }
        for row in rows {
            eprintln!("> {}", row[0]);
            match row.as_slice() {
                [_, "lint"] => lint(&self.files)?,
                [_, "build", label, profile] => {
                    self.build(label, profile)?;
                }
                [_, "test", label] => self.test(label)?,
                [_, "group"] => {}
                [_, "exec", program, args @ ..] => {
                    let status = Command::new(program)
                        .args(args)
                        .current_dir(&self.dir)
                        .status()?;
                    if !status.success() {
                        return Err(format!("{} failed ({status})", row[0]).into());
                    }
                }
                _ => return Err("invalid task record".into()),
            }
        }
        Ok(())
    }
}

fn valid_name(s: &str) -> bool {
    !s.is_empty()
        && s.bytes()
            .all(|x| x.is_ascii_lowercase() || x.is_ascii_digit() || x == b'_')
}

fn check_text(input: &[u8]) -> Result<Vec<u8>> {
    run(tool!("check", CHECK), input)
}

fn lint_text(input: &[u8]) -> Result<Vec<u8>> {
    run(tool!("lint", include_str!("../tooling/lint.lr")), input)
}

fn format_text(input: &[u8]) -> Result<Vec<u8>> {
    run(tool!("layout", include_str!("../tooling/layout.lr")), input)
}

fn lint(files: &[PathBuf]) -> Result<()> {
    let mut count = 0;
    for file in files {
        let out = lint_text(&fs::read(file)?)?;
        for line in String::from_utf8(out)?.lines() {
            eprintln!("{}:{line}", file.display());
            count += 1
        }
    }
    if count != 0 {
        return Err(format!("{count} lint warnings").into());
    }
    Ok(())
}

const HELP: &str = "lr tasks | run NAME [--dry-run]
lr build //pkg:target [--profile NAME]
lr test FILE.lr | test //pkg:target
lr lsp | check FILE | lint [FILE...] | fmt FILE";

fn cli(args: &[&str]) -> Result<()> {
    match args {
        [] | ["help" | "--help" | "-h"] => println!("{HELP}"),
        ["lsp"] => lsp::serve()?,
        ["tasks"] => Workspace::load()?.tasks("", false)?,
        ["run", task] => Workspace::load()?.tasks(task, false)?,
        ["run", task, "--dry-run"] => Workspace::load()?.tasks(task, true)?,
        ["lint"] => lint(&Workspace::load()?.files)?,
        ["lint", files @ ..] => lint(&files.iter().map(PathBuf::from).collect::<Vec<_>>())?,
        ["build", target] => {
            Workspace::load()?.build(target, "dev")?;
        }
        ["build", target, "--profile", profile] => {
            Workspace::load()?.build(target, profile)?;
        }
        ["test", file] if file.ends_with(".lr") => suite(Path::new(file))?,
        ["test", target] => Workspace::load()?.test(target)?,
        ["fmt", path] => io::stdout().write_all(&format_text(&fs::read(path)?)?)?,
        ["check", path] => {
            let src = fs::read(path)?;
            if Path::new(path)
                .file_name()
                .is_some_and(|p| p == ".config.lr")
            {
                records(std::str::from_utf8(&src)?)?;
            } else {
                check_text(&src)?;
            }
        }
        _ => return Err("unknown arguments (try lr --help)".into()),
    }
    Ok(())
}
fn main() -> ExitCode {
    let args = env::args().skip(1).collect::<Vec<_>>();
    match cli(&args.iter().map(String::as_str).collect::<Vec<_>>()) {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("lr: {e}");
            ExitCode::FAILURE
        }
    }
}

fn suite(path: &Path) -> Result<()> {
    let source = fs::read(path)?;
    let generated =
        run(tool!("suite", include_str!("../tooling/suite.lr")), &source).map_err(|e| {
            format!(
                "{}: {}",
                path.display(),
                e.to_string().lines().last().unwrap_or("invalid suite")
            )
        })?;
    let mut program = include_bytes!("../tooling/test_runtime.lr").to_vec();
    program.push(b'\n');
    program.extend(generated);
    let image = run(C0, &program)?;
    let output = run(&image, b"").map_err(|e| format!("{}: {e}", path.display()))?;
    io::stdout().write_all(&output)?;
    Ok(())
}
