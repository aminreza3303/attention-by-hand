# Attention by Hand

Can the word “reached” see the end of the sentence? Toggle the causal mask on a single attention head and trace the result all the way to its output vector.

[Run the experiment](https://aminreza3303.github.io/attention-by-hand/) · [Python implementation](attention.py) · [Browser implementation](docs/model.js)

[![Without a mask, reached gives almost 88% of its attention to locker](preview.png)](https://aminreza3303.github.io/attention-by-hand/)

## A leak you can measure

The five tokens are **The parcel reached the locker**. Keep the query on “reached” and temperature at 1.

| Visible keys | Weight on “parcel” | Weight on “locker” | Output |
| --- | ---: | ---: | --- |
| First three | 88.16% | 0% | [0.8690, −0.1057] |
| All five | 10.54% | 87.90% | [0.1023, 0.8663] |

The query [3, 0] has a dot product of 3 with the key for “parcel” and 6 with the key for “locker”. During next-token training the later words are already in the input. A causal mask excludes those keys **before** softmax, so changing a later token cannot alter this row. You can [test that property](tests/test_attention.py) directly.

Choose “locker” and toggle the mask again. The last row stays the same because there are no later words. Lower the temperature to sharpen the distribution, or expand **Trace the arithmetic** to inspect how the weighted values add up.

Use **Copy link** to share the selected word, mask, temperature and trace. [Try “reached” at 0.5 with future keys visible](https://aminreza3303.github.io/attention-by-hand/#q=3&mask=0&t=0.5&trace=1).

## Decode one token at a time

[Start at the first word](https://aminreza3303.github.io/attention-by-hand/#q=1&mask=1&t=1&trace=0) and press **Next token** four times. Each step appends one key and one value to the cache. Because later words cannot change earlier causal rows, only the new query needs to attend to the growing prefix.

| Prefix ends at | New pairs with cache | Total with cache | Total recomputing each prefix |
| --- | ---: | ---: | ---: |
| The | 1 | 1 | 1 |
| parcel | 2 | 3 | 4 |
| reached | 3 | 6 | 10 |
| the | 4 | 10 | 20 |
| locker | 5 | 15 | 35 |

The last prefix has 15 visible pairs. Recomputing every causal row at every step visits 1 + 3 + 6 + 10 + 15 pairs. [Incremental decoding](docs/cache.js) visits 1 + 2 + 3 + 4 + 5. Both give the same output at each step.

What does that reuse cost? Each token adds two key components and two value components. Packed at 16 bits per number (FP16), that’s 8 bytes per token. At “locker” the cache would hold **40 bytes** for this head. The demo estimates storage separately and keeps the arithmetic at full JavaScript precision.

The counts model a single head with precomputed vectors and exclude masked pairs. The page builds both views for comparison. Kernel timings, memory traffic and projection costs are outside this example.

[Turn the mask off at “reached”](https://aminreza3303.github.io/attention-by-hand/#q=3&mask=0&t=1&trace=0). The full row now uses future keys. The cache replay still has only three words, so its output stays the same.

## Reproduce locally

Open `docs/index.html` offline, or use Python 3.10+ to print the weights and outputs. No packages or model downloads are needed.

```sh
python3 attention.py
python3 attention.py --open
python3 attention.py --temperature 0.5
python3 -m unittest discover -s tests
node --test tests/*.test.js
```

The Python function accepts equal-length sequences of query, key and value vectors. It scales by the square root of the key width and subtracts each row’s maximum before exponentiation. The browser recomputes the numbers on every change. Run `python3 attention.py --export` after editing the example vectors to regenerate the reference data for the Node.js 20+ tests.

The tests compare each cached output with full causal attention at all 280 token and temperature combinations. They also check all 56 temperature settings for normalization and zero weight on future words. At temperature 1 they also compare every browser weight and output against Python in both modes.

These vectors were chosen by hand to isolate the calculation. The weights illustrate information flow within one head. They cannot explain what a trained model understands about parcels.

[Graph by Hand](https://aminreza3303.github.io/graph-by-hand/) · [Grad by Hand](https://aminreza3303.github.io/grad-by-hand/) · [Test runs](https://github.com/aminreza3303/attention-by-hand/actions/workflows/ci.yml) · [MIT license](LICENSE)
