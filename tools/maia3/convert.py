"""Packs a Maia-3 checkpoint (huggingface.co/UofTCSSLab) for the app's runtime (js/maia3.js).

  python3 tools/maia3/convert.py maia3-5m.pt maia3-5m.bin [--f32]

Needs numpy only (not PyTorch): readpt.py reads the checkpoint and refuses anything but tensors. Large matrices are
stored as 8-bit integers with one scale per row (--f32 keeps them as they are, to compare)."""
import json, struct, sys
import numpy as np
from readpt import read

def main(src, dst, f32=False):
    d = read(src)
    sd = {k.replace('smolgen', 'gab'): v for k, v in d.get('model_state_dict', d).items()}
    blocks = 1 + max(int(k.split('.')[2]) for k in sd if k.startswith('transformer.layers.'))
    heads = {192: 6, 256: 8, 512: 16, 1024: 32}[sd['token_projection.weight'].shape[0]]
    dim = sd['token_projection.weight'].shape[0]
    if 'transformer.layers.0.self_attn.sm1.weight' in sd:
        raise SystemExit('the larger sizes (with a per-square layer) are not supported')
    order = ['token_projection.weight', 'token_projection.bias', 'gab_shared_weight']
    for i in range(blocks):
        p = 'transformer.layers.%d.' % i
        a = p + 'self_attn.'
        if not np.array_equal(sd[a + 'gab_weight'], sd['gab_shared_weight']):
            raise SystemExit('layer %d has its own bias table' % i)
        order += [a + 'mha.in_proj_weight', a + 'mha.out_proj.weight', a + 'sm2.weight', a + 'sm2.bias',
                  a + 'ln1.weight', a + 'ln1.bias', a + 'sm3.weight', a + 'sm3.bias', a + 'ln2.weight', a + 'ln2.bias',
                  p + 'linear1.weight', p + 'linear1.bias', p + 'linear2.weight', p + 'linear2.bias',
                  p + 'norm1.weight', p + 'norm2.weight']
    order += ['transformer.norm.weight', 'transformer.norm.bias', 'last_ln.weight', 'last_ln.bias',
              'fc_value_hid.weight', 'fc_value_hid.bias', 'fc_value.weight', 'fc_value.bias',
              'proj_sq_from.weight', 'proj_sq_to.weight', 'promo_bias_proj.weight',
              'elo_embedding_low.weight', 'elo_embedding_high.weight']
    head = {'d': dim, 'heads': heads, 'blocks': blocks,
            'ff': sd['transformer.layers.0.linear1.weight'].shape[0],
            'gi': sd['transformer.layers.0.self_attn.sm2.weight'].shape[0],
            'gen': sd['gab_shared_weight'].shape[1], 'in': sd['token_projection.weight'].shape[1], 't': []}
    body = bytearray()
    for k in order:
        v = np.asarray(sd[k], dtype=np.float32)
        rows, cols = (v.shape[0], v.shape[1]) if v.ndim == 2 else (1, v.size)
        q = not f32 and v.ndim == 2 and v.size >= 4096
        while len(body) % 4:
            body.append(0)
        head['t'].append([rows, cols, 1 if q else 0, len(body)])
        if q:
            m = v.reshape(rows, cols)
            scale = np.maximum(np.abs(m).max(axis=1), 1e-12) / 127
            body += scale.astype('<f4').tobytes()
            body += np.clip(np.rint(m / scale[:, None]), -127, 127).astype(np.int8).tobytes()
        else:
            body += v.astype('<f4').tobytes()
    js = json.dumps(head, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(dst, 'wb') as f:
        f.write(b'M3W1' + struct.pack('<I', len(js)) + js + bytes(body))

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], '--f32' in sys.argv)
