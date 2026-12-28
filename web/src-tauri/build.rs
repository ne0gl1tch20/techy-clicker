use std::{env, time::{SystemTime, UNIX_EPOCH}};
fn main() {
    tauri_build::build();
    for (name, fallback) in [("BUILD_NUMBER", "0"), ("COMMIT_SHA", "unknown")] {
        println!("cargo:rerun-if-env-changed={name}");
        println!("cargo:rustc-env=TC_{}={}", name, env::var(name).unwrap_or_else(|_| fallback.to_string()));
    }
    let built_at = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs().to_string();
    println!("cargo:rustc-env=TC_BUILD_EPOCH={built_at}");
}
