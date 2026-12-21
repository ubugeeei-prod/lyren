//! Bootstrap reader for independently compressed B0 tools. Each entry has
//! packed length, instruction count and two eight-byte checksums.
use super::{checksum, image, lsp, Result};

pub(super) const MAGIC: &[u8; 4] = b"LRA\x01";

fn take<'a>(bytes: &mut &'a [u8], n: usize) -> Result<&'a [u8]> {
    let (prefix, tail) = bytes.split_at_checked(n).ok_or("truncated tool archive")?;
    *bytes = tail;
    Ok(prefix)
}

fn size(bytes: &mut &[u8]) -> Result<usize> {
    Ok(u32::from_le_bytes(take(bytes, 4)?.try_into()?) as usize)
}

fn expand(mut data: &[u8], count: usize) -> Result<Vec<u8>> {
    if !(1..=image::LIMIT).contains(&count) {
        return Err("invalid tool size".into());
    }
    let mut out = Vec::with_capacity(image::HEADER.len() + image::WIDTH * count);
    out.extend_from_slice(image::HEADER);
    for _ in 0..count {
        let tag = take(&mut data, 1)?[0];
        let (op, arg) = match tag {
            1 => (1, u32::from_le_bytes(take(&mut data, 4)?.try_into()?)),
            12..=14 => (
                tag,
                u16::from_le_bytes(take(&mut data, 2)?.try_into()?) as u32,
            ),
            20..=159 => (1, u32::from(tag - 20)),
            160..=255 => (14, u32::from(tag - 160)),
            _ => (tag, 0),
        };
        if (12..=14).contains(&op) && arg as usize >= count {
            return Err("invalid tool branch target".into());
        }
        out.push(op);
        out.extend_from_slice(&arg.to_le_bytes());
    }
    if !data.is_empty() {
        return Err("trailing tool data".into());
    }
    Ok(out)
}

pub(super) fn load(archive: &[u8], index: usize, source: [u8; 8]) -> Result<Vec<u8>> {
    let mut rest = archive.strip_prefix(MAGIC).ok_or("invalid tool archive")?;
    for i in 0..super::UNITS.len() {
        let len = size(&mut rest)?;
        let count = size(&mut rest)?;
        let key = take(&mut rest, 8)?;
        let digest = take(&mut rest, 8)?;
        let data = take(&mut rest, len)?;
        if i == index {
            if key != source {
                return Err("stale tool".into());
            }
            let image = expand(data, count)?;
            if checksum(&image) != digest {
                return Err("corrupt tool".into());
            }
            return Ok(image);
        }
    }
    Err("tool missing from archive".into())
}

#[cfg(test)]
mod tests {
    #[cfg(lr_packed)]
    use super::super::program;
    use super::super::{run, C0};
    use super::*;
    use std::sync::OnceLock;

    fn encode(input: &[u8]) -> Result<Vec<u8>> {
        static PACK: OnceLock<Vec<u8>> = OnceLock::new();
        let encoder = PACK.get_or_init(|| run(C0, include_bytes!("pack.lr")).unwrap());
        run(encoder, input)
    }

    fn image(records: &[(u8, u32)]) -> Vec<u8> {
        let mut image = image::HEADER.to_vec();
        for &(tag, arg) in records {
            image.push(tag);
            image.extend_from_slice(&arg.to_le_bytes());
        }
        image
    }

    #[test]
    fn tags_and_boundaries() {
        let mut ops = vec![
            (1, 0),
            (1, 139),
            (1, 140),
            (1, u32::MAX),
            (14, 0),
            (14, 95),
            (14, 96),
        ];
        ops.extend((0..20).map(|op| (op, 0)));
        ops.resize(97, (0, 0));
        let raw = image(&ops);
        let encoded = encode(&raw).unwrap();
        assert_eq!(
            &encoded[..17],
            &[20, 159, 1, 140, 0, 0, 0, 1, 255, 255, 255, 255, 160, 255, 14, 96, 0]
        );
        assert_eq!(expand(&encoded, ops.len()).unwrap(), raw);
    }

    #[test]
    fn last_address_and_instruction_limit() {
        let mut code = vec![(0, 0); image::LIMIT];
        code[0] = (12, 65535);
        let raw = image(&code);
        let encoded = encode(&raw).unwrap();
        assert_eq!(&encoded[..3], &[12, 255, 255]);
        assert!(expand(&encoded, image::LIMIT).unwrap() == raw);
        code.push((0, 0));
        assert!(encode(&image(&code)).is_err());
    }

    #[test]
    fn malformed_images_and_records() {
        for bad in [
            b"LB0\x02".to_vec(),
            image(&[]),
            b"LB0\x01\x01\x00".to_vec(),
            image(&[(20, 0)]),
            image(&[(0, 1)]),
            image(&[(13, 1)]),
            image(&[(14, u32::MAX)]),
        ] {
            assert!(encode(&bad).is_err());
        }
        for bad in [&[0, 0][..], &[1, 0, 0, 0], &[12, 0], &[14, 2, 0], &[161]] {
            assert!(expand(bad, 1).is_err());
        }
        assert!(expand(&[], 0).is_err());
        assert!(expand(&[], 65537).is_err());
    }

    #[test]
    fn archive_rejects_truncation_stale_keys_and_changed_payloads() {
        let mut bytes = MAGIC.to_vec();
        let original = image(&[(0, 0)]);
        let key = checksum("example");
        bytes.extend(1u32.to_le_bytes());
        bytes.extend(1u32.to_le_bytes());
        bytes.extend(key);
        bytes.extend(checksum(&original));
        bytes.push(0);
        for end in 0..bytes.len() {
            assert!(load(&bytes[..end], 0, key).is_err());
        }
        assert_eq!(load(&bytes, 0, key).unwrap(), original);
        assert!(load(&bytes, 1, key).is_err());
        assert!(load(&bytes, 0, checksum("changed")).is_err());
        *bytes.last_mut().unwrap() = 2;
        assert!(load(&bytes, 0, key).is_err());
    }

    #[cfg(lr_packed)]
    #[test]
    fn packed_tools_decode_once() {
        for &(name, _) in UNITS {
            let first = program(name).unwrap();
            image::decode(first).unwrap();
            assert!(std::ptr::eq(first, program(name).unwrap()));
        }
    }
}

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

// Keep the same source order as //bootstrap:core.
macro_rules! core_source {
    () => {
        concat!(
            include_str!("../bootstrap/c0/core/lexer.lr"),
            include_str!("../bootstrap/c0/core/image.lr"),
            include_str!("../bootstrap/c0/core/signatures.lr"),
            include_str!("../bootstrap/c0/core/expressions.lr"),
            include_str!("../bootstrap/c0/core/variants.lr"),
            include_str!("../bootstrap/c0/core/emit.lr"),
            include_str!("../bootstrap/c0/core/clauses.lr"),
        )
    };
}

const DRIVER: &str = concat!(
    core_source!(),
    "\n",
    include_str!("../compiler/backends/native/linux_x64.lr"),
    "\n",
    include_str!("build_entry.lr")
);
const CHECK: &str = concat!(
    core_source!(),
    "\n",
    include_str!("../compiler/check_entry.lr")
);

const LIBRARY: &str = concat!(
    core_source!(),
    "\n",
    include_str!("../compiler/library_entry.lr")
);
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
pub(super) const UNITS: &[(&str, &str)] = &[
    ("cli", CLI),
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
            core_source!(),
            "\n",
            include_str!("../compiler/types.lr")
        ),
    ),
    ("library", LIBRARY),
    (
        "interfaces",
        concat!(include_str!("interface_input.lr"), include_str!("interfaces.lr")),
    ),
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
