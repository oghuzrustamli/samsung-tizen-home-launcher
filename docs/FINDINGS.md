# What we learned about the Home button on Tizen 5.5

Measured on one TV, a Samsung UE55TU7103 (2020), in December 2026. Treat the numbers as a starting point for your own TV.

## The problem

Pressing Home does not start an app and does not hide the app on screen. The TV only draws its own bar (`com.samsung.tv.csfs`) on top. Our app gets no event, and the list of running apps does not change. `com.samsung.tv.coba.home` appeared in that list only when we launched it by command.

## The signal

The TV touches the file **`/tmp/keytone`** when one of *its own* screens takes a key, because it plays the key sound. Apps such as Netflix take their keys silently. So:

> A key tone while Netflix is on screen means that Samsung's bar has just taken a key. That is the Home button.

In Netflix, eight other keys gave no tone, and Home (or Back inside the bar) gave one 6 times out of 6. The service looks at the file's modification time four times a second and opens the launcher.

The service has to know which app is on screen. The launcher tells it (`/app/<id>`) just before it opens one. In Samsung's own screens every key makes a tone, so there the rule is off (`NOISY` in `service.js`).

## The on-screen keyboard makes the same tone

In Stremio's search the launcher opened on every move between letters. The delay of the tone and the redraw time did not separate the two cases. Graphics memory did:

**`/sys/kernel/debug/mali0/gpu_memory`** can be read by a normal app and lists the memory of each program in KB.

| Program | Meaning | Value |
|---|---|---|
| `ise-default-tv` | on-screen keyboard | 2664 when away, 5900 or more while shown |
| `csfs` | Samsung's bar | grows by 250 to 500 when it comes up |

So a tone while the keyboard is shown is ignored, unless the bar grows and the keyboard goes away. That is Home pressed over the keyboard.

## Opening at power-on

- The background service is declared with `on-boot` and `auto-restart` in `config.xml`.
- `http://127.0.0.1:8001/api/v2/` on the TV gives `PowerState`. Going from `standby` to `on` opens the launcher.
- In a longer standby the service may be frozen and miss that change. A gap of more than 90 seconds between two ticks is treated as waking up. This part is not yet tested over a night.
- If something keeps closing the launcher, the service gives up for five minutes after 8 launches in 30 seconds instead of fighting for the screen.

## App ids that really open

Many `com.samsung.tv.coba.*` screens answer "launched" and never appear. The launch callback is therefore no proof. Check that your page gets `blur` or `hidden`.

| What | Id |
|---|---|
| Settings | `org.tizen.menu` |
| Samsung's bar | `com.samsung.tv.csfs` |
| App store | `com.samsung.tv.store` |
| Live TV, current input | `org.tizen.tv-viewer` |
| Netflix | `org.tizen.netflix-app` |
| Apple TV | `com.samsung.tv.aria-video` |

## Traps

- **Do not show or launch every app the TV lists.** The factory menu and the Smart Hub reset are in the same list as normal apps. Use an allow-list.
- **Never read `/tmp/keytone`.** It is a pipe, and reading it freezes the service. Only `stat` it.
- **`child_process.exec` kills the service.**
- **After an update the old service keeps running** until you kill it (`shell:0 kill EvEkran001`).
- **Do not use `vd_appuninstall`.** Once it removed a different app than the one we named. We do not know why. Delete apps with the remote.
- **The Exit key closes the launcher completely.** Register it with `tizen.tvinputdevice.registerKey('Exit')` while you are in front, and release it when you are not.
- **Reading the app list is slow:** 2 seconds for 291 apps. Show the list from last time first.
- The service runs on Node 4 and the page on an old Chromium (69). No modern syntax in the service, and no flex `gap`, `inset` or `backdrop-filter` in the page.

## Speed

Keeping every tile as its own GPU layer, drawing the focus ring once and only fading it, and touching just two tiles per key press brought our key handler from 2.5 ms to 0.3 ms. The slowest 5% of key presses went from 68-170 ms to 38-49 ms until the picture changed.
