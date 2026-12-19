use sha2::{Digest, Sha256};
use std::{fs::File, io::Read, path::Path};

#[cfg(any(target_os = "windows", test))]
const SETUP_SHA256: &str = "b1f669f61187e7a1652f74d60649efb5c512e25535a15dcf32b47eb02f4c5cc5";
#[cfg(any(target_os = "windows", test))]
const SETUP_NAME: &str = "zeypier-vdd-setup.exe";

const DRIVER_FILES: [(&str, u64, &str); 3] = [
    (
        "MttVDD.inf",
        4132,
        "2cb2bbf71a3174bc37e5e12be245eb8b767b6b3aac0ab2b36da55ccc61f943b9",
    ),
    (
        "MttVDD.cat",
        13289,
        "ee3501e3120210e16cf198b57cac55b23f4ad41a58f597199d99c47d6a5f5ac8",
    ),
    (
        "MttVDD.dll",
        388440,
        "b0e39e6ea01171f1dca7b047d09100400f40883ce6a4fe1b37eb80ac095d7828",
    ),
];

pub fn verify_package(dir: &Path) -> Result<(), String> {
    for (name, size, expected) in DRIVER_FILES {
        let file = File::open(dir.join(name))
            .map_err(|err| format!("仮想ディスプレイの同梱ファイルを開けません ({name}): {err}"))?;
        let mut bytes = Vec::with_capacity(size as usize);
        file.take(size + 1)
            .read_to_end(&mut bytes)
            .map_err(|err| format!("同梱ファイルを読み込めません ({name}): {err}"))?;
        if bytes.len() as u64 != size || format!("{:x}", Sha256::digest(&bytes)) != expected {
            return Err(format!("同梱ファイルの整合性検証に失敗しました ({name})"));
        }
    }
    Ok(())
}

#[cfg(target_os = "windows")]
pub fn launch_setup(existing_only: bool) -> i32 {
    use std::{
        fs::OpenOptions,
        io,
        os::windows::{ffi::OsStrExt, fs::OpenOptionsExt, process::CommandExt},
        process::Command,
    };
    use windows_sys::Win32::{
        Foundation::{CloseHandle, WAIT_OBJECT_0},
        Storage::FileSystem::FILE_SHARE_READ,
        System::Threading::{GetExitCodeProcess, WaitForSingleObject, CREATE_NO_WINDOW, INFINITE},
        UI::{
            Shell::{ShellExecuteExW, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW},
            WindowsAndMessaging::SW_HIDE,
        },
    };

    let Ok(app) = std::env::current_exe() else {
        return 1;
    };
    let Some(dir) = app.parent() else {
        return 1;
    };
    let path = dir.join("resources").join(SETUP_NAME);
    let Ok(mut file) = OpenOptions::new()
        .read(true)
        .share_mode(FILE_SHARE_READ)
        .open(&path)
    else {
        return 1;
    };
    let mut digest = Sha256::new();
    // Keep the exact verified file open with write and delete sharing disabled
    // through process creation and elevation.
    let Ok(size) = io::copy(&mut (&mut file).take(16 * 1024 * 1024 + 1), &mut digest) else {
        return 1;
    };
    if size > 16 * 1024 * 1024 || format!("{:x}", digest.finalize()) != SETUP_SHA256 {
        return 1;
    }

    match Command::new(&path)
        .arg("--check")
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .ok()
        .and_then(|result| result.status.code())
    {
        Some(0) => return 0,
        Some(2) if existing_only => return 0,
        Some(2 | 3) => {} // Register or update with local Windows consent.
        _ => return 1,
    }

    let path: Vec<u16> = path.as_os_str().encode_wide().chain(Some(0)).collect();
    let verb: Vec<u16> = "runas".encode_utf16().chain(Some(0)).collect();
    let args: Vec<u16> = "--install".encode_utf16().chain(Some(0)).collect();
    let mut info = SHELLEXECUTEINFOW {
        cbSize: std::mem::size_of::<SHELLEXECUTEINFOW>() as u32,
        fMask: SEE_MASK_NOCLOSEPROCESS,
        lpVerb: verb.as_ptr(),
        lpFile: path.as_ptr(),
        lpParameters: args.as_ptr(),
        nShow: SW_HIDE,
        ..Default::default()
    };
    if unsafe { ShellExecuteExW(&mut info) } == 0 {
        return io::Error::last_os_error().raw_os_error().unwrap_or(1);
    }
    if info.hProcess.is_null() {
        return 1;
    }
    let mut exit_code = 1;
    unsafe {
        if WaitForSingleObject(info.hProcess, INFINITE) == WAIT_OBJECT_0 {
            let mut child_exit_code = 0;
            if GetExitCodeProcess(info.hProcess, &mut child_exit_code) != 0 {
                exit_code = child_exit_code;
            }
        }
        CloseHandle(info.hProcess);
    }
    exit_code as i32
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bundled_package_matches_pinned_release() {
        let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/virtual-display");
        verify_package(&dir).expect("bundled 26.12.3 driver package");
        assert!(dir.join("LICENSE.txt").is_file());
        assert!(verify_package(dir.join("absent").as_path()).is_err());
    }

    #[test]
    fn bundled_provisioner_matches_pinned_build() {
        let path = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("resources")
            .join(SETUP_NAME);
        let bytes = std::fs::read(path).expect("bundled virtual display provisioner");
        assert_eq!(format!("{:x}", Sha256::digest(bytes)), SETUP_SHA256);
    }
}
