import json,re,sys,importlib.util
sys.path.insert(0,'/home/claude/i18n')
D={}
for mod in ['ui','ui2','ui3','content']:
    try:
        m=importlib.import_module(mod)
        for k in dir(m):
            v=getattr(m,k)
            if isinstance(v,dict) and k.isupper(): D.update(v)
    except ModuleNotFoundError: pass
# normalise : nombres -> '#', espaces simples
N={}
for k,v in D.items():
    k2=re.sub(r'\s+',' ',k.strip())
    N[k2]=v
h=open('/home/claude/toolbox.html',encoding='utf8').read()
eng=open('/home/claude/i18n/engine.js',encoding='utf8').read()
block='<script id="i18n">\nconst I18N_EN='+json.dumps(N,ensure_ascii=False,separators=(',',':'))+';\n'+eng+'</script>\n'
h=re.sub(r'<script id="i18n">[\s\S]*?</script>\n','',h)
h=h.replace('<script src="config.js"></script>',block+'<script src="config.js"></script>',1)
open('/home/claude/toolbox.html','w',encoding='utf8').write(h)
print('entries',len(N))
