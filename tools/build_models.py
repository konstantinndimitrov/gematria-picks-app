"""Grows the 3D models of the Organic look and saves them as .glb files in models/ (standard glTF, opens in any 3D program).
Needs numpy. Run after changing a shape:  python3 tools/build_models.py
Each vertex holds position (int16), "cavity" 0..1 = how deep it sits in a fold, normal (int8) and "tint" 0..1 = second colour;
js/app/bio3d.js reads exactly this 12-byte layout."""
import json, os, struct
import numpy as np
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'models')
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
bump = lambda d, w: np.exp(-(d / w) ** 2)

def ico(n):
    p = (1 + 5 ** .5) / 2
    V = unit(np.array([[-1,p,0],[1,p,0],[-1,-p,0],[1,-p,0],[0,-1,p],[0,1,p],[0,-1,-p],[0,1,-p],[p,0,-1],[p,0,1],[-p,0,-1],[-p,0,1]], float))
    F = np.array([[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]])
    for _ in range(n):
        E = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1)
        U, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.reshape(3, -1) + len(V)
        V = np.concatenate([V, unit(V[U[:, 0]] + V[U[:, 1]])]); a, b, c = inv
        F = np.concatenate([np.stack(x, 1) for x in ((F[:, 0], a, c), (F[:, 1], b, a), (F[:, 2], c, b), (a, b, c))])
    return V, F

def normals(V, F):
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for i in range(3): np.add.at(N, F[:, i], fn)
    return unit(N)

def save(name, V, F, cav=None, tint=None, N=None):
    n = len(V); N = normals(V, F) if N is None else N; s = np.abs(V).max(); z = np.zeros(n)
    B = np.zeros(n, dtype=[('p', '<i2', 3), ('c', '<i2'), ('n', 'i1', 3), ('t', 'i1')])
    B['p'] = np.round(V / s * 32767); B['c'] = np.round(np.clip(z if cav is None else cav, 0, 1) * 32767)
    B['n'] = np.round(N * 127); B['t'] = np.round(np.clip(z if tint is None else tint, 0, 1) * 127)
    assert n < 65536, (name, n)
    vb, ib = B.tobytes(), F.astype('<u2').tobytes(); ib += b'\0' * (-len(ib) % 4)
    q = (V / s); acc = lambda t, ct, c, off, **k: {'bufferView': 0, 'byteOffset': off, 'componentType': ct, 'normalized': True, 'count': c, 'type': t, **k}
    J = {'asset': {'version': '2.0', 'generator': 'gematria-picks build_models.py'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
         'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': name, 'scale': [float(s)] * 3}],
         'meshes': [{'name': name, 'primitives': [{'attributes': {'POSITION': 0, '_CAVITY': 1, 'NORMAL': 2, '_TINT': 3}, 'indices': 4}]}],
         'accessors': [acc('VEC3', 5122, n, 0, min=[int(x) for x in B['p'].min(0)], max=[int(x) for x in B['p'].max(0)]), acc('SCALAR', 5122, n, 6), acc('VEC3', 5120, n, 8), acc('SCALAR', 5120, n, 11),
                       {'bufferView': 1, 'componentType': 5123, 'count': int(F.size), 'type': 'SCALAR'}],
         'bufferViews': [{'buffer': 0, 'byteOffset': 0, 'byteLength': len(vb), 'byteStride': 12, 'target': 34962}, {'buffer': 0, 'byteOffset': len(vb), 'byteLength': len(ib), 'target': 34963}],
         'buffers': [{'byteLength': len(vb) + len(ib)}]}
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); b = vb + ib
    raw = struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(b)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(b), b'BIN\0') + b
    open(os.path.join(OUT, name + '.glb'), 'wb').write(raw); print(f'{name:12} {n:6} points {len(F):6} faces {len(raw) // 1024} KB')

def ang(V, c): return np.arccos(np.clip(V @ np.asarray(c, float), -1, 1))

# ---- the balls: each sport's own seams, but the panels swell like tissue between them
def basketball():
    V, F = ico(5); d = np.min([np.abs(np.arcsin(np.clip(V[:, 0], -1, 1))), np.abs(np.arcsin(np.clip(V[:, 1], -1, 1))), np.abs(ang(V, [0, 0, 1]) - .86), np.abs(ang(V, [0, 0, -1]) - .86)], 0)
    g = bump(d, .055); return V * (1 - .1 * g + .07 * (1 - bump(d, .3)))[:, None], F, g
def soccer():
    V, F = ico(5); P, IF = ico(0); H = unit(P[IF].sum(1)); C = np.concatenate([P, H])
    a = np.arccos(np.clip(V @ C.T, -1, 1)); a[:, :12] += .072; o = np.argsort(a, 1)[:, :2]; r = np.arange(len(V)); d = (a[r, o[:, 1]] - a[r, o[:, 0]]) / 2
    g = bump(d, .05); return V * (1 - .09 * g + .085 * (1 - bump(d, .2)))[:, None], F, g, (o[:, 0] < 12) * (1 - g)
def baseball():
    V, F = ico(5); t = np.linspace(0, 2 * np.pi, 900, endpoint=False); a, b = .72, .28
    C = unit(np.stack([a * np.cos(t) + b * np.cos(3 * t), a * np.sin(t) - b * np.sin(3 * t), 2 * (a * b) ** .5 * np.sin(2 * t)], 1)); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    dot = V @ C.T; i = dot.argmax(1); d = np.arccos(np.clip(dot.max(1), -1, 1)); st = bump(d - .115, .05) * (.5 + .5 * np.cos(L[i] / L[-1] * 2 * np.pi * 46)) ** 2
    g = bump(d, .05); return V * (1 - .06 * g + .055 * st + .04 * (1 - bump(d, .5)))[:, None], F, g, st
def football():
    V, F = ico(5); x = V[:, 0]; ph = np.arctan2(V[:, 2], V[:, 1]); m = np.abs((ph + np.pi / 4) % (np.pi / 2) - np.pi / 4); d = m * np.sqrt(np.maximum(1 - x * x, 0)); g = bump(d, .05)
    r = .66 * (1 - .1 * g + .06 * (1 - bump(d, .25))); top = np.abs(ph) * np.sqrt(np.maximum(1 - x * x, 0)); lace = bump(top, .13) * (.5 + .5 * np.cos(x * 2 * np.pi / .14)) ** 1.5 * (np.abs(x) < .36)
    r = r + .07 * lace; tip = .06 * x ** 9; return np.stack([x * 1.12 + tip, V[:, 1] * r, V[:, 2] * r], 1), F, g * (1 - lace), lace
def puck():  # a hockey puck grown as a blood cell
    V, F = ico(5); q = np.hypot(V[:, 0], V[:, 2]); ph = np.arctan2(V[:, 2], V[:, 0]); s = np.sqrt(np.maximum(1 - q * q, 0)); y = np.sign(V[:, 1]) * .62 * s * (.3 + 1.9 * q ** 2 - 1.05 * q ** 4)
    k = 1 + .022 * np.cos(ph * 34) * bump(1 - q, .12); return np.stack([V[:, 0] * k, y, V[:, 2] * k], 1), F, 1 - np.clip(q / .75, 0, 1) ** 2

# ---- grown along a line
def grid(P, wrap):
    n, m, _ = P.shape; i, j = np.meshgrid(np.arange(n - 1), np.arange(m if wrap else m - 1), indexing='ij'); k = (j + 1) % m
    a, b, c, d = (x.ravel() for x in (i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j)); return P.reshape(-1, 3), np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])

# ---- implicit shapes -> mesh (surface nets) on a box lo..hi with cells of size h
def nets(f, lo, hi, h):
    lo, hi = np.array(lo, float), np.array(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1; ax = [lo[i] + np.arange(n[i]) * h for i in range(3)]
    S = f(np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)).reshape(n); I = S < 0; m = n - 1
    P = np.zeros((*m, 3)); K = np.zeros(m); cr = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]; at = lambda A, c: A[c[0]:c[0] + m[0], c[1]:c[1] + m[1], c[2]:c[2] + m[2]]
    for a in cr:
        for d in range(3):
            if a[d]: continue
            b = tuple(v + (i == d) for i, v in enumerate(a)); sa, sb = at(S, a), at(S, b); x = at(I, a) != at(I, b); t = np.where(x, sa / np.where(x, sa - sb, 1), 0)
            P += np.stack([np.full_like(t, a[i], dtype=float) + (t if i == d else 0) for i in range(3)], -1) * x[..., None]; K += x
    act = K > 0; idx = np.full(m, -1); idx[act] = np.arange(act.sum()); V = (np.stack(np.nonzero(act), 1) + P[act] / K[act][:, None]) * h + lo; Q = []
    for d in range(3):
        u, v = (d + 1) % 3, (d + 2) % 3; sl = [slice(1, x) for x in m]; sl[d] = slice(0, m[d]); s2 = list(sl); s2[d] = slice(1, m[d] + 1)
        A, B = I[tuple(sl)], I[tuple(s2)]; e = np.stack(np.nonzero(A != B), 1) + [0 if i == d else 1 for i in range(3)]; ins = A[A != B]
        def cell(du, dv): c = e.copy(); c[:, u] -= du; c[:, v] -= dv; return idx[c[:, 0], c[:, 1], c[:, 2]]
        q = np.stack([cell(0, 0), cell(1, 0), cell(1, 1), cell(0, 1)], 1); q[~ins] = q[~ins][:, ::-1]; Q.append(q)
    Q = np.concatenate(Q); return V, np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def occl(f, V, N, reach): return np.clip(1 - np.mean([np.clip(f(V + N * d) / d, 0, 1) for d in reach], 0), 0, 1)  # how closed-in a point is
def join(parts):  # (points, faces, cavity, material) -> one mesh; material: 0 stone, .5 leaves, 1 glass
    V, F, C, T, NN, o = [], [], [], [], [], 0
    for v, f, c, t in parts: V.append(v); F.append(f + o); C.append(np.broadcast_to(c, len(v))); T.append(np.full(len(v), t)); NN.append(normals(v, f)); o += len(v)
    return tuple(map(np.concatenate, (V, F, C, T, NN)))

# ---- buildings: a bone-like stone net round a glass core, planted on top. y runs from 0 (ground) to H
def building(seed, H, rx, rz, sq, rows, cols, bone, waist, twist, roof, h, gap=.05, plants=7):
    G = np.random.default_rng(seed); w0 = G.uniform(0, 6.28, 6)
    def plan(th, y):  # outline radius at an angle and height: rounded plan, waisted, slightly turned, gently uneven
        a = th - twist * y / H; c, s_ = np.abs(np.cos(a)) / rx, np.abs(np.sin(a)) / rz; k = y / H
        return (c ** sq + s_ ** sq) ** (-1 / sq) * (1 + waist * (np.cos(k * 5.4 + w0[0]) * .6 + .5 * (1 - k) ** 6) + .05 * np.sin(2 * a + 4 * k + w0[1]))
    top = lambda th: H * (1 - roof * (.5 + .5 * np.sin(2 * th + w0[2])) - roof * .4 * (.5 + .5 * np.sin(3 * th + w0[3])))
    Rm = (rx + rz) / 2; circ = 2 * np.pi * Rm; S = []
    for r in range(-1, rows + 1):
        for c in range(cols): S.append([((c + (r % 2) * .5 + G.uniform(-.24, .24)) / cols) * circ, (r + .5 + G.uniform(-.24, .24)) / rows * H])
    S = np.array(S); S3 = np.concatenate([S + [k * circ, 0] for k in (-1, 0, 1)]); sy = (circ / cols) / (H / rows)
    def f(X):
        out = np.empty(len(X))
        for i in range(0, len(X), 200000):
            x = X[i:i + 200000]; r = np.hypot(x[:, 0], x[:, 2]); th = np.arctan2(x[:, 2], x[:, 0]); y = x[:, 1]; t = top(th); yy = np.clip(y, 0, H); dr = r - plan(th, yy)
            q = np.sqrt((((th + np.pi) * Rm)[:, None] - S3[:, 0]) ** 2 + ((y[:, None] - S3[:, 1]) * sy) ** 2); q = np.partition(q, 2, 1)[:, :3]; q.sort(1)
            e = (q[:, 1] - q[:, 0]) / 2; e3 = (q[:, 2] - q[:, 0]) / 2; th_ = bone * (1 + .75 * np.exp(-(e3 / (bone * 1.7)) ** 2)) * (1.22 - .35 * yy / H)  # thicker where three bones meet, and lower down
            net = np.sqrt((dr * .8) ** 2 + e ** 2) - th_; rim = np.sqrt((dr * .9) ** 2 + (y - t) ** 2) - bone * 1.15; g = smin(net, rim, bone * .9); foot = np.sqrt((dr * .8) ** 2 + (y * 1.2) ** 2) - bone * 1.2
            out[i:i + 200000] = np.maximum(smin(np.maximum(g, y - t - bone * 1.1), foot, bone), -y)
        return out
    m = bone * 2.6 + .02; X = 1.45 * max(rx, rz) + m; V, F = nets(f, [-X, -h, -X], [X, H + m, X], h); N = normals(V, F); parts = [(V, F, occl(f, V, N, (bone * .6, bone * 1.5, bone * 3)), 0)]
    n, k = 64, 46; ph, u = np.linspace(0, 2 * np.pi, n, endpoint=False), np.linspace(0, 1, k); U, PH = np.meshgrid(u, ph, indexing='ij'); lid = np.clip((U - .9) / .1, 0, 1); tp = top(ph).min() * .55 + top(ph).mean() * .45; Y = np.minimum(U / .9, 1) * (tp * lid + (top(PH) * .5 + tp * .5) * (1 - lid) - bone * 1.6)
    R = (plan(PH, Y) - gap) * (1 - lid); gv, gf = grid(np.stack([R * np.cos(PH), Y, R * np.sin(PH)], -1), True); parts.append((gv, gf[:, ::-1], np.repeat(lid.ravel(), 1), 1))
    B = []
    for i in range(plants):
        a = G.uniform(0, 6.28) if i else .9; hi = i < plants * .7; y = top(np.array([a]))[0] + bone * .7 if hi else G.uniform(.3, .75) * H; r = plan(np.array([a]), np.array([min(y, H)]))[0] * (.82 if hi else 1.04)
        for j in range(5): aa = a + (j - 2) * .16; B.append([r * np.cos(aa), y + G.uniform(-.2, .5) * bone, r * np.sin(aa), bone * G.uniform(1, 1.75) * (1 if hi else .7)])
    B = np.array(B)
    def leaf(X): return (np.sqrt(((X[:, None] - B[None, :, :3]) ** 2 * [1, 1.7, 1]).sum(2)) - B[:, 3]).min(1) + bone * .28 * np.sin(X[:, 0] * 61) * np.sin(X[:, 1] * 57 + 1) * np.sin(X[:, 2] * 63)
    if plants: v, q = nets(leaf, B[:, :3].min(0) - bone * 3, B[:, :3].max(0) + bone * 3, h * 1.15); parts.append((v, q, np.clip(.75 - (v[:, 1] - np.interp(0, [0, 1], [0, 1])) * 0, 0, .35), .5))
    return join(parts)
tower_a = lambda: building(4, 2.5, .43, .39, 2.3, 6, 6, .05, .13, 1.1, .1, .027)
tower_b = lambda: building(19, 2.5, .41, .44, 2.6, 5, 5, .058, .17, -.9, .14, .027)
pavilion = lambda: building(7, 1.35, 1.12, .8, 3.6, 3, 11, .085, .05, 0, .22, .036, gap=.13, plants=9)
def plinth():  # three soft steps
    k = [(0, .16), (1.02, .16), (1.07, .13), (1.08, .11), (1.2, .105), (1.25, .08), (1.26, .06), (1.4, .055), (1.46, .03), (1.47, 0)]; ph = np.linspace(0, 2 * np.pi, 96, endpoint=False); K = np.array(k)
    R, PH = np.meshgrid(K[:, 0], ph, indexing='ij'); Y = np.repeat(K[:, 1:], 96, 1); w = 1 + .05 * np.sin(3 * PH + 1) + .03 * np.sin(5 * PH); V, F = grid(np.stack([R * w * np.cos(PH), Y, R * w * np.sin(PH)], -1), True); return V, F[:, ::-1]

def nautilus():
    T = np.linspace(0, 5.4 * np.pi, 330); u = np.linspace(0, 2 * np.pi, 44, endpoint=False); T_, U = np.meshgrid(T, u, indexing='ij'); s = np.exp(.1755 * (T_ - T[-1])); rib = np.cos(T_ * 11 + .8 * np.cos(U)); w = s * (.43 + .02 * rib)
    c = s * .72; rr = c + w * np.cos(U); y = w * 1.02 * np.sin(U); P = np.stack([rr * np.cos(T_) - .1, rr * np.sin(T_) + .1, y], -1); V, F = grid(P, True); return V, F[:, ::-1], (.5 - .5 * rib).ravel() * .7, (np.cos(U) > .2).ravel() * (.5 + .5 * np.sin(T_ * 5.5 + 2.2 * np.sin(U))).ravel() ** 3
def trophy():
    k = np.array([[0, -1], [.5, -1], [.56, -.93], [.4, -.84], [.15, -.68], [.1, -.45], [.17, -.26], [.42, -.06], [.62, .22], [.68, .5], [.6, .78], [.66, .95], [.62, .97], [.54, .8], [.6, .5], [.52, .22], [.3, 0], [0, -.08]]); t = np.linspace(0, 1, len(k)); q = np.linspace(0, 1, 230)
    for _ in range(1): R, Y = (np.interp(q, t, k[:, i]) for i in (0, 1))
    K = np.ones(9) / 9
    for _ in range(3): R, Y = (np.convolve(np.pad(a, 4, mode='edge'), K, 'valid') for a in (R, Y))
    ph = np.linspace(0, 2 * np.pi, 84, endpoint=False); R_, H = np.meshgrid(R, ph, indexing='ij'); Y_ = np.repeat(Y[:, None], 84, 1); fl = np.cos(7 * (H + Y_ * 1.5)); amp = .13 * np.clip((Y_ + .95) * 3, 0, 1); r = R_ * (1 + amp * fl); y = Y_ + .05 * fl * np.clip((Y_ - .6) * 3, 0, 1)
    V, F = grid(np.stack([r * np.cos(H), y, r * np.sin(H)], -1), True); return V, F[:, ::-1], (.5 - .5 * fl).ravel() * .8

def stone_png(n=224):  # a seamless travertine tile for the walls of the page
    import zlib
    G = np.random.default_rng(3); f = np.fft.fftfreq(n) * n; r = np.hypot(*np.meshgrid(f, f)) + 1e-6; lay = lambda p, lo: (lambda x: (x - x.mean()) / x.std())(np.fft.ifft2(np.fft.fft2(G.normal(size=(n, n))) * r ** -p * (r > lo)).real)
    a = 232 + 6 * lay(1.2, 2) + 4 * lay(.3, 20); pit = lay(1.1, 9); a = np.clip(a - 34 * np.clip(pit - 1.75, 0, 1), 0, 255).astype('u1'); raw = b''.join(b'\0' + a[i].tobytes() for i in range(n))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d)); open(os.path.join(OUT, 'stone.png'), 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', n, n, 8, 0, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 9)) + ch(b'IEND', b''))

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); stone_png()
    for f in (basketball, soccer, baseball, football, puck, nautilus, trophy, plinth): save(f.__name__, *f())
    for n in ('tower_a', 'tower_b', 'pavilion'): save(n, *globals()[n]())
