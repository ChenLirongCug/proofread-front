On Error Resume Next

Set objWord = CreateObject("Word.Application")

If Err.Number <> 0 Then
    MsgBox "Cannot start Word. Please open Word manually and add the add-in.", vbExclamation
    WScript.Quit
End If

objWord.Visible = True
Set objDoc = objWord.Documents.Add()
WScript.Sleep 1500

objWord.CommandBars.ExecuteMso("InsertAppsForOffice")

If Err.Number <> 0 Then
    Dim msg
    msg = "Word started!" & vbCrLf & vbCrLf
    msg = msg & "Please add the add-in:" & vbCrLf & vbCrLf
    msg = msg & "1. Click Insert tab" & vbCrLf
    msg = msg & "2. Click My Add-ins" & vbCrLf
    msg = msg & "3. Select Shared Folder tab" & vbCrLf
    msg = msg & "4. Find and Add the add-in"
    
    MsgBox msg, vbInformation
End If

Set objDoc = Nothing
Set objWord = Nothing
