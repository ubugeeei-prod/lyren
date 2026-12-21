// A native stand-in for a versioned executable. No shell or script engine.
fn main() {
    let args: Vec<_> = std::env::args().skip(1).collect();
    if args.first().is_some_and(|arg| arg == "validate") {
        use std::io::Read;
        let mut input = Vec::new();
        std::io::stdin().read_to_end(&mut input).unwrap();
        assert!(input.starts_with(b"\0asm"));
        let path = std::env::var_os("PATH").unwrap();
        assert!(std::env::split_paths(&path)
            .next()
            .unwrap()
            .ends_with("validator/1/bin"));
        return;
    }
    match args.last().map(String::as_str) {
        Some("PATH") => println!("{}", std::env::var("PATH").unwrap()),
        Some("cwd") => println!("{}", std::env::current_dir().unwrap().display()),
        Some("fail") => std::process::exit(23),
        Some("") => println!("{args:?}"),
        _ => println!("{}", args.join(" ")),
    }
}
