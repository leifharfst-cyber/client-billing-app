' Silent launcher: starts the local billing server in the background (no
' console window) if it isn't already running, then opens the app in its
' own borderless window (Edge/Chrome "app mode") instead of a browser tab.
Option Explicit
Dim fso, shell, appDir, url, edgePath, chromePath, http, isUp

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
appDir = fso.GetParentFolderName(WScript.ScriptFullName)
url = "http://localhost:8787/"

isUp = False
On Error Resume Next
Set http = CreateObject("MSXML2.XMLHTTP")
http.Open "GET", url, False
http.Send
If http.Status = 200 Then isUp = True
On Error Goto 0

If Not isUp Then
    shell.Run "pythonw.exe """ & appDir & "\serve.py""", 0, False
    WScript.Sleep 1000
End If

edgePath = shell.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\Microsoft\Edge\Application\msedge.exe"
chromePath = shell.ExpandEnvironmentStrings("%ProgramFiles%") & "\Google\Chrome\Application\chrome.exe"

If fso.FileExists(edgePath) Then
    shell.Run """" & edgePath & """ --app=" & url, 1, False
ElseIf fso.FileExists(chromePath) Then
    shell.Run """" & chromePath & """ --app=" & url, 1, False
Else
    shell.Run "cmd /c start """" """ & url & """", 0, True
End If
