"""Read a PyTorch state dict without torch: only tensor-rebuild globals are allowed."""
import sys, io, zipfile, pickle, collections
import numpy as np
DT={'FloatStorage':np.float32,'HalfStorage':np.float16,'LongStorage':np.int64,'BFloat16Storage':None,'DoubleStorage':np.float64,'IntStorage':np.int32,'BoolStorage':np.bool_}
class Storage:
    def __init__(s,n): s.name=n
def rebuild(storage,offset,size,stride,*a):
    arr=storage
    n=int(np.prod(size)) if size else 1
    # contiguous or not: build a strided view and copy
    return np.lib.stride_tricks.as_strided(arr[offset:],shape=size,strides=[st*arr.itemsize for st in stride]).copy()
def read(path):
    z=zipfile.ZipFile(path); root=z.namelist()[0].split('/')[0]
    class U(pickle.Unpickler):
        def find_class(s,mod,name):
            if (mod,name)==('collections','OrderedDict'): return collections.OrderedDict
            if (mod,name)==('torch._utils','_rebuild_tensor_v2'): return rebuild
            if mod=='torch' and name in DT: return Storage(name)
            raise pickle.UnpicklingError('refused %s.%s'%(mod,name))
        def persistent_load(s,pid):
            tag,st,key,loc,n=pid
            assert tag=='storage'
            return np.frombuffer(z.read('%s/data/%s'%(root,key)),dtype=DT[st.name])
    return U(io.BytesIO(z.read(root+'/data.pkl'))).load()
if __name__=='__main__':
    d=read(sys.argv[1])
    print(type(d), list(d.keys())[:5] if hasattr(d,'keys') else '')
    sd=d.get('model_state_dict',d)
    tot=0
    for k,v in sd.items():
        tot+=v.size; print(k,v.shape,v.dtype)
    print('params',tot)
