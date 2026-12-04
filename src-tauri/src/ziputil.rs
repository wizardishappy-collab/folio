//! Minimal ZIP writer (STORE + DEFLATE) using only `flate2` + `crc32fast`,
//! which are already transitive dependencies. Enough for exporting a deck.

use crc32fast::Hasher;
use flate2::write::DeflateEncoder;
use flate2::Compression;
use std::fs;
use std::io::{self, Write};
use std::path::Path;

struct Entry {
    name: String,
    data: Vec<u8>,
    method: u16, // 0 = store, 8 = deflate
    crc: u32,
    size: u32, // uncompressed size
}

/// Recursively zip `root` into `out_path`. Returns the number of files written.
pub fn write_zip(root: &Path, out_path: &Path) -> io::Result<usize> {
    let out_abs = if out_path.is_absolute() {
        out_path.to_path_buf()
    } else {
        std::env::current_dir()?.join(out_path)
    };

    let mut entries: Vec<Entry> = Vec::new();
    collect(root, root, &out_abs, &mut entries)?;

    let mut out = fs::File::create(out_path)?;
    let mut offset: u32 = 0;
    let mut central: Vec<u8> = Vec::new();

    for e in &entries {
        let name = e.name.as_bytes();
        let mut lh = Vec::with_capacity(30 + name.len());
        lh.extend_from_slice(&0x0403_4b50u32.to_le_bytes());
        lh.extend_from_slice(&20u16.to_le_bytes()); // version needed
        lh.extend_from_slice(&0u16.to_le_bytes()); // flags
        lh.extend_from_slice(&e.method.to_le_bytes());
        lh.extend_from_slice(&0u16.to_le_bytes()); // mod time (fixed)
        lh.extend_from_slice(&0x21u16.to_le_bytes()); // mod date 1980-01-01
        lh.extend_from_slice(&e.crc.to_le_bytes());
        lh.extend_from_slice(&(e.data.len() as u32).to_le_bytes());
        lh.extend_from_slice(&e.size.to_le_bytes());
        lh.extend_from_slice(&(name.len() as u16).to_le_bytes());
        lh.extend_from_slice(&0u16.to_le_bytes()); // extra len
        lh.extend_from_slice(name);
        out.write_all(&lh)?;
        out.write_all(&e.data)?;

        let mut ch = Vec::with_capacity(46 + name.len());
        ch.extend_from_slice(&0x0201_4b50u32.to_le_bytes());
        ch.extend_from_slice(&20u16.to_le_bytes()); // version made by
        ch.extend_from_slice(&20u16.to_le_bytes()); // version needed
        ch.extend_from_slice(&0u16.to_le_bytes());
        ch.extend_from_slice(&e.method.to_le_bytes());
        ch.extend_from_slice(&0u16.to_le_bytes());
        ch.extend_from_slice(&0x21u16.to_le_bytes());
        ch.extend_from_slice(&e.crc.to_le_bytes());
        ch.extend_from_slice(&(e.data.len() as u32).to_le_bytes());
        ch.extend_from_slice(&e.size.to_le_bytes());
        ch.extend_from_slice(&(name.len() as u16).to_le_bytes());
        ch.extend_from_slice(&0u16.to_le_bytes()); // extra
        ch.extend_from_slice(&0u16.to_le_bytes()); // comment
        ch.extend_from_slice(&0u16.to_le_bytes()); // disk number
        ch.extend_from_slice(&0u16.to_le_bytes()); // internal attrs
        ch.extend_from_slice(&0u32.to_le_bytes()); // external attrs
        ch.extend_from_slice(&offset.to_le_bytes()); // local header offset
        ch.extend_from_slice(name);
        central.extend_from_slice(&ch);

        offset += (lh.len() + e.data.len()) as u32;
    }

    let central_size = central.len() as u32;
    out.write_all(&central)?;

    let count = entries.len() as u16;
    let mut eocd = Vec::with_capacity(22);
    eocd.extend_from_slice(&0x0605_4b50u32.to_le_bytes());
    eocd.extend_from_slice(&0u16.to_le_bytes());
    eocd.extend_from_slice(&0u16.to_le_bytes());
    eocd.extend_from_slice(&count.to_le_bytes());
    eocd.extend_from_slice(&count.to_le_bytes());
    eocd.extend_from_slice(&central_size.to_le_bytes());
    eocd.extend_from_slice(&offset.to_le_bytes());
    eocd.extend_from_slice(&0u16.to_le_bytes());
    out.write_all(&eocd)?;

    Ok(entries.len())
}

fn deflate(data: &[u8]) -> Vec<u8> {
    let mut enc = DeflateEncoder::new(Vec::new(), Compression::default());
    // Writing is infallible for a Vec sink; ignore errors defensively.
    let _ = enc.write_all(data);
    enc.finish().unwrap_or_default()
}

fn collect(root: &Path, dir: &Path, out_abs: &Path, out: &mut Vec<Entry>) -> io::Result<()> {
    let mut children: Vec<_> = fs::read_dir(dir)?.collect::<Result<_, _>>()?;
    children.sort_by_key(|e| e.file_name());
    for ent in children {
        let path = ent.path();
        if path == *out_abs {
            continue;
        }
        let rel = path.strip_prefix(root).map_err(|e| {
            io::Error::new(io::ErrorKind::InvalidData, format!("path escape: {e}"))
        })?;
        let name = rel.to_string_lossy().replace('\\', "/");
        let ft = ent.file_type()?;
        if ft.is_dir() {
            collect(root, &path, out_abs, out)?;
        } else if ft.is_file() {
            let raw = fs::read(&path)?;
            let size = raw.len() as u32;
            let mut h = Hasher::new();
            h.update(&raw);
            let crc = h.finalize();
            let (method, data) = if raw.len() < 128 {
                (0u16, raw)
            } else {
                (8u16, deflate(&raw))
            };
            out.push(Entry {
                name,
                data,
                method,
                crc,
                size,
            });
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Read;

    #[test]
    fn zips_a_tree() {
        let dir = std::env::temp_dir().join(format!("folio-zip-test-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(dir.join("pages")).unwrap();
        fs::write(dir.join("deck.json"), r#"{"version":1}"#).unwrap();
        fs::write(dir.join("pages/a.html"), "<title>A</title>").unwrap();
        fs::write(dir.join("pages/b.html"), "B".repeat(500)).unwrap();

        let zip = dir.join("out.zip");
        let n = write_zip(&dir, &zip).unwrap();
        assert_eq!(n, 3, "deck.json + a.html + b.html");

        let mut buf = Vec::new();
        fs::File::open(&zip).unwrap().read_to_end(&mut buf).unwrap();
        assert_eq!(&buf[0..4], b"PK\x03\x04");
        assert!(buf.ends_with(b"PK\x05\x06") || buf.windows(4).any(|w| w == b"PK\x05\x06"));
        let text = String::from_utf8_lossy(&buf);
        assert!(text.contains("pages/a.html"));
        assert!(text.contains("pages/b.html"));
        assert!(text.contains("deck.json"));

        fs::remove_dir_all(&dir).unwrap();
    }
}
