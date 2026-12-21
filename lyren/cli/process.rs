//! Direct argv execution for the bootstrap adapter. Unix execvp can retry
//! an unrecognized executable with /bin/sh. Never make that implicit choice.
use super::{Command, Result};
use std::collections::BTreeMap;

pub(super) fn command<S: AsRef<std::ffi::OsStr>>(
    exe: &str,
    args: impl Iterator<Item = S>,
    overrides: &BTreeMap<String, String>,
) -> Result<Command> {
    let mut cmd = Command::new(exe);
    cmd.args(args).envs(overrides);
    #[cfg(unix)]
    direct(&mut cmd, exe, overrides)?;
    Ok(cmd)
}

#[cfg(unix)]
fn direct(cmd: &mut Command, exe: &str, overrides: &BTreeMap<String, String>) -> Result<()> {
    use std::{
        env,
        ffi::{c_char, CString, OsString},
        io,
        os::unix::{ffi::OsStrExt, process::CommandExt},
    };

    extern "C" {
        fn execve(
            path: *const c_char,
            argv: *const *const c_char,
            env: *const *const c_char,
        ) -> i32;
    }

    let mut vars: BTreeMap<_, _> = env::vars_os().collect();
    for (name, value) in overrides {
        vars.insert(OsString::from(name), OsString::from(value));
    }
    let paths = if exe.contains('/') {
        vec![CString::new(exe)?]
    } else {
        let path = vars
            .get(std::ffi::OsStr::new("PATH"))
            .cloned()
            .unwrap_or_else(|| "/usr/bin:/bin".into());
        env::split_paths(&path)
            .map(|dir| CString::new(dir.join(exe).as_os_str().as_bytes()))
            .collect::<std::result::Result<Vec<_>, _>>()?
    };
    let mut strings = vec![CString::new(exe)?];
    for arg in cmd.get_args() {
        strings.push(CString::new(arg.as_bytes())?);
    }
    let split = strings.len();
    for (mut name, value) in vars {
        name.push("=");
        name.push(value);
        strings.push(CString::new(name.as_bytes())?);
    }
    // Reserve space before fork. Build both null-terminated pointer arrays
    // in the child after Command has set up the working directory and pipes.
    let mut pointers = vec![0usize; strings.len() + 2];
    // SAFETY: all strings and pointer storage live in the closure. No
    // allocation, locking or other non-async-signal-safe work after fork.
    unsafe {
        cmd.pre_exec(move || {
            for (i, s) in strings.iter().enumerate() {
                pointers[i + usize::from(i >= split)] = s.as_ptr() as usize;
            }
            let argv = pointers.as_ptr().cast();
            let envp = pointers.as_ptr().add(split + 1).cast();
            let mut failure = io::ErrorKind::NotFound;
            for path in &paths {
                execve(path.as_ptr(), argv, envp);
                let err = io::Error::last_os_error();
                match err.kind() {
                    io::ErrorKind::NotFound | io::ErrorKind::NotADirectory => {}
                    io::ErrorKind::PermissionDenied => failure = err.kind(),
                    _ => return Err(err),
                }
            }
            Err(failure.into())
        });
    }
    Ok(())
}
