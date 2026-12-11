# Notebook illustrations

Each post gets a 240 × 168 pixel cover during the Jekyll build. The title seeds the choice of family and three independent streams of random numbers for form, growth and details. The final pass adds shadows and dithering. The title's spelling matters. The generator does not interpret the subject of the essay.

The build assigns families from oldest to newest. If a post would repeat the previous generated cover's family, it picks a predictable alternative. This also applies to a requested `art_family`. Adding a newer post leaves older covers unchanged. Backdating or editing an earlier post can change the choices that follow it.

Open [the illustration lab](../_art/lab.html) directly in a browser to try a title. The six buttons show different families with the same seed. The **auto** label uses the seven example posts as its history and treats a new title as the next post. Select a picture to inspect the four passes or save a 6× PNG.

## Optional front matter

Omit all art fields for automatic covers. To keep an illustration while renaming a post, set the seed to its original title. You can also choose a family independently.

```yaml
art_seed: "The Price of Precision"
art_family: valley
```

Available families are `canopy`, `city`, `valley`, `orbit`, `mineral` and `lattice`. A seed repeats with the same generator version. Two posts with identical seeds and families share a cover.

For a permanent custom image, put a PNG in `assets/journal/` and use its basename, such as `art: precision` for `precision.png`. Use `art: false` to omit the thumbnail. Either option takes precedence over the seed and family.

## Tests

Run `node --test _art/test.cjs` for a quick check or `ART_STRESS=1 node --test _art/test.cjs` for 80 seeds per family. The [site plugin](../_plugins/journal_art.rb) plans the full sequence before rendering uncached covers. PNGs are cached under Jekyll's cache directory and copied to `assets/journal/generated/` in the built site. The blog serves static images. The renderer only runs during a build or in the local lab.
