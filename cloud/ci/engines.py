"""Engine table shared by the cloud CI scripts."""
HF = ['graph', 'map-route', 'minimalistic-graphics', 'dan-koe', 'breakdown', 'kurzgesagt', 'low-poly', 'minecraft']
ALIASES = {'zach-3d-films': 'zach-d-films'}
ENGINES = {
    'zach-d-films': {'kind': 'three', 'dir': 'skills/zach-d-films/engine'},
    'stick-figure': {'kind': 'canvas', 'dir': 'skills/stick-figure/engine/template'},
}
for _n in HF:
    ENGINES[_n] = {'kind': 'hf', 'dir': f'skills/{_n}'}


def canonical(name):
    name = ALIASES.get(name, name)
    if name not in ENGINES:
        raise SystemExit(f"::error::unknown engine '{name}'. Known: {', '.join(sorted(ENGINES))}")
    return name
