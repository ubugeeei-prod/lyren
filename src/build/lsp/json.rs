// JSON-RPC transport only. Keep number lexemes intact, especially request ids.
use std::collections::BTreeMap;

#[derive(Debug)]
pub enum Value {
    Object(BTreeMap<String, Value>),
    Array(Vec<Value>),
    String(String),
    Number(String),
    Null,
    Bool,
}
impl Value {
    pub fn get(&self, key: &str) -> Option<&Self> {
        if let Self::Object(fields) = self {
            fields.get(key)
        } else {
            None
        }
    }
    pub fn text(&self) -> Option<&str> {
        if let Self::String(text) = self {
            Some(text)
        } else {
            None
        }
    }
    pub fn integer(&self) -> Option<i32> {
        if let Self::Number(n) = self {
            n.parse().ok()
        } else {
            None
        }
    }
    pub fn id(&self) -> Option<String> {
        match self {
            Self::String(id) => Some(quote(id)),
            Self::Number(n) if self.integer().is_some() => Some(n.clone()),
            _ => None,
        }
    }
}

pub fn quote(text: &str) -> String {
    use std::fmt::Write;
    let mut s = String::from("\"");
    for c in text.chars() {
        match c {
            '"' => s.push_str("\\\""),
            '\\' => s.push_str("\\\\"),
            '\n' => s.push_str("\\n"),
            '\r' => s.push_str("\\r"),
            '\t' => s.push_str("\\t"),
            '\0'..='\x1f' => write!(s, "\\u{:04x}", c as u32).unwrap(),
            _ => s.push(c),
        }
    }
    s.push('"');
    s
}

struct Reader<'a>(std::iter::Peekable<std::str::Chars<'a>>);

impl Reader<'_> {
    fn take(&mut self, c: char) -> bool {
        self.0.next_if_eq(&c).is_some()
    }
    fn spaces(&mut self) {
        while self
            .0
            .next_if(|c| matches!(c, ' ' | '\n' | '\t' | '\r'))
            .is_some()
        {}
    }
    fn hex(&mut self) -> Option<u32> {
        let mut n = 0;
        for _ in 0..4 {
            n = n * 16 + self.0.next()?.to_digit(16)?;
        }
        Some(n)
    }
    fn unicode(&mut self) -> Option<char> {
        let hi = self.hex()?;
        if !(0xd800..=0xdbff).contains(&hi) {
            return char::from_u32(hi);
        }
        if !self.take('\\') || !self.take('u') {
            return None;
        }
        let lo = self.hex()?;
        if !(0xdc00..=0xdfff).contains(&lo) {
            return None;
        }
        char::from_u32(0x10000 + (hi - 0xd800) * 1024 + lo - 0xdc00)
    }
    fn string(&mut self) -> Option<String> {
        if !self.take('"') {
            return None;
        }
        let mut s = String::new();
        loop {
            s.push(match self.0.next()? {
                '"' => return Some(s),
                '\\' => match self.0.next()? {
                    c @ ('\\' | '"' | '/') => c,
                    'n' => '\n',
                    'r' => '\r',
                    't' => '\t',
                    'b' => '\x08',
                    'f' => '\x0c',
                    'u' => self.unicode()?,
                    _ => return None,
                },
                '\0'..='\x1f' => return None,
                c => c,
            })
        }
    }
    fn digits(&mut self, s: &mut String) -> Option<()> {
        let start = s.len();
        while let Some(c) = self.0.next_if(char::is_ascii_digit) {
            s.push(c)
        }
        (start < s.len()).then_some(())
    }
    fn number(&mut self) -> Option<Value> {
        let mut n = String::new();
        if self.take('-') {
            n.push('-')
        }
        if self.take('0') {
            n.push('0')
        } else {
            self.digits(&mut n)?
        }
        if self.take('.') {
            n.push('.');
            self.digits(&mut n)?
        }
        if self.take('E') || self.take('e') {
            n.push('e');
            if let Some(sign) = self.0.next_if(|c| matches!(c, '+' | '-')) {
                n.push(sign)
            }
            self.digits(&mut n)?;
        }
        Some(Value::Number(n))
    }
    fn value(&mut self, depth: u32) -> Option<Value> {
        if depth > 64 {
            return None;
        }
        self.spaces();
        if self.take('{') {
            let mut map = BTreeMap::new();
            self.spaces();
            if !self.take('}') {
                loop {
                    self.spaces();
                    let name = self.string()?;
                    self.spaces();
                    if !self.take(':') || map.insert(name, self.value(depth + 1)?).is_some() {
                        return None;
                    }
                    self.spaces();
                    if self.take('}') {
                        break;
                    }
                    if !self.take(',') {
                        return None;
                    }
                }
            }
            return Some(Value::Object(map));
        }
        if self.take('[') {
            let mut values = Vec::new();
            self.spaces();
            if !self.take(']') {
                loop {
                    values.push(self.value(depth + 1)?);
                    self.spaces();
                    if self.take(']') {
                        break;
                    }
                    if !self.take(',') {
                        return None;
                    }
                }
            }
            return Some(Value::Array(values));
        }
        if self.0.peek() == Some(&'"') {
            return self.string().map(Value::String);
        }
        for (word, value) in [
            ("true", Value::Bool),
            ("false", Value::Bool),
            ("null", Value::Null),
        ] {
            if self.0.peek() == word.chars().next().as_ref() {
                return word.chars().all(|c| self.take(c)).then_some(value);
            }
        }
        self.number()
    }
}

pub fn parse(bytes: &[u8]) -> Option<Value> {
    let mut r = Reader(std::str::from_utf8(bytes).ok()?.chars().peekable());
    let value = r.value(0)?;
    r.spaces();
    r.0.next().is_none().then_some(value)
}

#[test]
fn escaped_json() {
    let valid = br#"{"uri":"\uD83D\uDE03\n\\\"","capabilities":{"ratio":1.01e-1}}"#;
    let value = parse(valid).unwrap();
    assert_eq!(value.get("uri").unwrap().text(), Some("😃\n\\\""));
    for bad in [
        r#""\ud800""#,
        r#""\udeff""#,
        "01",
        "[1,]",
        "true false",
        r#"{"x":1,"x":2}"#,
    ] {
        assert!(parse(bad.as_bytes()).is_none())
    }
}
