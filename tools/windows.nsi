; One-file, per-user installer for Linux cross packaging.
Unicode true
RequestExecutionLevel user
Name "Codi"
OutFile "..\release\Codi-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Codi"
Icon "..\build\icon.ico"
UninstallIcon "..\build\icon.ico"
SetCompressor /SOLID zlib
BrandingText "Your little coding buddy."
VIProductVersion "1.0.0.0"
VIAddVersionKey "ProductName" "Codi"
VIAddVersionKey "FileDescription" "Codi Setup"
VIAddVersionKey "LegalCopyright" "Codi"
VIAddVersionKey "FileVersion" "1.0.0"
!include "MUI2.nsh"
!define MUI_ICON "..\build\icon.ico"
!define MUI_UNICON "..\build\icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Codi.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Korean"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Codi"
Section
  SetOutPath "$INSTDIR"
  File /r "..\release\win-unpacked\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Codi"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "1.0.0"
  WriteRegStr HKCU "${KEY}" "Publisher" "Codi"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Codi.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  CreateShortcut "$SMPROGRAMS\Codi.lnk" "$INSTDIR\Codi.exe"
  CreateShortcut "$DESKTOP\Codi.lnk" "$INSTDIR\Codi.exe"
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Codi.lnk"
  Delete "$DESKTOP\Codi.lnk"
  DeleteRegKey HKCU "${KEY}"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Codi"
  !include "..\build\uninstall.nsh"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
