use reqwest::blocking::Client;
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::{
    fs::{self, File},
    io::{Cursor, Write},
    path::{Path, PathBuf},
    time::Duration,
};
use zip::ZipArchive;

const RELEASE_API: &str = "https://api.github.com/repos/ne0gl1tch20/techy-clicker-rust/releases/latest";

#[derive(Deserialize)]
struct Release {
    assets: Vec<ReleaseAsset>,
}

#[derive(Deserialize)]
struct ReleaseAsset {
    name: String,
    browser_download_url: String,
}

#[derive(Deserialize)]
struct ResourceManifest {
    version: String,
    archive_sha256: String,
}

pub fn ensure_resources() -> Result<bool, Box<dyn std::error::Error + Send + Sync>> {
    match check_and_update() {
        Ok(updated) => Ok(updated),
        Err(error) if Path::new("resources/game.lua").is_file() => {
            eprintln!("Resource update unavailable; using installed resources: {error}");
            Ok(false)
        }
        Err(error) => Err(error),
    }
}

fn check_and_update() -> Result<bool, Box<dyn std::error::Error + Send + Sync>> {
    let client = Client::builder()
        .user_agent("techy-clicker-rust")
        .timeout(Duration::from_secs(60))
        .build()?;

    let local_version = fs::read_to_string("resources/.version").unwrap_or_default();
    let release = client
        .get(RELEASE_API)
        .send()?
        .error_for_status()?
        .json::<Release>()?;
    let manifest_asset = release
        .assets
        .iter()
        .find(|asset| asset.name == "manifest.json")
        .ok_or("Latest release has no manifest.json asset")?;
    let archive_asset = release
        .assets
        .iter()
        .find(|asset| asset.name == "resources.zip")
        .ok_or("Latest release has no resources.zip asset")?;

    let manifest = client
        .get(&manifest_asset.browser_download_url)
        .send()?
        .error_for_status()?
        .json::<ResourceManifest>()?;
    if local_version.trim() == manifest.version && Path::new("resources/game.lua").is_file() {
        return Ok(false);
    }

    let archive = client
        .get(&archive_asset.browser_download_url)
        .send()?
        .error_for_status()?
        .bytes()?;
    let actual_hash = format!("{:x}", Sha256::digest(&archive));
    if actual_hash != manifest.archive_sha256.to_lowercase() {
        return Err("Resource archive checksum mismatch".into());
    }

    install_archive(&archive, &manifest.version)?;
    Ok(true)
}

fn install_archive(
    bytes: &[u8],
    version: &str,
) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let staging = PathBuf::from("resources.staging");
    let backup = PathBuf::from("resources.backup");
    if staging.exists() {
        fs::remove_dir_all(&staging)?;
    }
    fs::create_dir_all(&staging)?;

    let result = (|| -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
        let mut archive = ZipArchive::new(Cursor::new(bytes))?;
        for index in 0..archive.len() {
            let mut entry = archive.by_index(index)?;
            let Some(relative_path) = entry.enclosed_name() else {
                return Err("Archive contains an unsafe path".into());
            };
            if entry.is_dir() {
                fs::create_dir_all(staging.join(relative_path))?;
                continue;
            }
            let destination = staging.join(relative_path);
            if let Some(parent) = destination.parent() {
                fs::create_dir_all(parent)?;
            }
            let mut output = File::create(destination)?;
            std::io::copy(&mut entry, &mut output)?;
            output.flush()?;
        }
        if !staging.join("game.lua").is_file() {
            return Err("Resource archive is missing game.lua".into());
        }
        fs::write(staging.join(".version"), version)?;
        if backup.exists() {
            fs::remove_dir_all(&backup)?;
        }
        let had_resources = Path::new("resources").exists();
        if had_resources {
            fs::rename("resources", &backup)?;
        }
        if let Err(error) = fs::rename(&staging, "resources") {
            if had_resources {
                let _ = fs::rename(&backup, "resources");
            }
            return Err(error.into());
        }
        if backup.exists() {
            fs::remove_dir_all(backup)?;
        }
        Ok(())
    })();

    if result.is_err() && staging.exists() {
        let _ = fs::remove_dir_all(staging);
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sha256_is_stable() {
        let digest = format!("{:x}", Sha256::digest(b"techy-clicker"));
        assert_eq!(
            digest,
            "3826de4e14fc28acc4896c8b62c62e23f2739dbf0c847c520886fecbb4c6b2e5"
        );
    }
}
