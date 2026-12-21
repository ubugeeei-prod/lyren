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

fn hover(line: u32, character: u32) -> String {
    format!(
        r#"{{"jsonrpc":"2.0","method":"textDocument/hover","id":"h\"","params":{{"textDocument":{{"uri":"x"}},"position":{{"line":{line},"character":{character}}}}}}}"#
    )
}

fn assert_hover(reply: &str, value: &str, line: u32, start: u32, end: u32) {
    assert_eq!(
        reply,
        format!(
            r#"{{"jsonrpc":"2.0","id":"h\"","result":{{"contents":{{"kind":"plaintext","value":"{value}"}},"range":{{"start":{{"line":{line},"character":{start}}},"end":{{"line":{line},"character":{end}}}}}}}}}"#
        )
    );
}

const NO_HOVER: &str = r#"{"jsonrpc":"2.0","id":"h\"","result":null}"#;

#[test]
fn hover_uses_latest_accepted_snapshot() {
    let messages = replay(&[
        INIT,
        r#"{"jsonrpc":"2.0","method":"textDocument/didOpen","params":{"textDocument":{"uri":"x","version":1,"text":"let pick : u32 -> u32 =\r\n  | seed -> (\r\n    let pair : (u32, bool) = (seed, true);\r\n    let copy = (pair, true);\r\n    seed\r\n  )"}}}"#,
        &hover(0, 4),
        &hover(2, 10),
        &hover(3, 19),
        &hover(3, 20),
        &hover(3, 9),
        r#"{"jsonrpc":"2.0","method":"textDocument/didChange","params":{"textDocument":{"uri":"x","version":2},"contentChanges":[{"range":{"start":{"line":3,"character":22},"end":{"line":3,"character":26}},"text":"42"}]}}"#,
        r#"{"jsonrpc":"2.0","method":"textDocument/didChange","params":{"textDocument":{"uri":"x","version":1},"contentChanges":[{"text":"stale"}]}}"#,
        &hover(3, 9),
        &hover(4, 7),
        r#"{"jsonrpc":"2.0","method":"textDocument/didClose","params":{"textDocument":{"uri":"x"}}}"#,
        &hover(3, 9),
    ]);
    assert_eq!(messages.len(), 12, "{messages:?}");
    assert!(messages[0].contains(r#""hoverProvider":true"#));
    assert_hover(&messages[2], "pick : u32 -> u32", 0, 4, 8);
    assert_hover(&messages[3], "pair : (u32, bool)", 2, 8, 12);
    assert_hover(&messages[4], "pair : (u32, bool)", 3, 16, 20);
    assert_eq!(messages[5], NO_HOVER);
    assert_hover(&messages[6], "copy : ((u32, bool), bool)", 3, 8, 12);
    assert_hover(&messages[8], "copy : ((u32, bool), u32)", 3, 8, 12);
    assert_hover(&messages[9], "seed : u32", 4, 4, 8);
    assert!(messages[11].contains("-32602"));
}

#[test]
fn hover_drops_old_facts_and_recovers_after_incomplete_input() {
    let messages = replay(&[
        INIT,
        r#"{"jsonrpc":"2.0","method":"textDocument/didOpen","params":{"textDocument":{"uri":"x","version":1,"text":"let wrap : u32 -> u32 = | x -> x"}}}"#,
        &hover(0, 5),
        r#"{"jsonrpc":"2.0","method":"textDocument/didChange","params":{"textDocument":{"uri":"x","version":2},"contentChanges":[{"text":"let wrap : u32 -> u32 = | x -> ("}]}}"#,
        &hover(0, 5),
        r#"{"jsonrpc":"2.0","method":"textDocument/didChange","params":{"textDocument":{"uri":"x","version":3},"contentChanges":[{"text":"let wrap : u32 -> u32 = | x -> true"}]}}"#,
        &hover(0, 5),
        r#"{"jsonrpc":"2.0","method":"textDocument/didChange","params":{"textDocument":{"uri":"x","version":4},"contentChanges":[{"text":"let maybe := (\n  | none\n  | some u32\n)\n\nlet wrap : u32 -> maybe =\n  | x -> some x\n\nlet call : u32 -> maybe =\n  | x -> wrap x"}]}}"#,
        &hover(1, 4),
        &hover(6, 11),
        &hover(9, 10),
    ]);
    assert_eq!(messages.len(), 11, "{messages:?}");
    assert_hover(&messages[2], "wrap : u32 -> u32", 0, 4, 8);
    for i in [3, 5] {
        assert!(messages[i].contains(r#""severity":1"#));
        assert_eq!(messages[i + 1], NO_HOVER);
    }
    assert_hover(&messages[8], "none : maybe", 1, 4, 8);
    assert_hover(&messages[9], "some : u32 -> maybe", 6, 9, 13);
    assert_hover(&messages[10], "wrap : u32 -> maybe", 9, 9, 13);
}

#[test]
fn hover_distinguishes_identical_spellings() {
    let messages = replay(&[
        INIT,
        r#"{"jsonrpc":"2.0","method":"textDocument/didOpen","params":{"textDocument":{"uri":"x","version":1,"text":"let first : u32 -> u32 =\n  | item -> item\n\nlet second : bool -> bool =\n  | item -> item // item"}}}"#,
        &hover(1, 13),
        &hover(4, 13),
        &hover(4, 20),
    ]);
    assert_hover(&messages[2], "item : u32", 1, 12, 16);
    assert_hover(&messages[3], "item : bool", 4, 12, 16);
    assert_eq!(messages[4], NO_HOVER);
}

#[test]
fn hover_translates_utf16_and_checks_fact_boundaries() {
    // C0 accepts ASCII only. Inject a fact to exercise both directions
    // of the LSP conversion independently of that restriction.
    let mut snapshot = 1u32.to_le_bytes().to_vec();
    snapshot.extend_from_slice("a\r\n😃字 item".as_bytes());
    let route = |col| {
        let mut input = vec![1, 1];
        packet(&mut input, hover(1, col).as_bytes());
        packet(&mut input, &snapshot);
        run(super::super::program("lsp_server").unwrap(), &input).unwrap()
    };
    let split = route(1);
    assert_eq!(&split[1..], NO_HOVER.as_bytes());
    let action = route(5);
    assert_eq!(&action[..5], &[12, 12, 0, 0, 0]);
    let render = |facts: &[u8]| {
        let mut input = action[..5].to_vec();
        packet(&mut input, &action[5..]);
        packet(&mut input, &snapshot);
        packet(&mut input, facts);
        let reply = run(super::super::program("lsp_render").unwrap(), &input).unwrap();
        String::from_utf8(reply).unwrap()
    };
    assert_hover(&render(b"11\titem\tbool\n"), "item : bool", 1, 4, 8);
    for bad in [
        "broken\n",
        "11x\titem\tbool\n",
        "11\titem\t\n",
        "11\titem\tbool\textra\n",
        "11\tname\tbool\n",
        "11\tother\tbool\n",
        "11\titem\tbool",
        "4294967307\titem\tbool\n",
    ] {
        assert_eq!(render(bad.as_bytes()), NO_HOVER, "{bad}");
    }
}

#[test]
fn malformed_hover_positions_always_get_a_reply() {
    let messages = replay(&[
        INIT,
        r#"{"jsonrpc":"2.0","method":"textDocument/didOpen","params":{"textDocument":{"uri":"x","version":1,"text":"let id : u32 -> u32 = | x -> x"}}}"#,
        r#"{"jsonrpc":"2.0","method":"textDocument/hover","id":2,"params":{"textDocument":{"uri":"x"}}}"#,
        &hover(0, 4).replace("\"line\":0", "\"line\":-1"),
        &hover(0, 4).replace(":4", ":4.2"),
        &hover(0, 4).replace(":4", ":\"4\""),
        &hover(0, u32::MAX),
        &hover(1, 0),
        &hover(0, 80),
        &hover(0, 0),
        &hover(0, 4),
    ]);
    assert_eq!(messages.len(), 11, "{messages:?}");
    for msg in &messages[2..7] {
        assert!(msg.contains("-32602"), "{msg}");
    }
    for msg in &messages[7..10] {
        assert_eq!(msg, NO_HOVER);
    }
    assert_hover(&messages[10], "id : u32 -> u32", 0, 4, 6);
}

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

#[test]
fn hover_reports_inferred_clause_types() {
    let replies = replay(&[
        INIT,
        r#"{"jsonrpc":"2.0","method":"textDocument/didOpen","params":{"textDocument":{"uri":"x","version":1,"text":"let double :=\n  | (x : u32) -> x + x\n"}}}"#,
        &hover(0, 5),
        &hover(1, 5),
        &hover(1, 17),
    ]);
    assert!(replies[1].contains(r#""diagnostics":[]"#), "{replies:?}");
    assert_hover(&replies[2], "double : u32 -> u32", 0, 4, 10);
    assert_hover(&replies[3], "x : u32", 1, 5, 6);
    assert_hover(&replies[4], "x : u32", 1, 17, 18);
}
