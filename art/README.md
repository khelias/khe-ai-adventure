# The table's pictures

Drawn with Blender 5.3 by hand, not in CI; the app ships only the packed pictures in
`src/assets/table/`. The helpers are khe-sites' `film/kit.py`, from its checkout beside this one.

    art/layers.sh LAYERS                                   # draws what is missing in LAYERS, two at a time
    uv run --with pillow python art/pack.py LAYERS         # writes src/assets/table/ and src/table/layers.json
    uv run --with pillow python art/compose.py LAYERS out.png room.tall.child car ice   # looks at them together

A screen is a room (with or without a judge's shadow), a place on it, the pawns, and for some
places a front that covers the pawns behind it. A new place is a function in `places.py` that
returns where the pawns stand; add it to `PLACES`, to `layers.sh` and to `Scene` in
`proxy/game/types.ts`. Delete a layer's file in LAYERS to draw it again.
