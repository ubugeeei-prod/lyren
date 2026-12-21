// Capture is compiled only for the embedded CI driver. Never invoke a shell.
use super::{Command, Result};
use std::{fs::File, process::Output};

pub(super) fn capture(argv: &str, input: &str, cwd: &str) -> Result<Output> {
    let mut args = argv.split('\t');
    let tool = args.next().ok_or("missing executable")?;
    let mut cmd = Command::new(tool);
    cmd.args(args);
    if !cwd.is_empty() {
        cmd.current_dir(cwd);
    }
    if !input.is_empty() {
        cmd.stdin(File::open(input)?);
    }
    Ok(cmd.output().map_err(|e| format!("{tool}: {e}"))?)
}

pub(super) fn stream(output: Option<&mut Output>, index: usize) -> Result<Vec<u8>> {
    let output = output.ok_or("no captured command")?;
    Ok(match index {
        1 => std::mem::take(&mut output.stdout),
        2 => std::mem::take(&mut output.stderr),
        _ => return Err("unknown stream".into()),
    })
}
