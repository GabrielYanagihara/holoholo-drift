# Holoholo Drift

An anime longboarding game set in Hawaiʻi. It runs in the browser and there is nothing to build.

**Inspired by [Sora Drift](https://x.com/SomnathMhnta/status/2136945669365752190) by [@SomnathMhnta](https://x.com/SomnathMhnta)**, and by the AI biking designs of [@lofi_horizon1](https://www.instagram.com/lofi_horizon1/reels/), and built on [the code of Sora Drift](https://github.com/somnath-07/sora-drift). Go ride the original: [play Sora Drift](https://somnath-07.github.io/sora-drift/).

| key | |
| --- | --- |
| ← → | steer |
| ↑ | speed up |
| Space | slide in corners |
| J | jump |
| Esc | pause |

On a phone the buttons are on the screen. If a wheel crosses the white line, you fall. On the Koko Head rails, stay between the rails.

## The places

Oʻahu: Sandy Beach, North Shore, Mililani, Schofield, Pearl Harbor, Koko Head Rails, Skyline. Maui: Haleakalā.

The real places are for looking at, not for copying the game: the Koko Crater tramway is a hiking trail with a dangerous trestle, and Haleakalā's ʻāhinahina (silverswords) are protected and die when the ground around them is walked on.

## Running it

**[Play it here](https://gabrielyanagihara.github.io/holoholo-drift/)**, or serve this folder with any web server and open `index.html`.

## Ride with friends

Press **Ride with friends** and send the invite link. Up to three people can race. The browsers talk to each other directly (WebRTC), so they can see each other's IP address. They find each other through free public services: the PeerJS server, the public MQTT servers of EMQX and ThingsBoard TBMQ, and the STUN servers of Google and Cloudflare. If a network blocks direct connections, the race goes encrypted through the MQTT servers.

## Credits
- 3D engine: [three.js](https://threejs.org) r170, MIT licence.
- Skaters: bodies and skins from [MakeHuman](https://static.makehumancommunity.org) and its asset packs, CC0. Heads and hair from the CC0 sample avatars of [VRoid Studio](https://opengameart.org/content/vroid-studio-cc0-models), reworked. Clothes were made for this game.
- Vehicles: the three small cars are models by Mint, [mint.gg](https://mint.gg/free-3d-models), CC0. The trucks and the 4x4 were made for this game with Codex and Meshy.
- Asphalt and rock pictures: [Poly Haven](https://polyhaven.com), CC0, by eye-candy.xyz, Rob Tuytel and Amal Kumar.
- Sounds: cut from recordings on [freesound.org](https://freesound.org), all CC0, by 13GPanska_Kubinova_Karolina, 1bob, 21100495, AlaskaRobotics, Alcappuccino, alexo400, android_lime, AnthonyRamirez, Artem_Zaitsev, Bird_man, BlackNeon1234, BlondPanda, Brentanamo, Breviceps, Bruno_Garcez, bspiller5, C-V, CamoMano, ChristopherJngs, courtneyeck, discofield, dslrguide, DuranBurrus, el_boss, elonen, F3ather, florianreichelt, Galbenshire, hinzebeat, HoBoTrails, IENBA, ihitokage, jackmichaelking, Jamitch2, Joao_Janz, JPBILLINGSLEYJR, Jummit, Kastenfrosch, keirofinch, Kostrava, kyles, launemax, Lemato, leonelmail, macdaddyno1, magnuswaker, mbezzola, morganpurkis, NIKOKnecht, nolimitkid, Pixanaut, PLukx, qubodup, Robo9418, SamuelGremaud, Sheyvan, squareal, Stereo Surgeon, takeabeat, ThanksForTheInspiration, trexlasso, TRP, usproinfo, visionear, WolfpackBrickfilms, yfjesse. The small chimes and one of the tunes are made in the browser.
- Songs: "Pacific Glide", "Carving Through Palms" and "Pacific Downhill Run", by Gabriel Yanagihara.
- Fonts: Dela Gothic One and M PLUS Rounded 1c, from Google Fonts, Open Font License.
