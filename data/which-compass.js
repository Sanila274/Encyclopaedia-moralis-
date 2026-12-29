/* "Which philosopher are you?": the philosophical compass.
   Each answer places you on one of 24 real philosophical questions ("axes"), from -2 to +2.
   Religious leaders, clergy, monks, saints and theologians are not among the possible matches, with one exception sanila approved: Berkeley (a bishop), as the classic idealist.
   Each thinker has a position on the axes where their documented views are clear; where a thinker
   has no clear view, the axis is left out for them, so they are never matched on a guess.
   Your match with a thinker is how close you are on the axes you both have, averaged.
   The next question is the one that best separates the thinkers still in the running.
   Positions are simplifications of real views and are explained in each thinker's dictionary entries.
   Check with `node tools/validate.js` and `node tools/which-test.js`. */
EM.compass = {
  axes: {
    A: { n: ['Results or duties?', '后果还是义务？'], lo: ['Some things are wrong whatever the results', '有些事无论后果如何都是错的'], hi: ['What matters is how things turn out', '重要的是结果如何'], kLo: ['deontology', 'categorical-imperative'], kHi: ['consequentialism', 'utilitarianism'] },
    B: { n: ['Character or acts?', '品格还是行为？'], lo: ['Ethics is about doing the right acts', '伦理关乎做正确的行为'], hi: ['Ethics is about becoming a good person', '伦理关乎成为一个好人'], kLo: ['act-utilitarianism', 'deontology'], kHi: ['virtue-ethics', 'eudaimonia'] },
    C: { n: ['Reason or experience?', '理性还是经验？'], lo: ['Knowledge comes from experience', '知识来自经验'], hi: ['Reason alone can reach some truths', '仅凭理性就能获得某些真理'], kLo: ['empiricism', 'tabula-rasa'], kHi: ['rationalism', 'innate-ideas'] },
    D: { n: ['Certainty or doubt?', '确定还是怀疑？'], lo: ['We should doubt, or suspend judgement', '我们应当怀疑，或悬置判断'], hi: ['We can reach certain knowledge', '我们能获得确定的知识'], kLo: ['philosophical-scepticism', 'epoche'], kHi: ['foundationalism', 'cogito'] },
    E: { n: ['Free will?', '自由意志？'], lo: ['Everything we do is determined', '我们所做的一切都是被决定的'], hi: ['We are truly free and responsible', '我们是真正自由且负有责任的'], kLo: ['determinism', 'hard-determinism'], kHi: ['libertarian-free-will', 'radical-freedom'] },
    F: { n: ['A lasting self?', '持久的自我？'], lo: ['There is no fixed self', '没有固定的自我'], hi: ['There is a lasting self or soul', '存在一个持久的自我或灵魂'], kLo: ['anatta', 'bundle-theory'], kHi: ['substance-dualism', 'personal-identity'] },
    G: { n: ['God or nature?', '神还是自然？'], lo: ['Nature is all there is', '自然就是一切'], hi: ['A divine reality is real and matters most', '神圣的实在是真实的，而且最为重要'], kLo: ['materialism', 'religion-as-projection'], kHi: ['faith-and-reason', 'cosmological-argument'] },
    H: { n: ['Are people good?', '人性本善吗？'], lo: ['People are selfish or bad by nature', '人天生自私或本性恶'], hi: ['People are good by nature', '人天生是善的'], kLo: ['human-nature-bad', 'state-of-nature'], kHi: ['four-sprouts', 'mutual-aid'] },
    I: { n: ['Order or liberty?', '秩序还是自由？'], lo: ['Power over people needs their consent; liberty first', '支配他人的权力需要他们的同意；自由优先'], hi: ['Strong authority keeps us safe', '强有力的权威保护我们的安全'], kLo: ['harm-principle', 'anarchism'], kHi: ['social-contract', 'philosopher-kings'] },
    J: { n: ['How equal?', '多平等？'], lo: ['Fairly gained inequality is fine', '公平获得的不平等无可厚非'], hi: ['Wealth should be shared far more equally', '财富应当分配得平等得多'], kLo: ['entitlement-theory', 'invisible-hand'], kHi: ['difference-principle', 'marxism'] },
    K: { n: ['Meaning given or made?', '意义是被给予的还是被创造的？'], lo: ['Life has no given meaning; we make it, or face the absurd', '生命没有被给予的意义；我们创造意义，或直面荒诞'], hi: ['Life has a purpose given by nature, Heaven or God', '生命有一个由自然、天或神赋予的目的'], kLo: ['existentialism', 'absurdism'], kHi: ['teleology', 'logos'] },
    L: { n: ['Head or heart?', '理智还是情感？'], lo: ['Feeling and passion should lead', '情感与激情应当引领'], hi: ['Reason should rule the passions', '理性应当支配激情'], kLo: ['moral-sentimentalism', 'leap-of-faith'], kHi: ['tripartite-soul', 'apatheia'] },
    M: { n: ['Tradition or critique?', '传统还是批判？'], lo: ['Question and overturn convention', '质疑并推翻习俗'], hi: ['Respect tradition and ritual', '尊重传统与礼仪'], kLo: ['genealogy', 'cynicism'], kHi: ['li', 'conservatism'] },
    N: { n: ['Engage or withdraw?', '参与还是退隐？'], lo: ['Live quietly, away from public life', '安静地生活，远离公共生活'], hi: ['Take part in public and political life', '参与公共和政治生活'], kLo: ['live-unnoticed', 'wu-wei'], kHi: ['political-animal', 'civil-disobedience'] },
    O: { n: ['Hopeful or bleak?', '乐观还是悲观？'], lo: ['Life is mostly suffering or absurd', '生活大多是痛苦或荒诞的'], hi: ['Life is good, and worth saying yes to', '生活是好的，值得肯定'], kLo: ['four-noble-truths', 'world-as-will'], kHi: ['amor-fati', 'eternal-recurrence'] },
    P: { n: ['Near or far?', '亲近者还是远方的人？'], lo: ['We owe most to those close to us', '我们对亲近的人负有最多的义务'], hi: ['Everyone counts equally, near or far', '每个人同样重要，无论远近'], kLo: ['care-ethics', 'communitarianism'], kHi: ['cosmopolitanism', 'effective-altruism'] },
    Q: { n: ['System or questions?', '体系还是追问？'], lo: ['Keep questioning; dissolve false problems', '不断追问；消解虚假的问题'], hi: ['Build a complete system', '建立一个完整的体系'], kLo: ['socratic-method', 'language-games'], kHi: ['rationalism', 'absolute-idealism'] },
    R: { n: ['Fixed human nature?', '固定的人性？'], lo: ['No fixed nature: we make ourselves', '没有固定的本性：我们创造自己'], hi: ['There is a fixed human nature', '存在固定的人性'], kLo: ['existence-precedes-essence', 'historical-materialism'], kHi: ['natural-law', 'teleology'] },
    T: { n: ['Why do people do wrong?', '人为什么作恶？'], lo: ['Because of a bad will or selfish desire', '因为意志败坏或自私的欲望'], hi: ['Because of ignorance or thoughtlessness', '因为无知或不思考'], kLo: ['evil-as-privation', 'akrasia'], kHi: ['virtue-is-knowledge', 'banality-of-evil'] },
    U: { n: ['Women and men?', '女性与男性？'], lo: ['Their different roles are natural', '他们不同的角色是自然的'], hi: ['Their roles are made by society and should be equal', '他们的角色由社会造成，应当平等'], kLo: ['natural-law'], kHi: ['feminism', 'woman-as-other'] },
    V: { n: ['After death?', '死后？'], lo: ['Death is the end', '死亡就是终结'], hi: ['The soul goes on', '灵魂继续存在'], kLo: ['death-is-nothing'], kHi: ['immortality-of-soul'] },
    W: { n: ['Do animals count?', '动物重要吗？'], lo: ['Our duties are to people, not animals', '我们的义务是对人的，不是对动物的'], hi: ['Animal suffering counts as much as ours', '动物的痛苦与我们的同样重要'], kLo: ['animal-automata', 'moral-status'], kHi: ['speciesism', 'animal-rights'] },
    X: { n: ['Mind or matter?', '心还是物？'], lo: ['Reality is, at bottom, matter', '实在归根结底是物质'], hi: ['Reality is, at bottom, mind, ideas or spirit', '实在归根结底是心灵、理念或精神'], kLo: ['materialism', 'atomism'], kHi: ['absolute-idealism', 'subjective-idealism'] },
    Y: { n: ['Reality or appearance?', '实在还是表象？'], lo: ['We only know how things appear to us', '我们只知道事物向我们显现的样子'], hi: ['We can know the world as it really is', '我们能认识世界的本来面目'], kLo: ['phenomena-noumena', 'indirect-realism'], kHi: ['direct-realism', 'common-sense-philosophy'] }
  },

  /* Positions: axis letter + value, from -2 to 2. Only views the thinker clearly held. */
  thinkers: {
    socrates: 'B2 C1 D-1 F1 G1 H1 L2 M-1 N1 O1 Q-1 T2 V1',
    plato: 'A-1 B2 C2 D2 F2 G1 I2 K2 L2 N1 O1 Q2 R1 T1 U1 V2 X2 Y1',
    aristotle: 'A-1 B2 C-1 D2 E1 F0 G1 H1 I1 J-1 K2 L2 M1 N2 O1 P-2 Q2 R2 T-1 U-2 V-1 W-1 X0 Y2',
    diogenes: 'B1 I-2 L1 M-2 N-1 P1 Q-1',
    epicurus: 'A1 B0 C-2 D1 E1 G-1 K-2 L1 M-1 N-2 O1 P-1 Q1 V-2 X-2 Y1',
    'marcus-aurelius': 'A-1 B2 C1 D1 E-1 G2 H1 I1 K2 L2 M1 N2 O1 P2 V-1 X-1',
    confucius: 'A-1 B2 G1 H0 I1 J-1 K1 M2 N2 O1 P-2 R1 U-1',
    mencius: 'A-1 B2 G1 H2 I0 J1 K1 M2 N2 O1 P-2 R2 T1',
    xunzi: 'A-1 B2 G-1 H-2 I1 L2 M2 N2 R2 T-1',
    mozi: 'A2 B-1 G1 I1 J1 M-2 N2 P2',
    'han-fei': 'A1 B-2 H-2 I2 M-2 N2 R2 T-1',
    laozi: 'D-1 H1 I-2 K1 L-1 M-2 N-1 O1',
    zhuangzi: 'D-2 E-1 F-1 I-2 L-1 M-2 N-2 O2 Q-1 Y-1',
    'wang-yangming': 'B2 C1 H2 K1 M1 N2 X2',
    avicenna: 'C2 D2 F2 G2 L2 Q2 V2',
    montaigne: 'D-1 F-1 L-1 M1 N-1 O1 Q-1 W1 Y-1',
    machiavelli: 'A2 B-1 H-2 I1 N2 R2 T-1',
    hobbes: 'C-1 E-2 F-1 H-2 I2 K-2 L-1 R2 T-1 X-2 Y-1',
    descartes: 'C2 D2 E2 F2 G2 L2 M-1 N-1 Q2 V1 W-2 X0 Y1',
    pascal: 'D-1 G2 H-1 L-2 M1 O-1 Q-1 V2',
    spinoza: 'C2 D2 E-2 F-1 G0 I-1 K-1 L2 M-1 O1 Q2 T1 V0 W-2 X0 Y2',
    locke: 'C-2 D0 F1 G1 H1 I-1 J-1 L2 M-1 N1 V1 X-1 Y-1',
    hume: 'A1 C-2 D-1 E-1 F-2 G-1 H1 I0 J-1 L-2 M1 O1 P-1 R2 V-2 Y-1',
    rousseau: 'E1 G1 H2 J2 L-1 M-1 N2 O0 R-1 T1 U-2 V1 W1',
    kant: 'A-2 B-1 C1 D1 E2 F1 G1 H-1 L2 M-1 P2 Q2 R1 T-1 V1 W-1 X1 Y-2',
    bentham: 'A2 B-2 G-1 L1 M-1 P2 W2',
    wollstonecraft: 'B1 G1 I-1 J1 L2 M-2 N1 U2 V1',
    hegel: 'D2 G1 K2 M1 N1 O1 Q2 R-1 X2 Y2',
    mill: 'A2 B-1 C-2 D-1 E-1 G-1 H0 I-2 J1 L1 M-1 N1 O1 P2 U2 W1',
    schopenhauer: 'E-2 G-2 H-1 K-1 L-1 N-2 O-2 P2 Q2 U-2 W2 X2 Y-2',
    kierkegaard: 'D-1 E2 F1 G2 L-2 M-1 N-2 O-1 Q-1 V2',
    marx: 'C-1 E-1 G-2 J2 K-1 M-2 N2 O1 P1 R-1 U1 X-2',
    nietzsche: 'E-1 F-2 G-2 J-2 K-2 L-1 M-2 N-1 O2 P-1 Q-1 R-1 V-2 Y-2',
    kropotkin: 'G-2 H2 I-2 J2 M-1 N2',
    james: 'D-1 E1 G1 L-1 O1 Q-1',
    dewey: 'D-1 G-1 M-1 N2 O1 Q-1 X-1',
    gandhi: 'A-2 G2 I-1 J1 N2 O1 P2 W2',
    wittgenstein: 'D1 F-1 M1 Q-2',
    sartre: 'E2 F-1 G-2 K-2 M-1 N2 O-1 R-2 T-1 V-2',
    beauvoir: 'E2 G-2 J1 K-2 M-2 N2 R-2 U2 V-2',
    camus: 'A-1 D-1 G-2 I-1 K-2 M-1 N1 O-1 P1 Q-1 R1 V-2',
    arendt: 'E1 I-1 L1 N2 R-1 T2',
    leibniz: 'C2 D2 F2 G2 K2 O2 Q2 X2 Y1',
    berkeley: 'C-2 D1 F2 G2 I2 V2 X2 Y2',
    peirce: 'D-1 G1 L1 Q1 X2 Y1',
    moore: 'A1 D1 G-1 Q-1 X-1 Y2',
    russell: 'D-1 G-1 I-1 J1 L2 M-1 N2 U2 V-2 Y-1',
    plotinus: 'F2 G2 K2 L2 N-2 V2 X2',
    rawls: 'A-1 I-1 J2 L1 M0 N1 P1 Q1',
    singer: 'A2 B-1 G-2 J2 L1 M-1 N1 P2 W2'
  },

  /* Each answer moves you on one axis: v from -2 to 2. k: dictionary ideas the answer points to. */
  questions: [
    { id: 'A1', a: 'A', q: ['A lie would save a friend from serious trouble, and no one would ever find out. Do you tell it?', '一个谎言能让朋友免于大麻烦，而且永远不会有人发现。你会说这个谎吗？'],
      o: [
        { t: ['Yes: what matters is that things turn out better', '会：重要的是让事情变得更好'], v: 2, k: ['consequentialism'] },
        { t: ['Probably: lying is usually wrong, but here the outcome matters more', '大概会：撒谎通常是错的，但这里结果更重要'], v: 1, k: ['act-utilitarianism'] },
        { t: ['Probably not: honesty is a rule I want to keep, even when it costs me', '大概不会：诚实是我想坚守的规则，即使要付出代价'], v: -1, k: ['prima-facie-duties'] },
        { t: ['No: lying is wrong, whatever good it would do', '不会：撒谎是错的，无论它能带来什么好处'], v: -2, k: ['categorical-imperative', 'murderer-at-the-door'] }
      ] },
    { id: 'A2', a: 'A', q: ['A runaway trolley will kill five people unless it is turned onto a track where it will kill one. What do you think?', '一辆失控的电车将撞死五个人，除非把它转到另一条轨道上，那样会撞死一个人。你怎么看？'],
      o: [
        { t: ['Turn it, and I would even push someone into its path if that saved the five: five lives outweigh one', '转向，如果能救下五个人，我甚至会把一个人推到它前面：五条命重于一条命'], v: 2, k: ['utilitarianism', 'trolley-problem'] },
        { t: ['Turn it, but I would never push anyone', '转向，但我绝不会推任何人'], v: 1, k: ['double-effect', 'doing-allowing'] },
        { t: ['I am torn: I don’t think I may choose who dies', '我很矛盾：我认为自己无权选择谁去死'], v: -1, k: ['moral-dilemma'] },
        { t: ['I must not kill an innocent person as a means to save others, whatever the numbers', '无论人数多少，我都不可以把杀死一个无辜的人当作拯救他人的手段'], v: -2, k: ['formula-of-humanity'] }
      ] },
    { id: 'B1', a: 'B', q: ['When you think about being a good person, what matters most?', '想到做一个好人，你认为什么最重要？'],
      o: [
        { t: ['Becoming someone of good character, through practice, until good actions come naturally', '通过练习成为一个品格良好的人，直到善行自然而然'], v: 2, k: ['virtue-ethics', 'golden-mean'] },
        { t: ['Mostly character, plus the wisdom to see what each situation needs', '主要是品格，再加上看清每种情况需要什么的智慧'], v: 1, k: ['phronesis'] },
        { t: ['Mostly doing the right things; character follows', '主要是做正确的事；品格随之而来'], v: -1, k: ['deontology'] },
        { t: ['Doing the right acts; what I am like inside doesn’t change what is right', '做正确的行为；我内心是什么样子并不会改变什么是对的'], v: -2, k: ['consequentialism'] }
      ] },
    { id: 'B2', a: 'B', q: ['To raise a good child, what is most important?', '要培养一个好孩子，最重要的是什么？'],
      o: [
        { t: ['Good habits, practised every day until they become second nature', '良好的习惯，每天练习，直到成为第二天性'], v: 2, k: ['arete', 'virtue-ethics'] },
        { t: ['Good people to look up to and learn from', '可以敬仰和学习的好榜样'], v: 1, k: ['junzi'] },
        { t: ['Clear rules, with the reasons explained', '清楚的规则，并解释其中的理由'], v: -1, k: ['deontology'] },
        { t: ['Teaching them to work out which action does the most good', '教他们弄清哪种行为能带来最大的好处'], v: -2, k: ['utilitarianism'] }
      ] },
    { id: 'C1', a: 'C', q: ['Where does real knowledge come from?', '真正的知识从哪里来？'],
      o: [
        { t: ['From reason: some truths can be known just by thinking, like those of mathematics', '来自理性：有些真理仅凭思考就能知道，例如数学真理'], v: 2, k: ['rationalism', 'a-priori'] },
        { t: ['Experience starts it, but the mind adds its own structure', '经验是开端，但心灵加上了它自己的结构'], v: 1, k: ['synthetic-a-priori'] },
        { t: ['Mostly from experience, carefully checked', '主要来自经过仔细检验的经验'], v: -1, k: ['empiricism'] },
        { t: ['From experience alone: the mind starts as a blank slate', '仅来自经验：心灵最初是一块白板'], v: -2, k: ['tabula-rasa'] }
      ] },
    { id: 'C2', a: 'C', q: ['Could you know anything if you had never seen, heard or touched anything at all?', '如果你从未看过、听过或摸过任何东西，你还能知道些什么吗？'],
      o: [
        { t: ['Yes: I could still know that I exist, and the truths of logic and mathematics', '能：我仍然可以知道我存在，以及逻辑和数学的真理'], v: 2, k: ['cogito', 'innate-ideas'] },
        { t: ['A little: perhaps the basic forms of thought', '一点点：也许是思维的基本形式'], v: 1, k: ['a-priori'] },
        { t: ['Very little', '非常少'], v: -1, k: ['empiricism'] },
        { t: ['Nothing: every idea is copied from experience', '什么也不能：每个观念都是从经验中复制来的'], v: -2, k: ['humes-fork', 'missing-shade-of-blue'] }
      ] },
    { id: 'D1', a: 'D', q: ['How sure can we be about anything?', '我们对任何事情能有多确定？'],
      o: [
        { t: ['We can reach certain knowledge if we reason carefully', '只要仔细推理，我们就能获得确定的知识'], v: 2, k: ['foundationalism'] },
        { t: ['We know a great deal, even if we are sometimes wrong', '我们知道很多，即使有时会犯错'], v: 1, k: ['common-sense-philosophy'] },
        { t: ['Most of our beliefs could be wrong; hold them lightly', '我们的大多数信念都可能是错的；不要抓得太紧'], v: -1, k: ['fallibilism'] },
        { t: ['Suspend judgement: every argument can be met by an equal one against it', '悬置判断：每一个论证都可以遇到一个同样有力的反论证'], v: -2, k: ['philosophical-scepticism', 'epoche'] }
      ] },
    { id: 'D2', a: 'D', q: ['Someone says: “Maybe this is all a dream.” You think…', '有人说：“也许这一切都是一场梦。”你想……'],
      o: [
        { t: ['That doubt can be answered: some things cannot be doubted', '这种怀疑可以回答：有些东西是无法怀疑的'], v: 2, k: ['cogito', 'dream-argument'] },
        { t: ['Doubting everything makes no sense; some things we simply have to stand on', '怀疑一切毫无意义；有些东西我们只能以之为立足点'], v: 1, k: ['hinge-propositions', 'moores-proof'] },
        { t: ['I can’t prove it isn’t, but I live as if it isn’t', '我无法证明不是，但我活得好像不是'], v: -1, k: ['philosophical-scepticism'] },
        { t: ['Maybe it is! Am I a person dreaming of a butterfly, or a butterfly dreaming of a person?', '也许是！我是梦见蝴蝶的人，还是梦见人的蝴蝶？'], v: -2, k: ['butterfly-dream'] }
      ] },
    { id: 'E1', a: 'E', q: ['When you make a choice, are you really free?', '当你作出选择时，你真的自由吗？'],
      o: [
        { t: ['Yes, completely: nothing forces me, and I am responsible for all I do', '是的，完全自由：没有什么强迫我，我为自己所做的一切负责'], v: 2, k: ['radical-freedom', 'libertarian-free-will'] },
        { t: ['Mostly: many things shape my choices, but I could still choose otherwise', '大体上是：很多东西影响我的选择，但我仍然可以作别的选择'], v: 1, k: ['free-will', 'agent-causation'] },
        { t: ['Free in the sense that I do what I want, though what I want has causes', '在我做我想做的事这个意义上是自由的，尽管我想要什么是有原因的'], v: -1, k: ['compatibilism'] },
        { t: ['No: everything, my choices included, follows necessarily from what came before', '不：一切，包括我的选择，都必然地出于之前发生的事'], v: -2, k: ['determinism', 'hard-determinism'] }
      ] },
    { id: 'E2', a: 'E', q: ['Someone with a terrible childhood commits a crime. Was it their choice?', '一个童年非常悲惨的人犯了罪。这是他的选择吗？'],
      o: [
        { t: ['Yes: whatever happened to them, they chose what to make of it', '是的：无论遭遇过什么，他选择了如何对待它'], v: 2, k: ['radical-freedom', 'bad-faith'] },
        { t: ['Partly: they could have done otherwise, but it was much harder for them', '部分是：他本可以不这样做，但对他来说要难得多'], v: 1, k: ['moral-luck'] },
        { t: ['Their past shaped them, but they did what they wanted, so they are still responsible', '他的过去塑造了他，但他做了他想做的事，所以他仍然负有责任'], v: -1, k: ['compatibilism'] },
        { t: ['It was caused, like everything else; understanding makes more sense than blame', '它是被引起的，就像其他一切一样；理解比责备更有意义'], v: -2, k: ['hard-determinism'] }
      ] },
    { id: 'F1', a: 'F', q: ['What are “you”, really?', '“你”究竟是什么？'],
      o: [
        { t: ['A soul, distinct from my body', '一个灵魂，与我的身体不同'], v: 2, k: ['substance-dualism', 'immortality-of-soul'] },
        { t: ['One self that stays the same through all my experiences', '一个在我所有经验中保持不变的自我'], v: 1, k: ['personal-identity'] },
        { t: ['A body, a brain and the story I tell about them', '一个身体、一个大脑，以及我讲述的关于它们的故事'], v: -1, k: ['materialism'] },
        { t: ['There is no fixed self, only a changing stream of experiences', '没有固定的自我，只有不断变化的经验之流'], v: -2, k: ['anatta', 'bundle-theory'] }
      ] },
    { id: 'F2', a: 'F', q: ['Is the you of ten years ago the same person as you now?', '十年前的你和现在的你是同一个人吗？'],
      o: [
        { t: ['Yes: the same soul or self, underneath all the changes', '是的：在所有变化之下，是同一个灵魂或自我'], v: 2, k: ['substance', 'personal-identity'] },
        { t: ['Yes, because I remember being that person', '是的，因为我记得曾是那个人'], v: 1, k: ['prince-and-cobbler'] },
        { t: ['Only loosely, the way a river keeps its name while its water changes', '只是在宽松的意义上，就像一条河的水变了，名字却不变'], v: -1, k: ['ship-of-theseus', 'panta-rhei'] },
        { t: ['No: there is no lasting self to be the same', '不是：根本没有一个持久的自我可以保持同一'], v: -2, k: ['anatta', 'bundle-theory'] }
      ] },
    { id: 'G1', a: 'G', q: ['Is there a God, or something sacred beyond the world?', '有神吗，或者世界之外有某种神圣的东西吗？'],
      o: [
        { t: ['Yes, and knowing it matters more than anything else', '有，而且认识它比任何事情都重要'], v: 2, k: ['faith-and-reason', 'five-ways'] },
        { t: ['Something like it, though perhaps not as religions describe it', '有类似的东西，尽管也许不像宗教描述的那样'], v: 1, k: ['deism'] },
        { t: ['I doubt it; I see no good evidence', '我怀疑；我看不到好的证据'], v: -1, k: ['agnosticism'] },
        { t: ['No: nature is all there is', '没有：自然就是一切'], v: -2, k: ['materialism', 'death-of-god'] }
      ] },
    { id: 'G2', a: 'G', q: ['How do God and nature relate?', '神与自然是什么关系？'],
      o: [
        { t: ['God created nature and stands above it', '神创造了自然，并超越于自然之上'], v: 2, k: ['cosmological-argument'] },
        { t: ['God’s order can be seen through nature and reason', '通过自然和理性可以看到神的秩序'], v: 1, k: ['natural-theology', 'natural-law'] },
        { t: ['God and nature are one and the same thing', '神与自然是同一个东西'], v: 0, k: ['pantheism'] },
        { t: ['Nature needs no god to explain it', '解释自然不需要神'], v: -2, k: ['materialism', 'god-of-the-gaps'] }
      ] },
    { id: 'H1', a: 'H', q: ['Is human nature basically good?', '人性本善吗？'],
      o: [
        { t: ['Yes: we are born with the beginnings of kindness, and only need to help them grow', '是的：我们生来就有善的萌芽，只需要帮助它们成长'], v: 2, k: ['four-sprouts'] },
        { t: ['Mostly good, but easily spoiled by society', '大体是善的，但很容易被社会败坏'], v: 1, k: ['state-of-nature'] },
        { t: ['Mostly selfish, but we can learn to be good', '大体是自私的，但我们可以学会向善'], v: -1, k: ['psychological-egoism'] },
        { t: ['Bad: goodness comes only from hard training or strong laws', '本性恶：善只来自刻苦的修习或严厉的法律'], v: -2, k: ['human-nature-bad'] }
      ] },
    { id: 'H2', a: 'H', q: ['With no laws or police for a whole month, most people would…', '如果整整一个月没有法律和警察，大多数人会……'],
      o: [
        { t: ['Help one another, as they always wanted to', '互相帮助，就像他们一直想做的那样'], v: 2, k: ['mutual-aid'] },
        { t: ['Mostly get along, with some trouble', '大体相安无事，会有些麻烦'], v: 1, k: ['state-of-nature'] },
        { t: ['Look after themselves and their own first', '先照顾自己和自己的人'], v: -1, k: ['psychological-egoism'] },
        { t: ['Fall into a war of all against all', '陷入一切人对一切人的战争'], v: -2, k: ['state-of-nature', 'social-contract'] }
      ] },
    { id: 'I1', a: 'I', q: ['Which is worse?', '哪个更糟？'],
      o: [
        { t: ['Disorder: without strong rule, everything falls apart', '无序：没有强有力的统治，一切都会崩溃'], v: 2, k: ['social-contract'] },
        { t: ['Weak, divided leadership', '软弱、分裂的领导'], v: 1, k: ['virtu'] },
        { t: ['A government that interferes too much in people’s lives', '一个过多干涉人们生活的政府'], v: -1, k: ['liberalism'] },
        { t: ['Any power over people that they did not freely accept', '任何未经人们自由接受的支配他们的权力'], v: -2, k: ['anarchism', 'consent-of-governed'] }
      ] },
    { id: 'I2', a: 'I', q: ['The government wants to ban a book it thinks is dangerous. You…', '政府想禁止一本它认为危险的书。你……'],
      o: [
        { t: ['Support it: rulers must guide what people believe, for the sake of peace', '支持：为了和平，统治者必须引导人们的信念'], v: 2, k: ['noble-lie'] },
        { t: ['Accept it, if the danger is real', '如果危险是真实的，就接受'], v: 1, k: ['paradox-of-tolerance'] },
        { t: ['Oppose it: bad ideas are best answered with better ones', '反对：回应坏观点的最好方式是更好的观点'], v: -1, k: ['free-speech'] },
        { t: ['Oppose it strongly: the state has no business deciding what we read', '强烈反对：国家无权决定我们读什么'], v: -2, k: ['harm-principle'] }
      ] },
    { id: 'J1', a: 'J', q: ['A small group owns most of the wealth. What do you think?', '一小群人拥有大部分财富。你怎么看？'],
      o: [
        { t: ['It is unjust: the economy should be run for everyone', '这是不公正的：经济应当为所有人运转'], v: 2, k: ['marxism', 'surplus-value'] },
        { t: ['Inequality is acceptable only if it also helps the worst off', '只有当不平等也有利于最不利者时，它才可以接受'], v: 1, k: ['difference-principle'] },
        { t: ['Some inequality is natural and fair', '一些不平等是自然而公平的'], v: -1, k: ['labour-theory-property'] },
        { t: ['If they gained it fairly, it is theirs; taking it to redistribute is wrong', '如果他们是公平获得的，那就是他们的；拿走它去再分配是错的'], v: -2, k: ['entitlement-theory', 'libertarianism'] }
      ] },
    { id: 'J2', a: 'J', q: ['What should happen to money you don’t need?', '你用不着的钱应该怎么处理？'],
      o: [
        { t: ['Most of it should go to people in great need', '大部分应当给予急需的人'], v: 2, k: ['effective-altruism', 'drowning-child'] },
        { t: ['Share some, and support fair taxes', '分出一些，并支持公平的税收'], v: 1, k: ['prioritarianism'] },
        { t: ['Spend it on family and friends', '花在家人和朋友身上'], v: -1, k: ['aristotelian-friendship'] },
        { t: ['Keep or invest it: you earned it', '留着或拿去投资：这是你挣来的'], v: -2, k: ['invisible-hand'] }
      ] },
    { id: 'K1', a: 'K', q: ['Life’s meaning is…', '人生的意义是……'],
      o: [
        { t: ['Given: our purpose within a larger order, of nature, Heaven or God', '被给予的：我们在一个更大的秩序（自然、天或神）中的目的'], v: 2, k: ['teleology', 'dao'] },
        { t: ['Found by living well, as the kind of being we are', '通过作为我们这样的存在者好好生活而找到'], v: 1, k: ['eudaimonia'] },
        { t: ['Not given: we have to make it ourselves', '不是被给予的：我们必须自己创造它'], v: -1, k: ['existentialism'] },
        { t: ['There is none, and we must live without one, with open eyes', '没有意义，我们必须睁着眼睛，在没有意义的情况下生活'], v: -2, k: ['absurdism', 'myth-of-sisyphus'] }
      ] },
    { id: 'K2', a: 'K', q: ['Looking up at the stars, you feel…', '仰望星空，你感到……'],
      o: [
        { t: ['That everything has its place in a great order', '一切都在一个伟大的秩序中有其位置'], v: 2, k: ['logos'] },
        { t: ['Wonder, and a wish to understand why it is all there', '惊奇，并想弄明白这一切为何存在'], v: 1, k: ['why-something'] },
        { t: ['That the universe doesn’t care, so we must care for each other', '宇宙并不在乎，所以我们必须彼此关心'], v: -1, k: ['revolt-camus'] },
        { t: ['That none of it means anything, which is strangely freeing', '这一切都没有任何意义，而这竟然让人感到自由'], v: -2, k: ['nihilism', 'absurdism'] }
      ] },
    { id: 'L1', a: 'L', q: ['When reason and feeling disagree, you should…', '当理性与情感相冲突时，你应该……'],
      o: [
        { t: ['Follow reason: feelings must be trained to obey it', '听从理性：情感必须被训练得服从理性'], v: 2, k: ['tripartite-soul', 'apatheia'] },
        { t: ['Mostly follow reason, but listen to what feelings tell you', '大体听从理性，但也倾听情感告诉你的东西'], v: 1, k: ['phronesis'] },
        { t: ['Mostly trust feeling: reason can’t tell you what to care about', '大体相信情感：理性无法告诉你该在乎什么'], v: -1, k: ['moral-sentimentalism'] },
        { t: ['Follow the heart: “reason is the slave of the passions”', '跟随内心：“理性是激情的奴隶”'], v: -2, k: ['humean-motivation'] }
      ] },
    { id: 'L2', a: 'L', q: ['The most important decisions in life come from…', '人生中最重要的决定来自……'],
      o: [
        { t: ['Calm, careful thinking', '冷静、仔细的思考'], v: 2, k: ['virtue-is-knowledge'] },
        { t: ['Thinking, plus experience of life', '思考，加上生活经验'], v: 1, k: ['phronesis'] },
        { t: ['Gut feeling, checked afterwards', '直觉，事后再检验'], v: -1, k: ['moral-intuitionism'] },
        { t: ['Passion and commitment: you cannot think your way into what matters most', '激情与投入：你无法靠思考进入最重要的东西'], v: -2, k: ['leap-of-faith', 'subjectivity-is-truth'] }
      ] },
    { id: 'M1', a: 'M', q: ['Old traditions and rituals are…', '古老的传统和礼仪是……'],
      o: [
        { t: ['Precious: they train us to be good and hold society together', '珍贵的：它们训练我们向善，并维系社会'], v: 2, k: ['li', 'conservatism'] },
        { t: ['Usually wise; change them slowly', '通常是明智的；要慢慢改变它们'], v: 1, k: ['conservatism'] },
        { t: ['Worth questioning; many are only habit', '值得质疑；很多只是习惯'], v: -1, k: ['appeal-to-tradition'] },
        { t: ['Mostly empty conventions that keep people in chains', '大多是束缚人们的空洞习俗'], v: -2, k: ['cynicism', 'genealogy'] }
      ] },
    { id: 'M2', a: 'M', q: ['Everyone around you follows a custom that seems pointless. You…', '你周围的每个人都遵循一种看似毫无意义的习俗。你……'],
      o: [
        { t: ['Follow it respectfully: there is probably wisdom in it', '恭敬地遵循：其中大概有智慧'], v: 2, k: ['li', 'xiao'] },
        { t: ['Follow it, but ask about its reasons', '遵循它，但询问它的理由'], v: 1, k: ['socratic-method'] },
        { t: ['Politely don’t follow it', '礼貌地不遵循'], v: -1, k: ['authenticity'] },
        { t: ['Mock it openly, to show how silly it is', '公开嘲笑它，让人看到它有多愚蠢'], v: -2, k: ['cynicism', 'parrhesia'] }
      ] },
    { id: 'N1', a: 'N', q: ['Where would you rather spend your energy?', '你更愿意把精力花在哪里？'],
      o: [
        { t: ['In public life: politics, debates, causes', '在公共生活中：政治、辩论、事业'], v: 2, k: ['political-animal'] },
        { t: ['Helping my community where I can', '尽我所能帮助我的社区'], v: 1, k: ['ren'] },
        { t: ['With a few good friends, away from the noise', '和几个好朋友在一起，远离喧嚣'], v: -1, k: ['aristotelian-friendship'] },
        { t: ['Living unnoticed, far from politics', '默默无闻地生活，远离政治'], v: -2, k: ['live-unnoticed', 'wu-wei'] }
      ] },
    { id: 'N2', a: 'N', q: ['A great injustice is happening in your country. You…', '你的国家正在发生一场巨大的不公。你……'],
      o: [
        { t: ['Join the struggle, whatever the risk', '投身斗争，无论有什么风险'], v: 2, k: ['civil-disobedience', 'revolt-camus'] },
        { t: ['Speak out and vote', '发声并投票'], v: 1, k: ['public-sphere'] },
        { t: ['Look after my own corner and do no harm', '照顾好自己的一隅，不做坏事'], v: -1, k: ['dichotomy-of-control'] },
        { t: ['Step back: the storms of the world pass, and peace is found within', '退后一步：世间的风暴会过去，平静在内心'], v: -2, k: ['ataraxia'] }
      ] },
    { id: 'O1', a: 'O', q: ['Overall, life is…', '总的来说，生活是……'],
      o: [
        { t: ['Wonderful, and worth saying yes to, pain and all', '美好的，值得肯定，连同痛苦一起'], v: 2, k: ['amor-fati'] },
        { t: ['Hard, but good', '艰难，但美好'], v: 1, k: ['eudaimonia'] },
        { t: ['Full of suffering, though there is a way out', '充满痛苦，尽管有一条出路'], v: -1, k: ['four-noble-truths'] },
        { t: ['Endless wanting and pain; it might be better not to exist', '无尽的欲求与痛苦；也许不存在会更好'], v: -2, k: ['world-as-will'] }
      ] },
    { id: 'O2', a: 'O', q: ['Would you live your whole life again, exactly the same, over and over forever?', '你愿意把整个人生一模一样地重新活一遍，永远一遍又一遍吗？'],
      o: [
        { t: ['Yes, gladly! I would want nothing to be different', '愿意，乐意之至！我不希望有任何不同'], v: 2, k: ['eternal-recurrence', 'amor-fati'] },
        { t: ['Yes, with a few regrets', '愿意，虽然有些遗憾'], v: 1, k: [] },
        { t: ['I’d rather not', '我宁愿不要'], v: -1, k: ['samsara'] },
        { t: ['That sounds like a nightmare', '那听起来像一场噩梦'], v: -2, k: ['world-as-will', 'samsara'] }
      ] },
    { id: 'P1', a: 'P', q: ['A stranger far away and your own cousin both need help, and you can only help one. You help…', '远方的一个陌生人和你自己的表亲都需要帮助，而你只能帮一个。你帮……'],
      o: [
        { t: ['Whoever needs it more: distance and family don’t change that', '更需要帮助的那个人：距离和亲属关系改变不了这一点'], v: 2, k: ['drowning-child', 'effective-altruism'] },
        { t: ['Usually the one in greater need, but family counts for something', '通常是更需要的人，但亲情也有一定分量'], v: 1, k: ['cosmopolitanism'] },
        { t: ['My cousin: we owe more to those close to us', '我的表亲：我们对亲近的人负有更多义务'], v: -1, k: ['care-ethics'] },
        { t: ['My cousin, of course: love begins at home and spreads outward', '当然是我的表亲：爱从家里开始，再向外推展'], v: -2, k: ['ren', 'xiao'] }
      ] },
    { id: 'P2', a: 'P', q: ['Are you first a citizen of your country, or of the world?', '你首先是你国家的公民，还是世界的公民？'],
      o: [
        { t: ['Of the world: every human being is my fellow citizen', '世界的：每个人都是我的同胞'], v: 2, k: ['cosmopolitanism'] },
        { t: ['Both, but the world comes first', '两者都是，但世界优先'], v: 1, k: ['human-rights'] },
        { t: ['My country first, then the world', '先是我的国家，然后是世界'], v: -1, k: ['nationalism'] },
        { t: ['My family and community first: “humanity” is too abstract', '先是我的家庭和社区：“人类”太抽象了'], v: -2, k: ['communitarianism'] }
      ] },
    { id: 'Q1', a: 'Q', q: ['Philosophy should…', '哲学应当……'],
      o: [
        { t: ['Build a complete system that explains everything', '建立一个解释一切的完整体系'], v: 2, k: ['absolute-idealism', 'rationalism'] },
        { t: ['Build careful theories, piece by piece', '一点一点地建立细致的理论'], v: 1, k: ['four-causes'] },
        { t: ['Keep asking questions; answers are always provisional', '不断提问；答案总是暂时的'], v: -1, k: ['socratic-method'] },
        { t: ['Dissolve puzzles that come from misusing language, and leave everything as it is', '消解因误用语言而产生的难题，让一切保持原样'], v: -2, k: ['language-games', 'ordinary-language-philosophy'] }
      ] },
    { id: 'Q2', a: 'Q', q: ['A big philosophical question puzzles you. Your first move is to…', '一个重大的哲学问题让你困惑。你的第一步是……'],
      o: [
        { t: ['Start from definitions and axioms and deduce the answer, like geometry', '像几何学一样，从定义和公理出发推导出答案'], v: 2, k: ['rationalism'] },
        { t: ['Collect what wise people have said, and test it carefully', '收集智者说过的话，并仔细检验'], v: 1, k: ['four-causes'] },
        { t: ['Find someone who claims to know, and question them', '找一个自称知道的人，向他提问'], v: -1, k: ['socratic-method', 'socratic-ignorance'] },
        { t: ['Look closely at how the words in it are actually used', '仔细看看其中的词实际上是怎样使用的'], v: -2, k: ['meaning-is-use'] }
      ] },
    { id: 'R1', a: 'R', q: ['Is there such a thing as “human nature”?', '有“人性”这种东西吗？'],
      o: [
        { t: ['Yes: a fixed human nature that shows us how to live', '有：一种固定的人性，告诉我们如何生活'], v: 2, k: ['natural-law', 'teleology'] },
        { t: ['Yes, though it can be shaped a great deal', '有，尽管它可以被极大地塑造'], v: 1, k: ['political-animal'] },
        { t: ['We are mostly shaped by history and society', '我们主要由历史和社会塑造'], v: -1, k: ['historical-materialism'] },
        { t: ['No: we exist first, and make ourselves through our choices', '没有：我们先存在，然后通过选择创造自己'], v: -2, k: ['existence-precedes-essence'] }
      ] },
    { id: 'R2', a: 'R', q: ['Which is closer to the truth?', '哪种说法更接近真相？'],
      o: [
        { t: ['People are basically the same in every age and place', '在任何时代和地方，人基本上都是一样的'], v: 2, k: ['natural-law'] },
        { t: ['People differ, but share a common core', '人各不相同，但有一个共同的核心'], v: 1, k: ['capabilities-approach'] },
        { t: ['People change hugely with their era and class', '人随着时代和阶级发生巨大的变化'], v: -1, k: ['base-superstructure'] },
        { t: ['There is no human nature, only a human situation each of us faces freely', '没有人性，只有每个人自由面对的人的处境'], v: -2, k: ['situation-sartre'] }
      ] },
    { id: 'T1', a: 'T', q: ['Why do people do wrong?', '人为什么作恶？'],
      o: [
        { t: ['Because they don’t know any better: no one does wrong on purpose', '因为他们不懂：没有人故意作恶'], v: 2, k: ['virtue-is-knowledge'] },
        { t: ['Mostly ignorance and thoughtlessness', '主要是无知和不思考'], v: 1, k: ['banality-of-evil'] },
        { t: ['Mostly weakness and selfish desire', '主要是软弱和自私的欲望'], v: -1, k: ['akrasia'] },
        { t: ['Because the will itself turns away from the good', '因为意志本身背离了善'], v: -2, k: ['evil-as-privation'] }
      ] },
    { id: 'T2', a: 'T', q: ['A clerk helped send thousands to their deaths by filling in forms and following orders. Was he a monster?', '一个文员通过填写表格、服从命令，参与把成千上万的人送向死亡。他是个恶魔吗？'],
      o: [
        { t: ['No: he never really thought about what he was doing, and that is the terrifying part', '不是：他从未真正思考过自己在做什么，而这正是可怕之处'], v: 2, k: ['banality-of-evil'] },
        { t: ['Mostly a coward who went along', '主要是一个随波逐流的懦夫'], v: 1, k: ['das-man'] },
        { t: ['He chose evil, whatever he tells himself', '无论他怎么对自己说，他选择了恶'], v: -1, k: ['bad-faith'] },
        { t: ['Yes: some people are simply wicked', '是的：有些人就是邪恶的'], v: -2, k: ['evil-as-privation'] }
      ] },
    { id: 'U1', a: 'U', q: ['The different roles of women and men are mostly…', '女性和男性的不同角色主要是……'],
      o: [
        { t: ['Made by society, and they should change', '由社会造成的，而且应当改变'], v: 2, k: ['woman-as-other', 'gender-performativity'] },
        { t: ['Partly natural, but women deserve exactly the same rights', '部分是自然的，但女性应当享有完全相同的权利'], v: 1, k: ['feminism'] },
        { t: ['Mostly natural, though both should be treated fairly', '主要是自然的，尽管两者都应受到公平对待'], v: -1, k: [] },
        { t: ['Natural, and society should respect them', '自然的，社会应当尊重它们'], v: -2, k: ['natural-law'] }
      ] },
    { id: 'U2', a: 'U', q: ['Should girls get exactly the same education as boys?', '女孩应当接受与男孩完全相同的教育吗？'],
      o: [
        { t: ['Yes, and the same chances to lead and rule', '应当，并且有同样的机会去领导和治理'], v: 2, k: ['feminism'] },
        { t: ['Yes, the same education, whatever they later choose', '应当，同样的教育，无论她们以后选择什么'], v: 1, k: ['feminism'] },
        { t: ['Mostly, with some differences suited to each', '大体上应当，但有一些适合各自的差别'], v: -1, k: [] },
        { t: ['No: each should be educated for their own role', '不应当：各自应当为自己的角色接受教育'], v: -2, k: [] }
      ] },
    { id: 'V1', a: 'V', q: ['When you die…', '当你死去……'],
      o: [
        { t: ['My soul goes on', '我的灵魂继续存在'], v: 2, k: ['immortality-of-soul'] },
        { t: ['Perhaps something goes on; I hope so', '也许有什么会继续；我希望如此'], v: 1, k: ['pascals-wager'] },
        { t: ['That is probably the end', '那大概就是终结'], v: -1, k: ['materialism'] },
        { t: ['That is the end, and it is nothing to fear: where death is, I am not', '那就是终结，没什么可怕的：死亡在时，我不在'], v: -2, k: ['death-is-nothing'] }
      ] },
    { id: 'V2', a: 'V', q: ['Does it matter for how we live whether there is a life after death?', '死后是否有来生，对我们如何生活重要吗？'],
      o: [
        { t: ['Yes: this life is a preparation for what comes after', '重要：今生是为来世做准备'], v: 2, k: ['immortality-of-soul'] },
        { t: ['It gives hope, and a reason to be good', '它给人希望，以及向善的理由'], v: 1, k: ['moral-argument'] },
        { t: ['Not much: we should be good either way', '不太重要：无论如何我们都应当向善'], v: -1, k: [] },
        { t: ['Hoping for another life distracts us from the only one we have', '寄望于另一种生命，会让我们分心，忽视我们唯一拥有的生命'], v: -2, k: ['death-of-god'] }
      ] },
    { id: 'W1', a: 'W', q: ['Do animals matter morally as much as people?', '在道德上，动物和人一样重要吗？'],
      o: [
        { t: ['Their suffering counts just as much: pain is pain, whoever feels it', '它们的痛苦同样重要：痛苦就是痛苦，无论谁感受到'], v: 2, k: ['speciesism', 'ahimsa'] },
        { t: ['They matter a lot, though not quite as much', '它们很重要，尽管不完全一样'], v: 1, k: ['animal-rights'] },
        { t: ['Less than people, but cruelty to them is still wrong', '不如人重要，但虐待它们仍然是错的'], v: -1, k: ['moral-status'] },
        { t: ['Our duties are to people; animals are more like complex machines', '我们的义务是对人的；动物更像是复杂的机器'], v: -2, k: ['animal-automata'] }
      ] },
    { id: 'X1', a: 'X', q: ['If every mind in the universe disappeared, what would be left?', '如果宇宙中所有的心灵都消失了，还会剩下什么？'],
      o: [
        { t: ['Nothing real: in the end, to exist is to be in or for a mind', '没有任何真实的东西：归根结底，存在就是在心灵之中或为心灵而存在'], v: 2, k: ['subjective-idealism', 'absolute-idealism'] },
        { t: ['Something, but not the world we know: space, time and colour come from the mind', '会剩下一些东西，但不是我们所知的世界：空间、时间和颜色来自心灵'], v: 1, k: ['phenomena-noumena', 'copernican-revolution'] },
        { t: ['The physical world, though perhaps without colours, sounds and smells', '物理世界，尽管也许没有颜色、声音和气味'], v: -1, k: ['primary-secondary-qualities'] },
        { t: ['Everything that is really there: atoms and empty space', '一切真正存在的东西：原子和虚空'], v: -2, k: ['atomism', 'materialism'] }
      ] },
    { id: 'X2', a: 'X', q: ['What is the world most deeply made of?', '世界最深处是由什么构成的？'],
      o: [
        { t: ['Spirit, reason or idea, slowly coming to know itself', '精神、理性或理念，逐渐认识它自身'], v: 2, k: ['absolute-idealism'] },
        { t: ['One reality with two sides: thought and extension, mind and matter', '一个具有两面的实在：思维与广延，心与物'], v: 0, k: ['monism'] },
        { t: ['Matter, though life and mind are real new levels built on it', '物质，尽管生命和心灵是建立在其上的真实的新层次'], v: -1, k: ['emergence'] },
        { t: ['Matter in motion, and nothing else', '运动中的物质，别无其他'], v: -2, k: ['materialism'] }
      ] },
    { id: 'X3', a: 'X', q: ['Your thoughts, or the table in front of you: which is more real?', '你的思想，还是你面前的桌子：哪个更真实？'],
      o: [
        { t: ['My thoughts: the table exists only as an idea in a mind', '我的思想：桌子只作为心灵中的观念而存在'], v: 2, k: ['subjective-idealism'] },
        { t: ['Both are real, but the mind shapes how the table appears', '两者都是真实的，但心灵塑造了桌子显现的方式'], v: 1, k: ['phenomena-noumena'] },
        { t: ['Both, equally: they are two different kinds of thing', '两者同样真实：它们是两种不同的东西'], v: 0, k: ['substance-dualism'] },
        { t: ['The table: thoughts are just the brain at work', '桌子：思想只是大脑在工作'], v: -2, k: ['identity-theory', 'physicalism'] }
      ] },
    { id: 'Y1', a: 'Y', q: ['Is the world really the way it looks to us?', '世界真的是我们看到的样子吗？'],
      o: [
        { t: ['Yes: in normal conditions we see things as they are', '是的：在正常情况下，我们看到的就是事物本身'], v: 2, k: ['direct-realism'] },
        { t: ['Roughly, and careful thinking can correct the senses', '大致如此，而仔细的思考可以纠正感官'], v: 1, k: ['scientific-realism'] },
        { t: ['We only perceive our own ideas of things, which match them only in part', '我们只感知到自己关于事物的观念，它们与事物只是部分相符'], v: -1, k: ['indirect-realism', 'sense-data'] },
        { t: ['We can never know things as they are in themselves, only as they appear to us', '我们永远无法认识事物本身，只能认识它们向我们显现的样子'], v: -2, k: ['phenomena-noumena'] }
      ] },
    { id: 'Y2', a: 'Y', q: ['Someone says there are as many truths as there are points of view. You say…', '有人说，有多少种观点，就有多少种真理。你说……'],
      o: [
        { t: ['Exactly: there are no facts, only interpretations', '正是如此：没有事实，只有解释'], v: -2, k: ['perspectivism'] },
        { t: ['Each view catches part of the truth, but none catches all of it', '每种观点都抓住了真理的一部分，但没有一种抓住全部'], v: -1, k: ['fallibilism'] },
        { t: ['Views differ, but some get closer to how things really are', '观点各不相同，但有些更接近事物的真实情况'], v: 1, k: ['correspondence-truth'] },
        { t: ['No: there is one truth, and reason can reach it', '不：只有一个真理，而理性能够抵达它'], v: 2, k: ['correspondence-truth', 'rationalism'] }
      ] },
    { id: 'W2', a: 'W', q: ['Is it wrong to eat meat?', '吃肉是错的吗？'],
      o: [
        { t: ['Yes, when it makes animals suffer and we could live well without it', '是的，当它让动物受苦而我们没有它也能活得很好时'], v: 2, k: ['speciesism'] },
        { t: ['Eat less of it, and only from animals that were treated well', '少吃一些，而且只吃受到善待的动物'], v: 1, k: ['animal-rights'] },
        { t: ['It is natural, though we should not be cruel', '这是自然的，尽管我们不应残忍'], v: -1, k: ['moral-status'] },
        { t: ['No: animals are there for our use', '不是：动物本来就是供我们使用的'], v: -2, k: ['animal-automata'] }
      ] }
  ],

  /* Short portraits for thinkers not covered in which-philosopher.js. */
  blurbs: {
    plato: ['You believe there is a truer, more perfect reality behind appearances, and that love and reason can lead us there. Like Plato, you would turn people from the shadows of the cave towards the light.', '你相信在表象背后有一个更真实、更完美的实在，而爱与理性可以引领我们抵达那里。和柏拉图一样，你想让人们从洞穴中的影子转向光明。'],
    diogenes: ['You have no patience for empty convention and you say what you think, even to the powerful. Like Diogenes the Cynic, you would rather live simply and freely than comfortably and falsely.', '你对空洞的习俗毫无耐心，即使面对权贵也直言不讳。和犬儒派的第欧根尼一样，你宁愿简单而自由地生活，也不愿舒适而虚伪地生活。'],
    mencius: ['You trust that people are born with the beginnings of goodness, like the alarm anyone feels on seeing a child about to fall into a well. Like Mencius, you think rulers must care for the people, or lose the right to rule.', '你相信人生来就有善的萌芽，就像任何人看见孩子将要掉进井里时都会感到的惊惧与恻隐。和孟子一样，你认为统治者必须关怀人民，否则就会失去统治的权利。'],
    xunzi: ['You think goodness does not come naturally: it is built, like a straight board from a crooked one, through ritual, teachers and hard practice. Like Xunzi, you trust education and good forms more than inborn kindness.', '你认为善不是自然而来的：它是被造就的，就像把弯曲的木材矫直一样，要通过礼、师长和刻苦的修习。和荀子一样，你相信教育和良好的规范，胜过相信天生的善良。'],
    mozi: ['You think we should care for everyone impartially and judge every practice by whether it benefits people. Like Mozi, you have little patience for costly rituals and none for aggressive war.', '你认为我们应当无差别地关爱每一个人，并以是否有利于人民来评判每一种做法。和墨子一样，你对耗费巨大的礼仪缺乏耐心，对侵略战争则毫不容忍。'],
    'han-fei': ['You take people as they are: moved by reward and punishment more than by fine words. Like Han Fei, you trust clear laws, firmly applied, more than the virtue of rulers.', '你按人们的本来面目看待他们：他们更多受赏罚驱动，而不是受漂亮话驱动。和韩非一样，你相信明确而严格执行的法律，胜过相信统治者的德行。'],
    zhuangzi: ['You see the world with humour and wonder, and you doubt that any one point of view is the final word. Like Zhuangzi, you would rather wander freely than be useful and tied down.', '你以幽默和好奇看待世界，怀疑任何一种观点就是最终的定论。和庄子一样，你宁愿逍遥自在，也不愿有用却受束缚。'],
    'wang-yangming': ['You believe everyone has an inborn knowledge of the good, and that really knowing something means acting on it. Like Wang Yangming, you look for the truth in your own heart-mind, and then put it to work.', '你相信每个人都有天生的良知，而真正知道某事就意味着去践行它。和王阳明一样，你在自己的心中寻找真理，然后付诸行动。'],
    avicenna: ['You trust reason to reach the deepest truths, about the soul and about a necessary being on which everything depends. Like Avicenna, you are sure that you would know you exist even if you could sense nothing at all.', '你相信理性能抵达最深的真理：关于灵魂，以及关于一切所依赖的必然存在者。和阿维森纳一样，你确信即使什么都感觉不到，你也会知道自己存在。'],
    montaigne: ['You are curious about everything, especially yourself, and you are wary of anyone who is too sure. Like Montaigne, you ask “What do I know?” and prefer a quiet life of reading and reflection.', '你对一切都充满好奇，尤其是对你自己，你对任何过于确信的人都保持警惕。和蒙田一样，你会问“我知道什么？”，并且喜欢阅读与沉思的安静生活。'],
    machiavelli: ['You look at politics as it is, not as it should be: people are often fickle and self-seeking, and leaders must judge actions by their effects. Like Machiavelli, you value a leader’s skill and nerve (virtù) in facing fortune.', '你按政治的本来面目而不是应然面目来看待它：人往往善变而自私，领导者必须根据行为的效果来判断。和马基雅维利一样，你看重领导者面对命运时的才干与魄力（virtù）。'],
    hobbes: ['You take a hard-headed view of human beings: without a strong common power, life would be “solitary, poor, nasty, brutish, and short”. Like Hobbes, you value peace and order above almost everything.', '你对人性持冷静务实的看法：没有一个强大的共同权力，生活将是“孤独、贫困、卑污、残忍而短寿的”。和霍布斯一样，你把和平与秩序看得几乎高于一切。'],
    pascal: ['You think the heart has reasons that reason does not know, and that we cannot avoid betting our lives on what we believe. Like Pascal, you feel both how great and how fragile human beings are.', '你认为心有其理，是理性所不知道的，而我们无法避免把人生押在自己所信的东西上。和帕斯卡一样，你同时感受到人是多么伟大，又多么脆弱。'],
    spinoza: ['You see everything as part of one great whole, and you look for peace in understanding rather than in hoping or fearing. Like Spinoza, you think freedom comes from understanding why things happen.', '你把一切看作一个伟大整体的一部分，在理解而不是希望或恐惧中寻找平静。和斯宾诺莎一样，你认为自由来自理解事物为何发生。'],
    locke: ['You think our ideas come from experience, that people have natural rights to life, liberty and property, and that government needs the consent of the governed. Like John Locke, you value reason, toleration and limited power.', '你认为我们的观念来自经验，人对生命、自由和财产拥有自然权利，而政府需要被统治者的同意。和约翰·洛克一样，你看重理性、宽容和有限的权力。'],
    rousseau: ['You believe people are good by nature but are spoiled by vanity, inequality and bad institutions. Like Rousseau, you want free citizens who make the laws they live under.', '你相信人天性是善的，却被虚荣、不平等和糟糕的制度所败坏。和卢梭一样，你希望自由的公民来制定他们所遵守的法律。'],
    bentham: ['You think the right thing to do is whatever brings the greatest happiness, and that every being who can suffer counts. Like Jeremy Bentham, you would reform any law or custom that fails this test.', '你认为正确的做法就是带来最大幸福的做法，而每一个能够受苦的存在都应当被计算在内。和杰里米·边沁一样，你会改革任何经不起这一检验的法律或习俗。'],
    wollstonecraft: ['You believe reason belongs to everyone, and that women and men deserve the same education and the same rights. Like Mary Wollstonecraft, you want people to be judged by their minds and character.', '你相信理性属于每一个人，女性和男性应当享有同样的教育和同样的权利。和玛丽·沃斯通克拉夫特一样，你希望人们以心智和品格被评判。'],
    hegel: ['You see history as the story of freedom slowly coming to know itself, and you want to grasp how everything fits into one developing whole. Like Hegel, you think the truth is the whole.', '你把历史看作自由逐渐认识自身的故事，你想把握一切如何融入一个不断发展的整体。和黑格尔一样，你认为真理是整体。'],
    schopenhauer: ['You see how restless and endless our wanting is, and you find relief in art, music and compassion. Like Schopenhauer, you think compassion for all living things is the basis of morality.', '你看到我们的欲求是多么不安、无穷无尽，你在艺术、音乐和同情中找到解脱。和叔本华一样，你认为对一切生灵的同情是道德的基础。'],
    berkeley: ['You think that to be is to be perceived: the things around you are real, but they are ideas, kept in being by minds and in the end by God. Like George Berkeley, you trust experience and common sense, and see no need for an unseen “matter” behind them.', '你认为存在就是被感知：你周围的事物是真实的，但它们是观念，由心灵、并最终由神维持其存在。和乔治·贝克莱一样，你相信经验和常识，认为在它们背后不需要一种看不见的“物质”。'],
    leibniz: ['You believe everything has a reason, that reality is made of countless simple, mind-like units, and that this is the best of all possible worlds. Like Leibniz, you want to bring logic, science and God into one harmonious picture.', '你相信凡事皆有理由，实在由无数单纯的、类似心灵的单元构成，而这个世界是一切可能世界中最好的。和莱布尼茨一样，你想把逻辑、科学和神融入一幅和谐的图景。'],
    peirce: ['You think we find the truth by inquiring together and correcting our mistakes, never by being certain. Like Charles Sanders Peirce, you suspect that matter itself may be a kind of mind that has settled into habits.', '你认为我们是通过共同探究、纠正错误来找到真理的，而不是靠确定无疑。和查尔斯·桑德斯·皮尔士一样，你猜想物质本身也许是一种已经固化为习惯的心灵。'],
    moore: ['You trust common sense: you know you have hands, and no clever argument will talk you out of it. Like G. E. Moore, you prefer careful, plain analysis, and you value friendship and beauty above all.', '你相信常识：你知道自己有手，没有任何巧妙的论证能让你放弃这一点。和G. E. 摩尔一样，你喜欢细致而朴实的分析，并把友谊和美看得高于一切。'],
    russell: ['You want clear thinking, evidence and logic, and you are not afraid to challenge custom, religion or governments. Like Bertrand Russell, you think “the good life is one inspired by love and guided by knowledge”.', '你追求清晰的思考、证据和逻辑，不怕挑战习俗、宗教或政府。和伯特兰·罗素一样，你认为“美好的生活是由爱激发、由知识引导的生活”。'],
    plotinus: ['You sense that everything flows from one source beyond all words, and that the soul can turn inward and return to it. Like Plotinus, you value contemplation above the busy world.', '你感到万物都源于一个超越一切言语的本源，而灵魂可以转向内心，回归于它。和普罗提诺一样，你把沉思看得高于忙碌的尘世。'],
    kropotkin: ['You think cooperation, not just competition, drives life and progress, and that people can organise themselves freely without rulers. Like Kropotkin, you trust mutual aid more than the state.', '你认为驱动生命和进步的不只是竞争，还有合作，人们可以在没有统治者的情况下自由地组织起来。和克鲁泡特金一样，你相信互助胜过相信国家。'],
    james: ['You judge ideas by the difference they make in life, and you think we sometimes have the right to believe before all the evidence is in. Like William James, you are open-minded, warm and practical.', '你根据观念在生活中造成的差别来评判它们，并认为我们有时有权在证据齐备之前就去相信。和威廉·詹姆士一样，你思想开放、热情而务实。'],
    dewey: ['You see thinking as a tool for solving real problems together, and democracy as a way of life, not just a way of voting. Like John Dewey, you learn by doing and keep testing your ideas.', '你把思考看作共同解决实际问题的工具，把民主看作一种生活方式，而不只是一种投票方式。和约翰·杜威一样，你在做中学，并不断检验你的观念。'],
    gandhi: ['You hold to truth and non-violence even when it is hard, and you believe the way you struggle matters as much as what you win. Like Gandhi, you want change that begins with yourself.', '即使很艰难，你也坚持真理与非暴力，你相信斗争的方式与赢得什么同样重要。和甘地一样，你希望改变从自己开始。'],
    wittgenstein: ['You suspect that many deep puzzles come from the way we use words, and you would rather look closely than build theories. Like Wittgenstein, you think the meaning of a word lies in its use.', '你怀疑许多深奥的难题来自我们使用语言的方式，你宁愿仔细观察，而不是构建理论。和维特根斯坦一样，你认为词的意义在于它的用法。'],
    sartre: ['You believe we are “condemned to be free”: nothing decides for us, and excuses are a way of hiding. Like Sartre, you think we are defined by what we do.', '你相信我们“被判定为自由的”：没有什么替我们作决定，借口只是一种逃避。和萨特一样，你认为我们由我们的所作所为来定义。'],
    arendt: ['You care about thinking for yourself and acting together with others in public. Like Hannah Arendt, you know that great evil can come from people who simply stop thinking.', '你重视独立思考，以及与他人在公共领域中共同行动。和汉娜·阿伦特一样，你知道巨大的恶可能来自那些只是停止了思考的人。'],
    singer: ['You think suffering matters wherever it happens and whoever feels it, and that we should do the most good we can. Like Peter Singer, you take the child drowning in front of you and the one far away equally seriously.', '你认为痛苦无论发生在哪里、无论谁感受到，都同样重要，而我们应当尽己所能做最多的好事。和彼得·辛格一样，你同样认真地对待眼前溺水的孩子和远方的孩子。']
  }
};
