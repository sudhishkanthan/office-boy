# Phase 5 desktop recovery

Office Boy stores office-boy-data.json in Electron's userData directory. Its backups folder holds previous.json and up to 48 hourly, 14 daily, 8 weekly and 10 safety snapshots. Scheduled copies run while the desktop app is open. Missed periods are not recreated. Safety copies cover upgrades, updates, resets, deletion and restore when a saved workspace exists.

These JSON files are **unencrypted**. Device copies may include credentials. Protect access and keep a separate secure copy on another device. Checksums detect accidental damage. Only use trusted files.

## Recovery

1. Disconnect from the network and fully quit Office Boy from the tray. Copy the userData folder somewhere safe.
2. For automatic recovery, start normally. If the primary is damaged or missing, Office Boy searches for the newest valid device snapshot. Keep any damaged files for investigation.
3. To select a backup manually, quit again and run the following from the installed application's directory in PowerShell.

   ```powershell
   & ".\Office Boy.exe" --restore-backup
   ```

4. Choose the JSON file and check its scope and company count before confirming. Cancel leaves the workspace unchanged. Full device and legacy database files replace all local companies. Legacy 1.0.9 files have no checksum. If all local copies are damaged, restore a full device file first.
5. Restart offline. Check company names, recent entries, document counts and financial totals before reconnecting. Review pending sync operations separately. Restore leaves the cloud database and sync queue unchanged, so sync may overwrite recovered records.

The existing Export DB Backup action creates an administrator's company export. Restoring it replaces included company records and preserves other local companies. Keep a full device copy for disaster recovery. Company exports omit local sign-in fields and activation keys. A fresh installation may require account setup. Database copies do not include external attachment files or the entire browser profile.
