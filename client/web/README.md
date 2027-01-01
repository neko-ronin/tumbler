# The village trees, drawn with less — web v0.37.0

**The crowns over the tree village** are cut closer to their needles, as the wild trees were in v0.35.0, by rules of their own: their boughs are larger
and hang over the houses. Every bough is kept. Limbs on all trees now keep their true flattened shape. Trunks, houses, stairs and bridges are unchanged.

Code: `src3d/near-tree.js`. Checks: `node --test client/web/tests/near-tree.test.mjs`.

# A windsock for the frame rate — web v0.36.0

**Settings, Screen, Frame rate** puts a small windsock in the corner, with the frames drawn in a second beside it. It streams out straight at 60 and
hangs as the game slows. It is off until you turn it on, and this browser remembers. On a Mac, tapping **Command** turns it on and off too.

Code: `src3d/frame-counter.js`. Checks: `node --test client/web/tests/frame-counter.test.mjs`.

# The same woods, drawn with less — web v0.35.0

**Nearby trees are cut closer.** Each bough's picture is trimmed to its needles, thin branches have fewer sides, and the trunk is simpler only up
inside the crown. Every bough is still there, and so are the needles modelled round you when you climb. Village trees are as they were.

**Nothing out of view is drawn** of the grass at your feet and the generator blimps, and empty stone and plant layers are skipped.

**Cats flying far off** glide on a simpler wing until they come near, and now stay up longer. Near you, and whenever they take off or land, they
fly as before.

Code: `src3d/near-tree.js`, `groundcover.js`, `placements.js`, `reflections.js`; `shared/npc/folk.js`.
Checks: `node --test client/web/tests/{near-tree,meadow-presentation,folk}.test.mjs`.

# Pause, settings, and the whole game on a controller — web v0.34.0

**The menu pauses the game.** **Esc**, **M** or **Menu** stops everything where it is: flight, races, tag, the neighbours, the weather and the
sound. **M** and **Menu** work in a conversation and in the opening too, and the scene goes on from the same word. The game also pauses by
itself when its tab is hidden or the controller you are using drops out.

**Settings** are a third page beside Map and Controls, and are kept in this browser, apart from the saved game: volume, music, wind and water,
look speed, invert up and down, motion, controller vibration, tuck and crouch by one press instead of a hold, and full screen. Saved game is
there now too.

**Accessibility** is a page of its own: reduced motion, captions for sounds, the same sound in both ears, text size and contrast. Reduced motion
is off until you turn it on.

**No mouse needed.** **A** steps in from the first page. On the map, go right past the last place to reach the buttons beside it. **[** and **]**
(**LB** and **RB**) go between pages. **X** at a festival gate leaves, **A** or **B** skips its opening, and the menu has *Leave tutorial*
during Juno's lesson.

**Easier to read and to watch.** Small print is darker, the focus ring shows on any background, and reduced motion now also stills the
sword's shake, tag's banners and flashes, and the blink when a course starts over. Vibration has its own switch, so reduced motion no longer
turns it off.

Code: `src3d/settings.js`, `settings-view.js`, `pad.js` (the only reader of the controller), `play-clock.js`, `captions.js`.
Checks: `node --test client/web/tests/{pause,pad,settings,settings-view,menu-route,captions,page-style}.test.mjs`.

# The wing shades itself — web v0.33.1

The paraglider and the speed wing now catch their own shadow: soft folds between the ribs, and an underside with depth. Nothing else changes.
Record: `docs/reviews/canopy-self-shadow-2026-12-31/README.md`.

# See the wind, and the valley drawn as it loads — web v0.33.0

**See the wind.** In flight, **G** (D-pad up) turns the valley dark and neon for six seconds and shows the air that carries the wing: light blue
runs level, magenta rises, deep blue sinks. It comes by itself once, a few seconds into the first flight of a visit, but not during Juno's lesson.

**The loading picture is the real valley**, pencilled and then coloured by a brush as the game loads, on a page of Kuri's journal. It is about
0.5 MB where the old painting was 2.7.

**Controls view:** "See the wind" is new under Flying; the speed wing's own row moved to Move.

Records: `docs/reviews/wind-vision-2026-12-28/README.md`, `docs/reviews/loading-valley-2026-12-28/README.md`.

# The festival has an ending — web v0.32.0

**Ring Tobu's bell.** Stay by the fire a while and Hollis calls for it (**E / X**). Night comes down, the lights go out on purpose, and what
you carried all week is what finishes the evening: Juno's kite, the seeds, and room by the fire for Kuri. **E / X** goes on, **Esc** skips to
the morning. Leave early and the evening stays open for another night.

**Kuri** keeps to the gate and the road during the festival, and has a journal: a page on the loading screen, one when the snow comes, one
at the end. He asks about the festival before it, and remembers it after. So do Hollis, Ume, Tobu and Juno.

**The morning after** starts at Ronin and Kuri's own door. A festival ended in an earlier version is open again, so the ending can be seen.

Design: `docs/plans/festival-ending/DESIGN.md`; words: `shared/story/ending.json`, `journal.json`, `kuri.json`.
Checks: `node --test shared/tests/ending.test.mjs shared/tests/story.test.mjs client/web/tests/buddy.test.mjs`.

# Clouds stay behind Boltzman — web v0.31.1

Distant clouds were drawn over Boltzman, his smoke and his rings, because glass and light leave no depth for the clouds to stop at. He now goes on after the clouds, in a layer of his own (`over` in `src3d/clouds.js`); a cloud nearer than him still hides him.

# The first chapter — web v0.31.0

**The opening.** Down the valley from the waterfall beside Juno's kite, through the tree village, and she lands in front of Ronin and calls him over. Move to take over early. If her lesson is turned down, Pip comes for a game of tag, races him to the shore and offers to go round the lake together (**E / X**): a flight over the water, with Hollis up and waiting. Or walk it, with Pip leading and talking.

**Tuck, roll and dodge.** **Shift / LB** tucks; he rolls a little forward on the level, on down a hill while it is held, and out of the landing of a running jump. **Ctrl / R3** dodges from standing, and out of a tuck or a roll.

**Controls** have their own view in the menu, a group at a time, for keyboard or controller. The card is gone from the screen during play.

**Hollis's wagon** is run up, then hopped into. Turn too hard and two wheels lift; hold it and it tips. **E / X** gets out. It is offered only where the hill will carry it.

**Fixed:** the camera swung away after travelling somewhere while running; closing the menu with B drew a slash; speech in a crowd lay on top of itself; a cat could start tag on the walk home from the festival; a game saved up against a stall or a trunk went on from the village.

Record: `docs/reviews/wagon-toy-2026-12-21.md`. Checks: `node --test shared/tests/director.test.mjs shared/tests/courier.test.mjs shared/tests/wagon.test.mjs`.

# Kuri, Ronin's buddy — web v0.30.0, 2026-12-23

Ronin has company: Kuri, a white, furry hedgehog in an orange scarf, his closest friend since before the valley. Kuri keeps up at every
pace, rolls into a ball for fun, swims, naps, cheers and talks, and has moods and memories like the village cats. The two share a homestead
between Hollis's and Ume's, and Kuri has a few things to say about how they came here. That story is a first draft.
Record: `docs/reviews/hedgehog-buddy-2026-12-22/README.md`; story: `docs/design/KURI-STORY.md`.

# Village cats closer to Ronin — web v0.29.0, 2026-12-23

All sixteen village cats are remade to Cat Ronin's finish: painted coats and clothes with clean markings and stitching, one-piece
sleeves and legs, mitten paws, shorter fur, and his materials (wet eyes, glinting whiskers, woven cloth). They are the same cats with the
same clips. Their models download as 23.2 MB instead of 16.4. The frame time has not been measured on a quiet machine.
Record: `docs/reviews/cats-like-ronin-2026-12-22/README.md`.

# A sword that catches the sun — web v0.28.0, 2026-12-23

The katana's glowing strips are gone: they were straight bars on a tapering blade and never lay along its edge. The steel now has a
tempered band and a bright cutting edge, and the sun flares off it as it turns or cuts, only in direct sun and never more than about
twice a second (with reduced motion, a steady gleam and no flashes). A fast cut leaves a silver, streaked crescent in place of the teal fan.

# Flowing fog, the dive, and faces that talk — web v0.27.0, 2026-12-22

The game now starts in the morning fog, and every round of the day has a full moon after dusk before the fog comes back. Courses are flown from the morning fog to golden hour. The fog forms in the hollows, runs downhill between the trees, spills over the rims and pools on the lake. The lake has real waves, and light shafts and moving light under them. High over deep water the screen offers to let go of a wing (E, or X on a controller): he dives, goes under with a crown of spray, and can swim down a fish from the turning shoals. The neighbours' mouths now follow their words, with brows, ears, paws and lean to match, and whoever listens reacts. Records: `docs/reviews/living-air-water-2026-12-22/README.md`, `docs/reviews/faces-2026-12-22/README.md`, `docs/reviews/fish-dive-2026-12-22/README.md`.

# Fewer freezes — web v0.26.3, 2026-12-22

Turning round no longer rebuilds all the grass in view in one frame, the lake's fine water grid is no longer rebuilt far from the lake, and the game keeps about 360 MB less in memory. The picture and the play are the same. Short stops can still happen when the computer itself is short of memory. Record: `docs/reviews/freezes-2026-12-22/README.md`.

# Smoother grass, shorter loading — web v0.26.2, 2026-12-22

The picture is the same. Frames with grass in them take 9-29% less time, most of all when running. Loading is about two seconds shorter, and the far ground downloads as 17.5 MB instead of 36.

# Festival talk, the intro camera and the wagon on snow — web v0.26.1, 2026-12-21

Three fixes from a full playthrough. Once the festival is over, the cats stop talking as if it were still to come. The festival's opening shot starts higher and passes over the pine it used to fly through. The wagon now rolls on every slope that offers a ride, gentle snow included; steep snow rides are a little faster too. Record: `docs/reviews/baseline-playthrough-2026-12-21/README.md`.

# New bark on every tree — web v0.26.0, 2026-12-21

Every tree has new bark: redwoods wear deep, forking furrows in warm cinnamon, pines have cracked plates and firs a smooth grey. Up close another layer of fibre, scales and grain fades in. Firs across the valley no longer thin out and darken at their last level of detail. The close-up bark's frame time has not been measured yet. Records: `docs/reviews/bark-patterns-2026-12-20/README.md`, `docs/reviews/far-fir-impostor-2026-12-21/README.md`.

# The meadow grass is back — web v0.25.2, 2026-12-21

The grass looks as it did in v0.17.0. The new cat fur had been cutting every soft-edged blade that covered less than half a pixel, which left a bare strip in the middle distance and hard, dark clumps close by; grass now keeps its soft edges while fur is drawn. The coarse far cards also start at their old distances again. This gives back the 8–10% of GPU time on foot that the nearer cards had saved.

# Tumbling paws stay out of the ground — web v0.25.1, 2026-12-21

A fix: in some tumbles down a slope a paw sank up to 12 cm into the ground; pushed out of it, a limb now rests on the ground at its bone's length from the joint. The S0 tumbling test no longer fails at random.

# The first festival — web v0.25.0, 2026-12-20

The Christmas festival by the lake opens with a card and a look round, then an evening among the guests: carols, Christmas-film foley in the quiet moments, and party moments where guests sing, toast, chase and cheer, hopping and swaying as they do. They talk about what you did, and the festival remembers it in your save. Leave by the gate (E) or Exit festival on the map. Every cat wears the new fur, and far cats cost less. Record: `docs/reviews/festival-arena-2026-12-20/README.md`.

# Running along fallen trunks — web v0.24.0, 2026-12-20

Run at a fallen trunk's broken end and he springs up and runs along its back, keeping to it until he is steered well off its line or jumps. Broken limbs grow from its sides, clear of the way. Out on a tree's branch, ordinary running now runs (it took Shift before). Check: `client/web/tools/review-log-run.cjs`; record: `docs/reviews/natural-ground-2026-12-15/README.md`, round 24.

# Linked routes and clearer ropes — web v0.23.0, 2026-12-19

**Two linked routes** (`LINKED_ROUTES` in `client/web/src3d/climb-routes.js`). The high line: the 105 m climb, over the stones at its top, across
the meadow, along the gorge rim, over the gorge by rope and out along the far bank. The short cliff: the 29 m climb, then the stones behind it.
Boulders, two fallen trunks and small cairns mark the open ground between; there are no signs.

**Ropes.** He looks up at a rope he is running at and reaches for it as he jumps. It jerks when he takes it, and there are sounds for the grab,
the creak of the swing and letting go.

**Fixed:** he could be stuck on a boulder, against its flank or in a gap beside it, unable to run or jump away; a jump pressed early on a swing, toward a higher rope, dropped
him; and after crossing the gorge he could be left hanging on the leaning tree's roots.

Record: `docs/reviews/natural-ground-2026-12-15/README.md`, round 23. Checks: `node --test shared/tests/swing.test.mjs
client/web/tests/natural-ground.test.mjs`, and `sweep-routes.cjs`, `sweep-swing.cjs` and `review-route.cjs` in `client/web/tools`.

# The Ghost Run and the safe trails — web v0.22.0, 2026-12-19

**Trails are the safe way through.** The player and the cats cannot slip, trip or roll while on a trail's tread, and
anyone who tumbles onto one is caught. T2, T5 and T6 were refitted to the finished ground (`node
shared/terrain/refit-trails.mjs` writes `shared/world/trail_refit.json`, applied over the world map at load, so the
terrain is not solved again); stretches of T5 and T6 had been left buried in the falls' rock step.

**The Ghost Run** goes 1.3 km from Tumble Hill down to the tree village on a new bike trail (T7: banked corners, rollers, two
table tops, a kicker at the village street, four log rails). **E** at the start board puts him on the unicycle beside a
ghost: the valley's own run at first, then his best. The board says it is only a replay. It is, until it is within 14 m.

- **The shove:** it comes alongside and cocks an arm. Brake, or lean into it first and *it* goes down.
- **The sword:** it drops back to his wheel and the blade comes out. Hop, and it bites dirt and throws the ghost.
- A crash buys 5 s of peace. Off the trail for 3 s puts him back on. **E** twice starts over.
- Rules `shared/play/ghost-race.{js,json}`; shown by `src3d/ghost-race.js` and `src3d/race-course.js`. The best run is kept in
  this browser (`tumbler.ghost-run`).
- Ride it with real keys: `client/web/tools/ride-ghost-run.cjs`. Record: `docs/reviews/ghost-run-2026-12-19/`.

# Guided speed-wing courses — web v0.21.0, 2026-12-19

**Four courses** for the speed wing: North Edge Snowfields, East Slope Weave, High Gully and Rolling Snow. Open the map (**Esc** or **M**),
pick one at the map's edge and Fly. Boltzman flies ahead and shows the way; his rings mark the moves. Fall behind and the line bends
to you; crash and you are back in the air at once.

**Points** for rings: 100, then 100 more for each in a row up to 500, and 500 for finishing. Nothing is saved.

**The map**: the North Wall flight and its L / Y shortcut are gone. Courses are flown in the morning fog, late afternoon or at golden hour;
travelling later than that moves time on to the next morning fog.

**Not yet done:** the lunch-spot celebration at the end of a course, and a person's ear on the sounds. Course pages:
`docs/courses/`. Record: `docs/reviews/s3-course-2026-12-16/README.md`. Checks:
`node --test client/web/tests/course-points.test.mjs shared/tests/guided-course.test.mjs`.

# Rope swings and the natural landscape — web v0.20.0, 2026-12-19

**Rope swings** (`shared/activities/swing.js`). Run at a rope and press **Space**: he catches it. Hold a direction to swing, and press
**Space** again to fly to the next rope, or to be flung on if there is none. Fourteen lines hang from the forest's own limbs.

**The river gorge** above the footbridge, 34 m across, is crossed on four ropes hung from two leaning redwoods (`gorgeCrossing` in
`client/web/src3d/rope-swings.js`).

**Free-running** (`shared/activities/wall.js`). At a run he goes over boulders and fallen logs. The first release of this answered only
to Shift, and it and the wall moves stopped after a climb or a swim; both are fixed.

**The landscape** is reshaped toward wild mountain country: moraine boulders, outcrops, talus, fallen trees, springs and climbing routes.

**Not yet done:** the ropes have no sound, and the GPU cost of the two gorge trees is not measured. Record:
`docs/reviews/natural-ground-2026-12-15/README.md`. Checks: `node --test shared/tests/swing.test.mjs client/web/tests/natural-ground.test.mjs`.

# First greetings — web v0.19.0, 2026-12-19

Hollis no longer says "Back again" to a player he has just met. A passing remark is not a meeting, for any of the cats; only lines
said to the player count (`speak` in `shared/story/courier.js`). When Hollis calls out to someone walking up, that is his greeting,
and **E / X** goes straight on to what he has to ask. Checks: `node --test shared/tests/courier.test.mjs shared/tests/witness.test.mjs`.

# Meet the neighbours — web v0.18.0, 2026-12-18

**The courier intro.** Hollis has three parcels, for Tobu on the river bank, Juno at the blimps and Ume at her herbs. Any
order, any time, or never: nothing times out and no parcel can be lost. Skip Juno's lesson and Pip leads the way to
Hollis. **E / X** talks, takes, gives and picks up. Each neighbour gives a toy; **U / D-pad left** uses it.

**Conversations** are shot as scenes (`client/web/src3d/scene-shots.js`): a two-shot, over-the-shoulder and close shots, with the
cats moved to their marks. The lines come from `shared/npc/bibles/`; nothing is generated and nothing uses the network.

**Hollis's wagon** (`shared/play/wagon.js`). It carries the parcels behind Ronin on foot. On a slope he can sit in it and ride
down. Crash at speed and everything spills, always to somewhere he can reach.

**The cats** remember what Ronin does, pass it on, keep routines, greet a friend from further off, and hide for a game of
hide-and-seek. The story never steers them directly: it adds a wish to their own choices (`shared/npc/influence.js`).

**Winter.** Once Ume has told the news, the valley turns to snow, with ice on the lake and a festival on the south shore. Walk in and the evening begins: dusk falls, the neighbours are there, and they talk about what you have done.

**Saving** is in the browser: the story, the clock, the parcels and the toys. The menu exports and imports a save, and exports a week of logs.

**Rivers** are wet up to their drawn edge (`RIVER_BANK_M`). Before, a strip along most banks was walked as dry ground.

**Not yet checked:** the whole intro, played start to finish on this build (`docs/design/S2-SHIP-GATE-REPORT.md`, "Deferred").

# Village traversal, wall running and the tag camera — web v0.17.0, 2026-12-05

**Stairs.** On a village helix the stick only climbs or descends: any push that is at least a
third up or down the flight counts in full that way, and what it meant when pressed holds while it
stays put, so the camera orbiting round him never turns a held W into a step back. **Space / A**
hops along the flight and lands back on the treads, still locked. Push the stick out (more out
than along) and press to leave: over the handrail it **vaults** it, where the rail is open it
**jumps off**. **Shift / LB** still slides the handrail. The old 0.18 s tap rule is gone.

**Stair camera.** It orbits the trunk's axis outside the handrail, a little behind him, and swings
round the outside of the flight, never through the bole. It changes sides only after 0.7 s of
travel the other way, so a step back or a hop does not swing the view. When a gallery or dwelling
crosses the sight line, the camera pulls in toward him, then eases back out. On the decks,
galleries and skybridges (within 40 m of a helix) the `village` camera profile sits closer and
looks down onto the boards, and the same pull-in keeps it out of the dwellings' walls.

**Wall running** (`shared/activities/wall.js`, tuning `player.json` `walk.wall`). In the air,
meeting a building's wall, a bole or a granite face at a glance at 5 m/s or more along it, he runs
along it for up to 0.9 s and follows its curve. Head on into a building or granite face, he runs
up it and pulls himself onto a ledge within 1 m of his feet. **Space / A** on a wall kicks him off
it and up; the same wall cannot take him back for 0.35 s, so facing walls chain. **Ctrl / R3**
lets go. None of it starts without a metre of air over his head. Trees keep their climbing and
push-off.

**Tag camera.** While a cat plays tag with him, the camera (`tag` profile) looks past him along
the line to the cat, a little to one side, and pulls back and up as they part, whichever of them
is it. A manual look holds it off for 1.5 s. The cat's label stays on screen, pinned to the edge
when it is out of view, showing who is it and the distance. Within 5 m it stands back, looks down
a little more and turns faster, so a cat circling him stays in shot. If the cat is hidden behind
something for 0.35 s, the camera swings to the first side angle (±0.32, ±0.55 rad) that sees them
both. A near cat with no clear side gets a look over the obstacle. A far one stays in frame, hidden,
with its marker showing through. The tilt never puts a far cat above the top of the frame. On a
helix, a stair spot that also sees the cat scores higher, the far side of the trunk is tried too,
and the aim leans up to halfway toward the cat to keep both in frame.

**Backed against a wall** (on foot, anywhere). The boom no longer pulls in to his head. It
tries, in order, rising over him (up to 54 degrees down, never steeper), swinging round him,
both, or else the clearest spot it can find. These are offsets on top of the follow director's
view, so the director doesn't undo them, and they ease back once the plain view is clear. Off
the village, only buildings, walls and rock count for this (and for the pull-in); trees still
count from the moment a game of tag starts.

**Who wants to play.** One cat at a time plays tag with him, and never from the water. Cats
come to play from 150 m (was 700). The game follows the **nearest** cat that wants to play. The
banner says "{Name} is coming to play tag!" with the distance while the cat approaches, and
"Tag!" with "{Name} is it" when the chase starts. Bree no longer swims (she wades, tends and
plays). Her home is her own arboreal tree, the first placement tagged for her (homes used to
take the last match).

**Labels.** Every name is a dark pill with bold white text; speech goes on a second, italic line.
The tag cat's label is loud: an orange pill (blue when you're it) with a white border, a glow, a
slow pulse, larger text, a pointer to the cat, and an arrow when it is pinned to the screen's
edge, kept wholly on screen. Labels hang from a point eased in the world (the stride's bob is
smoothed slowly, the ground position quickly) and are projected through *this* frame's camera (refreshed once in the main loop after navigation, for every overlay).
Before, they used the last render's matrices, so every camera move shook them by a frame: the
main reason they were hard to read on moving characters. The hunt measures a median of 0–21 px
from the cat, down from 247 on a helix.

**Juno's dialogue scene.** While it is open they face each other. She turns (the new `face` verb
in `shared/npc/folk.js`: the body turns while standing, and the head and eyes keep looking), and
he turns on the spot to her (`navigation.faceToward`). Both look at the other's face with head
then eyes (`src3d/gaze.js`, shared by Ronin and the folk puppets: the head takes the turn to
its limits and the eyes take the rest). Measured in the scene, both headings point at each other
to within 0.01 rad.

**The game of tag, shown and heard** (`src3d/tag-presentation.js`), settled with the user on the
indicators review page on 2026-12-05 (docs/reviews/tag-moves-2026-12-04, `indicators/`), after the quiet
pass went too subtle. These are back: the centre banners ("Tag!", "You're it!", "Tagged Pip!", "{Name} is
all tuckered out!", "Game over"), the edge flash for the player's own moments, the "joins" toasts, the loud
tag labels (18 px text, with a border, glow, pulse and pointer), the status pill (17 px, pulsing in the
last 10 s, under the dev bar), and the turning chevron at its old size. These changed: the lines state and
never order ("You're it!", not "catch someone!" or "— run!"), the banners don't name the move, cats tagging
each other get no toast, the rings where a tag lands are barely visible with no light pillar, the chevron's
halo is faint and still, and a tumble's dust is nearly clear and presses the grass aside as it rolls
(`gust()` feeding a `uMeadowPush` slot in main.js). Who is it changes when the move has played out, which
is the user's call. The **transparency spotlight** is on during a game. Voices: the accepted *Meow Cat #2 —
Joseph SARDIN* recording, varied per moment, and Ronin's effort cues; **not yet reviewed by ear**
(docs/design/CHARACTER-AUDIO.md).

**Tag sessions, athletics and tag moves (2026-12-04).** The rules moved to `shared/npc/tag.js`
(see `shared/npc/README.md`, Play). Every cat runs at its own speed: kittens 6–6.6 m/s, Saffi
8.9, Ume 3.4. A cat has stamina, can't corner beyond its grip, and reacts a quarter to
two-thirds of a second late (it chases where it saw you). A game lasts 1.5–3 minutes. Nearby cats
that are up and about, lively and bored join in, kittens most of all. A cat too tired to go on
sits down panting ("puff… puff…"), then naps, under a lilac banner "{Name} is all tuckered
out!". Tags reach 2.1 m (2.4 m when you're it) and rotate through five moves, acted out by
`src3d/tag-moves.js` on a still base pose (rebuilt 2026-12-04, review in
docs/reviews/tag-moves-2026-12-04): a dash in and a paw on the shoulder; a crouch and flat pounce
into the chest; a hip check that sends the other stumbling sideways; a tumble (a clinch that
topples sideways and log-rolls twice along the ground, hopping, then both get up); and a kitten
springing onto a taller one's head to chomp while it flails. Limbs are aimed in the body's own
frame, so a pose reads the same on every rig; each move ends on the rules' landing spot and
heading (`move.land`, `move.yaw`; `tests/tag-moves.test.mjs`). Ronin tags with a touch or a hip
bump only. In a move his controls are held and the move places him. Each move has
its own sound (all on the accepted recording, see CHARACTER-AUDIO.md), comical for the tumble and
the head bite, and all **unheard**.

**Camera hunt** (`client/web/tools/camera-hunt.cjs`). It drives the player puppet
(`navigation.puppet`) and a tag-cat puppet (`folk.api.drive`, new) through 17 arrangements:
- open ground: the cat circling at 3 m then 12 m, circling at 1.5 m, between him and the
  camera, or far ahead;
- round a redwood, a homestead and a dome: the cat hiding behind them, him backed against a
  wall, running through a forest;
- up and down a village helix, turning back midway, with and without the cat.

Every frame of the real camera is scored for: eye inside a solid, sight to him blocked, eye
within 1.3 m, the cat off screen or hidden, the view turning faster than 4 rad/s, steep looks,
and the tag label more than 80 px from its cat. It writes a report and screenshots. What it
found and what changed:
- **Spotlight on a village tree:** the spotlight hid the *whole village tree* he was climbing,
  since its box crossed the sight. Fixed: nothing he or the cat stands in is ever hidden whole.
  This was a fault with the opt-in toggle as well.
- **Coming down a helix:** the eye sat within 1.3 m of his head for 199 of 264 frames. Fixed: it
  now moves to the first clear spot of a few round the trunk, eased round the trunk so it never
  cuts across, with sightlines measured from his chest. Down to 0 frames.
- **Tag two-shot:** its wider boom swung the eye into a redwood. Fixed: it pulls in like the
  village camera, and trunks count from the first frame of the game.
- **Backed against a wall:** the eye sat inside his head for 172 of 194 frames. Now 16 frames
  (about 0.5 s on the approach).
- **A far cat across a dome:** lost above the frame for 189 of 212 frames. Now 18, all in the
  first 0.3 s after the teleport.
- **Tag on a helix:** the cat was out of shot for 98 frames. Now 1.
- **Labels:** 247 px median off their cat on a helix. Now 8.

Checks: `node --test shared/tests/chase.test.mjs client/web/tests/character.test.mjs
client/web/tests/village-camera.test.mjs client/web/tests/tag-presentation.test.mjs
client/web/tests/player-camera.test.mjs shared/tests/tag.test.mjs shared/tests/chase.test.mjs`. Full suite
**1079 passed, 0 failed** (2 skipped or todo). Hunt: `NODE_PATH=<playwright> TUMBLER_REVIEW_URL=http://127.0.0.1:8193 node
client/web/tools/camera-hunt.cjs <out> [scenario …]` (17 scenarios is more than one 10-minute
run: name them in two batches), served by `client/web/tools/serve.py`. Plain `http.server`
resets connections under the module burst.

**Open:**
- Controller feel and the camera's framing have not been judged by a player.
- The wall run has no clip of its own (the run cycle, leaning into the wall).
- The tag sounds, the new "coming" call and the move sounds included, are unheard.
- The tag moves have been judged in clips from a side camera, not in play. A tumble near a slope
  or a trunk can clip into it (the land spot is checked for ground and water only).
- Still in the hunt:
  - **Start-of-scenario frames:** 7–23 lost frames come from the teleport each scenario starts
    with, not from play.
  - **Cat deliberately behind a building:** a cat 20–30 m away on the far side of a house, dome
    or redwood is hidden from any ground camera. It stays in frame, with its marker drawn
    through scenery and its label over it.
  - **Helix transients:** short close runs (at most 9–16 frames) while the stair eye changes
    spot. With the cat following up the stair, there are view turns of at most 4 frames.

# Unicycle freeride and the speed wing — branch `unicycle-mode`, 2026-11-24

The mountain bike is gone; Cat Ronin rides a cat-sized mountain unicycle instead, and carries a small
fast **speed wing**. **B** brings the unicycle in or out, **P** the wing, in any combination and at any
moment: on foot, riding, on a rail, mid-air. Pick **Unicycle freeride** in Explore for a trail start, or
press B wherever he walks.

- **Riding:** W pedal (to its cadence limit; past it he coasts), S brake, and from a stand back-pedal,
  A/D twist and lean, **X dig in** (press the unicycle down: more grip, costs speed in soft ground, and
  a hop from it springs higher), Space hop, Shift tuck. Pad: stick, RT/LT, LB dig, A hop, B tuck,
  D-pad ◀ unicycle ▶ wing.
- **Traction:** grip is mu × load on a traction circle; turning harder than the ground allows slides,
  and sliding spends poise. Mu comes from what is drawn underfoot (snow, granite, trail, meadow,
  forest litter, bare soil, soft banks within 6 m of water, timber decks) plus core-placed pockets:
  ice and powder in snow, loose grus on granite, gravel on trails, wet roots in the forest, mud on
  the banks. The HUD names the surface and its grip.
- **Grinding:** the hub (where the pedals meet the wheel's centre) catches any structure's top
  edge (roof ridges and eaves, deck and wall tops, railings), both gondola cables and redwood
  branches. Steer to balance; the lean tips more slowly with speed and is thrown outward where the
  rail turns. Leaning off costs poise, not the run. Space hops off.
- **Wing:** in the air W is the speed bar and S the flare. At speed on the ground it unloads the
  tyre (less grip) and then lifts him off. On foot with the wing out he walks normally until he
  falls with it (a jump, or a step off an edge), then glides, and lands back into walking.
- **Tumbles:** an empty poise or a hard landing tumbles him (shared/activities/balance.js). Steer
  *with* the fall and dig in to build the recovery meter, then jump to pop back up rolling. Jumping
  too soon or pushing against the fall spends it. Left alone he gets up and remounts; B while down
  chooses to get up on foot instead.

**Skiing:** Cat Ronin skis too: the humanoid skier is gone, and he stands on `sports/skis.glb` with
his ankles held to the bindings (`ride.json` `feet_m`); Shift tucks him down over bent knees.

**Core:** `shared/activities/freeride.{js,json}`. Structure edges come from `grindEdges()` over each
asset's collision triangles (`collision.js`); the unicycle and wing are generated by
`shared/geometry/sports/build_sports.py` and `shared/geometry/flight/build_flight.py`.
**Checks:** `node --test client/web/tests/freeride.test.mjs` (11), whole suite 932 pass, 0 fail (the 300 ms placement-build budget passes alone, misses under heavy load).
**Open:** not playtested by the human. The wing flies in still air (no wind, thermals or turbulence).
Cat Ronin's hakama hides most of the frame while he rides. The fallen unicycle snaps back under
him when he remounts. Unreal has not adopted the freeride rules. No JSONL runtime log (the browser
client has none).

# Meadow and forest rendering — web v0.16.0, 2026-12-02

The meadow keeps dense curved blades near the camera. Simpler blades and
crossed grass cards carry its texture farther out, and the close meadow skips
clumps that are already fully faded. The forest reuses LOD selections while
advancing fades each frame. Climbing adds visible needle detail on the active
tree, and distant trees use relit octahedral impostors.

Small lake views use the baked reflections. Larger views retain the live
layers, including moving figures and clouds. Press and release Command on
macOS to toggle the optional FPS counter.

# River, riverbed and water contacts — web v0.15.0, 2026-11-29

Every river reach runs like a mountain river and keeps the water's original colours: at least 0.9 m/s,
fastest in the middle, pools and riffles every few channel widths (closer over granite), standing waves
over the riffles with some crests breaking. The bed under it is carved to match: pools up to 0.8 m
deeper, riffle bars about 0.5 m deep that the cat can wade. The river's sound follows the same speed down
its whole length. Trees that stood in the upstream river are gone.

The water answers what touches it. Cat Ronin's paws, every wing (paraglider, parakite, paramotor, speed
wing), ducks, dragonflies, fish and frogs report their contacts; a live ripple simulation around the
camera turns them into rings, V wakes and a foam trail that fades over a few seconds, and near the
camera the lake and river are fine meshes whose vertices ride the waves. Each contact is heard: a splash
on breaking in by how hard, a trace that grows with speed, drips on leaving.

Not yet seen in play: wings skimming the water (tested in code), and the contact sound (needs ears).
Reviews: [river design](../../docs/reviews/water-design-2026-11-27/README.md),
[water contacts](../../docs/reviews/water-contacts-2026-11-29/index.html).

# Rotational wings — web v0.14.0, 2026-11-28

The paraglider, paramotor and freeride speed wing fly on the Speedflying
rotational solver: two rigid bodies on tension-only lines. Trim flight is as
calm as before; held turns bank in proportion and a full held turn becomes a
real spiral dive. There is no levelling assist and no manoeuvre key on the
gliders. The paramotor's thrust acts on the pilot and can fly a loaded loop;
the paraglider cannot loop. The speed wing keeps its 3.2 glide, and ground
riding, rails and tumbles are unchanged. Speedflying is bit-identical.

Not yet deep-reviewed or playtested by the owner. Known gaps are in the
[results](../../docs/reviews/rotational-wings-2026-11-28.md).

# Speedflying recovery — web v0.13.0, 2026-11-27

Ronin can rotate independently when suspension support unloads during a collapse,
surge or catch. Loaded flight retains its existing controls, loops and barrel
rolls. Each wing half shows its own pressure and suspension slack; recovery cues
ask for restored flow and support. No extra maneuver modifier is required.

The release retains the newer world, first-person flight entry and automatic
return to walking after an unguided crash. Full Juno escort replay, physical
controller acceptance and sustained rendering performance remain open. See the
[integration record](../../docs/reviews/para-flight-rebase-2026-11-27/README.md).

# Parkour and camera follow — web v0.12.1, 2026-11-27

The maintenance yard is disabled in the game. The robot encounter and
equipment prototype are retained in the source.

**Ctrl / R3** dodges at low speed and slides at a run. Hold **Shift / LB** to
dodge at running speed. Jump during a slide for a longer bound, or release
movement and jump in the air to trim drift before landing. The ground chase
camera looks into your movement and widens the view around Ronin.
See the [review](../../docs/reviews/parkour-salvage-2026-11-27/) for evidence.

# Meadow life — web v0.12.0, 2026-11-27

The meadow moves and varies. Gust patches about 8 × 20 m, inside swells about 25 × 60 m, drift downwind,
leaning the blades and turning them pale as they lay over. Grass dries with distance from the river and lake
and height above them, from the terrain's own water field worked out once at load, so the valley floor by the
water stays fresh green and stands differ in hue and height. Corn lilies (*Veratrum*, about 1.6 m, broad pleated
leaves) stand in clumps on wet ground near the water; seeding grasses grow in the drier stands. Grass parts
round the walker and closes behind.

Ferns grow in thickets under the forest: 18-frond crowns 1.25–1.85 m tall with lobed pinnae, packed into
continuous stands. They part round the walker, and deep in one the cat is hidden: frogs, insects, fish and
ducks ignore it and the screen edges darken. Sword swings throw decorative grass, fern and petal clippings
(no plant changes). Frogs leap for the water, fish rise and leap, ducks upend to feed, dragonflies dart.
Fixed: the cat's ears folded under the beanie a little more with every chained swing.

**Open:** frame cost measured only under load (the ferns below ±10% there; the meadow about 5–8% in grass
views); not measured on an idle M2 Air. The cat does not crouch. Review record:
`docs/reviews/meadow-life-2026-11-26/`. Released as web v0.12.0.

# River seams — web v0.11.1, 2026-11-27

The river reads as one water from its source to its mouth. Overlapping water blends once per pixel (a stencil
mark), so the turquoise fans at tight bends and the doubled tint where the river met its reaches and the lake are
gone. The river is one ribbon with one material along the joined line, its depth read from the ground the terrain
draws and its current carried on the vertices. The riverbed meets the block's at both block edges: the far-field
carve eases from the block's 3 m depth to 5 m over 400 m instead of stepping 2 m, which drew a line across the
water. The upstream entry's banks slope instead of standing as a 5 m wall, the terrain's water level covers the
whole landscape instead of clamping past the block, and the ribbon stops at its bank. Terrain is main's solve plus
this change only (11,976 cells, none in the block); 132 trees re-seated in height; snow cover, river granite and
the lake's probes rebuilt.

**Open:** graded trails are stale against main's terrain (`trails.py write --check` failed before this change and
still does; routes were left as published). Five other shared checks that failed on main still fail (aquatic,
figure claims, flying hulls, two measurement records). Not measured: frame time, the speed-wing view in flight.
Released as web v0.11.1.

# Map over the valley — web v0.10.0, 2026-11-23

The trail map and the overhead view of the valley are one view: the menu always shows the game camera
looking straight down, with the paper map laid over it at 60% and the clouds cleared over the map
(feathered outward so its interior stays clear). The Map/Scene toggle (V, LB) is gone. Choosing a place
fades the menu out in 250 ms while the clouds close back in, timed to the pan down. Later: fast travel brings the clouds
back in 120 ms, under the menu's fade; leaving the map without travelling keeps the pan-timed return.

**Open:** the map is flat and the camera has perspective, so high ground near the map's edge sits slightly off
its contours. Cloud shadows still fall under the map. Fast travel blocks the main thread about 0.4 s in
`arriveAt` (pre-existing); the fade starts after it. Released as web v0.10.0.

# Ground seams — web v0.9.1, 2026-11-23

The green ground and the grass blades now agree. Every grass stamp was read half a cell (4 m) off the
core's sample points, and the shader's snow lookup 8 m off; the decoder now owns that convention. One
graded grass field drives the terrain's sward tint, the blades, balance and footsteps, replacing eight
on/off blade culls and a fifth copy in the blade shader, so blades thin where the sward fades instead of
stopping on a line, and high ground is no longer green without grass. The 32 m outer stamp fades across
the block edge instead of standing in 32 m squares. Review and matched before/after stills:
`docs/reviews/ground-seams-2026-11-23/`.

**Open:** the retired village circle, the 2 m riverbed step at x = 2048 and the ruled grass/granite edge at
the falls are recorded there as decisions or unresolved. Load is about 0.4-1.0 s slower. Released as web v0.9.1.

# River and lake — web v0.9.0, 2026-11-23

The valley has a real river and lake: a layered water surface with reflections baked into probes, an underwater
look with 20 m alpine visibility, clouds through Snell's window, water life, swimming and the water's sound
(phases 1-14, `docs/plans/river-and-lake/`). The river's seams at the block edge are closed. Homes sit on level,
logistical ground instead of tall slabs; the spawn and every Look around view are framed from clear ground; the
folk are doubled to sixteen cats, and Juno waits on load for the parakite tutorial.

Trees: the outer forest now follows soil, water and rock to a budget (mountains at main's count, the outer valley
floor at half, that half moved into the meadow as grove clumps), and the forest slope thins with height, by rock and
on dry crests, easing into the outer forest at the block edge. Trees hidden behind ridges are not drawn, and the
sharp near sun shadows are drawn only on foot or below tree height. 106,464 trees against 105,505 before.

**Open:** the tree work is not settled. The frame-rate gain is unproven (triangles are 18-42% lower), the meadow
groves read as an even scatter, and the shadow switch is untested in flight. See `docs/plans/trees/REVISIT.md`
and `docs/plans/river-and-lake/OPEN.md`. Web suite 885 of 886; the miss is a timing test that only fails under
full parallel load. Released as web v0.9.0.

# The tree village is walked — web v0.8.6, 2026-11-19

Decks, galleries, stair stubs and skybridges are floors now, not only walls: walkable meshes
(everything under `arboreal/`) publish their faces no steeper than 45 degrees, and the walker
stands on the highest of them within a step of his feet (`hit.floor`, `walk.js`). The helix is
**stair mode** (`shared/activities/stairs.js`): on the treads he is locked to the flight and the
stick climbs or descends it; he steps off at each gallery spur (stick out, where the rail is open)
and at the foot. A jump tap shorter than 0.18 s with the stick across the handrail **vaults** it;
a held press, or any press without that direction, is an ordinary **jump**; the tuck (Shift / LB)
sits him on the handrail and he **slides** down it on his seat while held. Clips `stair_vault` and
`rail_slide` are scrubbed by the core's phase; the camera on a stair sits behind him along the
flight and out from the bole.

The recipes were fixed so the village connects: each dwelling has a 1.2 m walkway beside its box
to the stub (the old 0.3 m ledge was narrower than he is); stubs leave on the side that goes the
short way round; galleries run outside the helix, which they used to roof with under a metre of
headroom, and turn in on a spur through a gap in its handrail; balconies that a bridge docks to
have a gate; the bridges' end landings lost their corner rails, which stood on the balcony.

Checks: `node --test client/web/tests/village-traversal.test.mjs` walks every one of the 34
dwellings from its trunk's foot, crosses three of the five bridges both ways, and the vault, jump,
slide and foot exit. **Open:** the arrangement docks B1–B2 and B2–B3 on the same balcony of the
low tree at (-695, 423), and each bridge's wall crosses the other's passage (a named `todo`);
fixing it needs the arrangement re-solved or a bridge dropped. Full suite **836 passed, 4 skipped,
0 failed** (844 tests, 4 todo). Released as web v0.8.6.

# The journal is the door — local entry layer, 2026-11-12

The load no longer hands off into the village→Cat Ronin camera pan. The journal stays
opaque while the world is drawn, its meter measures the preparation itself (load
phases, then each stable warm draw, and finally the first gameplay frame). It keeps
progress below 100% while audio is prepared and until the gameplay draw passes its
GPU fence. Then it reads **The valley is ready.** with a *Step into the meadow*
button. The click reveals that frame immediately, resumes the prepared audio from
the player gesture, and hands off to the live loop after the browser can paint. `navigator.webdriver` sessions step in through the same door
without a gesture; `?view=`, `?course=` and `?encounter=` links still start where told.

# Proximity climbing — local web/climb-generator, 2026-11-12

Nothing mounts a tree any more; walking into one does, on the frame he touches it.
`E`/`X` on foot is only harness and unhook. In the air, any climbable trunk within
reach takes hold on contact. On the ground he must be against the bark with the
stick pushed into it, so brushing past a trunk or turning away from one he just
climbed down never mounts it — the same stick that descends a trunk points away
from it.

Taking hold never holds the stick: the bark face is his on the contact frame, the
stick climbs from the next frame, and the body closes the last hand's width onto
the bark underneath that motion over `attach_s` (a 0.13 m catch-up on foot, up to
0.28 m from an air grab). There is no push-in dwell, and any climb input ends the
mount pose at once.

Climbing down to the floor no longer drops him off the bark. It eases him from
the bark to where he will stand over `mount_s`, the mirror of the mount, and
hands him to the walk at the pace and direction that stick already asked for, so
the ground and the tree meet without a stop or a sideways hop. `Space`/`A`
still pushes off the bark and still wall-jumps from a fresh airborne contact.

Checks: `node --test client/web/tests/climb.test.mjs` asserts the contact-frame
take-hold, the next-frame climb, the tangent brush, the thin trunk, the off-centre
approach, the airborne take-hold and the handover; the full browser suite passes
**781 passed, 4 skipped, 0 failed** (785 tests).
The rule, ownership and remaining feel limits are recorded in
[`docs/design/AIR-AND-PARA.md`](../../docs/design/AIR-AND-PARA.md), which
supersedes the deliberate-grab wording in the 2026-11-03 sections below.

# Wind-turned generators — local web/generator-wind, 2026-11-12

The eleven ridge turbines and twenty-four flying blimps now turn their rotors
with the same air the wing flies in. The core owns the rule
(`shared/activities/generators.json` and `generators.js`); the browser only
draws it (`src3d/generators.js`), rebuilding the rotor's instance matrix each
frame from the pose the static pass placed.

The world's wind now has a phase of the day. `worldmap.json:wind.diurnal` is the
valley's up-valley breeze, running from 95° — exactly against the prevailing
westerly from 275° — so it subtracts from the mean flow instead of turning it.
At `soaring` the afternoon mean drops 4.2 → 2.6 m/s, evening 3.4, night 4.2; the
rotors visibly slow, and nothing yaws. The browser's light presets pick the
phase (`golden`→`evening`, `day`→`afternoon`, `dusk`→`night`). A bare bearing or
a record with no phase gives exactly the old air, so no existing caller moves.

Checks: `node --test client/web/tests/*.test.mjs`: **777 passed, 4 skipped, 0
failed** (781 tests); `python3.11 -m unittest shared.tests.test_generators`: 10
passed. Reproduce the matched turbine and hull frames with
`client/web/tools/review-generators.cjs`; the
[review, measurements and limits](../../docs/reviews/wind-turned-generators-2026-11-12/README.md)
separate what was captured from what a still cannot judge.

# Tree LOD transitions — approved on web/geometry-fixes, 2026-11-11

Side views retain more foliage at LOD 1, overhead views retain more branch
gaps at LOD 2, and LOD 3 keeps the canopy and a continuous trunk. The
[review](../../docs/reviews/tree-lod-transitions-2026-11-10.md) records the
in-game approval, matched renders and remaining performance checks.

# Game-driven grove zoom — local web/geometry-fixes, 2026-11-10

The [grove inspector](tree-review/grove-inspector.html) now follows the game's
per-tree selection by default. Zoom or use Close detail / Mid distance / Far
grove / Horizon to move the camera. The stage mix, triangles and rendered
measurements follow actual game draws. Uncheck Automatic LODs for a fixed-view
manual stage/blend comparison, then recheck to return to game selection.
The [regression and reproduction](../../docs/reviews/tree-grove-automatic-lod-2026-11-10.md)
record the default zoom failure, its fix and the isolated grove's limits.

# Live tree grove inspector — initial local version, 2026-11-10

The [grove inspector](tree-review/grove-inspector.html) shows five trees in a
large orbitable/zoomable view, continuous LOD and sun sliders, current game
lighting, dynamic rendered measurements, thumbnail species selection and a
side-by-side effective parameter comparison. It imports the current game
builders and reads presets from `src3d/main.js`; no production asset or renderer
changes. Generate the real-thumbnail artifact with `tools/review_tree_grove.cjs`.
The [comparison contract and verification](../../docs/reviews/tree-grove-inspector-2026-11-10.md)
distinguish live game inputs, inspection fixtures and remaining acceptance.

# Tree quality audit — local web/geometry-fixes, 2026-11-10

The [audit baseline](../../docs/reviews/tree-quality-audit-2026-11-10.md)
records every tree source across all four actual browser LOD stages, four
viewing angles and three transition-size samples. The generated offline grid
adds a wipe/blink comparison and rendered coverage, silhouette and color
diagnostics. Reproduce with `tools/review_tree_quality.cjs` using the existing
Playwright installation. This is an audit instrument; game rendering and assets
are unchanged, and quality improvements/human acceptance remain open.

# Valley trails, clouds and frame pacing — local web/geometry-fixes candidate

Mountain trails now fit the grown ground. T2 is a maintenance footpath, T5 is
an expert downhill line, and T6 uses the same traverse where it makes sense.
The core caps cuts and fills, while the browser draws narrow decomposed granite
treads and stone where an exposed downhill edge needs support.

Three.js r187 restores physical-pixel cloud and tree captures, and native depth
comparisons replace the old packed shadow reads. The client groups distant
tree draws and projected canopy shadows and can present up to 60 FPS.
See the [valley repair evidence](../../docs/reviews/valley-geometry-fixes-2026-11-09.md)
for actual frame timings, comparison images and playtest limits.

# Player menu, places and one route — v0.7.0

Players get their own menu, a trail map of the valley drawn from the real ground, with eleven
named places to fast-travel to (`shared/play/places.json`). Every state shows its keyboard and
controller keys, only the ones a player can use. Players walk, fly the parakite from the one
launch (North Wall, on "The Long Way Home", a 14 km route down the valley and back) or start
the paramotor where they stand. Paragliding, biking and skiing are off the player menu. Each
fast travel moves the light on: golden hour, dusk, day. Tumbles use the physics body by
default. On localhost the old menu stays, and the `` ` `` key or the corner switch flips between
the two. Launch headings were written as compass bearings but flown as math angles, so wings
left the wall into the slope; `sites.py` now converts them.

# Glacial valley — v0.7.0, 2026-11-11

A 24 km world, 0–3,600 m, grown from geology rather than drawn: an old surface cut by
rivers, then glaciers, rockfall and jointed granite, on an 8 m grid that streams in
tiles. One meandering river shapes ground and water; snow and forest cover the whole
world by their own models; trails, turbines, the gondola top and the cirque are fitted
to the land afterwards. Homes, village and domes keep their sites.
Decisions, attempts and metrics are recorded in
`docs/reviews/valley-shape-2026-11-06/README.md`.

# Mountains that read as mountains at every distance — branch candidate, 2026-11-05

The pale granite gave distant mountains no structure, because every joint is
sub-pixel by mid-range and bump shading stops at 5 m per pixel. The client now
bakes a shading map from the real heights at load (`setMountainMap`, about 350 ms):
gullies routed down each face's fall line, ridge and valley exposure, and the
slope erosion would cut. Mips carry it across every distance and terrain LOD.
Regional joints, seep stripes along the baked drainage and reduced ambient in hollows sit on top,
and a tiled crease band from Prima's granite relief research fills in close range.
Ground, collision and silhouettes are unchanged. Compare with
`node client/web/tools/review-mountain-scale.cjs <label>`. The human liked the direction
at all distances and asked for less of the dark ash; rock stays grey-to-pale, dark only
on wet tracks and north faces.
Decisions, attempts and metrics: `docs/reviews/mountain-scale-2026-11-06/README.md`.

# Cats that notice, and no more walking backwards — v0.6.0, 2026-11-05

Cats no longer walk backwards. A stale `body.face` left over from a chat kept
turning the drawn body away from its heading, on 27–36% of moving ticks in the
regression test; it is now cleared every tick and the core publishes
`body.facing` and `body.look` for the client to draw.

Each cat also has a mind without any model behind it (`shared/npc/mind.js`):
temperament, mood, memory, senses, reflexes and its own lines. Smart objects
(`addThing`, `setThing`) tell cats what they can do with a thing. `setDecider` is
the single seam for a classifier or LLM, falling back to the built-in brain on a
refusal, error or timeout; `features` and `see` feed such models and `decision`
events record training data. Reaction rates are first guesses, still to be
playtested. [Details](../../shared/npc/README.md).
`node --test client/web/tests/*.test.mjs`: **742/742**.

# Faster parakite and first-person para pass — released, 2026-11-05

The parakite trims at 24 m/s on a smaller wing. Cell pressure is now a lagging
state that tucks and refills. First person gains its own apparatus, a chest
instrument, head motion, air streaks and new wind, flutter and line voices.
Preview: `python3.11 client/web/tools/serve.py --port 8046`, open
`scene.html?course=gondola-weave&mode=parakite`, press V.
[Decisions, measurements and limits](../../docs/design/AIR-AND-PARA.md).

# Keys run on foot; Shift tucks, and toggles the dive in water — 2026-11-14

Current keyboard scheme (supersedes the 2026-11-05 note below where they differ):

- **On foot:** WASD runs by default. The left stick still ramps from walk to run.
  Held **Shift** is the tuck (a roll on a slope); on a trunk it climbs faster, and on a limb
  it runs along it.
  Z is no longer bound.
- **Swimming:** **Shift** toggles the dive, as before. The toggle works only in water.
- **Ski and bike:** held **Shift** tucks (ski) or crouches (bike).
- **Para-modes:** held **Shift** is the wingover, as before. Held **J** / **K** pull the
  left / right brake handle fully, the keyboard's LT / RT (the triggers still pull partway).
- **Free-fly camera:** held **Shift** is the slow speed, as before.

# Shift toggles a run; the stick ramps to it — 2026-11-05

On foot, `Shift` is now a toggle: one press runs, another walks. It is no longer
a modifier to hold, and the controller's **L3 no longer runs at all**. The left
stick's own travel is the pace — it ramps continuously from a slow walk up to a
full `run_mps` at full deflection, with no button needed.

The shared rule gained `run_amount` (0..1): the pace between `walk_mps` and
`run_mps`. Speed still comes from `shared/activities/walk.js`, never the client.
`run` remains the boolean the swim, climb and branch rules read, now fed by the
toggle — so fast climbing and the water dive follow the toggled state instead of
a held key.

Checks: new core and navigation tests cover the toggle, L3 doing nothing, and
half/full stick speeds; the forest camera-traversal and swim tests moved to the
stick and the toggle. `node --test client/web/tests/*.test.mjs`: **721/721**.

# Opening pan: the jitter is first-use work, measured — 2026-11-05

The opening pan (village → Cat Ronin) was diagnosed and three fixes landed. The
authored path was never wrong — median 0.250 m / 0.271° per frame, min terrain
clearance 3.30 m, no clamp — so the stutter was GPU work arriving inside the
shot.

- The loading screen now warms **the view the shot lands on** as well as the one
  it starts from: `navigation.warmArrival()` runs the real `select('walk')`
  state, with Cat Ronin visible and the actor shadow map drawing, then restores
  the orbit camera exactly. The frame that used to stall on the walk switch went
  from **752 ms and +26 programs / +122 geometries to 414 ms and +0 / +0**.
- The pan starts on a **settled frame cadence**, not a 3 s clock: a 3 s floor, an
  8 s ceiling, and a full 24-interval window that must show the pacer holding
  either its target rate or one slower rate. `metrics.intro` reports the verdict
  it reached.
- The shot is **exempt from the adaptive resolution governor** (it may not resize
  mid-move), yields the camera to a drag/wheel/look instead of interpolating over
  it, and is retimed 2.5 s → 3.0 s with a front-weighted clock, cutting peak
  subject motion from 34.0 to 27.1 px/frame at the same arrival pose.

One fault remains and is recorded rather than papered over: a second cold burst
of ~21 character-material programs, ~2 s into the move, at the moment he is
largest in frame. Numbers and the next probe are in
[`docs/reviews/intro-jitter-integrated-2026-11-05.md`](../../docs/reviews/intro-jitter-integrated-2026-11-05.md).

# Cat size toggle restored — v0.5.10, 2026-11-04

Full/half Cat Ronin works again through the button, `C`, and `?cat=half`. The
combat work had cloned the character contract inside `createCharacter`, so the
toggle resized the camera but left the body full size. Presentation scale now
passes through an explicit character method; movement, jumps and collision stay
full size as before.

# Triple-jump somersault restored — v0.5.9, 2026-11-04

The moving triple jump plays its authored `flip` clip again and somersaults
forward from just before the apex into the early drop. The core publishes the
`flip` jump style for the third link; the browser presents the turn and keeps
impact-driven fall rotation separate. Contracts without a `flip` clip keep
their tuck. The 2026-11-03 removal and this restoration are recorded in
[AIR-AND-PARA](../../docs/design/AIR-AND-PARA.md).

# Tree LOD correction — v0.5.8, approved for main, 2026-11-04

Tree assets/rendering and all LOD work follow the repository's
[preservation and verification workflow](../../docs/lod/WORKFLOW.md).
Its [catalog](../../docs/lod/CATALOG.md) indexes current and set-aside algorithms,
models, textures and restore routes; future changes retain the evidence and
revisit conditions alongside a verified portable snapshot.

The human reopens forest visual acceptance after hovering rectangles, obvious
model changes and misplaced/coarse trees. A non-unit render scale corrupted
tree atlas viewports; the GPU regression now stays pixel-identical across
scales 0.7, 1, 1.125 and 2. The browser candidate keeps a fixed spatial crown
and grounded wood through the final budget stages, with nearby camera/character
priority. Shared tree sources, placements and activity rules retain their bytes.
The [investigation, alternatives, reproduction and limits](../../docs/reviews/forest-lod-2026-11-04.md)
own this candidate's verification. Preview:
`python3.11 client/web/tools/serve.py --port 8084`.
The human requests main integration on 2026-11-04. Publication and live checks
are recorded in the [release receipt](../../docs/reviews/forest-lod-release-2026-11-04.md).
The human accepts the running candidate's visual result on 2026-11-04 as what
they hoped for and envisioned. Moving-performance and broader-device acceptance
remain separate from that visual approval.
Future LOD changes use `node tools/check_lod.cjs` and the sequential
`--gpu --prove` gate. [Cross-object failure modes and regression evidence](../../docs/reviews/lod-regression-gates-2026-11-04.md)
record the contracts, eight source profiles and explicit remaining coverage gaps.

# Forest continuity — v0.5.7, approved for main, 2026-11-03

Tree-detail transitions reserve outgoing geometry at every level and finish
before retargeting. Saturated budgets and adaptive reductions now drain through
fades. Scenery shadows and coarse decals share a continuously moving footprint,
independent of cached-map recentering; spare cache coverage retains texel detail.
Recorded walks/runs/climbs and a natural tree acquisition verify the repaired
paths. [Evidence, reproduction, memory cost and limits](../../docs/reviews/forest-pop-2026-11-03.md).
The human requests main integration and publication. Release verification is recorded in [the integration receipt](../../docs/reviews/forest-release-2026-11-03.md).
The [v0.5.6 continuation](../../docs/reviews/forest-sustained-2026-11-03.md)
adds deliberate-grab replay and a 900-second continuity check across three sun
presets and adaptive/full quality. It detects no cuts, coverage gaps or budget
overruns. Clean matched controls retain the median 30 FPS cap; higher candidate
tail costs and sustained moving-view performance remain explicit limits.

# Web client v0.5.6 — Ronin action improvements, 2026-11-03

Click/Q/B now chooses a normal cut from the live blade pose; repeated presses
redirect smoothly without the numbered combo or backflip. Hold RT/R to charge
the separate cleave, then release. Attacks work in the air and preserve the
jump trajectory. R3/Left Ctrl slides with momentum; V changes on-foot view.
X/E deliberately grabs a tree; touching bark never attaches automatically.
A/Space pushes off or wall-jumps from a fresh airborne trunk contact. New
asymmetric slide/wall poses and eye/lid/ear expressions accompany the actions.
Hard falls rebound and rotate from incoming momentum instead of a fixed tumble.

[Interactive action studies](http://127.0.0.1:8076/client/web/animation-review/),
[implementation, controls, checks and limits](../../docs/reviews/action-improvements-2026-11-03.md).
Approved for main integration and publication. Physical-controller feel and
human animation acceptance remain open.

# Gondola meadow arrival — local candidate, 2026-11-03

The Gondola Weave parakite guide now continues through Valley exit toward the
existing southern meadow. A grounded arrival in its authored zone displays the
landing result; hard touchdowns remain labelled. **Fly Gondola Weave again**
restarts the selected course through the normal Launch action, including with
the main UI hidden. Course guide off hides both the guide and retry control.
Glider/motor arrivals retain the earlier free-flight guidance for now.

Preview: `python3.11 client/web/tools/serve.py --port 8049`, then open
`scene.html?course=gondola-weave&mode=parakite`. This remains an unpublished
candidate; the [survey and limits](../../docs/reviews/gondola-landing-2026-11-03.md)
record the hard diagnostic touchdown and remaining natural/controller playtest.

# Web client v0.5.5 — 2026-11-03

Accepted speed-adaptive follow-camera polish, centered tree traversal and softer
ground-camera acceleration. Previous character, scenery and flight work is retained.

# Procedural para first-person body — 2026-11-02

V switches to close paws, sleeves and seated legs in all three airborne para
modes. The hands and lower brake lines share moving grips; looking down reveals
feline feet. The supported eye/body fit follows the actual pilot hip, including
half size. Shapes/materials derive from a shared Cat Ronin anatomy/appearance
recipe, prewarmed behind readiness and reused across views. The model receives
ordinary scene lighting and depth occlusion. Accepted sound and scenic/cloud
quality are retained. [Source, preview and limits](../../docs/reviews/para-body-2026-11-02.md).
This is a first pass; human acceptance and richer close-apparatus detail remain open.

# Exact wind-query reuse — 2026-11-02

Cosmetic moving air samples reuse the three immutable thermal-base heights while
retaining current time/weather and moving-position terrain. The paired ecology
trial saves about 0.4 ms median; this is not a whole-frame FPS claim. Clouds,
lighting, sound, geometry and render settings are retained. The human accepts
sound for early passes and requires performance work to preserve the primary
scenic experience. [Evidence and rejected alternatives](../../docs/reviews/para-performance-2026-11-02.md).

# Player camera tracking — speed-adaptive follow, 2026-11-03

Walking holds correction for the first **2 m** of actual travel and eases through
**12 m total**. Actual speed progressively tightens this to **0.35 m / 7.5 m** at
full run. A broader quintic curve and 0.38 s critically damped ground response soften
acceleration and settling. Heading turns are capped at 3.4 rad/s, so a full running reversal can take
longer. Heading, pitch and trailing distance share monotone travel progress;
soft trailing range rounds into its 7 m cap. The travel window defines the
follow target; the displayed view settles gently afterward. Close-character/terrain clearance takes priority over distance
lag. The on-foot body moves **halfway from its existing screen position toward
the bottom** (a centred body moves to 75% down). Climb, branch and tree-jump ease the animated body to screen centre. Climbing
retains its tight following and optional leaf opening. Mouse/trackpad/arrows/right stick still override with a quiet
delay; first-person and flight framing retain their prior behavior.

Scenery and climbing leaf/branch visibility openings now keep their clear centres
and fade through a soft outer rim. **Field notes → Transparency spotlight**
turns both openings on/off together (off by default). [Shader/GPU review](../../docs/reviews/visibility-feather-2026-11-02.md).

**Field notes → Wind & river ambience** mutes just the wind and water layers.
Character sounds, birds, insects, motor and flight tones keep their existing
controls; the master Sound button still controls everything. Ambience defaults on.
[Routing and checks](../../docs/reviews/wind-water-audio-toggle-2026-11-02.md).

Quick regression loop (no GLB parsing or renderer):
`node --test client/web/tests/camera-traversal.test.mjs client/web/tests/player-camera.test.mjs`.
It covers real forest terrain, head distance, backsteps, reversals and climbing.
[12 m easing and lower-framing review](../../docs/reviews/player-camera-framing-2026-11-02.md).
[Revision, rendered replay commands and limits](../../docs/reviews/player-camera-revision-2026-11-01.md).
[November 3 polish and verification](../../docs/reviews/camera-polish-2026-11-03.md).
Accepted follow-camera polish; preview server:
`python3.11 client/web/tools/serve.py --port 8074`.

# Seated nap — local candidate, 2026-11-01

After 30 seconds idle, Cat Ronin sits and naps immediately: the existing seated
doze loop provides the head/breathing motion, and his eye eases shut and stays
closed until he moves. The shared idle step names the closed sample of the
existing blink clip; the browser holds that eye layer and resumes it to wake.

# Para speed presentation — local candidate, 2026-11-01

All three para modes now share pilot-relative airspeed and nearby-surface speed
cues, with a stronger parakite profile. Flight effects selects Full/Subtle/Reduced;
Reduced fixes FOV at 62 and skips peripheral optics. Sound adds directional
near-pass, fabric and load cues. A compact course arrow stays visible with H;
Field notes → Course guide hides it. No trajectory or landscape changes are made
by this presentation layer. [Implementation, preview and limits](../../docs/reviews/para-speed-presentation-2026-11-01.md).

# Gondola Weave — local terrain-led para prototype, 2026-11-01

Open `scene.html?course=gondola-weave&mode=parakite`, or choose Parakiting →
Gondola Weave · high ridge. H shows the UI; A/D steers, W releases, S flares,
V changes view and Launch retries. Six descending traverses use the existing
mountain beside the gondola. Extra starts explore the middle shoulder, cirque
lip and granite riverbank. The rejected Needle Run rock structures are removed
from runtime and all affected trees restored. Terrain and original rock meshes
are preserved. [Source, measurements and limits](../../docs/reviews/gondola-weave-2026-11-01.md).
Course direction is human-approved. Cable grinding, first-person embodiment upgrades
and human acceptance of the new presentation remain future work.
No deployment is claimed.

# Tree-jump camera and animation polish — local candidate, 2026-11-01

Tree traversal keeps the player's view through takeoff and touchdown. The chase
view eases into wider tree framing and follows vertical movement more closely.
Branch jumps use the shared running-leap clip, hang at the ballistic apex and
settle through the existing landing phase. Fresh jump presses can chain out;
holding jump cannot retrigger it. [Evidence and reproduction](../../docs/reviews/branch-jump-polish-2026-11-01.md).
This is on `codex/branch-jump-polish`, based on main `b5fec8d`; unmerged and unpublished.

---

# Audio balance follow-up — 2026-11-01

Latest mix: locomotion cues at 50% amplitude; sword ringing/bell accents silent
except completed extension at 20% of its prior level. Mechanical click/spring
and air/body layers remain. The cleave cannot replay the extension ring.
[Decision and scope](../../docs/reviews/audio-balance-followup-2026-11-01.md).

# Character foley — reviewed and integrated locally, 2026-11-01

Before changing character sound, read the [direction and review narrative](../../docs/design/CHARACTER-AUDIO.md).
The three-round design review is complete: body/contact foley, the polished
spring, modestly lower swishes, ascending lock and long faint high blade rings
are implemented. The final review accepts the compact **Meow Cat #2 — Joseph
SARDIN** charge, now loaded as verified game data. Original source, recipe and
provenance live in `assets/audio/character/`; no external library was installed.
[Implementation, validation and acceptance limits](../../docs/reviews/character-audio-2026-11-01/round-03/completion.md).
No deployment or fresh audible in-game acceptance is claimed.

---

# Branches, redwood launches and para recovery — S4 candidate, 2026-10-31

Climb a tree with forward input, E / gamepad X steps onto a nearby primary
branch, and movement follows the limb. Held Shift runs. Space / A leaps toward a
reachable branch on another tree; without a target it jumps freely. E near the
branch root returns to the trunk. Climbing follows the full bole taper to the
crown; E at a giant-redwood perch launches the last selected para mode.

Small wingtip/foliage brushes and weak body contacts recover. Broad canopy
contacts and strong impacts still collapse the wing. A long collapsed fall
rebounds once, without the previous somersault. The browser clears a small
leaf-only opening around the climbing view to keep the character visible.

Local implementation is on `codex/s4`. Source, controls, checks and review limits:
[the S4 review](../../docs/reviews/s4-tree-activities-2026-10-31.md).

# Birdsong in the trees — web client v0.5.4, 2026-10-31

With sound on, up to three birds sing from real trees around you: each perches in a
placed tree (mid-canopy height) and repeats a short chip, trill or two-note whistle
from that exact spot, HRTF-placed so it comes from the tree's direction. Recruiting
is weighted by how many trees are within 75 m, so a forest is lively, a lone tree
almost silent and an open meadow quiet; birds are released when you walk away.
Distance darkens the voice and a short forest tail sits behind it. Logic:
`createBirds`/`treeSpots` in `client/web/src3d/audio.js` (tests:
`client/web/tests/birds.test.mjs`); loudness is the `level` option (0.05).

---

# Insect visits — web client v0.5.3, 2026-10-31

Stand still (walk mode) and a bee that comes within 1.3 m lands on your head; after
a couple of seconds Cat Ronin gives it a brisk raised brush of the right arm (a
procedural pose over the clips), then it wanders peacefully off. Sit (idle long
enough for the seated pose) and a butterfly that comes within 2.4 m lands on your
nose, with its wings angled away from the face, and stays until you move: the head nods to it and everything but a spot round
it softens (the `#focus` overlay), in first or third person. One insect of each
kind at a time, with a cooldown. Logic: `client/web/src3d/insect-visits.js`
(tests: `client/web/tests/insect-visits.test.mjs`).

---

# Meadow insects — web client v0.5.2, 2026-10-31

Butterflies are real four-lobed wings (margins, veins, per-insect tints) with a
hinged flap, glides and a wandering flight that faces its heading. The bee is a
round bumblebee with shell fur (flaps plus a fine hair layer, drawn only within
24 m), blurred wing haze instead of solid wings, a lazy wobbling flight, and a
spatial buzz for the three nearest bees in the soundscape. Windborne motes are
dust, petals and seed fluff: fainter, each with its own drag and wander.
Sources: `shared/geometry/flight/build_flight.py`, `client/web/src3d/ecology.js`,
`client/web/src3d/audio.js`.

---

# Forest polish — web client v0.5.2, 2026-10-31

Wider pine and redwood crown bases, drawn crowns spread 1.28× so stands blanket
from above, slightly more transparent redwood leaves, the human's per-type
foliage colours at every LOD (`shared/geometry/tree-design/forest-palette.js`,
with the replaced values recorded), a cheaper litter texture, a cross-faded
sun-shadow edge and rebuilt ferns and sorrel. Details, files and open items:
[forest polish review](../../docs/reviews/forest-polish-2026-10-31.md).

---

# Katana combat — visual review, 2026-10-29

Drawn and running, Cat Ronin now holds the katana two-handed at his right hip
with the blade trailing behind and his body leaning into the run. Click, Q or
gamepad B strikes; pressing again during a strike chains three authored
attacks: a crescent spin, a rising cut into a back somersault, and a leaping
overhead cleave that lands with shock rings, sparks, hit-stop and camera shake.
Strikes leave a light trail, the blade's glow swells in a fight and every blow
has procedural sound. The tsuka is now two-handed, with an octagonal guard,
collar and glowing pommel. Clips are solved by
`shared/geometry/cat-ronin/author_katana.py`; the original Cat Ronin keeps its
four katana clips and cannot strike. Feel, timing and FX intensity await human review.

---

# PF-06 and para items 2–5 — iteration, 2026-10-29

Taut suspension drift now preserves centre-of-mass and relative angular
momentum in an isolated orbit. No arbitrary spring damping was added. Expensive
cloth work remains at 30 Hz while lower harness and motor attachments follow
the displayed pilot every render. Field notes → **Pilot posture** offers
**Steadier** (default, monotone 0.18 s orientation animation) and **Follow
suspension** (raw physical posture). Both retain the exact physical hip and
canopy/collision frame; the choice never feeds forces, motor thrust, load or
scores. Displayed motor attitude can briefly lag its true force axis.

Reversal, sensitivity and 240/480 Hz trials retain existing aerodynamic
coefficients after rejecting cosmetic parameter changes. Ground running is
capped at 9 m/s; dry ledges and actual velocity carry into flight, and engine
work stays cumulative across liftoff. Hard landings use the existing heavy
landing clip. Flat still-air launch remains assisted and is not guaranteed.
[Measurements, limits and review evidence](../../docs/reviews/para-iteration-2026-10-29.md).
Real-wing/controller calibration and inverted maneuvers remain open.

---

# Character creation studio — local developer tool, 2026-10-28

The [character studio](character-lab/README.md) now combines appearance creation,
the existing animation lab, local GLB/clip inspection and saved designs. A
versioned shared appearance recipe, an embeddable editor and a web presentation
adapter are separated from developer diagnostics and persistence. The
[independent player-editor preview](character-editor/preview.html) runs as static
files with the same controls; game menu/save integration remains future work.
Old animation workspaces and looks migrate without losing their settings.

Run `python3.11 client/web/tools/character_lab_server.py --port 8067` and open
<http://127.0.0.1:8067/client/web/character-lab/>. No new build dependencies,
production game changes or deployment are included.

---

# Coupled pilot and wing — visual review, 2026-10-28

The shared flight model now translates the pilot and wing independently,
connected by a tension-only suspension. Aerodynamic forces curve the flight
path; motor thrust acts on the pilot and carries a full mechanical-work ledger.
The character, equipment, camera and canopy collision follow their respective
physical frames. Neutral glide and mode-specific handles are retained, with
bounded roll actuation, paid dive/flare motion and slack/catch behavior.
[Implementation, checks and limits](../../docs/reviews/para-coupled-flight-2026-10-28.md).
This checkpoint is intended for live human review; physical-controller tuning,
full inverted maneuvers and sustained performance acceptance remain open.

---

# Suspended flight and launch loop — visual review, 2026-10-28

The para-mode branch continues with shared canopy/collision attitude, a bounded
pilot suspension pose, matching harness/motor motion, deterministic flight
trials and a motor work budget. Local takeoff inflates the wing and runs before
launch; touchdown feedback retains descent/ground speed. Flight moves offers
optional linked-turn and smooth-landing goals. No geography or individual
placements change. [Source, measurements and limits](../../docs/reviews/para-mode-suspension-2026-10-28.md).
This is the first visual-review checkpoint. Suspension is a bounded pilot pose;
coupled wing/pilot forces and advanced inverted maneuvers remain in development.

---

# Para-mode controls and review startup — approved for main, 2026-10-28

Parakite handles now change progressively and drive both flight response and
canopy incidence. Conventional glider turns assist weight shift with inside
brake; parakite turns retain outside-handle release. Anatomical left/right sail
response, transient flex and mode-specific help/instruments are corrected.
The review server regenerates viewer data before serving its manifest, so
ordinary source edits no longer require a manual generation step before reload.
Run `python3.11 client/web/tools/serve.py --port 8032` and open
<http://127.0.0.1:8032/client/web/scene.html>.
[Research, verification and simulation priorities](../../docs/reviews/para-modes-2026-10-28.md).
The human approves committing this candidate and merging it into main.

---

# Flight harness repair — 2026-10-27

Cat Ronin attaches by his hips during normal flight, so the seated clip's
ground-sitting drop and the full/half size toggle no longer put him below the
harness. Both shared wings now use a minimal waist belt and two leg loops in
place of the seat pan/backrest; the motor fits the same attachment.
All three flight modes retain their existing flight and collision rules.
See the [source, reproduction and visual checks](../../shared/geometry/flight/HARNESS.md).

---

# Northern basin redesign — approved, 2026-10-27

The former city area now has a continuous meadow floor, curved granite
shoulders and localized rock debris. The obsolete city-wide habitat exclusion
is retired for grass; existing trees keep their transforms. Core terrain and
physical floor are regenerated together. The browser smooths the coarse
slope-grid appearance within the basin and follows the finished floor for grass.

The surrounding world, original placements and all 12,611 trees are retained.
The human approves the basin redesign for main and publication. Original
Claude worktrees and other chats' work remain intact. Matched aerial, walking-height and moving-camera views are in the
[basin brief](../../shared/geometry/granite/NORTH-BASIN.md).

---

# Distant forest batching — approved for main integration, 2026-10-27

The human approves merging the forest batching with current main **e61a9db**.
The 512 m distant draw pools retain 128 m individual-selection/shadow tiles,
all source geometry and current main's 12,611 trees. Frame pacing, full/half
character controls, home proportions, collision recovery, world-map version 3
and city-tower removal are retained. Main's released wind cache stays intact.
The superseded prepared-core wind experiment is excluded from the final tree.

Combined web **405/405**, package/publisher/transition **16/16** and integrity
**157 fetched + 17 map files** pass. Current-main overview CPU p95 is
**20.7 → 12.6 ms**, with identical triangles and 2,151 fewer submissions.
Both controls retain 30 FPS pacing; this is a CPU-headroom measurement.

[Conflict choices, combined checks and release evidence](../../docs/reviews/forest-batching-integration-2026-10-27.md).
The earlier [performance examination](../../docs/reviews/forest-batching-performance-2026-10-26.md) remains evidence against its own
baseline; fresh combined measurements are recorded in the integration receipt.
The existing source worktree and branch remain available.

---

# Presentation phase — approved for integration, 2026-10-27

The retained mountain branch preserves the 30 FPS deadline phase across display
rounding and drops missed slots after stalls. All 404 web and 16 package checks
pass, including 144/165 Hz traces, jitter, resume and the rolling rate cap.
The sampled game views retain 30 FPS; an FPS gain is not established.
The human approves integration with the latest character, collision and tower-removal
release. The combined game verifies 157 files, 12,611 trees and jumping without
application/shader errors. Checks, game traces and limits are in the
[integration receipt](../../docs/reviews/pacing-integration-2026-10-27.md).
The game server is on [8061](http://127.0.0.1:8061/client/web/scene.html).
Mountain visual Before remains v0.1.0 in the paired review below.

---

# City towers removed — integrated for review, 2026-10-27

The twelve northern city towers are retired. World map version 3 retains their
northern basin as terrain, and the released mountain, river, grass and tree
geometry stays intact. The enlarged homes, full-size character, size toggle
and collision recovery remain. There are 9,907 placements and 12,611 trees,
including the outer landscape. Both browser views read the migrated map.

The retained granite source recipe preserves the approved ground after removing
the structures. The source branch and worktree remain available. Unreal tooling
is updated; its saved maps have not been rebuilt. [Integration receipt and
review evidence](../../docs/reviews/city-tower-integration-2026-10-27.md).

---

# Cat size, homes and collision — integrated for review, 2026-10-26

The approved character sizing, home proportions and collision changes are
integrated with the released river, mountain and fixed-wind work. Full-size Ronin is the default; C / the size button
retains the half-size visual experiment. Homes are rescaled, trunks are round,
crowns are soft, structures use their triangles, and wing contacts collapse into
a fall with local unhook/rehook/relaunch. Village dwellings are unchanged.

Web **400/400**, package/publisher/transition **16/16**, placement **44/44** and
**158 fetched + 17 map files** verify. Local Chromium exercises startup, toggling,
keyboard jumping and the collapse/harness sequence without application/shader
errors. Source branches and worktrees are retained. The separate city-tower
removal is excluded. Collision feel and the airborne collapsed wing remain for
human review; this is not sustained performance or Unreal acceptance.

[Integration and publication receipt](../../docs/reviews/cat-home-collision-integration-2026-10-26.md).

---

# Fixed-field wind CPU continuation — released, 2026-10-26

Source `b9de03d` is now live as public `a3e9073`; see the
[release receipt](../../docs/reviews/wind-cache-release-2026-10-26.md).

The retained mountain branch now reuses immutable terrain/trail heights for the
fixed meadow field while sampling live shared wind. Exact numerical parity,
bounded storage and 352 web checks pass; controlled overview CPU p95 falls from
45.3 ms uncached to 17.1–18.3 ms cached. Frame pacing remains a separate
continuation; [implementation measurements](../../docs/reviews/mountain-wind-continuation-2026-10-26.md).

---

# Mountain geological structure — approved for integration, 2026-10-26

Shared sparse crest refinements, closed jointed granite slabs, exfoliated roofs
and cliff-foot talus now add mountain structure to the accepted landscape.
The same published surfaces feed movement; the protected cirque, trails,
launches, vegetation, water and settlements retain their places. Original
rasters remain the base. The browser retains the existing terrain LOD/error
contract and adds spatially batched source rock meshes with filtered granite
and quiet runoff weathering.

The human approves integration after the river deployment. Development continues
on the retained `codex/mountain-geology` worktree and branch. [Review, reproduction and limitations](../../docs/reviews/mountain-geology-2026-10-25.md).
Local comparison: <http://127.0.0.1:8061/output/playwright/mountain-geology/review.html>.
This session's visual **Before is v0.1.0 (`3ff9552`)**; After is the current
mountain candidate. The implementation base remains the later accepted landscape.

---

# Downstream granite river — approved for integration, 2026-10-26

The east exit now reads shared granite bed/bank/slab geometry, including wet/dry
surfaces, source-preserving LOD and matching physical water edges. The original
river course, levels and outer tree placements remain. No future hub site is
chosen. Viewpoints are the named places in `shared/play/places.json`; open one with `?view=<place id>`.
[Research, checks, matched evidence and limits](../../docs/reviews/river-granite-2026-10-25.md).
The human approves main integration. Unreal parity is excluded from this release;
browser performance examination and next steps follow in the release receipt.

---

# Loading journal: sketch, then colour — v0.2.0, 2026-10-25

The loading screen keeps the original line sketch up while the world's 44 asset
files download, then fades the approved coloured journal over it as the last one
lands (1.6 s; instant with reduced motion). The swap is one threshold in
`loading.js` `phase` (progress step 2), so it follows the real file count rather
than a fixed number. The client version is **0.2.0**; viewer provenance is
refreshed for `scene.html`, `loading.js` and `version.js`. Private web
**336/336** and packaging **8/8** pass. Locally the sketch holds through 43/44,
the journal fades in at "Checking every page of the world…", and the scene
reaches Ready as v0.2.0. [Artwork notes](art/loading/README.md).

---

# Natural landscape — accepted for release, 2026-10-25

The human approves the grass, granite/rock LOD and continuous landscape boundary
for main and deployment. Integration retains main's climbing, swimming,
Mario-style jump and sun-only character glints. Private web **328/328**, core
continuation **3/3**, package/publisher **13/13** and integrity **126 runtime +
17 map files** pass. The merged browser verifies all bytes, shows all 12,619
trees and passes a live-input walking jump without application/shader errors.

[Release receipt, deployment confirmation and follow-up scope](../../docs/reviews/natural-landscape-release-2026-10-25.md).
Earlier local-only entries below describe their original checkpoints. Mountain
geological structure and the Yuba-like river reach continue in separate sessions;
the future social hub's site remains undecided.

---

# Continuous landscape boundary — local worktree, 2026-10-25

Grass habitat and existing edge forest stands now continue into the surrounding
terrain, removing the rectangular meadow cutoff. A shared core extension adds
2,802 outer trees while retaining every original placement. The browser uses
one terrain lattice with 1,024 LOD tiles in 64 batches; snow keeps its original
coordinates. Empty forest LOD allocations skip render processing.
[Implementation, paired views and limits](../../docs/reviews/world-boundary-2026-10-25.md).

Web **282/282**, new core continuation **3/3**, package/publisher **13/13**;
integrity **123 fetched + 17 map files**. Final local overview: **33.3 / 34.2 ms
p50 / p95**, last CPU submit **13.3 ms**. The shader seam fixture reproduces the
baseline's 24.6% channel step and reduces it to 1.0%. This remains on
`codex/natural-landscape`, unmerged/unpublished, awaiting human visual review.
Granite structure/silhouettes, Unreal and sustained performance remain open.

---

# Grass habitats and granite LOD — local worktree, 2026-10-25

The other green zones now share the meadow's animated grass/flora. The shared
stamp adds 43,015 suitable forest-soil cells; snow, trails, rock and crown shade
retain their distinct surfaces. Browser terrain has four source-preserving
levels; river stones/gravel have three spatial levels and granite materials.
The shared river-rock source replaces checker moss with irregular patches and
joint-cut volumes. [Implementation, evidence and limits](../../docs/reviews/natural-landscape-2026-10-25.md).

Web **278/278**, shared habitat **31/31**, package/publisher **13/13**, integrity
**122 fetched + 17 map files**. Changed Python checks pass. This remains on
`codex/natural-landscape`, unmerged/unpublished. The existing 8 m terrain still
limits cliff silhouette fidelity; Unreal and sustained performance remain open.

---

# Mario-style jump and sun-only ear glow — released, 2026-10-25

He leaves the ground on the frame that sees Space / A; the 0.12 s crouch is gone.
A fresh press is buffered 0.2 s and accepted during the landing crouch, and
controller A is latched between 30 FPS frames. The jump uses Super Mario 64's
tuning at body scale: tap to hop, hold to float through an eased peak, a running
lift, and a double then a somersaulting triple for presses within 0.25 s of
touchdown (a full-stick walk is enough; measured 2.9 / 4.2 / 5.9 m walking).
Letting go eases the rise instead of stopping it; the chase camera's aim follows
his height on a critically damped spring, so he rises in the frame, and he
stretches and squats. In the air he cannot pass over a collider, since the floor
is terrain only. Ear translucency is 70% dimmer, and it, the fur rim and the
whisker glints now apply the scene sun map, so none shows in shade. The human
approved merge and publication. Web **320/320**, public web **276/276**,
packaging **8/8**, byte verification **122 fetched + 17 map files**. Release
identities are in [PUBLISHING.md](../../docs/PUBLISHING.md).

Remaining work: physical-controller feel, live in-browser startup from the review
browser (its site permissions block the domain; live bytes match main by hash)
and Unreal, which has no jump port. Older entries below describe their original
checkpoints.

---

# Redwood and village repairs — accepted release, 2026-10-24

Canopy and Giant Redwood share redder bark with the refined village bole. All
four forest LODs receive the scenery sun map; tile-isolated mip sampling removes
brown crown-edge squares. The village look-around preset matches the selected
close view and supports looking upward. Occupied structures, sockets, placements
and world bounds remain intact. The human confirms the local fix and authorizes
merge/deployment. Web **274/274**, package/publisher **13/13**, byte verification
**119 fetched + 17 map files**. Current release identities and cleanup are in the
[release receipt](../../docs/reviews/redwood-release-2026-10-24.md).

Remaining work: LOD silhouette continuity, richer close forest floor, researched
stand structure, sustained/cross-device profiling and Unreal validation. The
latest 240-frame local sample is **33.3 / 34.3 ms p50 / p95**; it is not sustained
performance acceptance. Older entries below describe their original checkpoints.

---

# Forest afternoon — approved for main, 2026-10-24

The human approved the forest pass for merge and deployment. It unifies bark/LOD
lighting, restores filtered card color, strengthens thin-leaf transmission, adds
partial-sun shafts and a stamped forest floor, and enables first-person walking
on V / right-stick click. All 9,817 tree placements remain. This integration
retains main's approved journal and cloud optimizations. [Evidence and limits](../../docs/reviews/forest-afternoon-2026-10-24.md).
Next priority: redder Canopy/Giant bark matching the village tree, updated village
tree bodies, and verified inter-tree shadow reception for every representation.
Deployment verification is recorded in the private release receipt.

---

# Cloud performance — 2026-10-24

Above-cloud views skip only sample positions proven to have zero density,
reducing the measured cloud GPU pass by about 15% while retaining 96 occupied
sample positions. Edge and inside views keep the full march. All 84 moving
poses preserve cloud/environment pixels; ordinary-flight stalls remain open.
See the [performance evidence and limits](../../docs/reviews/cloud-performance-2026-10-24.md).

# Approved hand-sketched loading journal — 2026-10-24

The approved generated alpine journal artwork replaces the initial line sketch;
the original SVG and complete earlier page are preserved in `art/loading/history/`.
The scene and controls remain hidden until assets, verification, vegetation,
shader compilation and GPU draws finish. Input/simulation begin after the reveal;
retry and graphics recovery use the same journal. See the [implementation,
history and verification](../../docs/reviews/journal-loading-2026-10-24.md).

# Cloud motion — approved for main, 2026-10-24

Cloud view rays use 96 samples to reduce crawling density bands during flight.
The rejected shadow-accumulation change is excluded; environment shading keeps
the released behavior. The [investigation and review](../../docs/reviews/cloud-regression-2026-10-24.md)
record the visual checks, GPU cost and remaining shadow/performance work.

# Tree studio and feral forest integrated — 2026-10-23

All studio, tree-update and game-integration work is combined for main at the
human's request. The persistent studio retains current settings, notes and
named plans; the game uses species-specific Feral crowns and repaired lighting.
Main's existing sky/shadow repairs remain. Large model delivery is lossless and
fits the host limit. See the [integration receipt](../../docs/reviews/tree-main-integration-2026-10-23.md) for conflict choices,
checks, source identities and publication status. Earlier local-only entries
below describe their original checkpoints.

---

# Connected redwood foliage revision — local review, 2026-10-23

The bulb-like studio adoption was rejected. Giant, Canopy and Village redwoods
now use connected branches, flattened needle sprays and the exact original
per-species bark/foliage palettes. LOD 0 mixes folded leaves and curved sprays;
LOD 1 groups the same contours into detailed bough cards. Original silhouettes,
placements, occupied structures and collision sources remain unchanged.

The [adoption brief](../../shared/geometry/tree-design/ADOPTED-REDWOODS.md)
records the current recipe, costs, six-angle coverage audit, checks and limits.
The original studio study and mutable human settings stay in their own worktree.
This is a local review candidate, not a published release.

Start with `python3.11 client/web/tools/serve.py --port 8005`:
- [Game canopy](http://127.0.0.1:8005/client/web/scene.html?view=redwood-canopy)
- [Species / LOD angle inspector](http://127.0.0.1:8005/client/web/tree-review/)

# Repaired Web v0.1.1 release — approved, 2026-10-22

The human authorizes main integration, publication and cleanup of
`codex/web-sky-clouds-next`, superseding the local-only boundaries below.
This release keeps the 30 FPS cap and cloud/sky work, repairs moving and tree
ground shadows, and removes canopy self-shadow reception. The rejected canopy
experiment stays on `codex/canopy-self-shadowing-experiment` at `cf34ddf`.

Final source verification: web **218/218**, packaging **7/7**, integrity **90
scene + 17 map files**. Moving-fabric no-reception and retained ground-shadow
controls pass in all three lights. This does not close physical-controller,
audio/haptics, cross-device/thermal performance or Unreal acceptance.

The [release receipt](../../docs/reviews/web-011-repair-release.md) records integration,
publication and cleanup. All ignored review evidence is preserved in the primary
checkout under `output/playwright/archives/web-sky-clouds-next-20261022/`, with per-file SHA-256 verification;
it remains outside Git and the public package. Older paths and status entries
below describe earlier checkpoints.

---

# Canopy self-shadowing removed — local, 2026-10-22

The human rejects canopy self-shadowing for publication. Preserve the complete
experiment on `codex/canopy-self-shadowing-experiment` at `cf34ddf` (runtime
`711e433`); do not merge that branch wholesale. Its ignored captures remain in
`output/playwright/canopy-banding/` in this worktree. The records below are
historical and do not imply approval of self-shadowing.

`codex/web-sky-clouds-next` removes reception of the moving-actor shadow map
from the wing material, while retaining canopy/Ronin casting onto the world.
Cloud shading, fabric palette, backlighting, normals, toon ramp, Ronin and tree
rendering remain unchanged. The [removal brief](../../docs/reviews/canopy-self-shadow-removal.md) records exact moving-fabric
negative controls and retained ground-shadow checks. Main/production remain
unchanged; this continuation does not authorize deployment.


Verified zero actor-mask contribution on both moving canopies in all three
lights, with ground silhouettes/freshness retained. Web **218/218**, packaging
**7/7**, integrity **90 scene + 17 map files** pass. New local comparison:
<http://127.0.0.1:8021/output/playwright/canopy-self-shadow-removal/review.html>.

# client/web

## Canopy self-shadow refinement — local, 2026-10-22

The human accepts the repair's documented tradeoffs and confirms the flicker
improvement, while reporting crawling self-shadow bands. Continuous shadow
coverage replaces the coarse binary-tap average. Coupled actors use fixed 24 m coverage at the same 1024² map size and memory;
separated parked actors retain the prior 64 m coverage. Fabric palette,
geometry, normal smoothing, toon ramp and shadow bias are unchanged.

Both wing types pass controlled moving-cloth checks in all three sun presets;
all 30 paired shadow-disabled frames are byte-identical. Ordinary flight,
retained ground shadows and production pacing have separate checks in the
[banding brief](../../docs/reviews/canopy-banding.md). This remains local and
unpublished. Preview: <http://127.0.0.1:8021/client/web/scene.html>.

Final retained surface/ground/recovery checks pass. Web **218/218**, packaging
**7/7**, integrity **90 scene + 17 map files** pass. The final fixed-1440×900 trace averages 29.92–29.98 FPS across flight,
clouds and forest walking, with 34.1–34.2 ms p95 and isolated longer stalls.
The opened local comparison and raw evidence are recorded in the banding brief.

## Visual regression repair — isolated, 2026-10-21

The human rejected v0.1.1 for flickering canopy/hat lighting, tree-shadow popping
and reduced shadow quality. Main was reverted in `f845716` to the prior v0.1.0
tree; the repair stays on `codex/web-sky-clouds-next` and is not approved for
integration or deployment. The release entries below are historical.

The candidate corrects actor depth decoding, receiver-plane filtering and map
motion, preserves source tree casters through visual LOD changes, and removes
the coarse tree-ground bake. Temporal GPU probes pass in all three sun presets; web **217/217**, packaging
**7/7** and integrity **90 scene + 17 map files** pass. The 225-second trace
measures 33 ms median, with 35–48 ms p95 across flight/clouds/walking; slow
frames remain. Normal-play comparisons are captured for human review. See the [repair brief](../../docs/reviews/web-011-repair.md).
Local preview: <http://127.0.0.1:8021/client/web/scene.html>.

## Rejected Web v0.1.1 — 2026-10-20

The web renderer targets 30 FPS while shared simulation retains elapsed time.
Moving wing/Ronin shadows update every rendered frame through a stabilized
actor map. Cached volumetric sunlight reduces repeated cloud work; rounder
billows and cloud shade on trees, water and Ronin keep the scene coherent.
Distant tree-ground shade is baked lazily per fixed sun preset, preserving its
soft crown approximation. Full branch-accurate scene lightmaps are not claimed.

Web **216/216**, packaging **7/7**, integrity **91 scene plus 17 map files**.
The three-minute fixed-1440×900 trace measured 33.3 ms p50 / 34.2 ms p95,
including two minutes of normal flight; rare stalls remain in the record.
See the [v0.1.1 review](../../docs/reviews/web-011.md) for paired GPU evidence,
static-bake tradeoffs, reproduction and limits. Publication status is recorded
in [BUILD-STATUS.md](BUILD-STATUS.md).

## Earlier sky/cloud second-pass checkpoint — 2026-10-20

The continuation adds broader shared cloud groups, refined sunlight and moving
density shadows on terrain/meadow. Cached lattice calculations preserve the
noise texture while reducing its CPU build cost. Preview and matched comparisons
run on port 8021, in `codex/web-sky-clouds-next`. See the
[second-pass brief](../../docs/reviews/web-sky-clouds-next.md) for measurements
and limits. The human subsequently merged this checkpoint at `3ff9552`; v0.1.1 builds on it.

## Sky/cloud first pass approved — 2026-10-20

The accepted first pass adds fuller billows, periodic detail, directional
self-shadowing and coordinated sky/cloud haze while retaining the shared cell
bounds. The human requested main integration and deployment, with further
exploration continuing separately. Publication receipts live in the handoff;
sustained profiling and Unreal parity remain separate followups.
See [BUILD-STATUS.md](BUILD-STATUS.md).

## Current flight delivery — 2026-10-18

Wind rendering now falls back to nearest air samples when linear float texture
filtering is unavailable. Debris spawns within its eviction circle and keeps
drifting in world space as the camera moves. The shared schema's repeated mode
coefficient constraints use common `$defs` with the same validation behavior.
Web **142/142**, focused Python **19/19**; the
[review resolution](../../docs/reviews/flight-experience-2026-10-18.md#resolution-and-fresh-verification)
records regression failures, browser fallback proof and schema equivalence.
The delivery contains both flight passes and their review fixes. See
[BUILD-STATUS.md](BUILD-STATUS.md) for current publication status. Physical
acceptance and sustained profiling remain open in roadmap R0062. The dated
local-only entries below describe earlier checkpoints.

## Flight second pass — 2026-10-17

Version-3 shared flight adds retained dive/flare energy, held B/Shift maneuver
rolls/spirals and bounded ground drag relief. Wind cues in vegetation, drifting
material and water sample the same local air field as the aircraft. Rebuilt
rounded cells, intakes, reinforcement and riser cascades are visible in the
opened roll and front views. Flight moves explains controls in the scene.

Current preview: http://127.0.0.1:8004/client/web/scene.html . Local only.
Web 140/140; see the [flight brief](../../shared/geometry/flight/EXPERIENCE.md)
for opened evidence, approximations and limits. Physical pad/audio/haptics,
human visual acceptance and sustained target-size performance remain open.

## First flight upgrade — 2026-10-17

Paragliding, parakiting and paramotoring now use version-2 shared flight/weather
rules researched from actual manuals. Fly with a controller: left stick shifts
weight and changes speed demand, LT/RT (J/K on the keyboard) pull independent handles, LB/RB adjust
held motor power, right stick looks, A launches/retries, Y changes view, D-pad
changes wing/ridge, and X cycles weather. Keyboard flight retains A/D, W/S,
R/F, drag look and adds V view switching.

Inflated cell wings flex with brake, pressure and load. Speed FOV, peripheral
blur, first-person view, vario/wind audio and motor detail improve feedback.
Field notes offers reduced effects, haptics, adaptive resolution and Save view.
Preview: http://127.0.0.1:8003/client/web/scene.html .

Read the [flight brief](../../shared/geometry/flight/EXPERIENCE.md) for source
manuals, controls, reproducible geometry, tests, opened evidence and limits.
The flight work is local on `codex/flight-experience`; it has not been deployed.
Physical-controller feel and sustained performance remain unaccepted. The
records below describe previous integrations.

The browser client. WebGL.

## Current status — 2026-10-17, Cat Ronin fidelity

The playable cat now has mustard rib knit, a silver-gray tabby coat, fuller
cheek fur, an alert blinking eye, pleated hakama and a continuously bending
ringed tail. Fifteen contextual tail loops vary idle, walking, running and
flight motion. The shared GLB carries shape, markings, cloth texture and rig;
the browser adds short fibre shells. Bicycle behavior is unchanged.

Inspect details and movement in the local
[character studio](character-lab/README.md) (`python3.11 client/web/tools/character_lab_server.py --port 8032`),
or use the ordinary game scene. See the
[asset brief](../../shared/geometry/cat-ronin/FIDELITY.md) for opened evidence,
regeneration and limits. Further pose, surface and performance improvements are
recorded as a followup task in `docs/HANDOVER.md`.

## Earlier status — 2026-10-16, Cat Ronin

Walk the meadow is now third person, playing the rigged Cat Ronin imported from
the human's `catronin` project. WASD/left stick moves relative to the camera;
drag/right stick orbits it; WASD runs, held Shift tucks. Idle, walk and run clips crossfade.
Since 2026-10-24 he also climbs and swims (shared rules in `shared/activities/`):
push into any tree at least 0.6 m across, or jump onto it, to climb; W/S climb,
A/D circle, held Shift climbs faster, Space jumps off. The climb ends in a perch below
the crown (no launching from trees yet). High falls bounce and tumble. Walk into
a lake or river to wade and swim; the stick paddles, Shift (toggled) dives along the
camera's pitch, letting go bobs him up, and below the surface the view tints.
The same character sits in the harness for paragliding, parakiting and
paramotoring, with a chase camera. Bicycle and ski models, rules, controls and
V/Y view switching retain their previous behavior.

The GLB, Blender generator and clip source live in
`shared/geometry/cat-ronin/`; `worldmap.json:activities.character` selects
`shared/characters/player.json`. Ground movement runs in
`shared/activities/walk.js`. The web client adds no dependency and retains its
existing WebGL toon rendering. Run from the worktree root:

```sh
python3.11 client/web/tools/serve.py --port 8002
# http://127.0.0.1:8002/client/web/scene.html
```

See [BUILD-STATUS.md](BUILD-STATUS.md) for validation and limitations.

This is the fast test bed. It is a real product and a real second engine, and it
exists to try ideas quickly and to catch anything in `shared/` that has quietly
become Unreal-specific.

## Current status — 2026-10-16, skiing and mountain biking

Explore now also offers Skiing (Drop in at the Granite Cirque) and Mountain
biking (Ride a graded trail, T5 or T6, from where it melts out). A chase camera
follows; V or gamepad Y switches to first person. Keys: A/D steer or carve,
W pedals or poles, S brakes or snowploughs, Shift tucks or crouches, Space hops.
Gamepad: left stick steers, RT drives, LT brakes, A hops, B tucks. The rules are
`shared/activities/ride.js`; the terrain shader draws the core snow stamp on the
grass stamp's grid, and graded treads are drawn at their core profile. Physical
gamepad feel is unverified.

## Earlier status — 2026-10-13, alpine flight pass

The shared world now has mountainous forest, giant redwoods and a generator
blimp per dwelling. The browser supports walking, paragliding, free-flight
parakiting and paramotoring. Choose an activity and ridge, then Launch. WASD
walks or steers; drag looks; R/F adjusts motor throttle. Gamepad left stick moves
or steers, right stick looks, and triggers adjust motor throttle. Use a place
button to return to orbit inspection. Sound is optional and procedurally generated.

```sh
python3.11 client/web/tools/serve.py
# http://127.0.0.1:8000/client/web/scene.html
```

The current review server is on **8001**. The server tool has a larger connection
backlog for ES module loading. No npm install or new build dependency is needed.

Core geometry supplies full nearby trees and source-baked side/overhead distant
canopies. Bank plants use the same approach. The scene retains every published
tree and bank placement, and interprets grass from its stamp with dense local
blades. Shared habitats supply fish/frogs/dragonflies; meadow habitat populations
supply butterflies, bees and windborne material. Cumulus uses depth-clipped 3D
raymarching at half resolution and is enterable. Water uses depth absorption,
reflected sky/sun and ripples aligned to the shared river polyline.

Regenerate with `python3.11 client/web/tools/make_viewer_data.py` after changing
source, assets or data. Startup verifies **64 fetched files**, including both
float buffers and the actual source/asset bytes, and names any drift. The Git
label is only a generation label. See [BUILD-STATUS.md](BUILD-STATUS.md) for
opened evidence, checks, current limitations and the next work.

## Earlier status — 2026-10-13, toon and lighting pass

`scene.html` is a read-only Three.js r180 countryside client. Its presentation now
uses four-band toon materials, warm directional sunlight, cool hemisphere fill,
soft cached sun shadows, a procedural sky, animated depth-coloured water and
wind-driven grass/flowers. Choose golden hour, morning or evening; visit the
homestead, river and valley with the buttons or keys 1–3. Orbit uses left drag;
right/middle drag pans; the wheel approaches. It remains an inspection client,
without first-person/controller movement or the Unreal ecology/audio systems.

```sh
# Serve from the repository root; no dependency install or build step.
python3 -m http.server 8000 --bind 127.0.0.1
```

- 3D scene: <http://127.0.0.1:8000/client/web/scene.html>
- Existing 2D map: <http://127.0.0.1:8000/client/web/>

Use a hard refresh after updating source if the browser retains old modules.
The scene reports context-creation errors, pauses on loss/hidden tabs, and resumes
on restoration. Field notes expose frame intervals, CPU submission cost, draw
counts and pixel scale. The generation label describes the height-grid manifest;
it does not certify current fetched bytes or a committed build.

The forest retains every published transform and uses one **uniform source-envelope
stylization**, 528 triangles/tree, in 192 m spatial batches. It never switches
geometry by distance or cuts off trees at a fixed radius. This is a stylized
crown hull, not the full needle-level source mesh. All 140,323 stamped meadow
cells remain represented, in 128 m batches, with one 42-triangle animated kit.
Terrain still uses every exported height sample; world-space water parts draw once.

**Checked:** 54 focused 3D tests and seven stamp-layout checks; 240 uninterrupted browser intervals per view at
1440×900, with p50 16.7 ms and p95 17.4–17.6 ms; opened screenshots of all three
views. These are short local Chromium observations, not GPU timings or sustained
cross-device guarantees. The final full web suite passes 83/93; its 10 remaining partition failures
also occur on baseline main (which failed 12/39). The source, vendored modules
and height buffers are now committed on main. Integration includes the earlier
shared GLB index-format fix and existing Unreal render deletions in separate
commits. Regenerable browser captures remain ignored; nothing was pushed. See [BUILD-STATUS.md](BUILD-STATUS.md) and
[the handoff](../../docs/HANDOVER.md) for evidence and remaining visual limits.

## Deploying as static files

The 3D scene is static HTML, ES modules and data. To package it from this
source checkout with Python:

```sh
python3.11 client/web/tools/package_web.py
```

That writes `dist/web/` with `client/web/data/viewer.json`,
the files it lists, the core outputs it lists as `sources`, the Three.js and
meshoptimizer licences, and the 2D map the scene links to ("Open the map"). Every fetched file
and source is checked against the digest in `viewer.json` before anything is
written, so a stale file stops the package rather than a visitor's browser. If
you changed a source on purpose, run `make_viewer_data.py` first. `--check`
verifies without writing; `--out DIR` writes elsewhere.

For the Cloudflare build, run `npm ci` then `npm run package` from the
public checkout. It adds `--bundle` to the packaging command, producing a
minified JavaScript bundle per page and minifying inline CSS. The release
manifest reflects the generated files and retains the source data digests.

The package keeps repository paths, because the scene resolves every file
from the repository root. Upload the **contents** of `dist/web/` to the web
root, or to any folder, since every path is relative. The root `index.html` **is
the scene**: the packager generates it from `scene.html` with one
`<base href="client/web/">` line, so the site's address is the game and
`client/web/scene.html` keeps working. The map is at `client/web/`. Try it
locally first:

```sh
python3.11 -m http.server 8090 --bind 127.0.0.1 --directory dist/web
```

Open <http://127.0.0.1:8090/>. Field notes should report verified files,
and "Open the map" should draw the 2D map with no digest warning in its header.

What the host has to do:

- **Serve `.js` as JavaScript** (`text/javascript`); browsers refuse ES modules
  served as anything else. `.glb`, `.f32` and `.json` are read as bytes or JSON,
  so the usual defaults are fine.
- **Deploy every file together.** The scene checks each fetched file against
  `viewer.json` and stops at the first mismatch, so a half-finished upload or a
  CDN still caching last release's files fails loudly. Upload atomically where
  the host allows, and purge or give `viewer.json` a short cache lifetime on
  each release.
- **Compress** (gzip or brotli) where the host offers it; most of the 48 MB is
  glTF and JSON. The largest single file is `shared/world/out/placement.json`
  at 6.3 MB.
- `.tumbler-web-package` is only the script's marker for a folder it may
  replace. It's harmless to upload, and fine to leave out.
- `_headers` sets the caching policy for hosts that read it (Cloudflare Pages
  and Workers static assets): every file is revalidated before use. World data
  keeps stable URLs and the scene refuses mixed versions. Revalidation lets a
  browser keep its cached copy when the server returns 304. Other hosts ignore
  the file and need the same policy configured separately.

### On Cloudflare (tumbler.catronin.com)

The live site is <https://tumbler.catronin.com>, served by Cloudflare Workers
static assets: `wrangler.jsonc` at the root of the public repository points
Wrangler at `dist/web`, with the custom domain as its route. Each deployment
goes live in one switch, which suits the startup check, and `_headers` keeps
every file revalidating.

Cloudflare compresses JSON, JavaScript and HTML on its own (Zstandard, then
Brotli, then Gzip), but its default list leaves out `model/gltf-binary` and
`application/octet-stream`, so the `.glb` models (37.3 MB) and the `.f32`
height grids (1.1 MB) need one compression rule on the zone (Rules →
Compression Rules), scoped to this site:

- **When incoming requests match:** custom filter expression
  `(http.host eq "tumbler.catronin.com" and http.request.uri.path.extension in {"glb" "f32"})`
- **Then:** Compression options *Custom*, order `Zstandard`, `Brotli`, `Gzip`

With it, a first visit downloads 12.1 MB instead of 47.8 MB, all of it
zstd-encoded (measured 2026-10-17); browsers decode it before the startup
check, which still verifies all 69 files.

Do not add Cache Rules for the site; a longer edge cache can serve last
release's files. Workers static assets redirect `scene.html` to `scene` (307);
both the page and its startup check follow it. To check the headers:

```sh
curl -sI -H 'Accept-Encoding: gzip, deflate, br, zstd' https://tumbler.catronin.com/shared/geometry/redwood/giant_redwood.glb | grep -iE '^(content-encoding|cache-control|content-type):'
```

Expect `content-encoding: zstd` and
`cache-control: public, max-age=0, must-revalidate`. Field notes in the scene
should read "Verified 69 fetched files".

## What this is, stated plainly

**The browser runs no Python.** It draws the core's *output*, not the core. That
is a weaker claim than "two clients share one core", and this file should not be
quoted for the stronger one until something runs `shared/` in a browser.

| | |
|---|---|
| it reads | Shared world/placement/ground-cover JSON and GLBs; the 3D page also reads generated block/far-field height buffers and the manifest. The 2D page reads the published albedo/water rasters and hillshade |
| it computes | Client presentation: terrain meshes, shading, transforms, batches, visibility and camera controls. The older 2D partition-digest experiment is described below |
| it does not compute | World geography, field layout or placement decisions; height samples and water geometry arrive exported from the core |
| it writes | Neither page edits shared files; presentation updates the canvas and page status/stamp |

## Generated client data

`tools/make_viewer_data.py` writes four files in `data/`: `hillshade.png`,
`heightmap.f32`, `farfield.f32` and `viewer.json`. The browser cannot recover
16-bit height samples from PNG canvas pixels, so the generator uses the core's
readers to export float32 heights; it also computes the 2D hillshade. World
geography and placement decisions still belong to the core.

Regenerate from the repository root with
`python3.11 client/web/tools/make_viewer_data.py`. Review the buffers and
manifest together when integrating. The 3D stamp currently displays the
manifest's commit label without verifying fetched bytes; it does not certify
freshness or identify uncommitted edits.

## 3D checks

```sh
node --test client/web/tests/assets.test.mjs \
  client/web/tests/controls.test.mjs client/web/tests/glb.test.mjs \
  client/web/tests/heights.test.mjs client/web/tests/placements.test.mjs \
  client/web/tests/world.test.mjs client/web/tests/rendering.test.mjs
```

**Traversal:** for anything a player walks on, `client/web/tools/puppet.cjs <route.json> <out>` drives the real
character along a route in the running game and exits 0 only if it arrives without losing footing. The workflow, route
format and traps are in [docs/traversal/WORKFLOW.md](../../docs/traversal/WORKFLOW.md).

The toon pass passed all 54 focused checks. `node --test client/web/tests/*.test.mjs`
also includes the older 2D suite; its last full run had 11 failures, documented
in [BUILD-STATUS.md](BUILD-STATUS.md). Do not describe the whole web suite as green.

## Historical 2D development notes — 2026-10-02

The sections below, through the discussion of the second-client experiment,
record the earlier 2D work. Figures such as 1,422 placements and 119 crop cells,
and the quoted test totals, describe that date. The current world has retired
the crop partition and publishes 17,283 placements. Use the current status above
and `docs/design/WHAT-THE-WORLD-IS.md` for the present build and world.

## A finding worth more than the viewer: the albedo's orientation

`shared/geometry/structures/REPORT.md` records that `fields_albedo.png` is
**stored south-up** and that "a client that samples it the obvious way gets the
partition mirrored north–south" — several clients have been caught by it. Neither
`world.json` nor `fields_albedo.png` declares a row order for it.

So the viewer does not believe the prose. At load time it samples the raster at
the seed position of each of the 119 cells in `world.json:fields_status.cells`
and asks which orientation puts each cell's own declared crop hex under it.

**Measured 2026-10-02 against the current file: 105 of 119 agree unflipped, 2
agree flipped — the bytes are north-up as stored, and the "south-up" note does
not describe them.** The stamp prints this verdict and the counts every time the
page renders, so a future change of the core's mind shows up as a changed number
rather than as a quietly mirrored world.

## What increment 2 actually requires

The brief for increment 2 was "turn a viewer into a second client". Measuring
that turned up four options and one uncomfortable number.

| option | what it is | cost, measured |
|---|---|---|
| **run the Python core in the browser** | Pyodide: CPython compiled to WASM, fetched at runtime | a few MB of runtime, plus **2,690 lines of `shared/`** mounted — the measured closure of `lay_out_fields` is 8 modules. **Cannot be verified without a browser**, so building it now would be an unverified claim |
| **a WebAssembly build of the core** | the same thing: the core is Python, so a WASM build of Python *is* Pyodide | identical, and it adds a build step, which the proposal declines |
| **reimplement an operation in JavaScript** | a second implementation, and a drift risk nothing in Python can see | **measured below: 758% of the original, and 82% of that is not the algorithm** |
| **export more computed output** | the browser keeps drawing, and asks the core for less | one more artefact per operation, already paid for, already digest-stamped |

**Recommended: the fourth, and the measurement is why.** Not because duplication
is impossible — it was made to work here — but because of what it cost and what
it risks.

## The duplicated operation, and what it really cost

`shared/terrain/field_layout.digest_partition` is the smallest pure operation in
the core. It builds a payload and hashes it. The browser now recomputes it, and
the stamp prints whether the two agree.

**Measured, 2026-10-02, on this repository's real partition of 119 cells and 310
edges:**

| | python | javascript |
|---|---|---|
| the operation | 12 lines | 26 lines |
| reproducing Python's serialisation | 0 lines | **65 lines** |
| total | 12 lines | **91 lines (758%)** |

**The interesting failure is not the algorithm.** `JSON.stringify` produces a
24,768-byte payload where Python's `json.dumps` produces 24,982, because Python
writes `-400.0` where JavaScript writes `-400` — 214 bytes, and digests that
have nothing to do with each other. A second cost: JSON erases the int/float
distinction, so the port has to be *told* which fields are which, and **nothing
in the data files says**. `src/pyjson.js` handles both, and it **throws** on any
number it cannot prove it renders like Python, rather than diverging quietly.

**Would I maintain it?** For one operation, yes — the comparison is 18 tests
and 60 ms, and the failure mode is a red stamp on the picture. For
`lay_out_fields` — 1.16 s, 2,690 lines of closure, Voronoi plus two Lloyd
passes plus noise — **no.** The same discipline would have to hold across
thousands of lines of arithmetic, and the check would be a test suite
duplicating the core's own. That is a second implementation of the world,
maintained by hand, and it is not the seam; it is a fork of it.

So the honest conclusion: **the next step is one more exported artefact, not
another duplicated operation.** And "increment 2" is really two increments —
export-more is nearly free and needs no approval; running the core is Pyodide,
which needs its own decision and cannot be verified here.

## The encoding, decided

The duplication experiment said the cost was the wire format, not the logic, so
the wire format is what got attacked. Three ways to make two languages agree
were considered, and all three buy agreement by giving up sensitivity:

| answer | what it costs in sensitivity |
|---|---|
| round the values at the boundary | a tolerance, plus an unverified claim that differences below it do not matter — the move `session-lessons` §4 records being withdrawn |
| quantise to integers | the same tolerance with a unit attached |
| hash something coarser than exact doubles — a per-cell ordinal, crop plus neighbours | **blind to meaning**: two partitions with the same adjacency and moved seeds collide |

**A digest that is robust to formatting and blind to meaning is worse than the
float disagreement, because it cannot be argued with.** So none of them.

**Chosen: a binary partition identity** (`src/partition_id.js`). A double's
identity *is* its eight bytes, so the format writes IEEE-754 big-endian at fixed
widths, with an explicit field order and an explicit int/float tag per field.
There is no rendering step left for two languages to disagree about — no
shortest-round-trip rule, no locale, no `repr`, no JSON number grammar — so two
implementations written from the specification agree by construction.

**What it costs: nothing.** Bit-exact. Two partitions collide only if every
double is bit-identical and every integer equal. A one-ULP move of a seed
changes the id; a re-spelling of the same value does not. Checked in both
directions: `BLIND TO SPELLING` re-writes every `-400.0` in `world.json` as
`-400` and requires the id to hold; `SENSITIVE` moves one seed by one ULP, one
boundary by a millimetre, reorders the cells, and rewires an adjacency, and
requires the id to break each time.

### Why the core's digest needs replacing, not just matching

Because the measurement above is not a JavaScript problem. On the core, the
same partition and the same geometry digest differently depending only on how
`world.json` spells a number:

    coordinates as floats (as world.json spells them)  fcbf5f3e81efb77d
    the same geometry spelled as ints                  430e5e9b5c02a350

`digest_partition` answers *what are these numbers, written down*, not *what is
this partition*. Any consumer in any language is affected, including the core's
own. **The fix is one function** — `struct.pack` instead of `json.dumps` inside
`shared/terrain/field_layout.digest_partition` — and it is a change to
`shared/`, which is under test and not this lane's to make. It is recorded here
as a proposal with the shape of the patch, not landed.

### Both checks, on purpose

`digest_core` (the core's text digest, compared as before) and `id_agreed` (the
binary identity, compared as new) are both stamped. The first catches a change
in the core immediately and is the thing that would go red if
`digest_partition` were edited. The second is stable under formatting and is
what a form should compare. Keeping both is cheap and each covers a failure the
other cannot.

## Which operations could become forms once the encoding is agreed

`docs/design/HUMAN-SURFACE.md` §3 splits the verbs into data and visual. Taking
its data half, in the order the encoding unblocks them:

1. **`field_layout.lay_out_fields(worldmap, heightfield, params, ArrangementConstraints)`.**
   This *is* a form already: the constraints are exactly cell size, jitter,
   Lloyd passes and seed, and its own design says `None` means "the map's
   value". It returns a partition. Given an agreed identity the loop is: browser
   sends constraints → a Python process runs the core → returns a partition and
   its id → browser draws and stamps. **No second implementation is needed.**
2. **study / adopt / revert** over the existing files. Buttons, not logic.
3. **Water body numbers once placed** — surface, bed, bank — already numbers on
   `worldmap.water.bodies`.

So the browser needs two things beyond what it has: **a transport to a Python
process** (Pyodide, or a local server), and **the agreed id** to tell whether a
result changed. The id now exists on both sides. The transport is the decision
that is still open, and it is the whole of the remaining gap — not a fork of
the core, which the 758% measurement argues against.

## What the next increment would be, and why it is not this one

It would be a **form panel and click-to-coordinate over the existing viewer**:
the four field knobs as a form that writes the same keys the CLIs write, and a
click on the map that yields a world coordinate. Per `HUMAN-SURFACE.md` §4 those
are the two highest-leverage additions and they are viewport work, not JSON
work.

**Not started here, deliberately.** The finding from this lane is about
serialisation; an editor is about a person's attention. Building one on the
strength of a passing digest test would be exactly the move the record warns
about — turning a measurement into a milestone. Note also that another lane has
started `client/web/study.html`, `study_server.py` and friends in this tree;
those files are not this lane's and were left untouched.

## Tests

    node --test client/web/tests/scene.test.mjs \
               client/web/tests/partition_digest.test.mjs \
               client/web/tests/partition_id.test.mjs \
               client/web/tests/stamp_layout.test.mjs

Thirty-five tests, ~200 ms, **against the committed data rather than fixtures.**
Twelve of them exist for one purpose: proving a check can fail. Plain
`JSON.stringify` does not reproduce the core's digest, dropping the int/float
tags does not, a moved boundary does change it, the encoder refuses numbers it
cannot prove it renders like Python, re-spelling every number does *not* move
the agreed id, one ULP does, the stamp's verdict is wrong on drift **and** on a
check that did not run — and the sizing this lane replaced really was illegible,
so that regression cannot return unnoticed.

**Proved by mutation, not by reading.** Flipping one argument in the agreed
encoder — `setFloat64(…, false)` to `true`, big-endian to little-endian — made
exactly one test fail, with both ids named:

    AssertionError: python wrote 9260fad7d5d9b617, javascript wrote
    8249ab3e8f3e0251. The format has no rendering step, so a difference is a bug
    in one of the two encoders, not a disagreement about how to write a number.

The other seven stayed green, which is what makes that a useful failure: it is
localised to the encoding rather than to the data.

Two things are **not** covered and are stated rather than implied. The check
fires only when the page is opened — a check nobody opens does not run — so it
is backed by these tests, not by the stamp alone. And it has a **stated
half-life**: the manifest's value is the core's, so if the core changed and
nobody re-ran `tools/make_viewer_data.py`, the browser would not notice on its
own. (It did notice once, during development, when another lane's edit to
`worldmap.json` moved under a manifest that had been built a minute earlier.)

`draw.js` and `main.js` need a canvas and a browser; they are exercised by
opening the page. `stamp.js` is covered only through `partitionVerdict`, which
was extracted out of `drawStamp` for exactly that reason.

## The stamp was invisible, and why

Reported by a reader looking at the bottom-right corner and finding nothing.
The cause was **none of the four obvious ones**, and ruling those out mattered
more than the fix:

| candidate | ruled out how |
|---|---|
| overdrawn by a later layer | `main.js` draws the stamp last; call order read from source |
| drawn to a canvas the DOM hides | `index.html` has exactly one `<canvas id="map">` |
| no contrast | the panel is `rgba(20,24,20,0.86)` with `#e7e5e4` text, and turns `#fca5a5` on failure |
| the cross-check silently skipped | the map only draws *after* the check, and the map drew |
| **assumed a canvas size, not a viewport** | **this one** |

`index.html` lays the 2048px canvas out at `width: min(96vw, 96vh)`, so the canvas
is **downscaled** — and the font was derived from `size`, the 2048, not from what
the reader sees. The stamp drew correctly at 17 canvas pixels. On a 1440×900
screen that is **6.9 CSS pixels**. The scale bar was legible and the stamp was
not, purely because its divisor was 118 against the furniture's 58.

**The fix, and what it costs:** the font is now chosen in *display* terms —
`max(size / 118, minCss / displayScale)` — converted back into canvas units, and
the panel **wraps** rather than shrinking, because shrinking below the floor is
the bug. Measured with the shipped code:

| viewport | canvas shown | was | now | panel |
|---|---|---|---|---|
| 1280×800 | 736 px | 6.1 px | **12.2 px** | 1251×1124 |
| 1440×900 | 832 px | 6.9 px | **12.2 px** | 1266×963 |
| 1920×1080 | 1005 px | 8.3 px | **12.3 px** | 1265×626 |
| 2560×1440 | 1350 px | 11.2 px | **12.5 px** | 961×470 |
| 900×600 | 544 px | 4.5 px | **9.6 px** | 1260×1194 |

The floor is two-tier and the lower tier is honest: at 544px a bigger font buys
more wrapping and a taller box, and below about 9 CSS pixels it stops
improving. **The stamp prints its own displayed width**, so a reader on a small
window can see they are getting the small version rather than being told they
are.

The stamp also **moved to the bottom-right**, which is where a person looks for
provenance and is the one corner the legend (top right) and the scale bar
(bottom left) do not occupy. Its content is unchanged: same words, same
verdicts, same red-on-failure. `tests/stamp_layout.test.mjs` walks five
viewports and requires legibility and on-canvas placement at every one, plus a
test that the sizing being replaced really was illegible — so the regression
cannot come back unnoticed.

## What this viewer actually draws

Asked, and worth stating exactly rather than leaving to be guessed at:

**All 1,422 instances in `placement.json`, in 13 kinds, with none dropped.**
Nothing is filtered — `scene.js` groups every instance by kind, and the only
filter it applies is dropping an instance with no position, of which there are
currently zero.

**The dark blobs and the lollipops are drawn.** `blob` (120) and `orchard_tree`
(192, the lollipops) are both in the legend with their counts. But they are drawn
at a 2.28 canvas-pixel radius, which at an 832px-wide canvas is **0.92 CSS
pixels** — they read as texture on the parcels, not as objects you can pick out.
Only the landmarks (turbines, towers, the blimp, the masts, hardstanding,
greenhouses) get three times the radius, and even those are ~2.8 CSS pixels.

So the picture is **complete but not legible at instance level**, and the legend
is what makes that visible rather than implied. Anyone judging whether the blob
asset is the right size — `R0006`'s question — cannot answer it from this
viewer, and should not be invited to.

## Has this client caught anything in `shared/` that went Unreal-specific?

**No.** Not yet, and the reason is the sentence at the top of this file: the
browser runs no Python, so it cannot observe the core, only its output. Every
Unreal-specific import would be caught by
`tools/tests/test_engine_neutrality.py`, which reads the AST — better than a
browser would, and it has been there all along.

What the client *has* caught is a **documentation** error: `REPORT.md` and
`fields.py` both say `fields_albedo.png` is stored south-up, and the bytes say
north-up. That is a real finding and it is not the one this client exists for.

For the answer to become **yes**, two things would have to be true, and only the
second is new work:

1. a core operation must **execute** in the browser, so a change that broke it
   would be observable from a client that has never run Unreal — that is
   Pyodide, increment 2, and it needs its own approval;
2. the client must compute something the engine *could* have got wrong — a unit
   test running in Unreal would catch the same thing, and has the advantage of
   testing the path that actually ships.

So the honest summary is that the value of a second client here is not yet
demonstrated, and the measurement above is the reason: the seam is real and
cheap to read, expensive to fork, and the fork buys less than running the
original.

## Rules

- Reads `shared/`. Never writes it.
- No engine-agnostic logic here. If a rule belongs to two clients, it goes in
  `shared/`.
- Shaders are its own business. Web uses GLSL. Unreal uses HLSL. The two do not
  share shader code, and that is accepted rather than solved.

## Dependencies and remaining decisions

The 3D client uses vendored Three.js r187 modules; the original 2D proposal
deferred that renderer decision and is historical. [Vendor provenance](vendor/README.md)
records the pinned upstream files, verified SHA-256 values and MIT license. A
fresh local checkout passes the focused checks, reproduces viewer data and loads
in Chromium without local generated terrain assets. Unreal LFS assets were left
as pointers for that web-only check; no Unreal build was verified. Pyodide/core
execution in the browser remains deferred.

## Before building here

A new npm package is a build dependency and needs approval — see the approval
gate in the root `AGENTS.md`, which covers a C++ module, a library in the core
and a new npm package. This client is held to it in full. Do not infer approval
for additional packages from the existence of this working-tree build.

The measured foundation is worth knowing before anyone starts: the core is
stdlib-only and a test says so; the design operations are pure functions of
data and seed; and the only things standing between `shared/` and a browser are
five modules that derive their data directory from `Path(__file__)`, which is a
core refactor worth doing on its own merits and not a browser concession.
Those are enumerated in the proposal's §11.

## Feral forest preview (2026-10-23)

The isolated forest lane now includes pine and fir, irregular crowns for both
redwoods and village trees, and repaired foliage lighting. Original core
placements, palette values and maximum crown envelopes remain unchanged.
See [source, cost and visual evidence](../../docs/reviews/feral-forest-2026-10-23.md).
Run `python3.11 client/web/tools/serve.py --port 8032`; inspect
`/client/web/tree-review/` and `/client/web/tree-review/lighting.html`.
Regenerate assets with `node shared/geometry/tree-design/build-forest-sprays.mjs`,
then run `python3.11 client/web/tools/make_viewer_data.py` before packaging.
This branch is local and has not been merged or published.

## Tree leaf/branch studies — local, 2026-10-21

The tree studio now has separate Spiral leaf fans, Feathered branchlets and
Leaf-cloud volumes approaches. The original study and saved adjustments are
preserved. Each approach has independent controls, lighting, camera and notes,
with leaf close-ups, backlit sun-shaft inspection and named proposal images.
See the [studio guide](tree-lab/README.md) and
[verification](../../docs/reviews/tree-leaf-studies-2026-10-21.md).

## Tree design studio — local, 2026-10-21

The isolated [tree studio](tree-lab/README.md) compares the current game trees
with editable 3D designs. It saves manual recipes, camera/light settings and
named image/JSON looks in the worktree. Run
`python3.11 client/web/tools/tree_lab_server.py --port 8031`, then open
<http://127.0.0.1:8031/client/web/tree-lab/>. This is the design sandbox before
forest adoption; no current species or world placements are changed.
