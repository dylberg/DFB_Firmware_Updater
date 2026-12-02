# Release 1.1.0 — validation record

Prepared December 2, 2026, for browser updater 0.4.

- All five individually supplied files are byte-for-byte identical to their counterparts in the supplied v1.1.0 DFB Slim ZIP.
- ESP application descriptor: `dfb_slim_fw`, version `1.1.0`, chip ID 9 (ESP32-S3).
- Bootloader header identifies chip ID 9. Initial OTA data is all `0xff` and is exactly 8,192 bytes.
- The 3,072-byte partition table SHA-256 is `684a7f4f8021a542ac6ee5fa1f219f488f943950f74301708050db4f17e2742d`, identical to the 1.0.1 dual-OTA table already accepted by the original updater.
- The signed-container manifest inside the `.prel` declares release channel 1.1.0, BLE/network routes, and a plaintext application hash matching the USB application. The signature itself was not independently verified.
- All four USB binaries have their exact lengths, offsets, and hashes in `firmware/release.json`. The updater also pins the official file identities in `core.js`.

## Automated testing

Node.js 22.16.0: 32/32 updated core tests passed, 0 failures. JavaScript syntax checks for the replacement app and core passed. Tests use the actual official target firmware binaries and simulated flash/controller I/O. Earlier source versions are represented by synthetic application descriptors and the correct previously supported partition layouts, not by running old applications on physical hardware. Coverage includes all earlier source versions, reinstall, known and unknown OTA descriptors, rejection of old targets and modified packages, full-backup requirement, identity and security checks, firmware and settings readback, and a single-release inventory.

The original serial device adapter and its existing tests are not modified; the complete repository test suite must be run after applying this replacement package. No physical controller or live USB session was available. No 1.1.0 reboot, Pelco One confirmation, sign-operation validation, or browser deployment is claimed. Complete the bench checklist in README.md before a customer-facing rollout.
