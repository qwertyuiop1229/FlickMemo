use windows_sys::Win32::{Devices::Display::*, Foundation::*, Graphics::Gdi::*};

fn topology() -> Result<(Vec<DISPLAYCONFIG_PATH_INFO>, Vec<DISPLAYCONFIG_MODE_INFO>), String> {
    for _ in 0..4 {
        let (mut count, mut mode_count) = (0, 0);
        let result = unsafe {
            GetDisplayConfigBufferSizes(QDC_ONLY_ACTIVE_PATHS, &mut count, &mut mode_count)
        };
        if result != ERROR_SUCCESS {
            return Err(format!("ディスプレイの状態を取得できません ({result})"));
        }
        let mut paths = vec![DISPLAYCONFIG_PATH_INFO::default(); count as usize];
        let mut modes = vec![DISPLAYCONFIG_MODE_INFO::default(); mode_count as usize];
        let result = unsafe {
            QueryDisplayConfig(
                QDC_ONLY_ACTIVE_PATHS,
                &mut count,
                paths.as_mut_ptr(),
                &mut mode_count,
                modes.as_mut_ptr(),
                std::ptr::null_mut(),
            )
        };
        if result == ERROR_INSUFFICIENT_BUFFER {
            continue;
        }
        if result != ERROR_SUCCESS {
            return Err(format!("画面構成を取得できません ({result})"));
        }
        paths.truncate(count as usize);
        modes.truncate(mode_count as usize);
        return Ok((paths, modes));
    }
    Err("画面構成が変化しています。少し待ってください".into())
}

pub(super) fn active() -> Result<Option<[u16; 32]>, String> {
    let (paths, _) = topology()?;
    Ok(virtual_source(&paths)?.map(|(source, _)| source))
}

fn virtual_source(paths: &[DISPLAYCONFIG_PATH_INFO]) -> Result<Option<([u16; 32], usize)>, String> {
    for (index, path) in paths.iter().enumerate() {
        if path.targetInfo.targetAvailable == 0 {
            continue;
        }
        let mut target = DISPLAYCONFIG_TARGET_DEVICE_NAME::default();
        target.header = DISPLAYCONFIG_DEVICE_INFO_HEADER {
            r#type: DISPLAYCONFIG_DEVICE_INFO_GET_TARGET_NAME,
            size: std::mem::size_of_val(&target) as u32,
            adapterId: path.targetInfo.adapterId,
            id: path.targetInfo.id,
        };
        let result = unsafe { DisplayConfigGetDeviceInfo(&mut target.header) };
        if result != 0 {
            return Err(format!("モニターを確認できません ({result})"));
        }
        if !String::from_utf16_lossy(&target.monitorDevicePath)
            .to_ascii_uppercase()
            .starts_with(r"\\?\DISPLAY#MTT1337#")
        {
            continue;
        }
        let mut adapter = DISPLAYCONFIG_ADAPTER_NAME::default();
        adapter.header = DISPLAYCONFIG_DEVICE_INFO_HEADER {
            r#type: DISPLAYCONFIG_DEVICE_INFO_GET_ADAPTER_NAME,
            size: std::mem::size_of_val(&adapter) as u32,
            adapterId: path.targetInfo.adapterId,
            id: 0,
        };
        let result = unsafe { DisplayConfigGetDeviceInfo(&mut adapter.header) };
        if result != 0 {
            return Err(format!("仮想アダプターを確認できません ({result})"));
        }
        if !String::from_utf16_lossy(&adapter.adapterDevicePath)
            .to_ascii_uppercase()
            .starts_with(r"\\?\ROOT#DISPLAY#")
        {
            continue;
        }
        // A cloned source also controls its other target. Avoid editing it.
        let shared = paths
            .iter()
            .filter(|candidate| {
                candidate.sourceInfo.id == path.sourceInfo.id
                    && candidate.sourceInfo.adapterId.LowPart == path.sourceInfo.adapterId.LowPart
                    && candidate.sourceInfo.adapterId.HighPart == path.sourceInfo.adapterId.HighPart
            })
            .count()
            > 1;
        if shared {
            return Ok(Some(([0; 32], index)));
        }
        let mut source = DISPLAYCONFIG_SOURCE_DEVICE_NAME::default();
        source.header = DISPLAYCONFIG_DEVICE_INFO_HEADER {
            r#type: DISPLAYCONFIG_DEVICE_INFO_GET_SOURCE_NAME,
            size: std::mem::size_of_val(&source) as u32,
            adapterId: path.sourceInfo.adapterId,
            id: path.sourceInfo.id,
        };
        let result = unsafe { DisplayConfigGetDeviceInfo(&mut source.header) };
        if result != 0 {
            return Err(format!("仮想画面を取得できません ({result})"));
        }
        return Ok(Some((source.viewGdiDeviceName, index)));
    }
    Ok(None)
}

fn read_mode(source: &[u16; 32], index: u32) -> Option<DEVMODEW> {
    let mut mode = DEVMODEW {
        dmSize: std::mem::size_of::<DEVMODEW>() as u16,
        ..Default::default()
    };
    (unsafe { EnumDisplaySettingsW(source.as_ptr(), index, &mut mode) } != 0).then_some(mode)
}

fn dimensions(mode: &DEVMODEW) -> [u32; 3] {
    [mode.dmPelsWidth, mode.dmPelsHeight, mode.dmDisplayFrequency]
}

fn supported_modes(source: &[u16; 32]) -> impl Iterator<Item = DEVMODEW> + '_ {
    (0..)
        .map_while(|index| read_mode(source, index))
        .filter(|mode| mode.dmBitsPerPel >= 32)
}

pub(super) fn modes() -> Result<serde_json::Value, String> {
    let Some(source) = active()? else {
        return Ok(serde_json::json!({ "current": null, "options": [] }));
    };
    if source[0] == 0 {
        return Err("Windows で仮想ディスプレイを拡張表示にすると調整できます".into());
    }
    let current = read_mode(&source, ENUM_CURRENT_SETTINGS).map(|mode| dimensions(&mode));
    let mut options: Vec<_> = supported_modes(&source)
        .map(|mode| dimensions(&mode))
        .collect();
    options.sort_unstable();
    options.dedup();
    Ok(serde_json::json!({ "current": current, "options": options }))
}

pub(super) fn preferred_default() -> Option<[u32; 3]> {
    let source = active().ok().flatten()?;
    if source[0] == 0 {
        return None;
    }
    let current = dimensions(&read_mode(&source, ENUM_CURRENT_SETTINGS)?);
    let mut supported = supported_modes(&source).map(|mode| dimensions(&mode));
    if current[0] <= 1280 && supported.any(|mode| mode == [1920, 1080, 60]) {
        return Some([1920, 1080, 60]);
    }
    let at_60 = [current[0], current[1], 60];
    if current[2] < 60 && supported_modes(&source).any(|mode| dimensions(&mode) == at_60) {
        return Some(at_60);
    }
    None
}

pub(super) fn set_mode(request: [u32; 3]) -> Result<(), String> {
    let (mut paths, mut modes) = topology()?;
    let (source, index) = virtual_source(&paths)?.ok_or("仮想ディスプレイをオンにしてください")?;
    if source[0] == 0 {
        return Err("複製表示中は変更できません".into());
    }
    if !supported_modes(&source).any(|mode| dimensions(&mode) == request) {
        return Err("この解像度とリフレッシュレートの組み合わせは使えません".into());
    }
    let path = &mut paths[index];
    let source_index = unsafe { path.sourceInfo.Anonymous.modeInfoIdx } as usize;
    let mode = modes
        .get_mut(source_index)
        .filter(|mode| mode.infoType == DISPLAYCONFIG_MODE_INFO_TYPE_SOURCE)
        .ok_or("仮想ディスプレイの表示モードを取得できません")?;
    let mut source_mode = unsafe { mode.Anonymous.sourceMode };
    source_mode.width = request[0];
    source_mode.height = request[1];
    mode.Anonymous.sourceMode = source_mode;
    path.targetInfo.Anonymous.modeInfoIdx = u32::MAX;
    path.targetInfo.refreshRate = DISPLAYCONFIG_RATIONAL {
        Numerator: request[2],
        Denominator: 1,
    };
    path.targetInfo.scanLineOrdering = DISPLAYCONFIG_SCANLINE_ORDERING_PROGRESSIVE;

    let flags = SDC_USE_SUPPLIED_DISPLAY_CONFIG;
    for operation in [SDC_VALIDATE, SDC_APPLY | SDC_SAVE_TO_DATABASE] {
        let code = unsafe {
            SetDisplayConfig(
                paths.len() as u32,
                paths.as_ptr(),
                modes.len() as u32,
                modes.as_ptr(),
                flags | operation,
            )
        };
        if code != 0 {
            return Err(format!("画面モードを変更できません ({code})"));
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[ignore = "requires an active bundled virtual display and a physical monitor"]
    fn changes_and_restores_real_virtual_mode() {
        let source = active().unwrap().expect("virtual display must be active");
        assert_ne!(source[0], 0, "virtual display must be extended");
        let previous = dimensions(&read_mode(&source, ENUM_CURRENT_SETTINGS).unwrap());
        let candidates: Vec<_> = supported_modes(&source)
            .map(|mode| dimensions(&mode))
            .collect();
        let refresh_change = candidates
            .iter()
            .copied()
            .find(|mode| mode[..2] == previous[..2] && mode[2] != previous[2])
            .expect("a second refresh rate must be available");
        let resolution_change = candidates
            .iter()
            .copied()
            .find(|mode| mode[..2] != previous[..2] && mode[2] == previous[2])
            .expect("a second resolution must be available");

        for alternative in [refresh_change, resolution_change] {
            set_mode(alternative).unwrap();
            let changed = active()
                .ok()
                .flatten()
                .and_then(|name| read_mode(&name, ENUM_CURRENT_SETTINGS))
                .map(|mode| dimensions(&mode));
            set_mode(previous).unwrap();
            assert_eq!(changed, Some(alternative));
            assert_eq!(modes().unwrap()["current"], serde_json::json!(previous));
            eprintln!("Validated {previous:?} → {alternative:?} → {previous:?}");
        }
    }
}
