#!/usr/bin/env python3
"""W23-HR: hierarchy-aware Java public-field matrix WITH declared types.

Same javap walk as extract-java-fields.py (arc Json.readFields sets public
fields reflectively, ContentParser.java L1268-1335), but keeps the javap
declared type so static-check.ts can validate JSON value types against the
real Java field types (arc JsonValue conversion semantics:
arc/arc-core/src/arc/util/serialization/JsonValue.java L204-284).

Emits java-fields-typed.json:
  { "ItemTurret": { "ammoTypes": "mindustry.type.ObjectMap", ... }, ... }
"""
import json, re, subprocess

JAVAP = '/home/z/mindustry-ref/jdk-21.0.13.1+2/bin/javap'
JAR = '/home/z/mindustry-ref/Mindustry-v160.8.jar'
CLASSES = re.search(r'CLASSES = """(.*?)""".split\(\)', open('extract-java-fields.py').read(), re.S).group(1).split()

raw_cache: dict[str, str] = {}   # fqcn -> javap text
fields_cache: dict[str, dict] = {}  # fqcn -> {field: javatype} (with inherited)

def javap_text(cls: str) -> str:
    if cls not in raw_cache:
        try:
            raw_cache[cls] = subprocess.run([JAVAP, '-cp', JAR, cls], capture_output=True, text=True, timeout=60).stdout
        except Exception:
            raw_cache[cls] = ''
    return raw_cache[cls]

def superclass_of(cls: str):
    for line in javap_text(cls).splitlines():
        if 'class' in line:
            m = re.search(r'extends\s+([\w.$]+)', line)
            if m:
                return m.group(1)
    return None

def javap_fields(cls: str) -> dict:
    if cls in fields_cache:
        return fields_cache[cls]
    out = {}
    for line in javap_text(cls).splitlines():
        # instance (non-static) public fields: `  public <type> <name>;`
        m = re.match(r'\s+public\s+(?!static)(?!class)(?!final\s+static)(.+?)\s+(\w+)\s*;', line)
        if m and '(' not in line:
            out[m.group(2)] = m.group(1)
    fields_cache[cls] = out
    sup = superclass_of(cls)
    if sup and (sup.startswith('mindustry.') or sup.startswith('arc.')) and sup != 'java.lang.Object':
        for k, v in javap_fields(sup).items():
            out.setdefault(k, v)
        fields_cache[cls] = out  # after merge
    return out

result = {}
for cls in CLASSES:
    simple = cls.split('.')[-1]
    f = javap_fields(cls)
    if f:
        result[simple] = f

# every superclass discovered along the walk is also emitted
for cls in fields_cache:
    simple = cls.split('.')[-1]
    if fields_cache[cls] and simple not in result:
        result[simple] = fields_cache[cls]

with open('java-fields-typed.json', 'w') as f:
    json.dump(result, f, indent=1, sort_keys=True)
print('classes:', len(result))
print('Block fields:', len(result.get('Block', {})))
print('ItemTurret fields:', len(result.get('ItemTurret', {})))
