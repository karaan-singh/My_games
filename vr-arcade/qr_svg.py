"""Minimal dependency-free ISO-18004 QR Code SVG generator (Byte mode, ECC Level L, Versions 1..6)."""

# Version capacities (ECC L, total codewords, ec codewords, alignment centers)
_VERSIONS = {
    1: (19, 7, []),
    2: (34, 10, [6, 18]),
    3: (55, 15, [6, 22]),
    4: (80, 20, [6, 26]),
    5: (108, 26, [6, 30]),
    6: (136, 36, [6, 34]),  # 2 blocks of (68, 18) -> use v1..5 single-block for URLs up to 106 chars!
}

_EXP = [0] * 512
_LOG = [0] * 256
_x = 1
for _i in range(255):
    _EXP[_i] = _x
    _LOG[_x] = _i
    _x <<= 1
    if _x & 0x100:
        _x ^= 0x11D
for _i in range(255, 512):
    _EXP[_i] = _EXP[_i - 255]


def _gf_mul(a: int, b: int) -> int:
    return 0 if (a == 0 or b == 0) else _EXP[_LOG[a] + _LOG[b]]


def _rs_encode(data: list[int], nsym: int) -> list[int]:
    gen = [1]
    for i in range(nsym):
        nxt = [0] * (len(gen) + 1)
        for j, g in enumerate(gen):
            nxt[j] ^= g
            nxt[j + 1] ^= _gf_mul(g, _EXP[i])
        gen = nxt
    res = list(data) + [0] * nsym
    for i in range(len(data)):
        coef = res[i]
        if coef != 0:
            for j in range(1, len(gen)):
                res[i + j] ^= _gf_mul(gen[j], coef)
    return res[len(data):]


def _bch_format(fmt_val: int) -> int:
    d = fmt_val << 10
    for i in range(4, -1, -1):
        if d & (1 << (i + 10)):
            d ^= 0x537 << i
    return ((fmt_val << 10) | d) ^ 0x5412


def make_qr_svg(text: str, border: int = 2) -> str:
    raw = text.encode("utf-8")
    ver = 1
    for v in range(1, 6):
        if len(raw) + 2 <= _VERSIONS[v][0]:
            ver = v
            break
    data_cw, ec_cw, align = _VERSIONS[ver]

    bits: list[int] = []
    def put(val: int, n: int):
        for i in range(n - 1, -1, -1):
            bits.append((val >> i) & 1)

    put(0b0100, 4)          # Byte mode
    put(len(raw), 8)
    for b in raw:
        put(b, 8)
    put(0, min(4, data_cw * 8 - len(bits)))
    while len(bits) % 8:
        bits.append(0)
    pads = [0xEC, 0x11]
    idx = 0
    while len(bits) < data_cw * 8:
        put(pads[idx % 2], 8)
        idx += 1

    cw = [int("".join(map(str, bits[i:i + 8])), 2) for i in range(0, len(bits), 8)]
    full = cw + _rs_encode(cw, ec_cw)

    size = ver * 4 + 17
    mat = [[False] * size for _ in range(size)]
    used = [[False] * size for _ in range(size)]

    def set_fn(r: int, c: int, dark: bool):
        if 0 <= r < size and 0 <= c < size:
            mat[r][c] = dark
            used[r][c] = True

    def finder(r0: int, c0: int):
        for dr in range(-1, 8):
            for dc in range(-1, 8):
                dark = (
                    0 <= dr <= 6 and 0 <= dc <= 6 and
                    (dr in (0, 6) or dc in (0, 6) or (2 <= dr <= 4 and 2 <= dc <= 4))
                )
                set_fn(r0 + dr, c0 + dc, dark)

    finder(0, 0)
    finder(0, size - 7)
    finder(size - 7, 0)

    for i in range(8, size - 8):
        set_fn(6, i, i % 2 == 0)
        set_fn(i, 6, i % 2 == 0)

    for r in align:
        for c in align:
            if used[r][c]:
                continue
            for dr in range(-2, 3):
                for dc in range(-2, 3):
                    set_fn(r + dr, c + dc, max(abs(dr), abs(dc)) != 1)

    # Reserve format info + dark module
    for i in range(9):
        if i != 6:
            set_fn(8, i, False)
            set_fn(i, 8, False)
    for i in range(8):
        set_fn(8, size - 1 - i, False)
        set_fn(size - 1 - i, 8, False)
    set_fn(size - 8, 8, True)

    # Place data bits (mask 0: (r + c) % 2 == 0)
    stream = []
    for byte in full:
        for i in range(7, -1, -1):
            stream.append((byte >> i) & 1)

    bit_idx = 0
    col = size - 1
    upward = True
    while col > 0:
        if col == 6:
            col -= 1
        rows = range(size - 1, -1, -1) if upward else range(size)
        for r in rows:
            for dc in (0, -1):
                c = col + dc
                if not used[r][c]:
                    b = stream[bit_idx] if bit_idx < len(stream) else 0
                    bit_idx += 1
                    if (r + c) % 2 == 0:
                        b ^= 1
                    mat[r][c] = bool(b)
        upward = not upward
        col -= 2

    # Format bits for ECC Level L (01) + Mask 0 (000) -> 0b01000 = 8
    fmt = _bch_format(0b01000)
    for i in range(6):
        mat[8][i] = bool((fmt >> (14 - i)) & 1)
    mat[8][7] = bool((fmt >> 8) & 1)
    mat[8][8] = bool((fmt >> 7) & 1)
    mat[7][8] = bool((fmt >> 6) & 1)
    for i in range(9, 15):
        mat[14 - i][8] = bool((fmt >> (14 - i)) & 1)
    for i in range(8):
        mat[size - 1 - i][8] = bool((fmt >> (14 - i)) & 1)
    for i in range(8, 15):
        mat[8][size - 15 + i] = bool((fmt >> (14 - i)) & 1)

    dim = size + border * 2
    rects = []
    for r in range(size):
        for c in range(size):
            if mat[r][c]:
                rects.append(f"M{c + border},{r + border}h1v1h-1z")
    path_d = "".join(rects)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {dim} {dim}" shape-rendering="crispEdges">'
        f'<rect width="{dim}" height="{dim}" fill="#ffffff" rx="1.5"/>'
        f'<path d="{path_d}" fill="#060b16"/></svg>'
    )
