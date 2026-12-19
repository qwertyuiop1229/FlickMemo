!macro NSIS_HOOK_POSTINSTALL
  ; Keep silent installs unattended. Passive app updates check installed drivers.
  IfSilent vdd_done
  ClearErrors
  ${If} $PassiveMode = 1
  ${OrIf} $UpdateMode = 1
    ExecWait '"$INSTDIR\${MAINBINARYNAME}.exe" --update-virtual-display' $0
  ${Else}
    ExecWait '"$INSTDIR\${MAINBINARYNAME}.exe" --setup-virtual-display' $0
  ${EndIf}
  IfErrors vdd_failed
  StrCmp $0 0 vdd_done
  StrCmp $0 1223 vdd_cancelled
  StrCmp $0 3010 vdd_restart
  vdd_failed:
    MessageBox MB_OK|MB_ICONEXCLAMATION "仮想ディスプレイドライバーを設定できませんでした。FlickMemo 本体のインストールは完了しています。"
    Goto vdd_done
  vdd_cancelled:
    MessageBox MB_OK|MB_ICONINFORMATION "管理者承認がキャンセルされたため、仮想ディスプレイドライバーの変更を見送りました。"
    Goto vdd_done
  vdd_restart:
    SetRebootFlag true
  vdd_done:
!macroend
