WiX Installer for ProofRead

This folder contains a WiX template and a PowerShell build script to produce an MSI installer for the ProofRead add-in.

Files:
- Product.wxs  : WiX source; installs manifest to user's Documents\Office-Addins\ProofRead and adds registry entries.
- build-msi.ps1: PowerShell script that finds WiX (candle/light) and builds the MSI into ../dist/ProofRead-Setup.msi

Usage:
1. Install WiX Toolset (recommended v3.11 or newer): https://wixtoolset.org/
2. From PowerShell (run as normal user) in this folder, run:
   .\build-msi.ps1

Notes:
- The WiX script places manifest-production.xml from the `芝麻放大镜安装包` folder into the user's Documents folder under Office-Addins\ProofRead.
- The installer also installs two VBS helper scripts into Program Files and creates a Start Menu shortcut to run `open-word-addin.vbs`.
- If you prefer the previous Inno Setup installer, keep using build-installer.ps1.
