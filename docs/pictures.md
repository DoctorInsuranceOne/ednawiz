# Pictures

EdnaWiz keeps no pictures and has no server. How a picture is taken, where it is stored and which pictures can be
chosen from is said by your app, with the same options in both editors:

```ts
// The text editor
images({ upload, library, maxBytes, types, accepts })

// The builder
pageSetup({ pictures: { upload, library, maxBytes, types, accepts } })
```

```ts
interface EdnaPictureOptions {
  upload?: (file: File) => Promise<string | EdnaPicture>;
  library?: (query: EdnaPictureQuery) => Promise<EdnaPicturePage>;
  maxBytes?: number;
  types?: string[];
  accepts?: (src: string) => boolean;
}
```

The types are exported from `ednawiz`: `EdnaPictureOptions`, `EdnaPicture`, `EdnaPictureSource`,
`EdnaPictureQuery`, `EdnaPicturePage`.

## Where a picture can come from

| From | Needs |
| --- | --- |
| A file on the computer: chosen, and in the text editor also dropped on the text or pasted | Nothing. With `upload` it is stored by your app |
| Its address, typed | Nothing. The address has to be accepted by `accepts` |
| Your own pictures | `library` |

## Storing: `upload`

```ts
upload: async (file) => {
  const stored = await this.pictures.store(file); // your server
  return stored.url;                              // the address to write in the HTML
},
```

- **Without `upload`, the picture itself is written inside the HTML**, as a `data:` address. That is fine to try
  things out. It makes the HTML as heavy as the file, so give `upload` wherever the HTML is stored.
- It is called after the file passed `types` and `maxBytes`.
- **Reject to refuse a file.** The message of the error is shown to the person:
  `throw new Error('You have no room left for pictures.')`. An error with no message shows "The picture could not
  be read."
- Answer with an address that your own `accepts` would accept.
- An app that keeps each picture in several formats answers with all of them. See
  [The same picture in other formats](#the-same-picture-in-other-formats).
- Check the file again on your server: its kind, its size and what is in it. `types` and `maxBytes` are a
  convenience for the person, not a safeguard.

## The same picture in other formats

A picture can come with other files of itself, in the text editor and in the builder: a lighter format for the
browsers that know it (AVIF, WebP), or sizes that fit the screen. Answer `upload` with a picture instead of an address, or give
`sources` on the pictures of your `library`:

```ts
upload: async (file) => {
  const stored = await this.pictures.store(file); // your server makes the other formats
  return {
    src: stored.jpeg,                              // the file every browser can show
    sources: [
      { srcset: stored.avif, type: 'image/avif' },
      { srcset: `${stored.webp} 1x, ${stored.webp2x} 2x`, type: 'image/webp' },
    ],
    alt: stored.description,                       // optional: what it shows
  };
},
```

```ts
interface EdnaPictureSource {
  srcset: string;  // one address, or several, each with its width or density
  type?: string;   // 'image/avif'
  media?: string;  // '(min-width: 800px)'
  sizes?: string;  // '50vw'
}
```

It is written as a `<picture>`: a browser shows the first source it can, and `src` when it can none.

```html
<picture>
  <source srcset="/p/gate.avif" type="image/avif">
  <source srcset="/p/gate.webp 1x, /p/gate@2x.webp 2x" type="image/webp">
  <img src="/p/gate.jpg" alt="The gate in May">
</picture>
```

- Every address in a `srcset` has to pass `accepts`.
- **In the builder** such a picture is one thing on the page, whatever the number of its files, and its settings
  say which other files it has. Its `<picture>` is written with `style="display: contents"`: it takes no place
  of its own, and the `<img>` stands in line as it does while the page is built. A `<picture>` in HTML that is
  opened is read the same way; a class or a style of its own is kept on it.
- **Another picture in its place drops the files of the one before**, and its `srcset` and `sizes`, which a
  browser would go on showing. A picture that is typed by its address has one file.

## Limits: `maxBytes` and `types`

| Option | Default |
| --- | --- |
| `maxBytes` | `2 * 1024 * 1024` (2 MB) |
| `types` | `['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif']` |

A file of another kind, or a larger one, is refused with a sentence that names the kinds or the limit. SVG is
not among the kinds: an SVG file can carry scripts. Add `'image/svg+xml'` only when your server cleans them.

## Addresses: `accepts`

Says whether an address may be used for a picture: one that is typed, and one chosen from your pictures.

| | Default |
| --- | --- |
| Accepted | `http:`, `https:`, `data:image/…`, and relative addresses (`/a.png`, `./a.png`, `a.png`) |

```ts
// Only pictures from our own store.
accepts: (src) => src.startsWith('https://pictures.example.com/'),
```

An address that is refused shows "This address cannot be used here."

## Your own pictures: `library`

With `library`, a button "From your pictures" stands beside every place a picture is chosen: the picture tool of
the text editor, and in the builder the settings of a picture, of a background picture, and of a `'picture'`
setting of your own elements. It opens a window with your pictures.

```ts
interface EdnaPictureQuery {
  search: string;  // what was typed to find one. Empty for all of them
  next?: string;   // what your answer before this one gave as `next`
}

interface EdnaPicturePage {
  pictures: EdnaPicture[];
  next?: string;   // there are more: it is given back to get them
}

interface EdnaPicture {
  src: string;
  name?: string;      // shown under it, and what it is found by
  alt?: string;       // what it shows, for people who cannot see it
  thumbnail?: string; // a small one of the same, for the list
}
```

```ts
library: async ({ search, next }) => {
  const found = await this.pictures.find({ search, after: next, limit: 24 }); // your server
  return {
    pictures: found.items.map((each) => ({
      src: each.url,
      name: each.name,
      alt: each.description,
      thumbnail: each.smallUrl,
    })),
    next: found.more ? found.lastId : undefined,
  };
},
```

How it is asked:

1. When the window opens: `{ search: '' }`. Nothing is asked before that.
2. As the person types to find one: `{ search: 'tulip' }`, once they have stopped typing for a quarter of a
   second. The list starts again from the top. An answer to an older question that arrives late is left out.
3. When they press "Show more": `{ search, next }` with the `next` of your last answer. Leave `next` out of an
   answer when there are no more, and the button goes away.

What you should know:

- `search` is given as typed. Finding is yours: by name, by description, however your store does it.
- `next` is any string of yours: a page number, the id of the last picture, a cursor.
- **Reject to say why the pictures cannot be shown.** The message of the error is shown:
  `throw new Error('You are not signed in.')`.
- **`alt` goes with the picture** when it is chosen, in place of what the picture had before.
- A chosen picture's `src` has to pass `accepts`.
- With `upload` as well, the window has "Add one from this computer": the file is stored by your `upload` and
  chosen at once. Your next `library` answer should have it.
- Give `thumbnail` when your pictures are large: the list shows many at once.

## Background pictures

In the builder, a section and a box can have a picture behind them. It is taken in the same ways and by the same
options, and written in the CSS as `background-image: url("…")`, covering the section or the box.

## The words

Every sentence here is a label and can be changed or translated: `image.type`, `image.size`, `image.failed`,
`image.refused`, `pictures`, `pictures.open`, `pictures.find`, `pictures.add`, `pictures.more`,
`pictures.loading`, `pictures.none`, `pictures.nothing`, `pictures.failed`, `pictures.close`. See
[Labels](labels.md).
