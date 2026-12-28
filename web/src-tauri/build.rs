use std::{env, time::{SystemTime, UNIX_EPOCH}};
fn main() {
    tauri_build::build();
    println!("cargo:rerun-if-env-changed=BUILD_NUMBER");
    println!("cargo:rerun-if-env-changed=COMMIT_SHA");
    let build_number = env::var("BUILD_NUMBER").unwrap_or_else(|_| "0".to_string());
    let commit_sha = env::var("COMMIT_SHA").unwrap_or_else(|_| "unknown".to_string());
    println!("cargo:rustc-env=TC_BUILD_NUMBER={build_number}");
    println!("cargo:rustc-env=TC_COMMIT_SHA={commit_sha}");
    let built_at = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs().to_string();
    println!("cargo:rustc-env=TC_BUILD_EPOCH={built_at}");
}
