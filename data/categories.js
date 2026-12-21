/* Categories of concepts and eras of thinkers. */
EM.setCategories([
  { id: 'fallacy', icon: '⚔', color: '#e0795b', n: ['Logical fallacies', '逻辑谬误'],
    d: ['Common errors in reasoning, formal and informal, and how to spot them.', '推理中常见的错误（形式与非形式谬误）以及如何识别。'],
    badge: ['Logician', '逻辑学家'] },
  { id: 'logic', icon: '∴', color: '#d9a04a', n: ['Logic & reasoning', '逻辑与推理'],
    d: ['The tools of good argument: validity, induction, paradoxes and principles of reasoning.', '良好论证的工具：有效性、归纳、悖论与推理原则。'],
    badge: ['Dialectician', '论辩家'] },
  { id: 'ethics', icon: '⚖', color: '#c9a227', n: ['Moral theories', '道德理论'],
    d: ['Normative ethics: what makes actions right or wrong, and what makes a life good.', '规范伦理学：什么使行为正确或错误，什么使人生美好。'],
    badge: ['Moralist', '道德家'] },
  { id: 'metaethics', icon: '◎', color: '#b38b59', n: ['Metaethics', '元伦理学'],
    d: ['What moral claims mean, whether they can be true, and where morality comes from.', '道德判断意味着什么、能否为真，以及道德从何而来。'],
    badge: ['Moral Philosopher', '伦理哲人'] },
  { id: 'applied', icon: '✚', color: '#cf6a87', n: ['Applied ethics & dilemmas', '应用伦理与道德困境'],
    d: ['Real moral problems and famous dilemmas: life and death, animals, war, duties to others.', '现实中的道德问题与著名困境：生死、动物、战争、对他人的义务。'],
    badge: ['Casuist', '决疑者'] },
  { id: 'ancient', icon: '🏛', color: '#6fa8dc', n: ['Ancient schools', '古希腊罗马学派'],
    d: ['Greek and Roman thought: the Presocratics, Socrates, Plato, Aristotle, Stoics, Epicureans and Sceptics.', '古希腊罗马思想：前苏格拉底哲学家、苏格拉底、柏拉图、亚里士多德、斯多葛派、伊壁鸠鲁派与怀疑派。'],
    badge: ['Stoic', '斯多葛'] },
  { id: 'eastern', icon: '☯', color: '#5bb89a', n: ['Chinese, Indian & Buddhist thought', '中国、印度与佛教思想'],
    d: ['Confucianism, Daoism, Mohism, Legalism, Buddhism, Hindu and Jain philosophy.', '儒家、道家、墨家、法家、佛教、印度教与耆那教哲学。'],
    badge: ['Sage', '圣贤'] },
  { id: 'epistemology', icon: '👁', color: '#7fb3d5', n: ['Knowledge & scepticism', '知识论与怀疑论'],
    d: ['Epistemology: what knowledge is, how we get it, and whether we can know anything at all.', '知识论：知识是什么，我们如何获得知识，以及我们究竟能否知道任何事。'],
    badge: ['Sceptic', '怀疑者'] },
  { id: 'metaphysics', icon: '∞', color: '#8e7cc3', n: ['Metaphysics', '形而上学'],
    d: ['The nature of reality: being, time, causation, free will, identity and possibility.', '实在的本性：存在、时间、因果、自由意志、同一性与可能性。'],
    badge: ['Metaphysician', '形而上学家'] },
  { id: 'mind', icon: '✺', color: '#a17fd1', n: ['Philosophy of mind', '心灵哲学'],
    d: ['Minds, bodies and consciousness: dualism, physicalism, qualia and artificial minds.', '心灵、身体与意识：二元论、物理主义、感受质与人工心灵。'],
    badge: ['Mind Reader', '心灵探索者'] },
  { id: 'existentialism', icon: '☾', color: '#9aa5b1', n: ['Existentialism & phenomenology', '存在主义与现象学'],
    d: ['Kierkegaard, Nietzsche, Heidegger, Sartre, Beauvoir, Camus and the study of lived experience.', '克尔凯郭尔、尼采、海德格尔、萨特、波伏娃、加缪，以及对生活经验的研究。'],
    badge: ['Existentialist', '存在主义者'] },
  { id: 'continental', icon: '⟁', color: '#d08770', n: ['German idealism & critical theory', '德国观念论与批判理论'],
    d: ['Hegel and Marx, the Frankfurt School, structuralism, post-structuralism and postmodernism.', '黑格尔与马克思、法兰克福学派、结构主义、后结构主义与后现代主义。'],
    badge: ['Dialectical Thinker', '辩证思想家'] },
  { id: 'political', icon: '♜', color: '#5e9ad6', n: ['Political & social philosophy', '政治与社会哲学'],
    d: ['Justice, rights, liberty, the state, power, equality and the social contract.', '正义、权利、自由、国家、权力、平等与社会契约。'],
    badge: ['Citizen Philosopher', '公民哲人'] },
  { id: 'science', icon: '⚗', color: '#4fb3bf', n: ['Philosophy of science', '科学哲学'],
    d: ['How science works: falsification, paradigms, explanation and the problem of induction.', '科学如何运作：证伪、范式、解释与归纳问题。'],
    badge: ['Natural Philosopher', '自然哲学家'] },
  { id: 'language', icon: '✎', color: '#88b04b', n: ['Philosophy of language', '语言哲学'],
    d: ['Meaning, reference, speech acts and language games.', '意义、指称、言语行为与语言游戏。'],
    badge: ['Grammarian', '语言哲人'] },
  { id: 'religion', icon: '✟', color: '#c27ba0', n: ['Philosophy of religion', '宗教哲学'],
    d: ['Arguments for and against God, faith and reason, and the problem of evil.', '支持与反对上帝存在的论证、信仰与理性，以及恶的问题。'],
    badge: ['Theologian', '神学家'] },
  { id: 'aesthetics', icon: '❀', color: '#e6a0c4', n: ['Aesthetics', '美学'],
    d: ['Beauty, art, taste and the sublime.', '美、艺术、品味与崇高。'],
    badge: ['Aesthete', '审美家'] },
  { id: 'thought', icon: '⚛', color: '#f6b26b', n: ['Thought experiments', '思想实验'],
    d: ['Famous imaginary cases philosophers use to test ideas: the Ship of Theseus, the Chinese Room, the Experience Machine.', '哲学家用来检验观念的著名假想案例：忒修斯之船、中文屋、体验机。'],
    badge: ['Dreamer', '思想实验家'] }
]);

/* Eras are assigned from a thinker's year of birth (see EM.eraFor). */
EM.setEras([
  { id: 'ancient', from: -10000, n: ['Ancient world & the Axial Age', '古代世界与轴心时代'] },
  { id: 'medieval', from: 450, n: ['Medieval', '中世纪'] },
  { id: 'early-modern', from: 1400, n: ['Renaissance & early modern', '文艺复兴与近代早期'] },
  { id: 'enlightenment', from: 1690, n: ['Enlightenment', '启蒙时代'] },
  { id: 'c19', from: 1765, n: ['Nineteenth century', '十九世纪'] },
  { id: 'c20', from: 1855, n: ['Twentieth century', '二十世纪'] },
  { id: 'contemporary', from: 1930, n: ['Contemporary', '当代'] }
]);
EM.eraFor = function (p) {
  var e = EM.eras[0];
  EM.eras.forEach(function (x) { if (p.y[0] >= x.from) e = x; });
  return e.id;
};
