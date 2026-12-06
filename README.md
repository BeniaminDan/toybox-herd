<div align="center">

<img src="public/favicon.svg" width="72" height="72" alt="">

# Herd

Be the sheepdog and get the flock into the pen.

[![Play it now](https://img.shields.io/badge/Play_it_now-herd.beniamindan.com-c69c6d?style=for-the-badge&labelColor=2c4f3c)](https://herd.beniamindan.com)
[![More toys](https://img.shields.io/badge/More_toys-Playground-f4efe6?style=for-the-badge&labelColor=2c4f3c)](https://beniamindan.com/playground)

<a href="https://herd.beniamindan.com"><img src=".github/demo.webp" width="800" alt="A sheepdog driving the last sheep into a wooden pen, then the gate shuts and three stars appear"></a>

</div>

## How to play

- **Move your mouse**, or drag a finger, to be the sheepdog. Creep up slowly to nudge the flock along; rush in and they scatter.
- **Tap** to bark.
- **Hold still** to whistle him down, and the flock settles.
- **12, 24 or 48 sheep**: pick how big the flock is.
- **Let them out** opens the pen and starts again; **Diary** shows your badges, best times and today's field.

Some fields have two pens: white sheep in one, black in the other. Night falls as you play, the wind gusts now and then, and there's a rabbit to chase.

On a keyboard: <kbd>1</kbd>–<kbd>3</kbd> pick how many sheep.

## How it works

Each sheep only looks at what's near it: the sheep beside it, the dog, the fences. It keeps a little space, stays with the others and runs from the dog, harder the faster he comes. Left alone, the flock slowly spreads out to graze.

## Run it on your computer

You need [Node.js](https://nodejs.org). No build step. The only dependency is the shared toolbar, [toybox-kit](https://github.com/BeniaminDan/toybox-kit).

```sh
npm install # once, copies the toolbar into public/vendor/
npm start   # serves public/ at http://localhost:3000
npm test
```

## Sounds

The barks are recordings by Brandon Morris, shared on [OpenGameArt](https://opengameart.org/content/dog-barking-mono) under CC0. Every other sound is made in the browser as you play.

## License

[MIT](LICENSE). Feel free to fork it.
