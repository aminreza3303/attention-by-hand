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

## Reproduce locally

Open `docs/index.html` offline, or use Python 3.10+ to print the weights and outputs. No packages or model downloads are needed.

```sh
python3 attention.py
python3 attention.py --open
python3 attention.py --temperature 0.5
python3 -m unittest discover -s tests
node --test tests/model.test.js
```

The Python function accepts equal-length sequences of query, key and value vectors. It scales by the square root of the key width and subtracts each row’s maximum before exponentiation. The browser recomputes the numbers on every change. Run `python3 attention.py --export` after editing the example vectors to regenerate the reference data for the Node.js 20+ tests.

The tests check all 56 temperature settings for normalization and zero weight on future words. At temperature 1 they also compare every browser weight and output against Python in both modes.

These vectors were chosen by hand to isolate the calculation. The weights illustrate information flow within one head. They cannot explain what a trained model understands about parcels.

[Graph by Hand](https://aminreza3303.github.io/graph-by-hand/) · [Grad by Hand](https://aminreza3303.github.io/grad-by-hand/) · [Test runs](https://github.com/aminreza3303/attention-by-hand/actions/workflows/ci.yml) · [MIT license](LICENSE)
