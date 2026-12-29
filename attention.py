"""One self-attention head with hand-picked vectors. No training or tokenizer."""

import argparse
import json
import math
from pathlib import Path

TOKENS = "The parcel reached the locker".split()
Q = [[-1, 0], [1, 1], [3, 0], [-1, 1], [0, 2]]
K = [[-1, 1], [1, 1], [0, -1], [-1, -1], [2, 0]]
V = [[-1, 0], [1, 0], [0, -1], [-1, 0], [0, 1]]


def _finite(x):
    return type(x) in (float, int) and math.isfinite(x)


def _width(matrix, name):
    if not isinstance(matrix, (tuple, list)) or not matrix:
        raise ValueError(f"{name} must be a nonempty matrix")
    width = None
    for row in matrix:
        if not isinstance(row, (tuple, list)) or not row:
            raise ValueError(f"{name} needs nonempty rows")
        if width is None:
            width = len(row)
        if len(row) != width or not all(_finite(x) for x in row):
            raise ValueError(f"{name} needs equal-width rows of finite numbers")
    return width


def attention(q, k, v, *, causal=True, temperature=1.0):
    """Return one probability row and one weighted value vector per query."""
    if not _finite(temperature) or temperature <= 0:
        raise ValueError("temperature must be finite and positive")
    if not isinstance(causal, bool):
        raise ValueError("causal must be a boolean")
    d = _width(q, "q")
    if _width(k, "k") != d:
        raise ValueError("queries and keys must have the same width")
    _width(v, "v")
    if not len(q) == len(k) == len(v):
        raise ValueError("self-attention needs the same row count for q, k and v")

    weights, outputs = [], []
    for i, query in enumerate(q):
        # Exclude future keys before taking the maximum or normalizing.
        stop = i + 1 if causal else len(k)
        scores = [sum(a * b for a, b in zip(query, key)) / math.sqrt(d)
                  for key in k[:stop]]
        if not all(map(math.isfinite, scores)):
            raise ValueError("attention scores overflowed")
        peak = max(scores)
        mass = [math.exp((s - peak) / temperature) for s in scores]
        total = sum(mass)
        row = [x / total for x in mass] + [0.0] * (len(k) - stop)
        weights.append(row)
        outputs.append([sum(w * value for w, value in zip(row, column))
                        for column in zip(*v)])
    return {"weights": weights, "outputs": outputs}


def example():
    return {
        "tokens": TOKENS, "q": Q, "k": K, "v": V,
        "masked": attention(Q, K, V),
        "open": attention(Q, K, V, causal=False),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--open", action="store_true", help="allow future keys")
    parser.add_argument("--temperature", type=float, default=1.0)
    parser.add_argument("--export", action="store_true",
                        help="write both reference runs at temperature 1 to docs/example.js")
    args = parser.parse_args()
    if args.export:
        if args.open or args.temperature != 1:
            parser.error("--export always writes both modes at temperature 1")
        path = Path(__file__).parent / "docs" / "example.js"
        path.parent.mkdir(exist_ok=True)
        path.write_text("window.EXAMPLE = " + json.dumps(example(), allow_nan=False)
                        + ";\n", encoding="utf-8")
        print("Wrote docs/example.js")
        return
    try:
        result = attention(Q, K, V, causal=not args.open, temperature=args.temperature)
    except ValueError as exc:
        parser.error(str(exc))
    print(f"{'Open' if args.open else 'Causal'} attention, temperature {args.temperature:g}")
    print(f"{'Query':>8}" + "".join(f"{token:>9}" for token in TOKENS) + "     Output")
    for token, row, output in zip(TOKENS, result["weights"], result["outputs"]):
        print(f"{token:>8}" + "".join(f"{p:>9.2%}" for p in row)
              + f"     [{output[0]:.4f}, {output[1]:.4f}]")


if __name__ == "__main__":
    main()
