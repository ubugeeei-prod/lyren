//! Bootstrap filesystem and process adapter. Language decisions live in Lyren.
#[path = "../compiler/b0/image.rs"]
mod image;
#[path = "../lsp/mod.rs"]
mod lsp;
#[path = "../compiler/b0/machine.rs"]
mod machine;
mod process;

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
    include_str!("../compiler/backends/native/linux_x64.lr"),
    "\n",
    include_str!("build_entry.lr")
);
const CHECK: &str = concat!(
    include_str!("../bootstrap/c0/core/compiler.lr"),
    "\n",
    include_str!("../compiler/check_entry.lr")
);

fn run(image: &[u8], input: &[u8]) -> Result<Vec<u8>> {
    run_vm(image, input, false)
}

const OUTPUT_LIMIT: usize = 16 << 20;

fn run_vm(image: &[u8], input: &[u8], tail: bool) -> Result<Vec<u8>> {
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
            if out.len() >= OUTPUT_LIMIT {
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
            String::from_utf8_lossy(if tail {
                &out[out.len().saturating_sub(4096)..]
            } else {
                &out[..out.len().min(4096)]
            })
            .trim_end()
        )
        .into()),
    }
}

use std::{
    cell::RefCell,
    hash::{DefaultHasher, Hash, Hasher},
    io::Read,
};

const LIBRARY: &str = concat!(
    include_str!("../bootstrap/c0/core/compiler.lr"),
    "\n",
    include_str!("../compiler/library_entry.lr")
);
#[cfg(any(lr_resources, lr_wasi_tests))]
mod resources;
#[cfg(lr_resources)]
const CLI: &str = concat!(
    include_str!("host.lr"),
    "\nlet ai : u32 -> bool =\n  | _ -> false\n",
    "\n",
    include_str!("../../.x/resources.lr")
);
#[cfg(lr_wasi_tests)]
const CLI: &str = concat!(
    include_str!("host.lr"),
    "\nlet ai : u32 -> bool =\n  | _ -> false\n",
    "\n",
    include_str!("tests/linker.lr"),
    "\n",
    include_str!("tests/check.lr"),
    "\n",
    include_str!("../../.x/wasi_tests.lr")
);
#[cfg(not(any(lr_resources, lr_wasi_tests)))]
const CLI: &str = concat!(
    include_str!("host.lr"),
    "\n",
    include_str!("component.lr"),
    "\n",
    include_str!("workspace.lr"),
    "\n",
    include_str!("packages.lr"),
    "\n",
    include_str!("toolchain.lr"),
    "\n",
    include_str!("cli.lr")
);
const UNITS: &[(&str, &str)] = &[
    ("cli", CLI),
    (
        "dependent",
        concat!(
            include_str!("../compiler/dependent/syntax.lr"),
            "\n",
            include_str!("../compiler/dependent/check.lr"),
            "\n",
            include_str!("../compiler/dependent/main.lr")
        ),
    ),
    (
        "diagnostics",
        concat!(
            include_str!("../lsp/common.lr"),
            "\n",
            include_str!("diagnostics.lr")
        ),
    ),
    ("lsp_server", lsp::SERVER),
    ("lsp_render", lsp::RENDER),
    ("config", CONFIG),
    (
        "pins",
        concat!(
            include_str!("manifest.lr"),
            "\n",
            include_str!("config.lr"),
            "\n",
            include_str!("pins.lr")
        ),
    ),
    ("tasks", TASKS),
    ("build", DRIVER),
    (
        "darwin_arm64",
        include_str!("../compiler/backends/native/darwin_arm64.lr"),
    ),
    ("check", CHECK),
    (
        "types",
        concat!(
            include_str!("../bootstrap/c0/core/compiler.lr"),
            "\n",
            include_str!("../compiler/types.lr")
        ),
    ),
    ("library", LIBRARY),
    ("interfaces", include_str!("interfaces.lr")),
    ("plan", include_str!("plan.lr")),
    ("lint", include_str!("../tooling/lint.lr")),
    ("layout", include_str!("../tooling/layout.lr")),
    ("suite", include_str!("../tooling/suite.lr")),
    ("scaffold", include_str!("scaffold.lr")),
    ("help", include_str!("help.lr")),
    (
        "wasm",
        concat!(
            include_str!("../compiler/backends/wasm/lower.lr"),
            "\n",
            include_str!("../compiler/backends/wasm/wasm1.lr")
        ),
    ),
    (
        "wasi",
        concat!(
            include_str!("../compiler/backends/wasm/lower.lr"),
            "\n",
            include_str!("../compiler/backends/wasm/wasi1.lr")
        ),
    ),
    ("llvm", include_str!("../compiler/backends/llvm/lower.lr")),
];

fn checksum(value: impl Hash) -> [u8; 8] {
    let mut h = DefaultHasher::new();
    value.hash(&mut h);
    h.finish().to_le_bytes()
}

mod archive;

#[cfg(lr_packed)]
const ARCHIVE: Option<&[u8]> = Some(include_bytes!(env!("LR_IMAGES")));
#[cfg(not(lr_packed))]
const ARCHIVE: Option<&[u8]> = None;

#[cfg(all(lr_native_check, not(lr_packed)))]
compile_error!("lr_native_check requires a packed CLI");

#[cfg(lr_native_check)]
fn packaged_filter(exe: &Path, input: &[u8]) -> Result<Vec<u8>> {
    use std::process::Stdio;

    // Bind the sibling to the exact executable selected by the packager.
    let expected = include_bytes!(env!("LR_CHECKER"));
    if !exe.is_absolute() || fs::read(exe)? != expected.as_slice() {
        return Err("packaged lyren-check does not match this lr".into());
    }
    let mut child = Command::new(exe)
        .env_clear()
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()?;
    let mut stdin = child.stdin.take().unwrap();
    std::thread::scope(|scope| {
        let writer = scope.spawn(move || stdin.write_all(input));
        let mut output = child.wait_with_output()?;
        if let Err(e) = writer.join().map_err(|_| "input writer failed")? {
            // A rejection may stop reading before the end of the file.
            if output.status.success() || e.kind() != io::ErrorKind::BrokenPipe {
                return Err(e.into());
            }
        }
        if !output.stderr.is_empty() {
            return Err("unexpected stderr from packaged lyren-check".into());
        }
        let code = output
            .status
            .code()
            .ok_or("packaged lyren-check terminated")?;
        output.stdout.insert(0, u8::try_from(code)?);
        Ok(output.stdout)
    })
}

fn load_tool(index: usize) -> std::result::Result<Vec<u8>, String> {
    let (id, source) = UNITS[index];
    match ARCHIVE {
        Some(data) => archive::load(data, index, checksum((C0, id, source)))
            .map_err(|e| format!("loading {id}: {e}")),
        None => run(C0, source.as_bytes()).map_err(|e| format!("compiling {id}: {e}")),
    }
}

fn program(name: &str) -> Result<&'static [u8]> {
    if name == "c0" {
        return Ok(C0);
    }
    if name == "test_runtime" {
        return Ok(include_bytes!("../tooling/test_runtime.lr"));
    }
    type Cached = OnceLock<std::result::Result<Vec<u8>, String>>;
    static IMAGES: [Cached; UNITS.len()] = [const { OnceLock::new() }; UNITS.len()];
    let index = UNITS
        .iter()
        .position(|&(id, _)| id == name)
        .ok_or_else(|| format!("unknown bootstrap unit {name}"))?;
    match IMAGES[index].get_or_init(|| load_tool(index)) {
        Ok(bytes) => Ok(bytes),
        Err(msg) => Err(msg.clone().into()),
    }
}

fn prepare(path: &str) -> Result<()> {
    let encoder = run(C0, include_bytes!("pack.lr"))?;
    let mut out = archive::MAGIC.to_vec();
    for (index, &(id, source)) in UNITS.iter().enumerate() {
        let image = load_tool(index)?;
        let data = run(&encoder, &image)?;
        let key = checksum((C0, id, source));
        let count = (image.len() - image::HEADER.len()) / image::WIDTH;
        out.extend((data.len() as u32).to_le_bytes());
        out.extend((count as u32).to_le_bytes());
        out.extend(key);
        out.extend(checksum(&image));
        out.extend_from_slice(&data);
        if archive::load(&out, index, key)? != image {
            return Err(format!("tool round trip failed: {id}").into());
        }
        eprintln!("{id} {} -> {}", image.len(), data.len());
    }
    fs::write(path, out)?;
    Ok(())
}

fn check_text(input: &[u8]) -> Result<Vec<u8>> {
    run(program("check")?, input)
}
fn lint_text(input: &[u8]) -> Result<Vec<u8>> {
    run(program("lint")?, input)
}
fn format_text(input: &[u8]) -> Result<Vec<u8>> {
    run(program("layout")?, input)
}
fn records(src: &str) -> Result<String> {
    Ok(String::from_utf8(run(program("config")?, src.as_bytes())?)?)
}

fn safe_join(dir: &Path, rel: &str) -> Result<PathBuf> {
    if rel.is_empty() {
        return Err("empty path".into());
    }
    let mut path = dir.to_owned();
    for part in Path::new(rel).components() {
        match part {
            std::path::Component::Normal(p) => path.push(p),
            std::path::Component::CurDir => continue,
            _ => return Err(format!("not a relative path: {rel}").into()),
        }
        if path.is_symlink() {
            return Err(format!("refusing symlink {}", path.display()).into());
        }
    }
    Ok(path)
}

fn save(path: &Path, data: &[u8], executable: bool) -> Result<()> {
    if fs::read(path).ok().as_deref() == Some(data) {
        return Ok(());
    }
    let dir = path.parent().ok_or("output has no parent")?;
    fs::create_dir_all(dir)?;
    let temp = dir.join(format!(".lr-{}.tmp", std::process::id()));
    let mut file = fs::File::create_new(&temp)?;
    file.write_all(data)?;
    #[cfg(unix)]
    if executable {
        use std::os::unix::fs::PermissionsExt;
        file.set_permissions(fs::Permissions::from_mode(0o755))?;
    }
    fs::rename(temp, path)?;
    Ok(())
}

fn unpack(dir: &Path, entries: &[u8], new: bool) -> Result<()> {
    if new && dir.try_exists()? {
        return Err(format!("{} already exists", dir.display()).into());
    }
    let mut files = std::collections::BTreeMap::new();
    for item in entries.split(|x| *x == 0).filter(|i| !i.is_empty()) {
        let pos = item.iter().position(|x| *x == 10).ok_or("bad file list")?;
        let p = safe_join(dir, std::str::from_utf8(&item[..pos])?)?;
        if p.try_exists()? || files.insert(p.clone(), &item[pos + 1..]).is_some() {
            return Err(format!("refusing to overwrite {}", p.display()).into());
        }
    }
    if new {
        fs::create_dir(dir)?
    }
    for (path, data) in files {
        fs::create_dir_all(path.parent().unwrap())?;
        fs::File::create_new(path)?.write_all(data)?;
    }
    Ok(())
}

// Non-following stat. Distinguish absence, owned directories, owned
// executables and all other entries (including symbolic links).
fn file_kind(path: &Path) -> Result<u32> {
    let meta = match fs::symlink_metadata(path) {
        Ok(meta) => meta,
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(0),
        Err(e) => return Err(format!("{}: {e}", path.display()).into()),
    };
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        extern "C" {
            fn geteuid() -> u32;
        }
        // SAFETY: geteuid takes no arguments and has no preconditions.
        if meta.uid() != unsafe { geteuid() } || meta.mode() & 0o022 != 0 {
            return Ok(3);
        }
        if meta.is_dir() {
            return Ok(1);
        }
        if meta.is_file() && meta.len() != 0 && meta.mode() & 0o100 != 0 {
            return Ok(2);
        }
    }
    Ok(3)
}

// Only the embedded CLI uses the host channel. Compiled user programs
// run with ordinary byte input/output and no access to these primitives.
#[derive(Default)]
struct Host {
    child_env: std::collections::BTreeMap<String, String>,
    executables: std::collections::BTreeMap<String, String>,
    #[cfg(any(lr_resources, lr_wasi_tests))]
    captured: Option<std::process::Output>,
    buffers: Vec<Vec<u8>>,
    request: Vec<u8>,
    reply: std::vec::IntoIter<u8>,
    error: Option<String>,
    reported: bool,
}
impl Host {
    fn command(&self, argv: &str) -> Result<Command> {
        let mut args = argv.split('\t');
        let name = args.next().ok_or("empty argv")?;
        let exe = self.executables.get(name).map_or(name, String::as_str);
        process::command(exe, args, &self.child_env)
    }

    fn exchange(&mut self, packet: &[u8]) -> Result<u32> {
        if packet[0] == 0 {
            return Ok(self.keep(packet[1..].to_vec()));
        }
        let mut words = packet[1..]
            .chunks_exact(4)
            .map(|v| u32::from_le_bytes(v.try_into().unwrap()) as usize);
        let (x, y, z) = (
            words.next().unwrap(),
            words.next().unwrap(),
            words.next().unwrap(),
        );
        let get = |i: usize| {
            self.buffers
                .get(i)
                .map(Vec::as_slice)
                .ok_or("invalid host handle")
        };
        let text = |i| -> Result<&str> { Ok(std::str::from_utf8(get(i)?)?) };
        let path = |i| -> Result<&Path> { Ok(Path::new(text(i)?)) };
        let data = match packet[0] {
            1 => {
                let bytes = get(x)?;
                let len = bytes.len();
                self.reply = bytes.to_vec().into_iter();
                return Ok(len as u32);
            }
            2 => match env::args().nth(x) {
                Some(s) => s.into_bytes(),
                None => return Ok(0),
            },
            3 => {
                io::stdout().write_all(get(x)?)?;
                return Ok(0);
            }
            4 => {
                io::stderr().write_all(get(x)?)?;
                return Ok(0);
            }
            5 => [get(x)?, get(y)?, get(z)?].concat(),
            6 => run_vm(get(x)?, get(y)?, true)?,
            7 => match fs::read(path(x)?) {
                Ok(data) => data,
                Err(e) if e.kind() == io::ErrorKind::NotFound && y != 0 => return Ok(0),
                Err(e) => return Err(format!("{}: {e}", text(x)?).into()),
            },
            8 => {
                save(path(x)?, get(y)?, z != 0)?;
                return Ok(0);
            }
            9 => env::current_dir()?
                .to_string_lossy()
                .into_owned()
                .into_bytes(),
            10 => match path(x)?.parent() {
                Some(p) => p.to_string_lossy().into_owned().into_bytes(),
                None => return Ok(0),
            },
            11 => get(x)?.get(y..z).ok_or("invalid slice")?.to_vec(),
            12 => {
                let mut command = self.command(text(y)?)?;
                let exe = command.get_program().to_string_lossy().into_owned();
                let status = command
                    .current_dir(path(x)?)
                    .status()
                    .map_err(|e| format!("{exe}: {e}"))?;
                if !status.success() {
                    return Err(format!("{exe} failed ({status})").into());
                }
                return Ok(0);
            }
            13 => safe_join(path(x)?, text(y)?)?
                .to_string_lossy()
                .into_owned()
                .into_bytes(),
            14 => format!(
                "{:016x}",
                u64::from_le_bytes(checksum((get(x)?, get(y)?, get(z)?)))
            )
            .into_bytes(),
            15 => {
                unpack(path(x)?, get(y)?, z != 0)?;
                return Ok(0);
            }
            16 => {
                lsp::serve()?;
                return Ok(0);
            }
            17 => program(text(x)?)?.to_vec(),
            18 => {
                let mut data = Vec::new();
                io::stdin().read_to_end(&mut data)?;
                data
            }
            24 => {
                use std::process::Stdio;
                let mut command = self.command(text(y)?)?;
                let exe = command.get_program().to_string_lossy().into_owned();
                let input = get(z)?;
                let mut child = command
                    .current_dir(path(x)?)
                    .stdin(Stdio::piped())
                    .stdout(Stdio::piped())
                    .spawn()
                    .map_err(|e| format!("{exe}: {e}"))?;
                let mut stdin = child.stdin.take().unwrap();
                std::thread::scope(|scope| -> Result<Vec<u8>> {
                    let writer = scope.spawn(move || stdin.write_all(input));
                    let result = child.wait_with_output()?;
                    if !result.status.success() {
                        return Err(format!("{exe} failed ({})", result.status).into());
                    }
                    writer.join().map_err(|_| "input writer failed")??;
                    Ok(result.stdout)
                })?
            }
            19 => return Ok((get(x)? == get(y)?) as u32),
            20 => return Ok(get(x)?.len() as u32),
            21 => {
                self.buffers[x] = Vec::new();
                return Ok(0);
            }
            22 => return Ok(get(x)?.get(y).copied().map(u32::from).unwrap_or(256)),
            23 => match path(x)?.file_name() {
                Some(n) => n.to_string_lossy().into_owned().into_bytes(),
                None => return Ok(0),
            },
            25 => {
                self.reported = true;
                return Ok(0);
            }
            26 => match env::var(text(x)?) {
                Ok(value) => value.into_bytes(),
                Err(env::VarError::NotPresent) => return Ok(0),
                Err(e) => return Err(e.into()),
            },
            27 => return file_kind(path(x)?),
            28 => {
                return Ok((path(x)?.canonicalize()? == env::current_exe()?.canonicalize()?) as u32)
            }
            29 => {
                self.child_env.insert(text(x)?.into(), text(y)?.into());
                return Ok(0);
            }
            30 => {
                let mut command = process::command(text(x)?, env::args().skip(1), &self.child_env)?;
                #[cfg(unix)]
                {
                    use std::os::unix::process::CommandExt;
                    return Err(format!("{}: {}", text(x)?, command.exec()).into());
                }
                #[cfg(not(unix))]
                std::process::exit(command.status()?.code().unwrap_or(1));
            }
            31 => {
                let mut names = Vec::new();
                for entry in fs::read_dir(path(x)?)? {
                    let name = entry?.file_name();
                    if let Some(s) = name.to_str().filter(|s| !s.contains('\n')) {
                        names.push(format!("{s}\n"));
                    }
                }
                names.sort_unstable();
                names.concat().into_bytes()
            }
            32 => {
                self.executables.insert(text(x)?.into(), text(y)?.into());
                return Ok(0);
            }
            33 => env::current_exe()?.into_os_string().into_encoded_bytes(),
            34 => format!("{}-{}", env::consts::OS, env::consts::ARCH).into_bytes(),
            35 => {
                fs::rename(path(x)?, path(y)?)?;
                return Ok(0);
            }
            // A single executable path, never a tab-delimited command or a
            // tool name. Keep the empty stdin and diagnostic tail of VM runs.
            36 => {
                use std::process::Stdio;
                let exe = text(y)?;
                let mut child = process::command(exe, std::iter::empty::<&str>(), &self.child_env)?
                    .current_dir(path(x)?)
                    .stdin(Stdio::null())
                    .stdout(Stdio::piped())
                    .spawn()
                    .map_err(|e| format!("{exe}: {e}"))?;
                let mut bytes = Vec::new();
                let read = child
                    .stdout
                    .take()
                    .unwrap()
                    .take(OUTPUT_LIMIT as u64 + 1)
                    .read_to_end(&mut bytes);
                if read.is_err() || bytes.len() > OUTPUT_LIMIT {
                    let _ = child.kill();
                    let _ = child.wait();
                    read?;
                    return Err(format!("{exe}: output exceeds 16 MiB").into());
                }
                let status = child.wait()?;
                if !status.success() {
                    let tail = String::from_utf8_lossy(&bytes[bytes.len().saturating_sub(4096)..]);
                    return Err(format!("{exe} failed ({status}) {}", tail.trim_end()).into());
                }
                bytes
            }
            // Optional workspace data. An unreadable or read-only cache
            // must not prevent a task from running in a clean checkout.
            39 => {
                let Ok(file) = safe_join(path(x)?, text(y)?) else {
                    return Ok(0);
                };
                if file.exists() && !file.is_file() {
                    return Ok(0);
                }
                if z != 0 {
                    let _ = save(&file, get(z)?, false);
                    return Ok(0);
                }
                match fs::read(file) {
                    Ok(bytes) => bytes,
                    Err(_) => return Ok(0),
                }
            }
            #[cfg(any(lr_resources, lr_wasi_tests))]
            40 => {
                let output = resources::capture(text(x)?, text(y)?, text(z)?)?;
                let code = output.status.code().unwrap_or(255) as u32;
                self.captured = Some(output);
                return Ok(code);
            }
            #[cfg(any(lr_resources, lr_wasi_tests))]
            41 => resources::stream(self.captured.as_mut(), x)?,
            #[cfg(not(lr_native_check))]
            42 => return Ok(0),
            #[cfg(lr_native_check)]
            42 => env::current_exe()?
                .canonicalize()?
                .parent()
                .ok_or("missing lr package directory")?
                .as_os_str()
                .as_encoded_bytes()
                .to_vec(),
            #[cfg(lr_native_check)]
            43 => packaged_filter(path(x)?, get(y)?)?,
            _ => return Err("invalid bootstrap operation".into()),
        };
        Ok(self.keep(data))
    }
    fn keep(&mut self, data: Vec<u8>) -> u32 {
        self.buffers.push(data);
        (self.buffers.len() - 1) as u32
    }
    fn read(&mut self) -> u32 {
        if !self.request.is_empty() {
            let request = std::mem::take(&mut self.request);
            let n = match self.exchange(&request) {
                Ok(n) => n,
                Err(e) if self.error.is_none() => {
                    let message = e.to_string();
                    self.error = Some(message.clone());
                    self.keep(message.into_bytes()) | 0x8000_0000
                }
                Err(_) => return u32::MAX,
            };
            self.reply = n
                .to_le_bytes()
                .into_iter()
                .chain(std::mem::take(&mut self.reply))
                .collect::<Vec<_>>()
                .into_iter();
        }
        self.reply.next().map_or(u32::MAX, u32::from)
    }
}

fn cli() -> Result<ExitCode> {
    let args = env::args().skip(1).collect::<Vec<_>>();
    if let [flag, path] = args.as_slice() {
        if flag == "--bootstrap-images" {
            return prepare(path).map(|_| ExitCode::SUCCESS);
        }
    }
    let mut ops = vec![image::Op::Halt; image::LIMIT];
    let code = image::decode_into(program("cli")?, &mut ops).map_err(|e| format!("{e:?}"))?;
    let host = RefCell::new(Host::default());
    host.borrow_mut().keep(Vec::new());
    let mut operands = [0; machine::DEPTH];
    let result = machine::run_vm(
        code,
        5_000_000_000,
        &mut vec![0; 1 << 20],
        &mut operands,
        &mut [0; machine::DEPTH],
        || Ok(host.borrow_mut().read()),
        |byte| {
            host.borrow_mut().request.push(byte);
            Ok(())
        },
    );
    let host = host.into_inner();
    if host.reported {
        return Ok(ExitCode::FAILURE);
    }
    if let Some(e) = host.error {
        return Err(e.into());
    }
    if let Err(e) = result {
        return Err(format!("command stopped ({e:?})").into());
    }
    Ok(ExitCode::SUCCESS)
}
fn main() -> ExitCode {
    match cli() {
        Ok(code) => code,
        Err(e) => {
            eprintln!("lr: {e}");
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod diagnostics_tests;
