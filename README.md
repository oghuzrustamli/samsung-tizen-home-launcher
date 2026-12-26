# Custom home screen for a 2020 Samsung TV (Tizen 5.5)

A launcher that replaces the everyday use of Samsung's home bar on a **Samsung UE55TU7103 (TU7000 series, 2020, Tizen 5.5)**. No root and no firmware change.

- **The Home button on the remote opens it**, also from inside Netflix, Apple TV or Stremio
- **It opens by itself when the TV turns on**
- Big tiles, reordering, hiding, and a "+" tile, all with the normal remote
- Clock, weather, and a background that follows the real sunrise and sunset

![The launcher running on the TV](docs/tv.jpg)

*A photo of our own TV. It runs our home version, in Azerbaijani and with app logos.*

![The published version on a computer](docs/evening.jpg)

*The version in this repository, in the test page on a computer. On a TV, tiles should show the icons of your apps instead of letters.*

Several projects say that the Home button cannot be taken on Samsung TVs. On this model we found a way that needs only a normal app with a background service. How it works, and what did not work, is in **[docs/FINDINGS.md](docs/FINDINGS.md)**. That page may help you even if you never install this launcher.

## Before you start

- **Tested on one TV only:** UE55TU7103, Tizen 5.5. On other models the app ids, the files the service reads and the numbers in it may differ. Then the launcher may still open, but Home may not.
- **Use it at your own risk.** It is not made or approved by Samsung.
- **Certificate date:** Tizen's developer CA used by `build.py` is valid until **1 January 2027**. We do not know whether new installs work after that date. If they do not, sign the app with Samsung's own tools (Tizen Studio and a Samsung certificate).
- The code here differs a little from the version on our TV: English texts, no app logos, and London as the weather place. This exact copy passes the tests on a computer, but it has not been installed on a TV.

## Install

You need a computer on the same network as the TV, Python 3 with `cryptography` and `lxml`, and Node.js 22 or newer.

1. **Turn on developer mode.** On the TV open Apps, type `12345` on the remote, switch Developer mode on, and enter your computer's IP as Host PC IP. Restart the TV fully: hold the power button until it restarts.
2. **Make it yours.** In `app/apps.js` set `PLACE` to your town and check the list of apps. Apps that your TV does not have are left out by themselves.
3. **Get the certificates.** Download Tizen's official [certificate-generator](https://download.tizen.org/sdk/tizenstudio/official/binary/certificate-generator_0.1.4_ubuntu-64.zip) and unpack it.
4. **Build:**
   ```bash
   python3 build.py build path/to/certificate-generator/certificates
   ```
   This makes `build/TvHome.wgt`. It also makes your own author key in `.signing/`. **Keep that folder and never publish it:** the TV accepts updates only with the same key.
5. **Install.** We used [TizenBrew Installer](https://github.com/reisxd/TizenBrewInstaller) (v1.1.3). Start it on the computer, then:
   ```bash
   node tools/install.mjs build/TvHome.wgt TV_IP
   ```
   Installing the `.wgt` with Tizen Studio should also work, but we have not tried it.
6. Open **TV Home** once from the TV's app list. From then on Home and power-on open it.

If you use TizenBrew itself, set Host PC IP back to `127.0.0.1` afterwards and restart the TV again.

**Updating:** install over the old version, then stop the old background service, which otherwise keeps running:

```bash
python3 tools/sdb.py TV_IP "shell:0 kill EvEkran001"
```

## Use

| Key | What it does |
|---|---|
| Arrows, OK | Choose and open |
| Hold OK | Open, move or hide a tile |
| + tile | Bring back a hidden app |
| Home | Back to the launcher from an app opened with it |
| Home, while in the launcher | Samsung's own bar (Source, Settings) |

## Undo everything

- **Just stop the automatic opening:** press the green **Auto open** tile.
- **Remove it:** delete TV Home in the TV's app settings. The service goes with it. The launcher changes no TV setting. Developer mode is the only thing you changed: switch it off in the same `12345` window.

## Known limits

- Home works in apps opened **from the launcher**. In an app started another way the service does not know what is on screen, so it leaves things alone.
- In Samsung's own screens (Settings, Live TV, browser, store) Home shows Samsung's bar as before.
- After a full restart of the TV it took about a minute until the launcher was open. From standby it takes a few seconds.
- Not tested yet: a night in standby, and the HDMI tile with a real device.
- The service has a small status page at `http://TV_IP:8766/`, which **anyone on your home network can read**. It shows which app is open and a short log. Only the TV itself can give it commands.
- The weather comes from [Open-Meteo](https://open-meteo.com/), which receives the coordinates in `PLACE`.

## What is in here

| Path | |
|---|---|
| `app/service.js` | The background service: Home button, power-on |
| `app/app.js`, `layout.js`, `apps.js` | The screen, the order of tiles, the list of apps |
| `build.py` | Builds and signs the package without Tizen Studio |
| `silk.py`, `wall.py` | Make the background pictures in Blender (our own renders) |
| `test/` | `node test/service_test.js`, `node test/layout_test.js`, and `mock.html`, a fake TV for the browser |
| `tools/` | Small helpers for installing and debugging |

To see it on a computer, run `python3 -m http.server` here and open `http://localhost:8000/test/mock.html?t=19:00`.

## Thanks

[TizenBrew](https://github.com/reisxd/TizenBrew) for opening up these TVs. Built together with Claude (Anthropic).

Netflix, Apple TV, Stremio, YouTube and Samsung are names of their owners. This project has no connection with them. Code and pictures: [MIT](LICENSE).

If you try it on another model, please open an issue and say what worked. That is the most useful thing you can add.
