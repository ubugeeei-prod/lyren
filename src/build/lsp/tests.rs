use super::*;

#[test]
fn coordinates_and_atomic_edit_batches() {
    let mut doc = Document {
        version: 7,
        text: "a😃b\r\nc\rd\n".into(),
    };
    let pos = |line, character| Position { line, character };
    assert_eq!(pos(0, 2).offset(&doc.text), None);
    assert_eq!(pos(0, 3).offset(&doc.text), Some(5));
    assert_eq!(pos(1, 0).offset(&doc.text), Some(8));
    assert_eq!(pos(2, 0).offset(&doc.text), Some(10));
    assert_eq!(Position::at(&doc.text, 8), pos(1, 0));
    assert_eq!(Position::at(&doc.text, 12), pos(3, 0));
    let bad=parse(br#"[{"text":"new"},{"range":{"start":{"line":0,"character":0},"end":{"line":0,"character":4}},"text":"x"}]"#).unwrap();
    assert!(doc.change(8, &bad).is_none());
    assert_eq!(doc.version, 7);
    assert_eq!(doc.text, "a😃b\r\nc\rd\n");
    let edits=parse(br#"[{"range":{"start":{"line":0,"character":1},"end":{"line":0,"character":3}},"text":"xy"},{"range":{"start":{"line":0,"character":3},"end":{"line":1,"character":1}},"text":"!"}]"#).unwrap();
    assert!(doc.change(7, &edits).is_none());
    doc.change(8, &edits).unwrap();
    assert_eq!(doc.text, "axy!\rd\n");
}

fn replay(requests: &[&str]) -> Vec<Value> {
    let mut input = Vec::new();
    for req in requests {
        send(&mut input, req).unwrap();
    }
    let mut output = Vec::new();
    session(input.as_slice(), &mut output).unwrap();
    let mut output = output.as_slice();
    let mut messages = Vec::new();
    while let Some(bytes) = frame(&mut output).unwrap() {
        messages.push(parse(&bytes).unwrap())
    }
    messages
}

#[test]
fn wire_protocol() {
    let messages = replay(&[
        r#"{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"capabilities":{}}}"#,
        r#"{"jsonrpc":"2.0","method":"initialized","params":{}}"#,
        r#"{"jsonrpc":"2.0","method":"textDocument/didOpen","params":{"textDocument":{"uri":"file:///編集.lr","version":1,"text":"let f : u32 -> u32 = | _ -> ("}}}"#,
        r#"{"jsonrpc":"2.0","method":"textDocument/didChange","params":{"textDocument":{"uri":"file:///編集.lr","version":2},"contentChanges":[{"text":"let f : u32 -> u32 = | _ -> 0\nlet g : u32 -> u32 = | _ -> 1"}]}}"#,
        r#"{"jsonrpc":"2.0","id":"format","method":"textDocument/formatting","params":{"textDocument":{"uri":"file:///編集.lr"}}}"#,
        r#"{"jsonrpc":"2.0","method":"textDocument/didChange","params":{"textDocument":{"uri":"file:///編集.lr","version":3},"contentChanges":[{"range":{"start":{"line":1,"character":0},"end":{"line":1,"character":0}},"text":"\n"}]}}"#,
        r#"{"jsonrpc":"2.0","method":"textDocument/didClose","params":{"textDocument":{"uri":"file:///編集.lr"}}}"#,
        r#"{"jsonrpc":"2.0","id":2,"method":"shutdown"}"#,
        r#"{"jsonrpc":"2.0","method":"exit"}"#,
    ]);
    assert_eq!(messages.len(), 7);
    let diagnostics = |i: usize| {
        let params = messages[i].get("params").unwrap();
        assert_eq!(params.get("uri").unwrap().text(), Some("file:///編集.lr"));
        let Value::Array(items) = params.get("diagnostics").unwrap() else {
            panic!()
        };
        items
    };
    assert_eq!(
        diagnostics(1)[0].get("severity").unwrap().integer(),
        Some(1)
    );
    assert_eq!(diagnostics(2)[0].get("code").unwrap().text(), Some("L4"));
    let Value::Array(edits) = messages[3].get("result").unwrap() else {
        panic!()
    };
    assert!(edits[0]
        .get("newText")
        .unwrap()
        .text()
        .unwrap()
        .contains("0\n\nlet g"));
    assert!(diagnostics(4).is_empty());
    assert!(diagnostics(5).is_empty());
    assert!(matches!(messages[6].get("result"), Some(Value::Null)));
}

#[test]
fn malformed_and_uninitialized_requests() {
    let responses = replay(&["{", r#"{"jsonrpc":"2.0","method":"shutdown","id":12}"#]);
    for (item, code) in responses.iter().zip([-32700, -32002]) {
        assert_eq!(
            item.get("error").unwrap().get("code").unwrap().integer(),
            Some(code)
        );
    }
    for msg in [
        "Content-Length: 3\r\n\r\n{}",
        "Content-Length: 9000000\r\n\r\n",
        "Content-Length: 1\r\nContent-Length: 1\r\n\r\n1",
    ] {
        assert!(frame(&mut msg.as_bytes()).is_err());
    }
}
