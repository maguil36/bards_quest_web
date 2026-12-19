// cleanLanguage.js: the swearing options on the Options page (same origin, so the comic pages and the Switch game share them).
//   'mspa:clean-language' = '1'  "Remove foul language": masks swear words, first letter kept, rest '*' ("fucking" -> "f******").
//                                 Not offered while the Rage theme is chosen.
//   'mspa:extra-foul' = '1'      "Add extra foul language": only while the Rage theme is chosen ('mspa:theme' === 'rage').
//                                 Adds swearing to the text (see addFoul). Replaces the clean option in the UI.
//   BQClean.enabled()        the masking option is on (and Rage is not chosen)
//   BQClean.rage()           the Rage theme is chosen
//   BQClean.spicy()          Rage is chosen and the extra foul option is on
//   BQClean.clean(text)      spicy: addFoul(text). Else masking when enabled(). Else text unchanged.
//                            Masking keeps the length, so a typewriter that reveals clean(text) a few letters at a time
//                            never shows a word before it is masked. addFoul is deterministic (no Math.random).
//   BQClean.cleanTree(root)  applies clean() to every text node under root (comic page text and chat logs).
//                            A WeakSet remembers processed text nodes, so running it twice never adds swearing twice.
//   BQClean.addFoul(text)    the swearing rules (for testing too).
(function () {
  if (window.BQClean) return;

  var KEY = 'mspa:clean-language';
  var EXTRA_KEY = 'mspa:extra-foul';
  var THEME_KEY = 'mspa:theme';

  // Any word containing these.
  var ANYWHERE = 'fuck|shit|bitch|damn';
  // Words starting with these.
  var STARTS = 'piss|cunt|bastard|twat|wank';
  // These exact words.
  var WORDS = 'ass|asses|asshole|assholes|dumbass|dumbasses|jackass|jackasses|badass|smartass|kickass|' +
    'dick|dicks|dickhead|dickheads|cock|cocks|prick|pricks|slut|sluts|whore|whores';

  var PATTERN = new RegExp(
    '\\b(?:[a-z]*(?:' + ANYWHERE + ')[a-z]*|(?:' + STARTS + ')[a-z]*|(?:' + WORDS + '))\\b',
    'gi'
  );

  function getItem(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function rage() {
    return getItem(THEME_KEY) === 'rage';
  }

  function enabled() {
    return !rage() && getItem(KEY) === '1';
  }

  function spicy() {
    return rage() && getItem(EXTRA_KEY) === '1';
  }

  function mask(word) {
    return word.charAt(0) + new Array(word.length).join('*');
  }

  // ---- Add extra foul language (addFoul) ----

  // a. Whole-word swaps (single pass, so the output of one swap is never swapped again).
  var SWAPS = {
    very: 'fucking',
    really: 'really fucking',
    awful: 'shitty',
    stupid: 'fucking stupid',
    strange: 'fucked-up',
    weird: 'fucked-up',
    darn: 'damn',
    dang: 'damn',
    heck: 'hell'
  };
  var SWAP_PATTERN = /\b(very|really|awful|stupid|strange|weird|darn|dang|heck)\b/gi;

  // c. Sentence-start interjections (the original punctuation after them is kept).
  var INTERJECTIONS = { Oh: 'Oh shit', Wow: 'Holy shit', Hey: 'Hey, dipshit', Huh: 'Huh, what the hell', Well: 'Well, shit', Man: 'Goddamn' };
  var INTERJECTION_PATTERN = /^(Oh|Wow|Hey|Huh|Well|Man)(?=[,!. ]|$)/;

  // d. Words that never get "goddamn" in front of them (stop words and existing swears).
  var STOP_WORDS = {};
  ('and with from into over about there their then than them they what when where which while will would could ' +
    'should have been were your just only also some more most very much each every other same such ' +
    'fucking goddamn fuck fucked shit shitty damn hell').split(' ').forEach(function (w) { STOP_WORDS[w] = true; });
  var DETERMINER_PATTERN = /\b(the|this|that)( +)([A-Za-z]{4,})\b/gi;

  // Sum of char codes; the deterministic "coin" for the rules that happen some of the time.
  function hash(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) n += s.charCodeAt(i);
    return n;
  }

  function matchCase(src, repl) {
    var first = src.charAt(0);
    if (first !== first.toUpperCase() || first === first.toLowerCase()) return repl;
    return repl.charAt(0).toUpperCase() + repl.slice(1);
  }

  function sentenceFoul(part) {
    var m = part.match(/^(\s*)([\s\S]*?)(\s*)$/);
    var lead = m[1], core = m[2], trail = m[3];
    if (!core) return part;
    var orig = core;
    var c = core;

    // b. "What will ...?" -> "What the fuck will ...?" (What, Where, Who, Why, How at sentence start, question)
    if (/\?$/.test(c)) c = c.replace(/^(What|Where|Who|Why|How) /, '$1 the fuck ');

    // c. Interjections at sentence start
    // "Hey there" -> "Hey, dipshit, there": an interjection followed straight by a space gets a comma after it.
    c = c.replace(INTERJECTION_PATTERN, function (w, word, offset, s) {
      return INTERJECTIONS[w] + (s.charAt(w.length) === ' ' ? ',' : '');
    });

    // d. "the/this/that <word>" -> "the goddamn <word>" for about one in three words
    c = c.replace(DETERMINER_PATTERN, function (all, det, sp, word) {
      var lower = word.toLowerCase();
      if (word.charAt(0) !== lower.charAt(0)) return all;   // capitalised: a proper noun, skip
      if (STOP_WORDS[lower]) return all;
      return hash(word) % 3 === 0 ? det + sp + 'goddamn ' + word : all;
    });

    // e. Some exclamations get " Fuck!" after them
    if (/!$/.test(c) && hash(orig) % 4 === 0) c = c.replace(/!$/, '! Fuck!');

    return lead + c + trail;
  }

  function addFoul(text) {
    if (typeof text !== 'string' || !text) return text;
    var swapped = text.replace(SWAP_PATTERN, function (w) {
      return matchCase(w, SWAPS[w.toLowerCase()]);
    });
    // Sentences end at . ! ? and at a newline (the terminator stays with its sentence).
    return swapped.split(/(?<=[.!?\n])/).map(sentenceFoul).join('');
  }

  function clean(text) {
    if (typeof text !== 'string' || !text) return text;
    if (spicy()) return addFoul(text);
    if (enabled()) return text.replace(PATTERN, mask);
    return text;
  }

  var seenNodes = new WeakSet();

  function cleanTree(root) {
    if (!root) return;
    var useFoul = spicy();
    if (!useFoul && !enabled()) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var node;
    while ((node = walker.nextNode())) {
      var parent = node.parentNode && node.parentNode.nodeName;
      if (parent === 'SCRIPT' || parent === 'STYLE') continue;
      if (seenNodes.has(node)) continue;
      seenNodes.add(node);
      var cleaned = useFoul ? addFoul(node.nodeValue) : node.nodeValue.replace(PATTERN, mask);
      if (cleaned !== node.nodeValue) node.nodeValue = cleaned;
    }
  }

  window.BQClean = {
    KEY: KEY,
    EXTRA_KEY: EXTRA_KEY,
    enabled: enabled,
    rage: rage,
    spicy: spicy,
    clean: clean,
    cleanTree: cleanTree,
    addFoul: addFoul
  };
})();
