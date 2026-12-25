# Keeps the displays on while the process <Id> lives: wakes them once with a one-pixel mouse move, then holds the display request. Changes no power setting.
param([int]$Id)
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class Awake {
  [DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, uint d, UIntPtr e);
}
'@
[Awake]::mouse_event(1, 1, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 200; [Awake]::mouse_event(1, -1, 0, 0, [UIntPtr]::Zero)
while (Get-Process -Id $Id -ErrorAction SilentlyContinue) { [void][Awake]::SetThreadExecutionState([uint32]2147483651); Start-Sleep 5 }
