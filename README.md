# DFB Slim browser updater 0.4 — firmware 1.1.0

This updater installs only the supplied official DFB Slim firmware 1.1.0 (release built December 1, 2026). Use desktop Chrome or Edge with the USB-C data connection inside the sign. Keep controller power connected. The page retains the existing backup, programming and readback workflow. Firmware 1.1.0 is the only install target; earlier known primary/secondary firmware descriptors are still accepted for upgrades on their recognized layouts.

## Deployment

Replace the existing `firmware/` directory in its entirety with the new directory (four USB flash binaries and `release.json`). Apply the remaining replacement files to the repository root, preserving `device.js`, `style.css`, `serve.mjs`, `vendor/`, `tests/device.test.mjs`, and `manufacturing.html` (which redirects to the updater). Remove the obsolete `manufacturing.js`, `manufacturing-core.js` and `MANUFACTURING.md`, as directed by the previous updater README. The old firmware packages are not needed in the deployed branch. No Git history rewrite is required.

Run `npm test` with a current Node.js release, then `npm start` for local testing at http://127.0.0.1:4173. Before deploying to customers, test on spare hardware as described below. After GitHub Pages deploys, open the existing HTTPS address in the same browser profile and hard-refresh. The footer must show **Browser updater 0.4 · Firmware 1.1.0** and the only version displayed must be **1.1.0**. The install button remains disabled until the package checks and controller connection succeed.

## Bench qualification before customer rollout

1. Start with a working spare board running a previously supported firmware build. Record its MAC, Pelco One version, sign settings and normal sign operation. Have the approved Windows recovery tool available.
2. Connect the controller in Chrome or Edge. Confirm only 1.1.0 is shown and click **Install 1.1.0**. The page checks the controller and saves a verified 8 MB flash backup before writing. After completion, use **Save backup** and **Save log** and keep the files together.
3. Disconnect USB-C, power-cycle the controller and verify that Pelco One reports 1.1.0. Confirm sign operation and the recorded settings. Check that USB reconnects; repeat the 1.1.0 installation to verify the already-updated device path. If USB is unavailable in normal operation, follow the qualified service procedure for the applicable board revision; stop if download mode is unavailable.
4. Repeat using a legacy-layout board (0.1.x or 1.0.0) and a dual-OTA-layout board (1.0.1) where available. If any write or restart fails, stop rollout, save the log and use the approved same-board backup recovery process. Match controller MAC and backup SHA-256 before restoration.

## Release details

The updater uses the four USB flash binaries, with fixed offsets and SHA-256 hashes. The supplied `.prel` is a BLE/network release package and is not used by the USB flash workflow. Its manifest identifies version 1.1.0 on the release channel and its declared plaintext application SHA-256 matches the supplied USB application. The `.prel` signature has not been independently verified here.

The 1.1.0 partition table is byte-for-byte identical to the previously supported dual-OTA 1.0.1 table. The updater writes the bootloader at `0x0000`, partition table at `0x8000`, initial OTA data at `0xC000`, and primary app at `0x10000`. The initial OTA data resets boot selection; an existing secondary app can remain on the board. The existing NVS/settings, PHY/radio calibration, and storage ranges are preserved and compared with the pre-write backup. Changes made by the running application after reboot are outside that comparison; verify behavior after restart.

## Validation status

See `RELEASE_1.1.0.md` for the new automated validation results and limitations. `TEST_RESULTS.md` records earlier testing and is retained as historical evidence. The physical 1.1.0 USB update and post-boot checks are pending. Browser backups remain tied to the same site origin and browser profile. Export backups before changing hosts or clearing browser data.
