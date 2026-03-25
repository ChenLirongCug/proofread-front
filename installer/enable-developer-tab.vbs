' 启用Word的开发工具选项卡
' 通过注册表设置显示开发工具功能区

On Error Resume Next

Set objShell = CreateObject("WScript.Shell")

' 为 Office 16.0 (2016/2019/365) 启用开发工具选项卡
objShell.RegWrite "HKCU\Software\Microsoft\Office\16.0\Word\Options\DontShowDeveloperTab", 0, "REG_DWORD"

' 为 Office 15.0 (2013) 启用开发工具选项卡
objShell.RegWrite "HKCU\Software\Microsoft\Office\15.0\Word\Options\DontShowDeveloperTab", 0, "REG_DWORD"

' 确保功能区自定义设置正确
objShell.RegWrite "HKCU\Software\Microsoft\Office\16.0\Common\Toolbars\Word\QuickAccessToolbar\DeveloperRibbon", 1, "REG_DWORD"

If Err.Number = 0 Then
    WScript.Echo "Developer tab enabled successfully"
Else
    WScript.Echo "Failed to enable developer tab: " & Err.Description
End If

Set objShell = Nothing
