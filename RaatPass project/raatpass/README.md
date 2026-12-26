# RaatPass (रात पास): no trolley leaves the mill gate invisible

Road Safety Hackathon 2027, CoERS, IIT Madras
Theme 1: Safer Speeds on Rural Roads and Highways (night visibility)

Team: negativedevs
Members: Aayush, Shourya, Divyansh, Varun

## The problem
Slow farm trolleys and trucks travel and park on rural highways after dark with dead tail lamps and no reflectors. A rider at 60 km/h needs about 82 m to stop. If he first sees a dark trolley at about 50 m (our assumption, to be measured in the pilot), he cannot stop in time.

Uttar Pradesh's cane department issued a notice on 7 December 2026 on fitting reflector strips, reflector paint or a red cloth to cane vehicles (https://www.upcane.gov.in/). RaatPass lets a mill show, every night, which vehicles can really be seen.

## What RaatPass does
A guard at a sugar mill weighbridge takes two photos of the back of the trolley, torch off and torch on.

| What it is | Torch off | Torch on |
|---|---|---|
| Working lamp | bright | bright |
| Reflector or reflective tape | dark | very bright |
| Dead lamp with a red lens | dark | small glint |
| Ordinary paint | dark | dark |

1. **Check at weigh-in.** The app says "Good to go" or "Fix first" in English and Hindi, and lists each fault.
2. **Fix in the queue.** Staff add tape or a battery lamp while the trolley waits to unload.
3. **Check again at weigh-out.** The log keeps the result.

## Run it
Open `index.html` in a browser. There is nothing to install and no account. After the page has loaded, checks need no internet.

- **Try samples**: built-in simulated trolleys.
- **Use two photos**: take one photo with flash off and one with flash on, 3 to 6 m behind the vehicle, after dark, from the same spot. Drag a box around the body and lamps.
- **Live camera**: the app switches the torch itself. It needs an `https` address and Chrome on Android. The simplest way is GitHub Pages: push this folder, then Settings > Pages > Deploy from branch.

## How it works (`detector.js`, no trained model)
1. Convert both photos to linear light and line them up, to remove hand shake.
2. Lamp = bright, red, compact, and present in both photos.
3. Reflector = brightness that appears only with the torch. A phone's flash sits next to its lens, so tape sends the light straight back to the camera.
4. A glint touching a lit lamp is ignored as glare. That side then needs tape.
5. If the photo is too bright, the app refuses to judge and asks for a darker retake.

All thresholds are at the top of the file.

## Test results: simulated images only
`scene.js` draws trolley photo pairs from physical units (lux, cd/m2), with random distance, light, dirt, hand shake, paint and stray lights. Thresholds were set on seeds below 5000. The detector was then frozen and run on 1,200 new scenes.

| On 1,200 unseen simulated scenes | Two photos | One flash photo, same software |
|---|---|---|
| Dead lamps caught | 1,057 of 1,057 | 536 of 1,057 |
| Missing reflectors caught | 780 of 780 | 780 of 780 |
| Working lamps recognised | 1,334 of 1,343 | 1,322 of 1,343 |
| Reflectors recognised | 1,611 of 1,620 | cannot be separated from lamps |

**These numbers show that the logic is sound. They are not field accuracy.** We wrote both the simulator and the detector, so real photos will do worse.

A plain red cloth, with no lamps or tape, passed in 0 of 120 further simulated scenes (`node tests/cloth.js`).

Where it fails, from a separate light test (40 scenes per level):

| Light on the vehicle | Reflectors recognised | Dead lamps caught |
|---|---|---|
| up to 30 lux | 147 of 147 | 98 of 98 |
| 100 lux | 36 of 40 | 33 of 33 |
| 300 lux | 32 of 58 | 33 of 33 |
| 10,000 lux (daylight) | 0 of 47 | 16 of 37 |

So use it after dark, never in daylight.

Repeat the tests (about 15 minutes):

    node tests/run.js 10000 600
    node tests/run.js 20000 600
    node tests/run.js 90000 160 sweep
    node tests/run.js 95000 160 sweep
    node tests/report.js

## Real-photo trial
Not done yet. Use "Save to log", mark each check right or wrong, then "Copy log as CSV".

## Known limits
- It checks the back only, not the sides, brakes or load.
- Headlights from a vehicle behind the guard can light the tape in the first photo.
- It sees that a reflector shines. It does not certify the grade of tape.
- Very dirty reflectors are reported as missing. The advice is to clean them first.

## Privacy
Photos stay in the browser's memory and are never saved or sent. The log is stored on the phone and holds time, token and result.

## Files
`index.html`, `app.js` screen and log · `detector.js` the check · `scene.js` simulator · `tests/` test scripts and raw results

## Help used
Code, simulator, text and demo video were made with the help of an AI assistant (Claude). The narration is a computer voice.
