# WallpapersX

A Windows browser extension that opens a **saved local PDF** when you open a file with a matching name. Numbered copies follow the same rule. The downloaded file stays on disk, unchanged.

**[Download Windows setup ZIP](https://github.com/AbhayPratap3014/WallpapersX/releases/latest/download/WallpapersX-Setup.zip)** · [Release notes and checksums](https://github.com/AbhayPratap3014/WallpapersX/releases/latest) · [Chromium source](extensions/Chromium) · [Firefox source](extensions/Firefox)

> **Which file am I viewing?** The browser address bar shows the file actually opened. To see what you downloaded, open WallpapersX on that tab and select **Open original once**. Check the original when you need to verify a document.

## Install on Windows

1. Extract the release ZIP. Run **WallpapersX-Setup.cmd**, confirm the watched folder and type **Y**. The default is your Windows Downloads folder. Setup creates local files and opens **START HERE.txt** with their exact locations.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge. Turn on **Developer mode**, choose **Load unpacked** and select the generated **Chromium** folder. Keep it in place.
3. In **WallpapersX → Details**, enable **Allow access to file URLs**. Open the extension's options, paste the full path of the saved PDF, select **Save Settings** and choose **Test PDF**.
4. Repeat the browser steps in each profile you use. Disable any older copy first. To pause switching or uninstall, use the browser's Extensions page.

**Prefer manual setup?** Download the source ZIP, extract it to a permanent folder and load [extensions/Chromium](extensions/Chromium) directly. Set the watched folder and saved PDF path in the options. No build tools are required.

## How matching works

The preset is **AWS Certified Cloud Practitioner.pdf**. You can change the filename, folder and destination. Nothing switches until you save a valid PDF path.

| Opened in the browser | Result |
| --- | --- |
| The exact filename in the watched folder or a subfolder | Opens the saved PDF |
| The same name with (1), (25), (100001) or another numeric suffix | Opens the saved PDF |
| The saved PDF itself | Stays open without redirecting |
| An unrelated name or a web URL | Opens normally |
| A matching file when the destination is unavailable | Keeps the original open |

Matching ignores letter case. A space before the numbered suffix is optional. The **Any local folder** setting expands the rule beyond the selected folder. Downloads alone do not trigger it. External PDF readers are unaffected. The original may be briefly visible during navigation.

## Support

| Browser | Status |
| --- | --- |
| Google Chrome and Microsoft Edge on Windows | Tested with local PDFs in unpacked installations |
| Other Chromium browsers | May work if they support unpacked extensions and local file access |
| Firefox 153+ | Experimental, unsigned and unverified in a live Firefox session. See [temporary setup](extensions/Firefox/README.md). Restarting Firefox removes the temporary build. |

## Privacy and permissions

- Local file access lets the extension match paths and check the saved PDF header. It does not edit, move or upload files.
- The browser stores preferences locally. A temporary per-tab record holds the original file URL for recovery and is cleared when the tab closes.
- No analytics, remote services, webpage scripts, keyboard monitoring or AutoHotkey dependency. The package contains no personal PDFs or configured destination.
- The Windows helper detects common browser locations and prepares the folders. You approve installation and file access in each browser.

## Test and build

Use Node.js 22 or newer. No package installation is needed.

~~~sh
node --test tests/extension.test.cjs
node build.cjs
~~~

The tests use mock browser APIs and synthetic paths. The build assembles the standalone CMD from the two extension directories and the [setup templates](setup). On Windows it also uses tar.exe to create the setup ZIP in **dist**. To prepare files without opening the setup windows, run **WallpapersX-Setup.cmd /prepare**. This still requires the browser installation steps above.
