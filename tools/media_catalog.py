from pathlib import Path
import json
import re

def stage_media(root):
    root=Path(root)
    kinds={'.png':'image','.jpg':'image','.jpeg':'image','.webp':'image','.avif':'image','.pdf':'pdf','.mp4':'video','.webm':'video'}
    items=[]
    for folder in ('assets','guides'):
        for p in sorted((root/folder).rglob('*')):
            if not p.is_file() or p.is_symlink() or p.suffix.lower() not in kinds:
                continue
            url='/'+p.relative_to(root).as_posix()
            if not re.fullmatch(r'/(?:assets|guides)/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]+\.(?:png|jpg|jpeg|webp|avif|pdf|mp4|webm)',url):
                continue
            items.append(dict(path=url,kind=kinds[p.suffix.lower()],bytes=p.stat().st_size))
    if len(items)>1000:
        raise ValueError('Media catalog exceeds limit')
    (root/'assets'/'axi-media-catalog.json').write_text(json.dumps(items,separators=(',',':')),encoding='utf-8')
    return len(items)
