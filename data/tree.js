/* Branches of the philosophy tree (the "Tree" tab of the timeline).
   Each thinker sits on one branch, placed left to right by year of birth;
   the curved lines between thinkers come from the "influenced by" lists in the thinker files.
   A thinker can only be on one branch, so mixed figures go where they are best known. */
EM.treeLanes = [
  { id: 'china', n: ['Chinese & Japanese thought', '中国与日本思想'], color: '#5bb89a',
    m: ['laozi', 'confucius', 'mozi', 'mencius', 'zhuangzi', 'gongsun-long', 'xunzi', 'han-fei', 'huineng', 'zhu-xi', 'wang-yangming', 'nishida'] },
  { id: 'india', n: ['Indian thought & Buddhism', '印度思想与佛教'], color: '#7cc47a',
    m: ['mahavira', 'buddha', 'nagarjuna', 'shankara', 'gandhi'] },
  { id: 'greek', n: ['Greek & Roman', '古希腊罗马'], color: '#6fa8dc',
    m: ['thales', 'anaximander', 'pythagoras', 'heraclitus', 'parmenides', 'zeno-elea', 'protagoras', 'socrates', 'democritus', 'plato', 'diogenes', 'aristotle', 'pyrrho', 'epicurus', 'zeno-citium', 'chrysippus', 'cicero', 'lucretius', 'seneca', 'epictetus', 'marcus-aurelius', 'sextus-empiricus', 'plotinus', 'anaxagoras', 'empedocles'] },
  { id: 'medieval', n: ['Medieval: Christian, Islamic, Jewish', '中世纪：基督教、伊斯兰、犹太'], color: '#c27ba0',
    m: ['augustine', 'boethius', 'avicenna', 'anselm', 'al-ghazali', 'averroes', 'maimonides', 'aquinas', 'ockham', 'buridan', 'ibn-khaldun'] },
  { id: 'rational', n: ['Renaissance & rationalists', '文艺复兴与理性主义'], color: '#8e7cc3',
    m: ['montaigne', 'descartes', 'pascal', 'spinoza', 'malebranche', 'leibniz'] },
  { id: 'empirical', n: ['Empiricists & Enlightenment', '经验主义与启蒙'], color: '#7fb3d5',
    m: ['bacon', 'locke', 'berkeley', 'voltaire', 'reid', 'hume', 'smith'] },
  { id: 'political', n: ['Politics & society', '政治与社会'], color: '#5e9ad6',
    m: ['machiavelli', 'hobbes', 'montesquieu', 'rousseau', 'burke', 'wollstonecraft', 'tocqueville', 'thoreau', 'king', 'arendt', 'berlin', 'rawls', 'nozick', 'fanon', 'said', 'nussbaum', 'proudhon', 'kropotkin', 'du-bois', 'dworkin', 'taylor', 'pettit'] },
  { id: 'german', n: ['Kant and after', '康德及其后'], color: '#d9a04a',
    m: ['kant', 'hegel', 'schopenhauer', 'feuerbach', 'marx', 'nietzsche', 'mctaggart'] },
  { id: 'ethics', n: ['Utilitarians & moral philosophy', '功利主义与道德哲学'], color: '#c9a227',
    m: ['bentham', 'mill', 'sidgwick', 'moore', 'ross', 'anscombe', 'mackie', 'murdoch', 'foot', 'williams', 'thomson', 'macintyre', 'frankfurt', 'gilligan', 'scanlon', 'parfit', 'singer', 'hare', 'leopold', 'naess'] },
  { id: 'existential', n: ['Existentialism & phenomenology', '存在主义与现象学'], color: '#9aa5b1',
    m: ['kierkegaard', 'dostoevsky', 'brentano', 'husserl', 'jaspers', 'buber', 'heidegger', 'gadamer', 'sartre', 'levinas', 'beauvoir', 'merleau-ponty', 'weil', 'camus', 'frankl'] },
  { id: 'critical', n: ['Critical theory & French thought', '批判理论与法国思想'], color: '#d08770',
    m: ['saussure', 'gramsci', 'benjamin', 'horkheimer', 'adorno', 'barthes', 'lyotard', 'deleuze', 'foucault', 'baudrillard', 'habermas', 'derrida', 'butler', 'lukacs', 'marcuse', 'althusser', 'bourdieu', 'debord', 'spivak'] },
  { id: 'pragmatism', n: ['Pragmatism & process', '实用主义与过程哲学'], color: '#88b04b',
    m: ['peirce', 'james', 'dewey', 'bergson', 'whitehead', 'rorty'] },
  { id: 'analytic', n: ['Analytic: logic, language, mind', '分析哲学：逻辑、语言、心灵'], color: '#a17fd1',
    m: ['frege', 'russell', 'wittgenstein', 'ryle', 'quine', 'ayer', 'austin', 'turing', 'grice', 'putnam', 'gettier', 'searle', 'nagel', 'kripke', 'lewis', 'dennett', 'jackson', 'chalmers', 'bostrom', 'tarski', 'godel', 'davidson', 'smart', 'kim', 'fodor', 'churchland', 'goldman'] },
  { id: 'science', n: ['Philosophy of science', '科学哲学'], color: '#4fb3bf',
    m: ['laplace', 'popper', 'hempel', 'goodman', 'kuhn', 'feyerabend', 'carnap', 'lakatos'] },
  { id: 'religion-art', n: ['Religion & art', '宗教与艺术'], color: '#e6a0c4',
    m: ['paley', 'clifford', 'tolstoy', 'bell', 'collingwood', 'hick', 'flew', 'danto', 'plantinga'] }
];

/* The idea shown under each name when "Show a key idea" is on. Without an entry here,
   the tree shows the first dictionary concept that lists the thinker as its main thinker. */
EM.treeKey = {
  'zeno-elea': 'zenos-paradoxes', democritus: 'atomism', protagoras: 'man-the-measure', plato: 'theory-of-forms',
  aristotle: 'eudaimonia', epicurus: 'epicureanism', chrysippus: 'stoicism', augustine: 'evil-as-privation',
  confucius: 'ren', mencius: 'four-sprouts', aquinas: 'five-ways', bacon: 'idols-of-the-mind', hobbes: 'state-of-nature',
  descartes: 'cogito', spinoza: 'pantheism', reid: 'common-sense-philosophy', hegel: 'dialectic', mill: 'harm-principle',
  kierkegaard: 'leap-of-faith', nietzsche: 'will-to-power', russell: 'theory-of-descriptions', ryle: 'ghost-in-the-machine',
  popper: 'falsifiability', hempel: 'deductive-nomological', quine: 'web-of-belief', beauvoir: 'woman-as-other',
  rawls: 'veil-of-ignorance', williams: 'moral-luck', king: 'civil-disobedience', nagel: 'what-is-it-like',
  lewis: 'possible-worlds', dennett: 'intentional-stance', jackson: 'marys-room', chalmers: 'hard-problem',
  barthes: 'death-of-the-author'
};
