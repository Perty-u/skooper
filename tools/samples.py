"""Makes the sampled voices: docs/samples/*.bin, docs/samples.json and docs/samples/CREDITS.txt, from free recordings on GitHub.

  python3 tools/samples.py <folder for the recordings> [names of files to make again]

Needs git, ffmpeg and numpy. It downloads only the recordings listed here. Each .bin is a 4-byte length, a JSON list of its
recordings and then the recordings as MP3s, so a voice is one download. What the list says of each:
k root note (or the drum's note)  l layer, from soft to loud  o, s place and size  g level  a, e loop start and end, in samples at 44100 Hz
"""
import fcntl, json, os, re, subprocess, sys, struct, hashlib
from multiprocessing import Pool
import numpy as np

SR, SRC, OUT = 44100, os.path.abspath(sys.argv[1]), os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'docs')
GH = 'https://github.com/'
REPOS = {  # folder: (repository, who, license)
    'SalamanderGrandPiano': ('sfzinstruments/SalamanderGrandPiano', 'Salamander Grand Piano by Alexander Holm', 'CC BY 3.0'),
    'jlearman.jRhodes3d': ('sfzinstruments/jlearman.jRhodes3d', 'jRhodes3d by Jeff Learman', 'CC BY 4.0'),
    'GregSullivan.E-Pianos': ('sfzinstruments/GregSullivan.E-Pianos', 'E-Pianos by Greg Sullivan', 'CC BY 3.0'),
    'VCSL': ('sgossner/VCSL', 'Versilian Community Sample Library', 'CC0'),
    'VSCO-2-CE': ('sgossner/VSCO-2-CE', 'VSCO 2 Community Edition by Versilian Studios', 'CC0'),
    'karoryfer.growlybass': ('sfzinstruments/karoryfer.growlybass', 'Growlybass by Karoryfer Samples', 'CC0'),
    'karoryfer.emilyguitar': ('sfzinstruments/karoryfer.emilyguitar', 'Emilyguitar by Karoryfer Samples', 'CC0'),
    'karoryfer.shinyguitar': ('sfzinstruments/karoryfer.shinyguitar', 'Shinyguitar by Karoryfer Samples', 'CC0'),
    'karoryfer.big-rusty-drums': ('sfzinstruments/karoryfer.big-rusty-drums', 'Big Rusty Drums by Karoryfer Samples', 'CC0'),
    'karoryfer-bigcat.cello': ('sfzinstruments/karoryfer-bigcat.cello', 'Karoryfer x bigcat cello, played by Kamila Borowiak', 'CC0'),
    'MTG.SoloSax': ('sfzinstruments/MTG.SoloSax', 'MTG Solo Saxophones by the Music Technology Group and kinwie', 'CC BY 4.0'),
    'ganjo': ('sfzinstruments/ganjo', 'Ganjo by itsclipping', 'CC0'),
    'tonejs-instruments': ('nbrosowsky/tonejs-instruments', 'Tone.js Instruments by Nicholas Brosowsky, guitar from the University of Iowa', 'CC BY 3.0'),
    'virtuosity_drums': ('sfzinstruments/virtuosity_drums', 'Virtuosity Drums by Versilian Studios', 'CC0'),
}
NOTES = {'c': 0, 'db': 1, 'c#': 1, 'd': 2, 'eb': 3, 'd#': 3, 'e': 4, 'f': 5, 'gb': 6, 'f#': 6, 'g': 7, 'ab': 8, 'g#': 8, 'a': 9, 'bb': 10, 'a#': 10, 'b': 11}
N = r'(?P<n>[A-Ga-g][#b]?)(?P<o>-?\d)'
CON, AER, IDI = 'Chordophones/', 'Aerophones/', 'Idiophones/Struck Idiophones/'
# name, group, file, [(repository, pattern with the note as N, layer)], then: lo, hi the notes used, step the least distance between two
# roots, sec how long a low note is kept, rel the release (0 to 127, as in the engine), loop, near True: already in tune, kbps
VOICES = [
    ('CONCERT GRAND', 'Keys', 'grand', [('SalamanderGrandPiano', rf'Samples/{N}v6\.flac', 0), ('SalamanderGrandPiano', rf'Samples/{N}v12\.flac', 1)], dict(sec=9, rel=62, near=True, oct=12, kbps=80)),
    ('OLD UPRIGHT', 'Keys', 'upright', [('VCSL', rf'{CON}Zithers/Upright Piano, Knight/Sustains/Player_vl1_rr1_{N}\.wav', 0), ('VCSL', rf'{CON}Zithers/Upright Piano, Knight/Sustains/Player_vl2_rr1_{N}\.wav', 1)], dict(sec=7, rel=62, near=True, step=4, kbps=80)),
    ('RHODES MK I', 'Keys', 'rhodes', [('jlearman.jRhodes3d', rf'jRhodes3d-st/A_\d+__{N}_2-ST\.flac', 0), ('jlearman.jRhodes3d', rf'jRhodes3d-st/A_\d+__{N}_4-ST\.flac', 1)], dict(sec=8, rel=60, oct=12, kbps=80)),
    ('WURLITZER', 'Keys', 'wurlitzer', [('GregSullivan.E-Pianos', rf'Wurlitzer EP200/Samples/{N}mp\.flac', 0), ('GregSullivan.E-Pianos', rf'Wurlitzer EP200/Samples/{N}f\.flac', 1)], dict(sec=7, rel=60, oct=12)),
    ('PIPE ORGAN', 'Keys', 'organ', [('VCSL', rf'{AER}Edge-blown Aerophones/Pipe Organ/Loud/Rode_Man3Open_{N}\.wav', 0)], dict(loop=True, rel=72, kbps=80)),
    ('JAZZ BASS', 'Bass and guitar', 'bass', [('karoryfer.growlybass', rf'sustain/{N}_p_rr1\.wav', 0), ('karoryfer.growlybass', rf'sustain/{N}_f_rr[12]\.wav', 1)], dict(sec=5, rel=52, step=3, bass=True)),
    ('DOUBLE BASS', 'Bass and guitar', 'doublebass', [('VSCO-2-CE', rf'Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_{N}_v1_rr[12]\.wav', 0)], dict(sec=3.5, rel=58, bass=True)),
    ('CLEAN GUITAR', 'Bass and guitar', 'guitar', [('karoryfer.emilyguitar', rf'notes/{N}_mp_rr1\.wav', 0), ('karoryfer.emilyguitar', rf'notes/{N}_f_rr[12]\.wav', 1)], dict(sec=6, rel=56, step=3)),
    ('ARCHTOP GTR', 'Bass and guitar', 'archtop', [('karoryfer.shinyguitar', rf'Samples/acoustic/{N}_vl2_rr1_1\.wav', 0), ('karoryfer.shinyguitar', rf'Samples/acoustic/{N}_vl4_rr[12]_1\.wav', 1)], dict(sec=5, rel=56, step=3)),
    ('STRING SECT', 'Strings', 'strings', [('VSCO-2-CE', rf'Strings/Cello Section/susvib/susvib_{N}_v3_1\.wav', 0), ('VSCO-2-CE', rf'Strings/Violin Section/susVib/VlnEns_susVib_{N}_v2\.wav', 0)], dict(loop=True, rel=80, kbps=96, split=('Cello', 57))),
    ('PIZZICATO', 'Strings', 'pizzicato', [('VSCO-2-CE', rf'Strings/Cello Section/pizzT/pizzT_{N}_v2_RR[12]\.wav', 0), ('VSCO-2-CE', rf'Strings/Violin Section/Pizz/VlnEns_Pizz_{N}_v2_rr[12]\.wav', 0)], dict(sec=1.6, rel=72, split=('Cello', 57))),
    ('CONCERT HARP', 'Strings', 'harp', [('VCSL', rf'{CON}Composite Chordophones/Concert Harp/KSHarp_{N}_m?f\d\.wav', 0)], dict(sec=5, rel=84, one=True)),
    ('TRUMPET', 'Winds', 'trumpet', [('VSCO-2-CE', rf'Brass/Trumpet/susvib/Sum_SHTrumpet_susvib_{N}_v2_rr1\.wav', 0)], dict(loop=True, rel=56)),
    ('FRENCH HORN', 'Winds', 'horn', [('VSCO-2-CE', rf'Brass/F Horn/sus/MOHorn_sus_{N}_v2_1\.wav', 0), ('VSCO-2-CE', r'Brass/F Horn/sus/MOHorn_sus_(?P<n>[DF])(?P<o>4)_v1_1\.wav', 0)], dict(loop=True, rel=64)),
    ('TENOR SAX', 'Winds', 'sax', [('VCSL', rf'{AER}Reed Aerophones/Tenor Saxophone/Vibrato/BrettTenor_Vib_Main_{N}_var\d\.wav', 0)], dict(loop=True, rel=56)),
    ('SOLO FLUTE', 'Winds', 'flute', [('VSCO-2-CE', rf'Woodwinds/Flute/susvib/LDFlute_susvib_{N}_v1_1\.wav', 0)], dict(loop=True, rel=58)),
    ('SOLO CLARINET', 'Winds', 'clarinet', [('VSCO-2-CE', rf'Woodwinds/Clarinet/susLong/DCClar_susLong_{N}_v2_rr1_sum\.wav', 0)], dict(loop=True, rel=58)),
    ('BLUES HARP', 'Winds', 'harmonica', [('VCSL', rf'{AER}Free Aerophones/Harmonica-Hohner-Super64/Sustains/Vib/Hohner-Super64_Vib_{N}\.wav', 0)], dict(loop=True, rel=52)),
    ('VIBRAPHONE', 'Mallets', 'vibraphone', [('VCSL', rf'{IDI}Vibraphone/Soft Mallets/Vibes_soft_{N}_v2_rr\d_Main\.wav', 0)], dict(sec=7, rel=76)),
    ('GRAND MARIMBA', 'Mallets', 'marimba', [('VCSL', rf'{IDI}Marimba/Marimba_hit_Outrigger_{N}_med_01\.wav', 0)], dict(sec=2.5, rel=92)),
    ('THUMB PIANO', 'Mallets', 'kalimba', [('VCSL', rf'Idiophones/Plucked Idiophones/Kalimba, Kenya/Mbira6_Normal_MainSpirit_{N}_k\d+_vl3_rr2\.wav', 0)], dict(sec=3, rel=92, one=True, tine=True)),
    ('GLOCKENSPIEL', 'Mallets', 'glockenspiel', [('VCSL', rf'{IDI}Glockenspiel/glock_medium_{N}_0\d\.wav', 0)], dict(sec=4, rel=92)),
    # new ones go at the end, whatever their group: saved loops know a voice by its place here. The app sorts them by group
    ('SOLO VIOLIN', 'Strings', 'violin', [('VSCO-2-CE', rf'Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_{N}_f\.wav', 0)], dict(loop=True, rel=64)),
    ('VIOLA SECT', 'Strings', 'violas', [('VSCO-2-CE', rf'Strings/Viola Section/susvib/ViolaEns_susvib_{N}_v2_1\.wav', 0)], dict(loop=True, rel=78, kbps=96)),
    ('SOLO CELLO', 'Strings', 'cello', [('karoryfer-bigcat.cello', rf'Samples/sus/{N}_mf_d\.wav', 0)], dict(loop=True, rel=66)),
    ('CELLO SECT', 'Strings', 'cellos', [('VSCO-2-CE', rf'Strings/Cello Section/susvib/susvib_{N}_v3_1\.wav', 0)], dict(loop=True, rel=78, kbps=96)),
    ('BOWED BASS', 'Strings', 'bowedbass', [('VSCO-2-CE', rf'Strings/Solo Contrabass/SusVib/BKCtbss_SusVib_{N}_v3_rr1\.wav', 0)], dict(loop=True, rel=66, bass=True)),
    ('SHORT STRINGS', 'Strings', 'spiccato', [('VSCO-2-CE', rf'Strings/Cello Section/spic/spic_{N}_v2_RR[12]\.wav', 0), ('VSCO-2-CE', rf'Strings/Violin Section/Spic/VlnEns_Spic_{N}_v2_rr[12]\.wav', 0)], dict(sec=1.4, rel=72, split=('Cello', 57))),
    ('ALTO SAX', 'Winds', 'altosax', [('MTG.SoloSax', r'MTG Solo Saxophones/Samples/alt_f_(?P<i>\d\d)\.flac', 0)], dict(loop=True, rel=56, first=48, step=3)),
    ('SOPRANO SAX', 'Winds', 'sopranosax', [('MTG.SoloSax', r'MTG Solo Saxophones/Samples/sop_f_(?P<i>\d\d)\.flac', 0)], dict(loop=True, rel=56, first=55, step=3)),
    ('BARITONE SAX', 'Winds', 'barisax', [('MTG.SoloSax', r'MTG Solo Saxophones/Samples/bar_f_(?P<i>\d\d)\.flac', 0)], dict(loop=True, rel=56, first=35, step=3)),
    ('TROMBONE', 'Winds', 'trombone', [('VSCO-2-CE', rf'Brass/Tenor Trombone/sus/tenortbn_sus_{N}_v2_1\.wav', 0)], dict(loop=True, rel=58)),
    ('TUBA', 'Winds', 'tuba', [('VSCO-2-CE', rf'Brass/Tuba/sus/Tuba3_sus_{N}_v2_rr1_Mid\.wav', 0), ('VSCO-2-CE', r'Brass/Tuba/sus/Tuba3_sus_(?P<n>[DF])(?P<o>[03])_v1_rr1_Mid\.wav', 0)], dict(loop=True, rel=58)),
    ('MUTED TRUMPET', 'Winds', 'mutedtrumpet', [('VSCO-2-CE', rf'Brass/Trumpet/harmonM-sus/Sum_SHTrumpet_harmonM-sus_{N}_v3_rr1\.wav', 0)], dict(loop=True, rel=54)),
    ('OBOE', 'Winds', 'oboe', [('VSCO-2-CE', rf'Woodwinds/Oboe/Vib/Oboe_Vib_{N}_v3_Main\.wav', 0)], dict(loop=True, rel=58)),
    ('BASSOON', 'Winds', 'bassoon', [('VSCO-2-CE', rf'Woodwinds/Bassoon/vib/PSBassoon_{N}_v2_1\.wav', 0)], dict(loop=True, rel=58)),
    ('PICCOLO', 'Winds', 'piccolo', [('VSCO-2-CE', rf'Woodwinds/Piccolo/Sus/piccolo_{N}_sustain1\.wav', 0)], dict(loop=True, rel=58)),
    ('RECORDER', 'Winds', 'recorder', [('VCSL', rf'{AER}Edge-blown Aerophones/Baroque Tenor Recorder/SusVib/TenRecorder_SusVib_{N}_rr1_Main\.wav', 0)], dict(loop=True, rel=58, step=3)),
    ('FRENCH HARPSI', 'Keys', 'harpsichord', [('VCSL', rf'{CON}Zithers/Harpsichord, French/Sus.*/Harpsi2_Normal_{N}_rr1_Main\.wav', 0)], dict(sec=6, rel=70, step=3, kbps=80)),
    ('ELECTRIC GRAND', 'Keys', 'cp80', [('GregSullivan.E-Pianos', rf'CP80/Samples/\d+-{N}-MP\.flac', 0), ('GregSullivan.E-Pianos', rf'CP80/Samples/\d+-{N}-F\.flac', 1)], dict(sec=7, rel=60, oct=12)),
    ('FM PIANO', 'Keys', 'fmpiano', [('VCSL', rf'Electrophones/TX81Z/FM Piano/FMPiano_{N}_vl1\.wav', 0), ('VCSL', rf'Electrophones/TX81Z/FM Piano/FMPiano_{N}_vl3\.wav', 1)], dict(sec=6, rel=62, step=4)),
    ('CLASSICAL GTR', 'Bass and guitar', 'classical', [('tonejs-instruments', r'samples/guitar-acoustic/(?P<n>[A-G]s?)(?P<o>\d)\.wav', 0)], dict(sec=5, rel=58, step=3)),
    ('BANJO', 'Bass and guitar', 'banjo', [('ganjo', rf'Common/Banjo_Common - {N}\.wav', 0)], dict(sec=3.5, rel=60)),
    ('XYLOPHONE', 'Mallets', 'xylophone', [('VCSL', rf'{IDI}Xylophone/Medium.*/Xylo_Medium_{N}_ff_01_far\.wav', 0)], dict(sec=2, rel=92)),
    ('TUBULAR BELLS', 'Mallets', 'tubularbells', [('VCSL', rf'{IDI}Tubular Bells 1/chimes_{N}_f+_rr\d\.wav', 0)], dict(sec=8, rel=88, near=True, by=12)),
]
# drum kits: the 16 drums of Skooper's keys, each a list of (pattern, layer), and the microphones mixed for the kit
V, P, B = r'Samples/{mic}/', 'Samples/perc/mid/', 'Samples/'
BR = lambda d, f, soft, loud: [(rf'{B}{d}/{{mic}}/{f}_vl{soft}_rr[12]\.flac', 0), (rf'{B}{d}/{{mic}}/{f}_vl{loud}_rr[123]\.flac', 1)]
OWNMIC = {'snare_14': [('top', 1), ('btm', .4), ('oh', .8)], 'kick_24': [('kick', 1), ('oh', .5)]}  # the rock kit's kick and snare have microphones of their own
VD = lambda d, f, soft, loud: [(rf'{V}{d}/{{mic}}_{f}_vl{soft}_rr[12]\.flac', 0), (rf'{V}{d}/{{mic}}_{f}_vl{loud}_rr[123]\.flac', 1)]
VN = lambda d, f, soft, loud: [(rf'{V}{d}/{{mic}}_{f}_vl{soft}\.flac', 0), (rf'{V}{d}/{{mic}}_{f}_vl({loud}|{loud + 1}|{loud - 1})\.flac', 1)]
VP = lambda f, soft, loud: [(rf'{P}{f}_{soft}_rr[12]_Mid\.wav', 0), (rf'{P}{f}_{loud}_rr[123]_Mid\.wav', 1)]
MM, IS = 'Membranophones/Struck Membranophones/', IDI
CLAP = ('VCSL', [(rf'{IS}Claps/Clap_rr[123]\.wav', 0)])
SHAKE = ('virtuosity_drums', [(rf'{P}shaker/LShaker_Shake1D_rr[123]_Mid\.wav', 0)])
CONGA, BELL = ('virtuosity_drums', VP('conga/Conga_22_HitN', '1_50', '101_127')), ('virtuosity_drums', VP('cowbell/Cowbell1_Normal', 'v1', 'v3'))
VDR, BRD = 'virtuosity_drums', 'karoryfer.big-rusty-drums'
KITS = [
    ('JAZZ KIT', 'jazzkit', [('mid', 1), ('kickmic', .35), ('oh', .6)], {
        36: (VDR, VD('kick', 'kick_snoff', 2, 4)), 35: (VDR, VD('kick', 'kick_snon', 2, 3)), 38: (VDR, VN('snare', 'snare_center', 14, 30)), 39: CLAP,
        42: (VDR, VD('hh', 'hh_closed', 2, 4)), 46: (VDR, VD('hh', 'hh_open', 2, 4)), 44: (VDR, VD('hh', 'hh_34', 1, 3)), 37: (VDR, VN('snare', 'snare_crossstick', 6, 14)),
        40: (VDR, VN('snare', 'snare_rimshot', 3, 8)), 43: (VDR, VN('ltom', 'ltom_center', 7, 14)), 48: (VDR, VN('htom', 'htom_center', 7, 14)), 49: (VDR, VD('crash', 'crash_crash', 1, 3)),
        51: (VDR, VD('ride', 'ride_ride', 2, 3)), 70: SHAKE, 63: CONGA, 56: BELL}),
    ('ROCK KIT', 'rockkit', [('cl', 1), ('oh', .8)], {
        36: (BRD, BR('kick_24/kick', 'k', 5, 11)), 35: (BRD, BR('kick_24/kick', 'k', 3, 8)), 38: (BRD, BR('snare_14/center', 'sn_center', 4, 8)), 39: CLAP,
        42: (BRD, BR('hihat_14/tc', 'ht_tc', 3, 7)), 46: (BRD, BR('hihat_14/open', 'ht_open', 2, 5)), 44: (BRD, BR('hihat_14/chik', 'ht_chik', 2, 4)), 37: (BRD, BR('snare_14/sidestick', 'sn_ss', 2, 4)),
        40: (BRD, BR('snare_14/rimshot', 'sn_rims', 3, 5)), 43: (BRD, BR('tom_18/center', 't18', 3, 7)), 48: (BRD, BR('tom_14/center', 't14', 2, 5)), 49: (BRD, BR('crash_17/cr', 'cr', 2, 5)),
        51: (BRD, [(rf'{B}ride_22/rd/{{mic}}/rd_vl4_rr[12]\.flac', 0), (rf'{B}ride_22/rd/{{mic}}/rd_vl8_rr[123]\.flac', 1)]), 70: SHAKE, 63: CONGA, 56: BELL}),
    ('HAND DRUMS', 'handdrums', [('', 1)], {
        36: ('VCSL', [(rf'{IS}Cajon/Cajon_hit1_mp_rr[12]\.wav', 0), (rf'{IS}Cajon/Cajon_hit1_fff_rr[12]\.wav', 1)]), 35: (VDR, VP('tumba/Tumba_24_HitN', '1_40', '101_127')),
        38: ('VCSL', [(rf'{IS}Cajon/Cajon_hit3_p_rr[12]\.wav', 0), (rf'{IS}Cajon/Cajon_hit3_f_rr[12]\.wav', 1)]), 39: CLAP, 42: SHAKE, 46: (VDR, [(rf'{P}tambourine/Tamb1_Shake_rr[1234]_Mid\.wav', 0)]),
        44: (VDR, VP('cabasa/Cabasa1_Rub', 'v1', 'v2')), 37: (VDR, VP('claves/Claves1_Hit', 'v1', 'v3')), 40: ('VCSL', [(rf'{IS}Cajon/Cajon_hit2_mp_rr[12]\.wav', 0), (rf'{IS}Cajon/Cajon_hit2_f_rr[12]\.wav', 1)]),
        43: (VDR, VP('bongol/BongoL_Hit1', 'v1', 'v3')), 48: (VDR, VP('bongoh/BongoH_Hit1', 'v1', 'v3')), 49: (VDR, [(rf'{P}belltree/BellTree_Stroke_rr[12]_Mid\.wav', 0)]),
        51: (VDR, VP('triangle/Triangle1_Hit', 'v1', 'v2')), 70: (VDR, [(rf'{P}guiro/Guiro_Med_rr[123]_Mid\.wav', 0)]), 63: CONGA, 56: (VDR, VP('agogo/Agogo_High', 'v1', 'v3'))}),
]
# how loud each drum is (its peak) and how long it is kept, in seconds
DRUMS = {36: (.62, 1), 35: (.6, 1), 38: (.6, .9), 39: (.5, .6), 42: (.38, .5), 46: (.45, 1.8), 44: (.32, .5), 37: (.45, .5), 40: (.55, .9), 43: (.52, 1.6), 48: (.55, 1.4), 49: (.55, 3.5), 51: (.42, 3), 70: (.34, .4), 63: (.48, .8), 56: (.46, .7)}


def git(r, *a, **k): return subprocess.run(['git', '-C', os.path.join(SRC, r), *a], check=True, **k)
TREE = {}
def lock(): f = open(os.path.join(SRC, '.lock'), 'w'); fcntl.flock(f, fcntl.LOCK_EX); return f  # one download at a time, until it is closed
def tree(r):
    if r not in TREE:
      with lock():
        if not os.path.isdir(os.path.join(SRC, r)): subprocess.run(['git', 'clone', '-q', '--depth', '1', '--filter=blob:none', '--no-checkout', GH + REPOS[r][0], os.path.join(SRC, r)], check=True)
        TREE[r] = git(r, 'ls-tree', '-r', '-z', '--name-only', 'HEAD', stdout=subprocess.PIPE).stdout.decode().split('\0')
    return TREE[r]
def find(r, pat): return [(m, f) for f in sorted(tree(r)) if (m := re.fullmatch(pat, f))]
def fetch(want):
  with lock():
    for r, fs in want.items():
        fs = sorted(f for f in set(fs) if not os.path.exists(os.path.join(SRC, r, f)))
        if fs: git(r, '--literal-pathspecs', 'checkout', 'HEAD', '--pathspec-from-file=-', '--pathspec-file-nul', input='\0'.join(fs).encode())
def read(r, f):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(SRC, r, f), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], stdout=subprocess.PIPE, check=True).stdout
    return np.frombuffer(b, '<f4').reshape(-1, 2).astype(np.float64)
def trim(x, sharp=.02):  # to just before the sound starts
    a = np.abs(x).max(1); i = max(0, int(np.argmax(a > sharp * a.max())) - 40); return x[i:]
def fade(x, n, start=24):
    x = x.copy(); n = min(n, len(x)); x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n))[:, None] ** 2; x[:start] *= np.linspace(0, 1, start)[:, None]; return x
def tame(x, most):  # takes the edge off a pluck that is far louder than its note, so that the note itself can be louder. most: peak over level
    a = np.abs(x).max(1); w = 90; n = len(a) // w + 1; b = np.pad(a, (0, n * w - len(a))).reshape(n, w).max(1); b = np.maximum(b, np.maximum(np.r_[b[1:], 0], np.r_[0, b[:-1]]))
    g = np.minimum(1, (most * rms(x[:SR // 2]) / (b + 1e-9)) ** .85); g = np.interp(np.arange(len(a)), np.arange(n) * w + w / 2, g); k = np.hanning(w * 2); return x * np.convolve(g, k / k.sum(), 'same')[:, None]
def rms(x): return float(np.sqrt((x ** 2).mean() + 1e-20))

def pitch(x, guess):  # the note it really is, near guess or an octave or two from it
    m = x.mean(1); i = int(.15 * SR); m = m[i:i + int(.7 * SR)]; m = m * np.hanning(len(m)); n = 1 << 18
    s = np.abs(np.fft.rfft(m, n)); s /= s.max(); hz = SR / n; best = (-1, guess)
    for o in (-12, 0, 12, 24):
        for c in np.arange(-.6, .61, .02):
            f = 440 * 2 ** ((guess + o + c - 69) / 12)
            if f < 25 or f > 5000: continue
            h = [s[int(round(f * k / hz))] if f * k < 12000 else 0 for k in range(1, 9)]; between = [s[int(round(f * (k + .5) / hz))] if f * (k + .5) < 12000 else 0 for k in range(0, 8)]
            sc = sum(np.sqrt(h)) - 1.1 * sum(np.sqrt(between)) + .9 * np.sqrt(h[0])
            if sc > best[0]: best = (sc, guess + o + c)
    return best[1]

def tine(x, guess):  # a thumb piano: its own note is the strongest one, and the other tines ring along
    m = x.mean(1)[int(.1 * SR):int(.8 * SR)]; n = 1 << 19; s = np.abs(np.fft.rfft(m * np.hanning(len(m)), n)); s[:int(100 * n / SR)] = 0
    return 69 + 12 * np.log2(s.argmax() * SR / n / 440)

def loop(x):  # a seamless loop: finds two places that sound alike, evens out the level between them and blends the end into the start
    m = x.mean(1); W = 8192; top = min(len(x) - int(.35 * SR) - W, int(4.6 * SR)); lo = int(.55 * SR); best = (-9, 0, 0); gap = int(1.3 * SR)
    if top - gap < lo + W: gap = max(int(.25 * SR), (top - lo) // 2)
    c = np.concatenate([[0], np.cumsum(m ** 2)])
    for E in np.linspace(max(lo + gap, top - int(1.2 * SR)), top, 14).astype(int):
        w = m[E - W:E]; seg = m[lo - W // 2:E - gap]
        if len(seg) <= W: continue
        n = 1 << int(np.ceil(np.log2(len(seg) + W))); r = np.fft.irfft(np.fft.rfft(seg, n) * np.conj(np.fft.rfft(w, n)), n)[:len(seg) - W]; i0 = lo - W // 2
        en = np.sqrt((c[i0 + W:i0 + W + len(r)] - c[i0:i0 + len(r)]) * (w ** 2).sum()) + 1e-9; q = r / en; k = int(np.argmax(q))
        if q[k] > best[0]: best = (float(q[k]), i0 + k + W, int(E))
    r, S, E = best; y = x.copy(); a, b = rms(x[S - W:S]), rms(x[E - W:E])
    y[S:E + W] *= np.concatenate([(a / b) ** np.linspace(0, 1, E - S), np.full(W, a / b)])[:len(y[S:E + W]), None]
    F = min(W if r > .8 else int(.22 * SR), S - 200, (E - S) // 2); t = np.linspace(0, 1, F); u, v = np.cos(t * np.pi / 2) ** 2, np.sin(t * np.pi / 2) ** 2; rr = max(0, r); g = 1 / np.sqrt(u * u + v * v + 2 * u * v * rr)
    y[E - F:E] = y[E - F:E] * (u * g)[:, None] + y[S - F:S] * (v * g)[:, None]
    return np.concatenate([y[:E], y[S:S + 4410]]), S, E, r

def pack(name, notes, kbps, mono):
    head, body = [], b''
    for n in notes:
        x = n.pop('x'); pk = np.abs(x).max(); n['g'] = round(n['g'] * pk / .85, 4)
        mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', *(['-ac', '1'] if mono else []), '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-map_metadata', '-1', '-id3v2_version', '0', '-f', 'mp3', '-'], input=(x / pk * .85).astype('<f4').tobytes(), stdout=subprocess.PIPE, check=True).stdout
        head.append({**n, 'n': len(x), 'o': len(body), 's': len(mp3)}); body += mp3
    h = json.dumps(head, separators=(',', ':')).encode(); data = struct.pack('<I', len(h)) + h + body
    os.makedirs(f'{OUT}/samples', exist_ok=True); open(f'{OUT}/samples/{name}.bin', 'wb').write(data)
    return len(data), hashlib.sha1(data).hexdigest()[:8], sum(n['n'] for n in head) / SR

def voice(name, group, file, srcs, o):
    got = []
    for r, pat, l in srcs:
        for m, f in find(r, pat): 
            g = m.groupdict(); i = g.get('i')  # named by note, or numbered from the lowest one up
            got.append([r, f, l, o['first'] + int(i), i] if i else [r, f, l, NOTES[g['n'].lower().replace('s', '#')] + 12 * int(g['o']) + o.get('oct', 12), g['n'] + g['o']])
    if not got: raise SystemExit(f'{name}: nothing found')
    fetch({r: [g[1] for g in got if g[0] == r] for r in {g[0] for g in got}})
    notes, off = [], {}
    for r, f, l, k, nm in got:
        x = trim(read(r, f)); p = (tine if o.get('tine') else pitch)(x, k); off.setdefault(r + f.split('/')[-2], []).append(round((p - k) / 12)); notes.append(dict(k=k, l=l, x=x, p=p, src=r + f.split('/')[-2], nm=nm, f=f))
    for n in notes:  # the octave most of its set agrees on
        v = off[n['src']]; o12 = o.get('by', 12 * max(set(v), key=v.count)); d = n['p'] - n['k'] - o12; n['k'] += o12
        if abs(d) > .6: d = 0; print('   ?', name, n['nm'], 'left out' if o.get('tine') else 'pitch unclear')
        if not o.get('near') and abs(d) > .04: n['k'] = round(n['k'] + d, 2)
    if o.get('tine'): notes = [n for n in notes if abs(n['p'] - n['k']) < .6]  # a tine the others drown out
    if 'split' in o: w, at = o['split']; notes = [n for n in notes if (w in n['f']) == (n['k'] < at)]
    if 'one' in o: notes = list({round(n['k']): n for n in notes}.values())
    if 'step' in o:  # roots no closer than this
        for l in {n['l'] for n in notes}:
            last = -99
            for k in sorted({round(n['k']) for n in notes if n['l'] == l}):
                if k - last < o['step']: notes = [n for n in notes if n['l'] != l or round(n['k']) != k]
                else: last = k
    notes.sort(key=lambda n: (n['l'], n['k'], n['f'])); fits = []
    if o.get('loop'):  # too short to hold
        for n in [n for n in notes if len(n['x']) < 1.7 * SR]: print('   ?', name, n['nm'], 'left out, only', round(len(n['x']) / SR, 2), 's')
        notes = [n for n in notes if len(n['x']) >= 1.7 * SR]
    for n in notes:
        x = n['x']
        if o.get('loop'): n['x'], n['a'], n['e'], r = loop(fade(x, 400, 200)); fits.append(round(r, 2))
        else: sec = o['sec'] * min(1, 2 ** (-(n['k'] - 48) / 30)); n['x'] = fade(x[:int(sec * SR)], int(sec * SR * .35))
        if not o.get('loop'): n['x'] = tame(n['x'], 4)
        # even out most of the differences in level between notes, so that velocity does the rest
        n['lev'] = rms(n['x'][:int(.5 * SR)])
    mid = float(np.median([n['lev'] for n in notes]))
    for n in notes:
        lv = n.pop('lev'); want = .17 * (lv / mid) ** .15; pk = np.abs(n['x']).max(); n['g'] = min(want / lv, .62 / pk)
        for k in ('p', 'src', 'nm', 'f'): n.pop(k)
    ks = sorted({round(n['k']) for n in notes}); print(f'{name:14}', len(notes), 'recordings', ks[0], 'to', ks[-1], 'widest gap', max(b - a for a, b in zip(ks, ks[1:])), 'loops' if fits else '', fits or '')
    size, h, sec = pack(file, notes, o.get('kbps', 64 if not o.get('loop') else 80), False)
    return {'n': name, 'g': group, 'f': file, 'h': h, 'b': size, 's': round(sec), 'r': o['rel'], **({'low': 1} if o.get('bass') else {})}

def swap(f, a, b):  # the same hit from another microphone: its folder, and in some sets the start of the file's name
    i = f.rindex(f'/{a}/'); return f[:i] + f'/{b}/' + f[i + len(a) + 2:].replace(f'{a}_', f'{b}_')

def kit(name, file, mics, lanes):
    want, plan = {}, []
    for k, (r, pats) in lanes.items():
        for pat, l in pats:
            ms = next((v for d, v in OWNMIC.items() if d in pat), mics) if '{mic}' in pat else [('', 1)]; first = find(r, pat.replace('{mic}', ms[0][0]))
            if not first: raise SystemExit(f'{name}: no {pat}')
            for _, f in first:
                fs = [(swap(f, ms[0][0], m), g) for m, g in ms] if ms[0][0] else [(f, 1)]
                fs = [(a, g) for a, g in fs if a in TREE[r]]; want.setdefault(r, []).extend(a for a, _ in fs); plan.append((k, l, r, fs))
    fetch(want); notes = []
    for k, l, r, fs in plan:
        xs = [read(r, f) * g for f, g in fs]; n = max(map(len, xs)); x = sum(np.pad(a, ((0, n - len(a)), (0, 0))) for a in xs)
        pk, sec = DRUMS[k]; x = trim(x, .06); x = fade(x[:int(sec * SR)], int(min(sec, len(x) / SR) * SR * .4), 8); notes.append(dict(k=k, l=l, x=x, g=pk / np.abs(x).max()))
    notes.sort(key=lambda n: (n['k'], n['l'])); print(f'{name:14}', len(notes), 'recordings')
    size, h, sec = pack(file, notes, 96, False)
    return {'n': name, 'g': 'Drums', 'f': file, 'h': h, 'b': size, 's': round(sec)}

only, J = set(sys.argv[2:]), f'{OUT}/samples.json'
old = {v['f']: v for k in ('voices', 'kits') for v in json.load(open(J))[k]} if os.path.exists(J) else {}
def job(j):
    make, v, f = j; return make(*v) if not only or f in only or f not in old else old[f]
with Pool(min(4, os.cpu_count())) as p: done = p.map(job, [(voice, v, v[2]) for v in VOICES] + [(kit, k, k[1]) for k in KITS], 1)
data = {'voices': done[:len(VOICES)], 'kits': done[len(VOICES):]}
open(J, 'w').write(json.dumps(data, indent=0).replace('\n"', '"').replace('\n}', '}') + '\n')
used = {r for v in VOICES for r, *_ in v[3]} | {r for k in KITS for r, _ in k[3].values()}
open(f'{OUT}/samples/CREDITS.txt', 'w').write('The recordings behind Skooper’s sampled voices. They were cut, leveled, in places looped, and made into MP3s (tools/samples.py).\n\n' + ''.join(f'{REPOS[r][1]}\n  {REPOS[r][2]}  {GH}{REPOS[r][0]}\n  {", ".join([v[0] for v in VOICES if any(s[0] == r for s in v[3])] + [k[0] for k in KITS if any(x[0] == r for x in k[3].values())])}\n\n' for r in REPOS if r in used)
    + 'CC BY 3.0: https://creativecommons.org/licenses/by/3.0/\nCC BY 4.0: https://creativecommons.org/licenses/by/4.0/\nCC0: https://creativecommons.org/publicdomain/zero/1.0/\n')
print('all', round(sum(v['b'] for k in data.values() for v in k) / 1e6, 1), 'MB')
