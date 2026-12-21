//! Stdio adapter for the existing Lyren checker, formatter and linter.
mod json;

use self::json::{parse, quote, Value};
use super::{check_text, format_text, lint_text, records, Result};
use std::collections::BTreeMap;
use std::io::{self, BufRead, Read, Write};

const MAX: usize = 8 << 20;
const CAPABILITIES: &str = r#"{"capabilities":{"positionEncoding":"utf-16","textDocumentSync":{"openClose":true,"change":2},"documentFormattingProvider":true}}"#;

#[derive(Clone, Copy, Default, Debug, PartialEq, Eq)]
struct Position {
    line: usize,
    character: usize,
}

impl Position {
    fn read(pos: &Value) -> Option<Self> {
        Some(Self {
            line: pos.get("line")?.integer()?.try_into().ok()?,
            character: pos.get("character")?.integer()?.try_into().ok()?,
        })
    }
    fn json(self) -> String {
        format!(r#"{{"line":{},"character":{}}}"#, self.line, self.character)
    }
    fn offset(self, text: &str) -> Option<usize> {
        let mut p = Self::default();
        let mut iter = text.char_indices().peekable();
        while let Some((i, c)) = iter.next() {
            if p == self {
                return Some(i);
            }
            if c == '\r' || c == '\n' {
                if c == '\r' {
                    iter.next_if(|(_, n)| *n == '\n');
                }
                p.line += 1;
                p.character = 0;
            } else {
                p.character += c.len_utf16()
            }
            if p.line > self.line {
                return None;
            }
        }
        (p == self).then_some(text.len())
    }
    fn at(text: &str, mut end: usize) -> Self {
        end = end.min(text.len());
        while !text.is_char_boundary(end) {
            end -= 1
        }
        let mut p = Self::default();
        let mut iter = text[..end].chars().peekable();
        while let Some(c) = iter.next() {
            if c == '\r' || c == '\n' {
                if c == '\r' {
                    iter.next_if_eq(&'\n');
                }
                p.line += 1;
                p.character = 0;
            } else {
                p.character += c.len_utf16()
            }
        }
        p
    }
}

#[derive(Debug)]
struct Document {
    version: i32,
    text: String,
}

impl Document {
    fn change(&mut self, version: i32, changes: &Value) -> Option<()> {
        let Value::Array(items) = changes else {
            return None;
        };
        if self.version >= version || items.is_empty() {
            return None;
        }
        // Every range is relative to the preceding edit in this notification.
        let mut next = self.text.clone();
        for edit in items {
            let s = edit.get("text")?.text()?;
            if let Some(range) = edit.get("range") {
                let start = Position::read(range.get("start")?)?.offset(&next)?;
                let end = Position::read(range.get("end")?)?.offset(&next)?;
                if start > end {
                    return None;
                }
                next.replace_range(start..end, s);
            } else {
                next = s.to_owned()
            }
            if next.len() > MAX {
                return None;
            }
        }
        *self = Self {
            version,
            text: next,
        };
        Some(())
    }
    fn diagnostics(&self, uri: &str) -> Result<Vec<String>> {
        let mut output = Vec::new();
        let text = &self.text;
        let bytes = text.as_bytes();
        let result = if uri.ends_with(".config.lr") {
            records(text).map(|_| ())
        } else if text.lines().any(|line| line.trim() == "env.test (") {
            // A suite is a separate source form. Never run tests while editing.
            Ok(())
        } else {
            check_text(bytes).map(|_| ())
        };
        if let Err(e) = result {
            let message = e.to_string();
            let detail = message.split_whitespace().last().unwrap_or("check");
            let (code, index) = detail.split_once('@').unwrap_or(("check", "0"));
            let p = Position::at(text, index.parse().unwrap_or_default());
            output.push(diagnostic(p, 1, code, &message));
        }
        let lint = String::from_utf8(lint_text(bytes)?)?;
        // lint.lr reports one-based byte columns and treats CRLF as one break.
        let mut lines = vec![0];
        let mut indices = text.char_indices().peekable();
        while let Some((i, c)) = indices.next() {
            if c == '\r' && indices.next_if(|(_, x)| *x == '\n').is_some() {
                lines.push(i + 2)
            } else if matches!(c, '\n' | '\r') {
                lines.push(i + 1)
            }
        }
        for item in lint.lines().take(200) {
            let Some((code, at)) = item.split_once('@') else {
                continue;
            };
            let Some((line, col)) = at.split_once(':') else {
                continue;
            };
            let i = line.parse::<usize>()?.saturating_sub(1);
            let start = *lines.get(i).unwrap_or(&0);
            let end = start + col.parse::<usize>()?.saturating_sub(1);
            let p = Position::at(text, end);
            let message = match code {
                "L1" => "Reduce nested parentheses",
                "L2" => "Reduce nested matches",
                "L3" => "Start each arm on a new line",
                "L4" => "Separate top-level declarations with a blank line",
                "L5" => "File exceeds the lint input limit",
                _ => code,
            };
            output.push(diagnostic(p, 2, code, message))
        }
        Ok(output)
    }
    fn format(&self) -> Result<String> {
        let output = String::from_utf8(format_text(self.text.as_bytes())?)?;
        if output == self.text {
            return Ok("[]".into());
        }
        let end = Position::at(&self.text, self.text.len());
        Ok(format!(
            r#"[{{"range":{{"start":{},"end":{}}},"newText":{}}}]"#,
            Position::default().json(),
            end.json(),
            quote(&output)
        ))
    }
}

fn diagnostic(p: Position, severity: u8, code: &str, message: &str) -> String {
    let pos = p.json();
    format!(
        r#"{{"range":{{"start":{pos},"end":{pos}}},"source":"lr","severity":{severity},"code":{},"message":{}}}"#,
        quote(code),
        quote(message)
    )
}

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

fn send(out: &mut impl Write, body: &str) -> Result<()> {
    write!(out, "Content-Length: {}\r\n\r\n{}", body.len(), body)?;
    out.flush()?;
    Ok(())
}

fn error(out: &mut impl Write, id: &str, code: i32, message: &str) -> Result<()> {
    send(
        out,
        &format!(
            r#"{{"jsonrpc":"2.0","id":{id},"error":{{"code":{code},"message":{}}}}}"#,
            quote(message)
        ),
    )
}

fn publish(out: &mut impl Write, uri: &str, doc: Option<&Document>) -> Result<()> {
    let (version, items) = match doc {
        Some(doc) => (
            format!(r#","version":{}"#, doc.version),
            doc.diagnostics(uri)?.join(","),
        ),
        None => (String::new(), String::new()),
    };
    send(
        out,
        &format!(
            r#"{{"jsonrpc":"2.0","method":"textDocument/publishDiagnostics","params":{{"uri":{}{version},"diagnostics":[{items}]}}}}"#,
            quote(uri)
        ),
    )
}

fn session(mut input: impl BufRead, mut out: impl Write) -> Result<()> {
    let mut docs = BTreeMap::<String, Document>::new();
    let mut initialized = false;
    let mut shutdown = false;
    while let Some(body) = frame(&mut input)? {
        let Some(msg) = parse(&body) else {
            error(&mut out, "null", -32700, "Parse error")?;
            continue;
        };
        let Some(method) = msg.get("method").and_then(Value::text) else {
            if msg.get("result").is_none() && msg.get("error").is_none() {
                error(&mut out, "null", -32600, "Invalid Request")?
            }
            continue;
        };
        let id = msg.get("id").and_then(Value::id);
        if msg.get("jsonrpc").and_then(Value::text) != Some("2.0")
            || (msg.get("id").is_some() && id.is_none())
        {
            error(&mut out, "null", -32600, "Invalid Request")?;
            continue;
        }
        if method == "exit" && id.is_none() {
            if !shutdown {
                return Err("exit without shutdown".into());
            }
            return Ok(());
        }
        let params = msg.get("params").unwrap_or(&Value::Null);
        let file = params.get("textDocument").unwrap_or(&Value::Null);
        let uri = file.get("uri").and_then(Value::text);
        if let Some(id) = id {
            let result = match method {
                "initialize" if !initialized => {
                    initialized = true;
                    CAPABILITIES.to_string()
                }
                _ if !initialized => {
                    error(&mut out, &id, -32002, "Server not initialized")?;
                    continue;
                }
                _ if shutdown || method == "initialize" => {
                    error(&mut out, &id, -32600, "Invalid Request")?;
                    continue;
                }
                "shutdown" => {
                    shutdown = true;
                    "null".into()
                }
                "textDocument/formatting" => {
                    let Some(doc) = uri.and_then(|uri| docs.get(uri)) else {
                        error(&mut out, &id, -32602, "Document is not open")?;
                        continue;
                    };
                    match doc.format() {
                        Ok(result) => result,
                        Err(e) => {
                            error(&mut out, &id, -32603, &e.to_string())?;
                            continue;
                        }
                    }
                }
                _ => {
                    error(&mut out, &id, -32601, "Method not found")?;
                    continue;
                }
            };
            send(
                &mut out,
                &format!(r#"{{"jsonrpc":"2.0","id":{id},"result":{result}}}"#),
            )?;
            continue;
        }
        if !initialized || shutdown {
            continue;
        }
        let Some(uri) = uri else { continue };
        let version = file.get("version").and_then(Value::integer);
        match method {
            "textDocument/didOpen" => {
                let (Some(version), Some(text)) = (version, file.get("text").and_then(Value::text))
                else {
                    continue;
                };
                if docs.contains_key(uri) {
                    continue;
                }
                docs.insert(
                    uri.into(),
                    Document {
                        version,
                        text: text.into(),
                    },
                );
            }
            "textDocument/didChange" => {
                let (Some(doc), Some(version), Some(changes)) =
                    (docs.get_mut(uri), version, params.get("contentChanges"))
                else {
                    continue;
                };
                if doc.change(version, changes).is_none() {
                    continue;
                }
            }
            "textDocument/didClose" => {
                docs.remove(uri);
            }
            _ => continue,
        }
        publish(&mut out, uri, docs.get(uri))?;
    }
    Ok(())
}

pub fn serve() -> Result<()> {
    session(io::stdin().lock(), io::stdout().lock())
}

#[cfg(test)]
mod tests;
