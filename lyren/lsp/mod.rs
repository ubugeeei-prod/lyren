//! Stdio, opaque document storage and B0 invocation for the Lyren LSP.
use super::{check_text, format_text, lint_text, records, run, Result};
use std::collections::BTreeMap;
use std::io::{self, BufRead, Read, Write};

const MAX: usize = 8 << 20;
pub(super) const SERVER: &str = concat!(
    include_str!("common.lr"),
    "\n",
    include_str!("json.lr"),
    "\n",
    include_str!("server.lr")
);
pub(super) const RENDER: &str = concat!(
    include_str!("common.lr"),
    "\n",
    include_str!("../compiler/dependent/syntax.lr"),
    "\n",
    include_str!("../compiler/dependent/check.lr"),
    "\n",
    include_str!("render.lr")
);

fn frame(input: &mut impl BufRead) -> Result<Option<Vec<u8>>> {
    let mut length = None;
    let mut remaining = 8192;
    loop {
        let mut line = String::new();
        let read = input.by_ref().take(remaining).read_line(&mut line)?;
        if read == 0 && remaining == 8192 {
            return Ok(None);
        }
        if !line.ends_with("\r\n") {
            return Err("invalid LSP header".into());
        }
        remaining -= read as u64;
        if line == "\r\n" {
            break;
        }
        let (name, value) = line.split_once(':').ok_or("invalid LSP header")?;
        if name.eq_ignore_ascii_case("Content-Length") {
            if length.is_some() {
                return Err("duplicate Content-Length".into());
            }
            length = Some(value.trim().parse::<usize>()?);
        }
    }
    let n = length.ok_or("missing Content-Length")?;
    if n > MAX {
        return Err("message too large".into());
    }
    let mut body = vec![0; n];
    input.read_exact(&mut body)?;
    Ok(Some(body))
}

fn send(out: &mut impl Write, body: &[u8]) -> Result<()> {
    write!(out, "Content-Length: {}\r\n\r\n", body.len())?;
    out.write_all(body)?;
    out.flush()?;
    Ok(())
}

fn packet(input: &mut Vec<u8>, data: &[u8]) {
    input.extend_from_slice(&(data.len() as u32).to_le_bytes());
    input.extend_from_slice(data);
}

fn session(mut input: impl BufRead, mut out: impl Write) -> Result<()> {
    let router = super::program("lsp_server")?;
    let renderer = super::program("lsp_render")?;
    let mut docs = BTreeMap::<Vec<u8>, Vec<u8>>::new();
    let mut state = 0;
    while let Some(body) = frame(&mut input)? {
        let mut request = vec![state, 0];
        packet(&mut request, &body);
        let reply = if std::str::from_utf8(&body).is_err() {
            run(router, &[state, 255])?
        } else {
            run(router, &request).or_else(|_| run(router, &[state, 255]))?
        };
        let mut action = reply.as_slice();
        let mut uri = &[][..];
        let resumed;
        if let [5, key @ ..] = action {
            uri = key;
            request[1] = 1;
            packet(&mut request, docs.get(uri).map_or(&[], Vec::as_slice));
            // Only a complete batch produces a replacement snapshot.
            let Ok(next) = run(router, &request) else {
                continue;
            };
            resumed = next;
            action = &resumed;
        }
        let Some((&op, data)) = action.split_first() else {
            continue;
        };
        let mut render = vec![op];
        match op {
            0..=2 => {
                state = op;
                send(&mut out, data)?;
                continue;
            }
            3 => return Ok(()),
            4 => return Err("exit before shutdown".into()),
            6..=8 => {
                let source = &data[4..];
                let error = match op {
                    6 => check_text(source).err(),
                    7 => records(std::str::from_utf8(source)?).err(),
                    _ => None,
                }
                .map(|e| e.to_string())
                .unwrap_or_default();
                docs.insert(uri.to_vec(), data.to_vec());
                packet(&mut render, uri);
                packet(&mut render, data);
                packet(&mut render, error.as_bytes());
                packet(&mut render, &lint_text(source)?);
            }
            9 => {
                docs.remove(uri);
                packet(&mut render, uri);
                packet(&mut render, &[]);
                packet(&mut render, &[]);
            }
            10 => {
                let snapshot = &docs[uri];
                packet(&mut render, data);
                packet(&mut render, snapshot);
                match format_text(&snapshot[4..]) {
                    Ok(text) => packet(&mut render, &text),
                    Err(err) => {
                        render[0] = 11;
                        packet(&mut render, err.to_string().as_bytes());
                    }
                }
            }
            12 => {
                let snapshot = &docs[uri];
                let (offset, id) = data.split_at(4);
                render.extend_from_slice(offset);
                packet(&mut render, id);
                packet(&mut render, snapshot);
                // A rejected fragment has no checked occurrences.
                let facts = run(super::program("types")?, &snapshot[4..]).unwrap_or_default();
                packet(&mut render, &facts);
            }
            _ => return Err("invalid LSP host operation".into()),
        }
        send(&mut out, &run(renderer, &render)?)?;
    }
    Ok(())
}

pub fn serve() -> Result<()> {
    session(io::stdin().lock(), io::stdout().lock())
}

#[cfg(test)]
mod tests;
