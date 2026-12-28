# CribbageCounter

Count a cribbage hand or crib, and get a discard suggestion. It runs entirely in the browser.

- **Scan cards:** take a photo and the cards are read on your phone. Fix any misreads by tapping.
- **Practice:** guess the score of a random hand.
- **Offline:** tap **Save for offline use** once while online.
- **Count:** tap 4 cards, then the cut card.
- **Discard:** tap your 5 or 6 cards, and tick "It's my crib" if it is.

The discard suggestion assumes the other crib cards are random and ignores pegging.

Run the tests with `node test.js`.

## Card model

Scanning uses [sroot/lgd-cards-gen3](https://huggingface.co/sroot/lgd-cards-gen3), which is licensed AGPL-3.0. It is downloaded from Hugging Face on the first scan and is not stored in this repository. The photo stays on your device.
