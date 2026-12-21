use super::*;
fn replay(requests: &[&str]) -> Vec<String> {
    let mut input = Vec::new();
    for req in requests {
        send(&mut input, req.as_bytes()).unwrap();
    }
    let mut output = Vec::new();
    session(input.as_slice(), &mut output).unwrap();
    let mut output = output.as_slice();
    let mut messages = Vec::new();
    while let Some(bytes) = frame(&mut output).unwrap() {
        messages.push(String::from_utf8(bytes).unwrap())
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
    for i in [1, 2, 4, 5] {
        assert!(messages[i].contains("file:///編集.lr"));
    }
    assert!(messages[1].contains(r#""severity":1"#));
    assert!(messages[2].contains(r#""code":"L4""#));
    assert!(messages[3].contains(r#"0\n\nlet g"#));
    assert!(messages[4].contains(r#""diagnostics":[]"#));
    assert!(messages[5].contains(r#""diagnostics":[]"#));
    assert_eq!(messages[6], r#"{"jsonrpc":"2.0","id":2,"result":null}"#);
}

const INIT: &str = r#"{"jsonrpc":"2.0","id":1,"method":"initialize"}"#;

#[test]
fn escaped_json_and_protocol_errors() {
    let messages = replay(&[
        r#""\ud800""#,
        r#""\udeff""#,
        "01",
        "[1,]",
        "true false",
        r#"{"x":1,"\u0078":2}"#,
        "{",
        r#"{"jsonrpc":"2.0","method":"shutdown","id":12}"#,
        r#"{"jsonrpc":"2.0","id":"\uD83D\uDE03\n\\\"","method":"initialize","params":{"ratio":1.01e-1}}"#,
        r#"{"jsonrpc":"2.0","method":"nope","id":2}"#,
        r#"{"jsonrpc":"2.0","method":"shutdown","id":3}"#,
        INIT,
    ]);
    assert_eq!(messages.len(), 12);
    for error in &messages[..7] {
        assert!(error.contains(r#""code":-32700"#), "{error}");
    }
    assert!(messages[7].contains("-32002"));
    assert!(messages[8].contains(r#""id":"😃\n\\\"""#));
    assert!(messages[9].contains("-32601"));
    assert!(messages[10].contains(r#""result":null"#));
    assert!(messages[11].contains("-32600"));
}

#[test]
fn coordinates_and_atomic_edit_batches() {
    let messages = replay(&[
        INIT,
        r#"{"jsonrpc":"2.0","method":"textDocument/didOpen","params":{"textDocument":{"uri":"x","version":7,"text":"// a😃b\r\n// c\rd\nlet f : u32 -> u32 = | _ -> 0\nlet g : u32 -> u32 = | _ -> 1"}}}"#,
        r#"{"jsonrpc":"2.0","method":"textDocument/didChange","params":{"textDocument":{"uri":"x","version":7},"contentChanges":[{"text":"stale"}]}}"#,
        r#"{"jsonrpc":"2.0","method":"textDocument/didChange","params":{"textDocument":{"uri":"x","version":8},"contentChanges":[{"text":"new"},{"range":{"start":{"line":0,"character":0},"end":{"line":0,"character":4}},"text":"x"}]}}"#,
        r#"{"jsonrpc":"2.0","method":"textDocument/didChange","params":{"textDocument":{"uri":"x","version":8},"contentChanges":[{"range":{"start":{"line":0,"character":5},"end":{"line":0,"character":6}},"text":"bad"}]}}"#,
        r#"{"jsonrpc":"2.0","method":"textDocument/didChange","params":{"textDocument":{"uri":"x","version":8},"contentChanges":[{"range":{"start":{"line":0,"character":4},"end":{"line":0,"character":6}},"text":"xyz"},{"range":{"start":{"line":0,"character":7},"end":{"line":2,"character":1}},"text":"!"}]}}"#,
        r#"{"jsonrpc":"2.0","method":"textDocument/formatting","id":"f","params":{"textDocument":{"uri":"x"}}}"#,
    ]);
    assert_eq!(messages.len(), 4, "{messages:?}");
    assert!(messages[2].contains(r#""version":8"#));
    assert!(messages[3].contains("// axyz!"), "{}", messages[3]);
    assert!(
        messages[3].contains(r#""end":{"line":2,"character":29}"#),
        "{}",
        messages[3]
    );
}

#[test]
fn independent_documents() {
    let format = r#"{"jsonrpc":"2.0","method":"textDocument/formatting","id":2,"params":{"textDocument":{"uri":"t"}}}"#;
    let messages = replay(&[
        INIT,
        r#"{"jsonrpc":"2.0","method":"textDocument/didOpen","params":{"textDocument":{"uri":"t","version":-3,"text":"env.test (\n)"}}}"#,
        r#"{"jsonrpc":"2.0","method":"textDocument/didOpen","params":{"textDocument":{"uri":"file:///.config.lr","version":1,"text":"invalid"}}}"#,
        format,
        r#"{"jsonrpc":"2.0","method":"textDocument/didClose","params":{"textDocument":{"uri":"t"}}}"#,
        format,
    ]);
    assert_eq!(messages.len(), 6);
    assert!(messages[1].contains(r#""version":-3,"diagnostics":[]"#));
    assert!(messages[2].contains(r#""severity":1"#));
    assert!(messages[3].contains(r#""result":"#));
    assert!(messages[5].contains("-32602"));
}

#[test]
fn malformed_transport() {
    for msg in [
        "Content-Length: 3\r\n\r\n{}",
        "Content-Length: 9000000\r\n\r\n",
        "Content-Length: 1\r\nContent-Length: 1\r\n\r\n1",
    ] {
        assert!(frame(&mut msg.as_bytes()).is_err());
    }
}

#[test]
fn bad_input_does_not_poison_the_session() {
    let mut input = Vec::new();
    send(&mut input, &[0xff]).unwrap();
    send(&mut input, &vec![b' '; 262145]).unwrap();
    send(&mut input, INIT.as_bytes()).unwrap();
    send(&mut input, br#"{"jsonrpc":"2.0","method":"exit"}"#).unwrap();
    let mut output = Vec::new();
    let err = session(input.as_slice(), &mut output).unwrap_err();
    assert_eq!(err.to_string(), "exit before shutdown");
    let mut stream = output.as_slice();
    for expected in ["-32700", "-32600", "capabilities"] {
        let msg = String::from_utf8(frame(&mut stream).unwrap().unwrap()).unwrap();
        assert!(msg.contains(expected), "{msg}");
    }
    assert!(stream.is_empty());
}
