// The loops that use sampled voices, rewritten as 16 bars in four phrases: the tune, the tune with a new answer, a middle part
// on other chords, and the tune with an ending. Each starts from the 4 bars that came with Skoop (loops.json):
// where a bar has the same chord as one of those, it keeps those notes. Where the chord is new, the same rhythm moves to it.
//
// ch: the chords, a bar each ("F,G7": half a bar each). The first four say what the original bars play.
// v: voices for bass, chords, lead and drums ('' keeps the original sound; "A+B" stacks two). fx: as in genre.js, for new voices.
// lead: the bars, each "start:notes/length" in 16ths, or =n for bar n of the original. Or 'chords': it follows them like the chord track.
// oct: moves the original notes of [bass, chords, lead] by octaves. hold: the longest [bass, chord] note, in 16ths (0: as it was). ring: an arpeggio whose notes
// run over each other. arp: the first track plays an arpeggio too, not a bass. power: adds the octave to each guitar chord.
// drum: fill style, plus ride (a ride cymbal in the middle part) and crash.
exports.redo = {
  'Deep house': { ch: 'Am9 Am9 Dm9 Dm9 Am9 Am9 Dm9 Dm9 Fmaj9 Fmaj9 Em7 Em7 Am9 Am9 Dm9 Em7', v: ['', 'RHODES MK I', '', ''], fx: ['', 'f-10 c15 r14 y12', '', ''], hold: [0, 1.6], drum: 'club',
    lead: '=1||=3||=1||=3||0:A4.C5.E5/32||0:G4.B4.D5/32||=1||0:F4.C5.D5/16|0:G4.B4.D5/16' },
  'Piano house': { ch: 'F C Dm7 Bb F C Dm7 Gm7 Bb C Am Dm F C Dm7 Bb,C', v: ['', 'CONCERT GRAND', '', ''], fx: ['', 'f10 r14', '', ''], hold: [0, 1.8], drum: 'club crash',
    lead: `|=2||=4||=2||8:D5/2 10:F5/2 12:G5/3|0:D5/3 3:F5/3 6:Bb5/4 12:A5/2 14:G5/2|0:E5/3 3:G5/3 6:C6/6|0:A5/3 3:G5/3 6:E5/4 12:C5/2 14:E5/2|0:F5/8 12:A5/2 14:C6/2
      ||=2|8:F5/2 10:A5/2 12:C6/3|0:D6/4 4:C6/2 6:Bb5/2 8:G5/3 11:E5/3 14:G5/2` },
  Disco: { ch: 'Dm7 G7 Cmaj7 Am7 Dm7 G7 Cmaj7 Am7 Fmaj7 G7 Em7 Am7 Dm7 G7 Cmaj7 Am7,A7', v: ['JAZZ BASS', 'CLEAN GUITAR', 'STRING SECT', ''], fx: ['d8', 'f14 c20 r8', 'r16', ''], hold: [1.6, .8], drum: 'club crash',
    lead: `=1|=2|=3|=4|0:A5/12 12:G5/2 14:F5/2|0:D5/8 8:B5/6 14:A5/2|0:G5/12 12:E5/2 14:G5/2|0:A5/6 6:C6/2 8:E6/8
      |0:C6/6 6:A5/2 8:F5/6 14:E5/2|0:D5/6 6:F5/2 8:B5/8|0:B5/6 6:G5/2 8:E5/6 14:D5/2|0:C5/4 4:E5/4 8:A5/8|=1|=2|=3|0:A4/2 2:B4/2 4:C5/2 6:D5/2 8:E5/2 10:G5/2 12:A5/4` },
  'Hush pop': { ch: 'Dmaj7 Bm7 Gmaj7 A6 Dmaj7 Bm7 Gmaj7 A6 Gmaj7 A6 F#m7 Bm7 Dmaj7 Bm7 Gmaj7 A6', v: ['', 'OLD UPRIGHT', '', ''], fx: ['', 'f-34 r18', '', ''], hold: [0, 0], drum: 'soft',
    lead: '=1|=2|=3|=4|=1|=2|=3|=4|0:G4.D5/16|0:A4.Db5/16|0:Gb4.A4/16|0:Gb4.D5/16|=1|=2|=3|0:E4.A4/8 8:G4.Db5/8' },
  'Quirk pop': { ch: 'C E7 F Fm C E7 Am F Am Em F G C E7 F Fm,G', v: ['DOUBLE BASS', 'GRAND MARIMBA', 'SOLO CLARINET', ''], fx: ['', 'r8', 'r12 y8', ''], oct: [0, 0, -1], hold: [1.8, 1], drum: 'soft',
    lead: `=1|=2|=3|=4|=1|=2|0:E5/2 2:C5/2 4:A4/4 8:C5/2 10:B4/2 12:A4/4|0:A4/4 4:G4/4 8:F4/2 10:G4/2 12:A4/4
      |0:C5/3 3:B4/3 6:A4/6 12:E4/2 14:A4/2|0:B4/3 3:A4/3 6:G4/6 12:E4/2 14:G4/2|0:A4/3 3:G4/3 6:F4/6 12:C4/2 14:F4/2|0:G4/2 2:A4/2 4:B4/2 6:D5/2 8:G5/6|=1|=2|=3|0:Ab4/3 3:G4/3 6:F4/2 8:D4/4 12:G4/2 14:B4/2` },
  Bedroom: { ch: 'Fmaj7 Em7 Dm7 Cmaj7 Fmaj7 Em7 Dm7 A7 Am7 G Fmaj7 Em7 Fmaj7 Em7 Dm7 Cmaj7', v: ['JAZZ BASS', 'CLEAN GUITAR', 'SOLO FLUTE', ''], fx: ['f-24', 'f-14 c26 r16', 'c12 y14 r18', ''], hold: [4, 7], strum: .3, drum: 'soft',
    lead: `=1|=2|=3|=4|=1|=2|4:F5/2 6:A5/2 8:G5/2 10:F5/2 12:E5/4|0:G5/6 8:E5/2 10:Db5/6
      |0:E5/4 4:C5/4 8:E5/2 10:G5/6|0:D5/4 4:B4/4 8:D5/8|0:C5/4 4:A4/4 8:C5/2 10:E5/6|0:D5/4 4:B4/4 8:G4/8|=1|=2|=3|0:E5/4 4:D5/4 8:C5/8` },
  Rock: { ch: 'E5 G5 A5 C5,D5 E5 G5 A5 C5,D5 C5 D5 G5 B5 E5 G5 A5 C5,D5', v: ['JAZZ BASS', 'CLEAN GUITAR', '', 'ROCK KIT'], fx: ['d30', 'd62 f-8 r8', '', 'r8'], oct: [0, -1, 0], hold: [1.7, 1.9], power: 1, drum: 'rock crash ride',
    lead: '=1|=2|=3|=4|=1|=2|=3|=4|0:G4.C5.E5/12 12:D5/4|0:Gb4.A4.D5/12 12:E5/4|0:G4.B4.D5/12 12:B4/4|0:Gb4.B4.Eb5/16|=1|=2|=3|=4' },
  'Indie rock': { ch: 'Em7 Cmaj7 Am7 Bsus4,B7 Em7 Cmaj7 Am7 Bsus4,B7 Gmaj7 D Cmaj7 Am7 Em7 Cmaj7 Am7 Bsus4,B7', v: ['JAZZ BASS', 'CLEAN GUITAR', '', 'ROCK KIT'], fx: ['d20', 'd14 c16 r14', '', 'r8'], hold: [3.4, 3], ring: 1, drum: 'rock crash',
    lead: `=1|=2|=3|=4|0:B5/4 8:G5/4 12:Gb5/4|0:E5/12|0:E5/8 8:G5/4 12:A5/4|0:B5/16|0:D5/4 4:G5/4 8:B5/8|0:A5/4 4:Gb5/4 8:D5/8|0:E5/4 4:G5/4 8:B5/8|0:C6/4 4:B5/4 8:A5/8|=1|=2|=3|0:Gb5/8 8:Eb5/8` },
  '60s pop': { ch: 'G Em C D7 G Em C D7 C Cm G D7 G Em C D7', v: ['JAZZ BASS', 'OLD UPRIGHT', '', 'ROCK KIT'], fx: ['f-26 d8', 'd10 r12', '', 'f-10 r14'], hold: [3, 1.6], drum: 'rock crash',
    lead: `=1|=2|=3|=4|=1|=2|0:C6/2 2:D6/2 4:C6/2 6:B5/2 8:A5/4 12:G5/4|0:Gb5/2 2:A5/2 4:D6/12
      |0:E5/2 2:G5/2 4:C6/4 8:B5/2 10:A5/2 12:G5/4|0:Eb5/2 2:G5/2 4:C6/4 8:Bb5/2 10:A5/2 12:G5/4|0:D5/2 2:G5/2 4:B5/4 8:A5/2 10:G5/2 12:D5/4|0:Gb5/4 4:A5/4 8:C6/4 12:A5/4
      |=1|=2|0:C6/2 2:B5/2 4:A5/4 8:G5/4 12:E5/4|0:Gb5/2 2:G5/2 4:A5/2 6:C6/2 8:B5/2 10:A5/2 12:D6/4` },
  '60s ballad': { ch: 'C C/B C/Bb A7 C C/B C/Bb A7 Dm7 G7 Em7 A7 Dm7 G7 C F,G7', v: ['DOUBLE BASS', 'CONCERT GRAND', 'TENOR SAX', 'JAZZ KIT'], fx: ['', 'r14', 'r20', 'r18'], hold: [8, 2.2], drum: 'jazz',
    lead: `4:G4/4 8:E5/6 14:D5/2|0:D5/2 2:C5/6 10:G4/6|0:E5/6 6:D5/2 8:C5/8|0:Db5/4 4:E5/4 8:A4/8|4:G4/2 6:C5/2 8:G5/6 14:E5/2|0:D5/2 2:C5/10|0:E5/4 4:C5/4 8:Bb4/8|0:A4/4 4:Db5/4 8:G4/8
      |0:F5/6 6:E5/2 8:D5/8|0:B4/4 4:D5/4 8:F5/8|0:E5/6 6:D5/2 8:B4/8|0:Db5/4 4:E5/4 8:G5/8|0:F5/8 8:D5/8|0:D5/4 4:B4/4 8:G4/8|0:C5/12|4:A4/4 8:B4/4 12:D5/4` },
  Garage: { ch: 'A5 C5 D5 A5,G5 A5 C5 D5 A5,G5 F5 C5 G5 D5 A5 C5 D5 A5,G5', v: ['JAZZ BASS', 'CLEAN GUITAR', '', 'ROCK KIT'], fx: ['d34', 'd70 r8', '', 'r10'], oct: [0, -1, 0], hold: [.9, 1.9], power: 1, drum: 'rock crash ride',
    lead: '=1|=2|=3|=4|=1|=2|=3|0:A4/8 8:G4/8|0:A4.C5/12 12:C5/4|0:G4.C5/12 12:E5/4|0:B4.D5/12 12:D5/4|0:A4.D5.Gb5/16|=1|=2|=3|0:A4/4 4:C5/4 8:D5/4 12:E5/4' },
  Funk: { ch: 'E7 E7 E7 E7 E7 E7 E7 E7 A7 A7 E7 B7 E7 E7 E7 E7', v: ['JAZZ BASS', 'CLEAN GUITAR', 'TRUMPET+TENOR SAX', 'ROCK KIT'], fx: ['d12 f-12', 'f22 q10 r6', 'r12', 'r3'], hold: [1.5, .6], drum: 'funk',
    lead: `=1|=2|=3|=4|=1|=2|=3|8:E5/1 10:D5/1 12:B4/2 14:D5/1|0:G4.A4.Db5/3 10:A4.Db5.E5/2|14:G4.A4.Db5/2|0:Ab4.B4.D5/3 10:Ab4.D5.E5/2|0:A4.Eb5/4 8:A4.B4.Eb5/2 12:B4.Eb5.Gb5/4|=1|=2|=3|=4` },
  'Jazz funk': { ch: 'Dm9 G13 Cmaj9 A7b9 Dm9 G13 Cmaj9 A7b9 Fmaj7 Em7 Dm9 G13 Dm9 G13 Cmaj9 A7b9', v: ['JAZZ BASS', 'RHODES MK I', 'TENOR SAX', 'JAZZ KIT'], fx: ['d8', 'c22 d8 r8', 'y8 r14', 'r8'], oct: [0, 0, -1], hold: [2, 1.6], drum: 'funk ride',
    lead: `=1|=2|=3|=4|=1|=2|0:E4/2 2:G4/2 4:B4/4 8:D5/2 10:B4/2 12:G4/4|0:Db5/4 4:E5/4 8:G4/4 12:A4/4
      |0:C5/3 3:A4/3 6:F4/6 14:E4/2|0:G4/3 3:B4/3 6:D5/6 14:B4/2|0:F5/3 3:E5/3 6:C5/6 14:A4/2|0:B4/2 2:D5/2 4:F5/2 6:E5/2 8:D5/2 10:B4/2 12:G4/4|=1|=2|=3|=4` },
  'Clav funk': { ch: 'Gm7 Gm7 C7 C7 Gm7 Gm7 C7 C7 Ebmaj7 F7 Gm7 D7 Gm7 Gm7 C7 C7,D7', v: ['JAZZ BASS', '', 'TRUMPET+TENOR SAX', 'ROCK KIT'], fx: ['d12', '', 'r12', 'r3'], oct: [0, 0, -1], hold: [1.5, 0], drum: 'funk',
    lead: `=1|=2|=3|=4|=1|0:G4/4 4:Bb4/2 6:C5/6|=3|0:Bb4/2 2:A4/2 4:G4/2 6:E4/4|0:G4/3 3:Bb4/3 6:D5/6|0:C5/3 3:A4/3 6:F4/6|0:Bb4/3 3:A4/3 6:G4/6 14:F4/2|0:Gb4/4 4:A4/4 8:C5/8
      |=1|=2|=3|0:Bb4/4 4:A4/2 6:G4/2 8:Gb4/4 12:A4/4` },
  Bossa: { ch: 'Dm9 G13 Cmaj9 A7b9 Dm9 G13 Em7 A7b9 Fmaj7 Fm6 Em7 A7b9 Dm9 G13 Cmaj9 A7b9', v: ['DOUBLE BASS', 'ARCHTOP GTR', 'SOLO FLUTE', 'JAZZ KIT'], fx: ['', 'r12', 'r18', 'f-6 r10'], hold: [6, 2.4], strum: .12, drum: 'bossa',
    lead: `=1|=2|=3|=4|=1|=2|0:D5/4 4:B4/2 6:D5/2 8:G5/8|0:G5/4 4:E5/2 6:Db5/2 8:Bb4/8|0:A5/6 6:G5/2 8:E5/8|0:Ab5/6 6:F5/2 8:D5/8|0:G5/6 6:E5/2 8:B4/8|0:Db5/4 4:E5/4 8:G5/8
      |=1|=2|=3|0:A4/4 4:Db5/4 8:E5/2 10:G5/6` },
  'Xmas waltz': { ch: 'Fmaj7 Ebmaj7 Fmaj7 Ebmaj7 Fmaj7 Ebmaj7 Fmaj7 D7 Gm7 C7 Am7 D7 Gm7 C7 Fmaj7 C7', v: ['DOUBLE BASS', 'CONCERT GRAND', 'GLOCKENSPIEL', 'JAZZ KIT'], fx: ['', 'r14', 'r22', 'r14'], hold: [8, 4], drum: 'brush',
    lead: `=1|=2|=3|=4|0:A5/6 6:G5/2 8:F5/4|0:G5/8 8:D5/4|0:A5/4 4:C6/4 8:E6/4|0:D6/4 4:C6/4 8:A5/4|0:Bb5/8 8:A5/4|0:G5/8 8:E5/4|0:C6/8 8:G5/4|0:Gb5/4 4:A5/4 8:C6/4
      |0:Bb5/4 4:G5/4 8:D5/4|0:E5/4 4:G5/4 8:Bb5/4|0:A5/12|4:G5/4 8:C6/4` },
  'Jazz trio': { ch: 'Am7 D7 Gmaj7 E7 Am7 D7 Bm7 E7 Cmaj7 F7 Bm7 E7 Am7 D7 Gmaj7 E7', v: ['DOUBLE BASS', 'CONCERT GRAND', 'VIBRAPHONE', 'JAZZ KIT'], fx: ['', 'r10', 'r16', 'r10'], hold: [3.7, 4.2], walk: 1, drum: 'swing',
    lead: `=1|=2|=3|=4|4:A5/2 6:C6/2 8:E6/4 12:D6/4|0:C6/2 2:A5/2 4:Gb5/4 12:E5/2 14:D5/2|0:D5/2 2:Gb5/2 4:A5/4 8:B5/6|0:D6/2 2:B5/2 4:Ab5/4 8:E5/4
      |0:G5/2 2:B5/2 4:E6/4 8:D6/2 10:B5/2 12:G5/4|0:A5/2 2:C6/2 4:Eb6/4 8:C6/2 10:A5/2 12:F5/4|0:Gb5/2 2:A5/2 4:D6/4 8:B5/4 12:A5/4|0:Ab5/4 4:B5/2 6:D6/2 8:E6/6|=1|=2|=3|=4` },
  'Hero field': { ch: 'D C G D D C G A Bb C D A D C G D', v: ['CONCERT HARP', 'STRING SECT', 'TRUMPET', 'ROCK KIT'], fx: ['r14', 'r20', 'r22', 'r24'], arp: 1, hold: [4, 0], drum: 'march crash',
    lead: `=1|=2|=3|=4|=1|=2|0:B4/4 4:D5/4 8:G5/4 12:A5/4|0:A5/12|0:F5/6 6:G5/2 8:F5/4 12:D5/4|0:E5/6 6:F5/2 8:G5/4 12:E5/4|0:Gb5/4 4:A5/12|8:A4/2 10:B4/2 12:Db5/2 14:E5/2|=1|=2|=3|=4` },
  Temple: { ch: 'Em Em Fmaj7 Fmaj7 Em Em Fmaj7 Fmaj7 Am Am Fmaj7 Fmaj7 Em Em Fmaj7 Fmaj7', v: ['', 'CONCERT HARP', '', 'HAND DRUMS'], fx: ['', 'y22 r30', '', 'y10 r30'], hold: [0, 6], ring: 1, drum: 'hand',
    lead: '=1||=3||=1||=3||0:A3.E4/32||0:F3.C4/32||=1||=3|' },
  'Lofi hop': { ch: 'Dm9 G13 Cmaj9 Am9 Dm9 G13 Cmaj9 Am9 Fmaj7 Em7 Dm9 G13 Dm9 G13 Cmaj9 Am9', v: ['DOUBLE BASS', 'OLD UPRIGHT', 'VIBRAPHONE', ''], fx: ['f-22', 'f-30 c14 d8 r8', 'f-20 c10 y14 r12', ''], hold: [4, 4], drum: 'soft',
    lead: `=1|=2|=3|=4|=1|=2|8:E5/2 10:G5/2 12:B5/4|0:A5/6 6:G5/2 8:E5/4|0:C6/4 4:A5/4 8:E5/6|0:D5/4 4:G5/4 8:B5/6|0:A5/4 4:F5/4 8:C5/6|0:B4/2 2:D5/2 4:F5/2 6:A5/2 8:G5/6|=1|=2|=3|=4` },
  'Boom bap': { ch: 'Cm9 Cm9 Abmaj7 Abmaj7 Cm9 Cm9 Abmaj7 Abmaj7 Fm9 Fm9 Abmaj7 G7 Cm9 Cm9 Abmaj7 G7', v: ['DOUBLE BASS', 'OLD UPRIGHT', '', ''], fx: ['f-20 d10', 'f-22 d14 r14', '', ''], hold: [2.4, 2], drum: 'soft',
    lead: '=1||=3||=1||=3||0:C4.Eb4.Ab4/32||0:C4.Eb4.G4/16|0:B3.F4.G4/16|=1||0:C4.G4.Ab4/16|0:B3.D4.G4/16' },
  Reggae: { ch: 'Am Am G G Am Am G G F G Am Am Am Am G E', v: ['JAZZ BASS', 'CLEAN GUITAR', '', 'ROCK KIT'], fx: ['f-28', 'f20 y18 r18', '', 'y10 r16'], hold: [3, .7], drum: 'reggae', lead: 'chords' },
  Afrobeat: { ch: 'Dm7 Dm7 G7 G7 Dm7 Dm7 G7 G7 Bbmaj7 Am7 Gm7 A7 Dm7 Dm7 G7 G7', v: ['JAZZ BASS', 'CLEAN GUITAR', 'TRUMPET+TENOR SAX', ''], fx: ['d10 f-14', 'f8 c10 r10', 'r16', ''], hold: [1.6, 1.3], drum: 'soft',
    lead: `=1|=2|=3|=4|=1|=2|10:B4.D5.F5/2 12:D5.F5.G5/2 14:B4.D5.F5/2||0:D5/3 3:F5/3 6:D5/4 14:C5/2|0:C5/3 3:E5/3 6:C5/4 14:Bb4/2|0:Bb4/3 3:D5/3 6:G5/4|0:A4.Db5.E5/4 8:A4.Db5.E5/2 12:Db5.E5.G5/3
      |=1|=2|=3|10:B4.D5.F5/2 14:D5.F5.G5/2` },
  Amapiano: { ch: 'Fm9 Fm9 Dbmaj9 Dbmaj9 Fm9 Fm9 Dbmaj9 Dbmaj9 Bbm7 Bbm7 Cm7 Cm7 Fm9 Fm9 Dbmaj9 Eb', v: ['', 'RHODES MK I', '', ''], fx: ['', 'f-8 c14 r14', '', ''], hold: [0, 0], drum: 'club',
    lead: '=1||=3||=1||=3||0:F4.Ab4.Db5/32||0:G4.Bb4.Eb5/32||=1||0:F4.Ab4.Db5/16|0:G4.Bb4.Eb5/16' },
};
const LET = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, pc = s => (LET[s[0]] + (s[1] === 'b' ? 11 : s[1] === '#' ? 1 : 0)) % 12;
// the notes of each kind of chord above its root, the ones that matter most first
const KIND = { '': [0, 4, 7], m: [3, 0, 7], 5: [0, 7], 6: [4, 9, 0, 7], m6: [3, 9, 0, 7], 7: [4, 10, 0, 7], m7: [3, 10, 0, 7], maj7: [4, 11, 0, 7], m9: [3, 10, 2, 7], maj9: [4, 11, 2, 0], 13: [4, 10, 9, 0], '7b9': [4, 10, 1, 0], sus4: [0, 5, 7] };
const chord = s => { const [, r, k, b] = s.match(/^([A-G][b#]?)(.*?)(?:\/([A-G]b?))?$/); if (!KIND[k]) throw new Error('chord ' + s); return { s, r: pc(r), b: pc(b || r), k: KIND[k] }; };
const num = s => { const [, l, o] = s.match(/^([A-G]b?)(-?\d)$/) || []; if (!l) throw new Error('note ' + s); return pc(l) + 12 * (+o + 1); };
const near = (p, to) => to + ((p - to) % 12 + 18) % 12 - 6, mod = (a, n) => (a % n + n) % n;
const bassNote = (n, a, b, lo) => { // the same step of the new chord: its root, third, fifth or seventh
  const d = mod(n - a.b, 12), up = Math.floor((n - a.b) / 12) * 12, has = x => b.k.find(y => y === x), third = has(3) ?? has(4) ?? has(5) ?? 7;
  const to = d === 0 ? 0 : d === 3 || d === 4 ? third : d === 7 ? 7 : d >= 10 && d < 12 ? has(10) ?? has(11) ?? 10 : null; if (to === null) return null; // a passing note, made again below
  let base = b.b; const old = mod(a.b - lo, 12) + lo; while (base < lo) base += 12; if (Math.abs(base + 12 - old) < Math.abs(base - old)) base += 12;
  const low = base + to + (up + a.b - old); return lo === 28 && base > 43 ? low - 12 : low;
};
const voicing = (set, b) => { // as many notes as the old one has, each chord placed as close to it as it goes
  const k = [...new Set(set.map(n => n % 12))].length, tones = b.k.slice(0, Math.max(2, k)).map(x => (b.r + x) % 12), all = []; for (let n = 24; n < 110; n++) if (tones.includes(n % 12)) all.push(n);
  let best = 1e9, out; for (let i = 0; i + set.length <= all.length; i++) { const c = all.slice(i, i + set.length), d = c.reduce((s, n, j) => s + Math.abs(n - set[j]), 0); if (d < best) { best = d; out = c; } } return out;
};
const K = 36, K2 = 35, S = 38, CL = 39, H = 42, O = 46, RIM = 37, S2 = 40, LT = 43, HT = 48, CR = 49, RD = 51, CG = 63;
// what the drums play instead in the last bar of a phrase. from: the step where it starts. Light ones after phrases 1 and 3, a fuller one after 2 and 4
const FILL = {
  club: [[14, [[14, CL, 70], [15, CL, 90]]], [12, [[12, K, 100], [12, CL, 80], [13, CL, 60], [14, CL, 85], [14.5, CL, 70], [15, CL, 100], [15, O, 80]]]],
  soft: [[14, [[14, K, 80], [15, S, 50]]], [12, [[12, S, 100], [13, S, 45], [14, S, 70], [14, K, 85], [15, S, 90]]]],
  rock: [[14, [[14, S, 95], [15, S, 105]]], [8, [[8, S, 100], [9, S, 80], [10, S, 105], [11, HT, 90], [12, HT, 110], [13, HT, 90], [14, LT, 110], [15, LT, 115], [8, K, 95], [12, K, 95]]]],
  funk: [[14, [[14, S, 90], [15, S, 60], [14, O, 80]]], [12, [[12, S, 110], [13, S, 60], [13.5, S, 60], [14, HT, 95], [15, LT, 105], [14, K, 90]]]],
  jazz: [[12, [[12, S, 70], [14, S, 55], [12, RD, 90], [14, RD, 75]]], [8, [[8, S, 75], [10, S, 60], [12, HT, 80], [14, LT, 85], [8, RD, 80], [12, K, 75]]]],
  brush: [[8, [[8, S, 50], [10, S, 60], [8, RD, 75], [8, 44, 70]]], [6, [[6, S, 60], [8, HT, 65], [10, LT, 70], [8, 44, 70]]]],
  swing: [[10, [[10, S, 60], [12, RD, 95], [14, S, 70], [15, RD, 70], [12, 44, 80]]], [6, [[6, S, 65], [7, S, 50], [8, HT, 80], [10, S, 65], [11, S, 50], [12, LT, 85], [14, K, 90], [15, S, 80], [12, 44, 80]]]],
  bossa: [[12, [[12, RIM, 90], [14, RIM, 70], [13, 70, 60], [15, 70, 70], [14, K, 80]]], [12, [[12, HT, 70], [13, HT, 60], [14, LT, 80], [15, RIM, 75], [13, 70, 60], [15, 70, 70]]]],
  march: [[12, [[12, S, 90], [13, S, 60], [14, S, 75], [15, S, 90], [12, LT, 90]]], [8, [[8, S, 80], [9, S, 55], [10, S, 70], [11, S, 60], [12, S, 90], [13, S, 75], [14, S, 100], [15, S, 110], [8, LT, 85], [12, LT, 100], [14, LT, 100]]]],
  hand: [[12, [[12, CG, 75], [13, CG, 55], [14, CG, 85], [14, H, 70]]], [8, [[8, LT, 95], [10, CG, 70], [11, CG, 60], [12, HT, 90], [13, CG, 70], [14, LT, 95], [15, CG, 80]]]],
  reggae: [[14, [[14, RIM, 80], [15, RIM, 60]]], [12, [[12, S, 100], [13, HT, 80], [14, HT, 95], [15, LT, 105], [12, H, 80]]]],
};
// name: the loop, l: its original, o: what data.js made of it, ids: voice numbers by name, shape: effects for a sampled voice
exports.arrange = (name, l, o, ids, fxOf, lv = [0, 0, 0, 0]) => {
  const q = exports.redo[name]; if (!q) return o;
  const spb = o.spb, ch = q.ch.split(' ').map(x => x.split(',').map(chord)), base = ch.slice(0, 4); if (ch.length !== 16) throw new Error(name);
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const oct = q.oct || [0, 0, 0], voices = q.v.map(x => x ? x.split('+').map(n => { if (!(n in ids)) throw new Error(n); return ids[n]; }) : null);
  // the original in plain notes: on the grid, at the pitch you hear
  const src = l.tr.map((t, k) => { const b = [[], [], [], []]; for (const [p, n, v, d] of t.ev) { const s = Math.round(p); b[Math.floor(s / spb)].push({ s: s % spb, n: k === 3 ? n : n + t.p[28] + 12 * oct[k], v, d }); } return b; });
  const same = (a, b) => a.map(x => x.s).join() === b.map(x => x.s).join(), at = (c, s) => c[c.length > 1 && s >= spb / 2 ? 1 : 0];
  const from = i => { const k = [0, 1, 2, 3].map(j => (i + j) % 4).find(j => same(base[j], ch[i])); return k === undefined ? [i % 4, false] : [k, true]; };
  const LO = 28; // the low E of a bass
  const bass = () => {
    const out = []; for (let i = 0; i < 16; i++) {
      const [j, keep] = from(i), next = ch[(i + 1) % 16][0];
      if (q.walk && !keep) { // four steps to a bar: root, third, fifth, then a half step from the next root
        const c = ch[i][0]; let r = c.b; while (r < LO) r += 12; const t = near(next.b, r + 5) + (i % 2 ? 1 : -1); [r, r + (c.k.includes(3) ? 3 : 4), r + 7, t].forEach((n, k) => out.push({ i, s: k * 4, n, v: 100, d: 1 })); continue;
      }
      const bar = src[0][j], shift = voices[0] && bar.length && Math.min(...bar.map(e => e.n)) < LO ? 12 : 0, now = bar.map(e => {
        const n = e.n + shift; if (keep) return { ...e, n }; const a = at(base[j], e.s), b = at(ch[i], e.s); return { ...e, n: bassNote(n, a, b, voices[0] ? LO : Math.min(LO, n)) };
      });
      for (let k = 0; k < now.length; k++) if (now[k].n === null) now[k].n = near(next.b, now[k ? k - 1 : 0].n ?? 36) - 1; // leads into the next bar
      if (voices[0]) { // the last note before a new chord walks up or down to it
        const e = now[now.length - 1]; if (i % 4 === 3 && now.length > 3 && e.s >= spb - 5) { const t = near(next.b, e.n); e.n = t + (t > e.n ? -1 : 1) * (e.n === t ? 2 : 1); if (e.n < LO) e.n += 12; }
      }
      out.push(...now.map(e => ({ ...e, i })));
    } return out;
  };
  const chords = k => {
    const out = []; for (let i = 0; i < 16; i++) {
      const [j, keep] = from(i), bar = src[k][j]; if (keep) { out.push(...bar.map(e => ({ ...e, i }))); continue; }
      for (const half of ch[i].length > 1 || base[j].length > 1 ? [0, 1] : [0]) { // an arpeggio moves as a whole, and so does a chord played at once
        const part = bar.filter(e => ch[i].length === 1 && base[j].length === 1 || (e.s >= spb / 2) === !!half); if (!part.length) continue; const set = [...new Set(part.map(e => e.n))].sort((a, b) => a - b), to = voicing(set, at(ch[i], half * spb / 2));
        out.push(...part.map(e => ({ ...e, n: to[set.indexOf(e.n)], i })));
      }
    } return out;
  };
  const lead = () => q.lead === 'chords' ? chords(2) : q.lead.split('|').map(s => s.trim()).flatMap((s, i, all) => {
    if (all.length !== 16) throw new Error(`${name}: ${all.length} bars of lead`); if (!s) return [];
    if (s[0] === '=') return src[2][s[1] - 1].map(e => ({ ...e, i }));
    return s.split(/\s+/).flatMap(w => { const [, p, ns, d] = w.match(/^([\d.]+):(.+)\/([\d.]+)$/); return ns.split('.').map(n => ({ i, s: +p, n: num(n), v: 100, d: +d - .1 })); });
  });
  const drums = () => {
    const [style, ...w] = q.drum.split(' '), out = []; for (let i = 0; i < 16; i++) {
      const ph = i >> 2, [st, fill] = i % 4 === 3 ? FILL[style][ph & 1] : [99, []], bar = src[3][i % 4].filter(e => e.s < st && e.n !== CR);
      for (const e of bar) { if (w.includes('ride') && ph === 2 && e.n === H) { if (e.s % 2 === 0) out.push({ ...e, n: RD, i }); } else if (style === 'club' && i === 8 && e.n === K && e.s >= 8) continue; else out.push({ ...e, i }); }
      if (w.includes('crash') && i % 8 === 0) out.push({ i, s: 0, n: CR, v: 100, d: .5 });
      if (ph === 1 && i % 4 === 1 && !['brush', 'swing', 'jazz', 'march', 'hand', 'reggae', 'bossa'].includes(style)) out.push({ i, s: spb - 1, n: K, v: 75, d: .5 }); // a small push in the second phrase
      for (const [s, n, v] of fill) out.push({ i, s, n, v, d: .5 });
    } return out;
  };
  const parts = [q.arp ? chords(0) : bass(), chords(1), lead(), drums()];
  const tr = parts.map((ev, k) => {
    const sampled = !!voices[k], t = l.tr[k], off = sampled || k === 3 ? 0 : t.p[28] + 12 * oct[k], on = [...new Set(ev.map(e => e.i * spb + e.s))].sort((a, b) => a - b), seen = new Map();
    const strum = k === 1 && sampled && /GUITAR|GTR/.test(q.v[1]) ? q.strum ?? .1 : 0, out = [];
    for (const e of ev.sort((a, b) => a.i * spb + a.s - b.i * spb - b.s || a.n - b.n)) {
      const g = e.i * spb + e.s, id = g + '.' + e.n; if (seen.has(id)) continue; seen.set(id, 1);
      const gap = (on.find(x => x > g) ?? 16 * spb) - g, hold = sampled && k < 2 && q.hold[k]; let d = k === 3 ? .5 : hold ? (q.arp && k === 0 || k === 1 && q.ring ? hold : Math.min(hold, gap * .95)) : e.d, v = e.v;
      if (sampled) { // nobody plays every note equally hard
        const beat = e.s % 4 === 0 ? 1 : e.s % 2 === 0 ? .9 : .8; v = k === 2 ? v * (.94 + .1 * rnd()) : k === 3 && ![H, RD, 70, 44].includes(e.n) ? v * (.95 + .08 * rnd()) : v * beat * (.95 + .1 * rnd());
      }
      const r = strum ? strum * [...ev].filter(x => x.i === e.i && x.s === e.s && x.n < e.n).length : 0, sw = Number.isInteger(e.s) && e.s & 1 ? o.sw * .005 : 0, p = g + sw + r;
      const add = n => out.push([+p.toFixed(3), n - off, Math.max(1, Math.min(127, Math.round(v))), +Math.min(d, 16 * spb - .05).toFixed(2)]);
      add(e.n); if (q.power && k === 1 && sampled && !ev.some(x => x.i === e.i && x.s === e.s && x.n < e.n)) add(e.n + 12);
    }
    if (out.some(e => !(e[1] >= 20 && e[1] <= 115))) throw new Error(`${name} ${k}: a note out of range ${out.find(e => !(e[1] >= 20 && e[1] <= 115))}`);
    return sampled ? { v: voices[k][0], ...voices[k][1] ? { w: voices[k][1], b: 45 } : {}, ev: out, lv: lv[k], fx: fxOf(q.fx[k]) } : { ...o.tr[k], ev: out };
  });
  return { ...o, bars: 16, tr };
};
