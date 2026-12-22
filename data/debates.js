/* Great debates: two thinkers side by side on one question.
   Each side: p (thinker id), stance, three points, and an optional quote with its source.
   Quotes are only included where the wording and source are well established; otherwise the
   points paraphrase. k = related dictionary entries, c = category. */
EM.debates = [
  { id: 'lying-murderer', c: 'ethics', k: ['lying', 'murderer-at-the-door', 'categorical-imperative', 'utilitarianism'],
    q: ['May you lie to a murderer who asks where your friend is hiding?', '凶手问你朋友藏在哪里时，你可以撒谎吗？'],
    intro: ['A friend runs into your house to hide. A man with a knife knocks and asks if your friend is inside. Kant discussed this very case in 1797, replying to the French writer Benjamin Constant.',
      '一位朋友跑进你家躲藏。一个拿刀的人敲门，问你朋友是否在里面。康德在1797年回应法国作家本杰明·贡斯当时，讨论的正是这个案例。'],
    a: { p: 'kant', stance: ['No. Lying is always wrong, whatever the consequences.', '不可以。无论后果如何，撒谎总是错的。'],
      points: [
        ['A maxim of lying when convenient cannot be willed as a universal law: if everyone lied, no one would believe statements, and lying itself would be impossible.', '“在方便时撒谎”这条准则无法被意愿为普遍法则：如果人人都撒谎，就没有人会相信任何陈述，撒谎本身也就不可能了。'],
        ['Lying treats the person deceived merely as a means, steering them by falsehood instead of reason.', '撒谎仅仅把被欺骗者当作手段，用谎言而非理性来操纵他。'],
        ['You are responsible for the results of a lie but not for what the murderer freely does after you tell the truth. Your friend might, for instance, have slipped out and met the murderer because of your lie.', '你要对谎言的后果负责，但不必为你说真话后凶手自由做出的行为负责。比如，你朋友可能已经溜了出去，恰恰因为你的谎言而撞上凶手。']],
      quote: { t: ['To be truthful (honest) in all declarations is, therefore, a sacred command of reason prescribing unconditionally, one not to be restricted by any conveniences.', '因此，在一切陈述中都要诚实（坦率），这是理性的一条神圣命令，无条件地发布，不受任何便利的限制。'],
        w: ['On a Supposed Right to Lie from Philanthropy (1797)', '《论出于人类之爱而说谎的所谓权利》（1797年）'] } },
    b: { p: 'mill', stance: ['Yes. A rule against lying matters because of its results, and here the results demand an exception.', '可以。反对撒谎的规则之所以重要，在于它的后果，而此处的后果要求一个例外。'],
      points: [
        ['What makes an act right is that it tends to promote happiness; saving an innocent life outweighs the harm of one lie.', '使一个行为正确的，是它倾向于促进幸福；挽救一条无辜生命的分量远超一次撒谎的害处。'],
        ['Mill agreed that truthfulness is very important, because trust in each other’s word is one of the most useful things a society has.', '密尔同意诚实非常重要，因为对彼此言辞的信任是一个社会所拥有的最有用的东西之一。'],
        ['He also said that even this rule admits of exceptions, such as withholding information from a malefactor, and that the exceptions should be clearly marked out.', '但他也说，即使这条规则也容许例外，例如对作恶者隐瞒信息，而且这些例外应当被明确划定。']] } },

  { id: 'human-nature', c: 'eastern', k: ['four-sprouts', 'human-nature-bad', 'ren', 'li'],
    q: ['Are human beings good by nature?', '人性本善吗？'],
    intro: ['Two great Confucians of the Warring States period agreed that people should become good through learning and ritual. They disagreed about what we start with.',
      '战国时期的两位大儒都同意，人应当通过学习和礼来变得善良。他们的分歧在于我们的起点是什么。'],
    a: { p: 'mencius', stance: ['Yes. We are born with the sprouts of goodness, which need only to be cultivated.', '是的。我们生来就有善的萌芽，只需要培养。'],
      points: [
        ['Anyone who suddenly sees a child about to fall into a well feels alarm and compassion, not for any reward or reputation. This shows the heart of compassion is innate.', '任何人突然看到一个孩子将要掉进井里，都会感到惊惧和怜悯，这不是为了任何回报或名声。这表明恻隐之心是天生的。'],
        ['There are four sprouts: compassion, shame, deference and the sense of right and wrong. They grow into benevolence, righteousness, ritual propriety and wisdom.', '有四端：恻隐、羞恶、辞让、是非之心。它们分别发展为仁、义、礼、智。'],
        ['When people do bad things, it is because their nature was damaged, like Ox Mountain, whose trees were cut down and whose new shoots were eaten by grazing animals.', '人做坏事，是因为本性受到了损害，就像牛山，树木被砍伐，新芽又被牛羊吃掉。']],
      quote: { t: ['Human nature’s being good is like water’s tending downward.', '人性之善也，犹水之就下也。'], w: ['Mencius 6A2', '《孟子·告子上》'] } },
    b: { p: 'xunzi', stance: ['No. Our nature is bad; goodness is the result of deliberate effort.', '不。人性是恶的；善是刻意努力的结果。'],
      points: [
        ['Left to follow our nature, we are born with a love of profit, envy and the desires of the senses, which lead to strife and disorder.', '如果顺从本性，我们生来就好利、嫉妒、有耳目之欲，这会导致争夺和混乱。'],
        ['Just as warped wood must be steamed and pressed to become straight, people need teachers, rituals and laws to become good.', '就像弯曲的木头必须经过蒸烤矫正才能变直，人需要师法、礼义和法度才能变善。'],
        ['The rituals were invented by the sage kings to divide and satisfy desires so that people would not fight. Anyone, even an ordinary person in the street, can become a sage through effort.', '礼是先王制定的，用来分配和满足欲望，使人们不至于争斗。任何人，即使是“涂之人”，都可以通过努力成为大禹那样的圣人。']],
      quote: { t: ['Human nature is bad; its goodness is the result of deliberate effort.', '人之性恶，其善者伪也。'], w: ['Xunzi, chapter 23 (“Human Nature Is Bad”)', '《荀子·性恶》'] } } },

  { id: 'state-of-nature', c: 'political', k: ['state-of-nature', 'social-contract', 'general-will', 'natural-rights'],
    q: ['What would life be like without government?', '没有政府的生活会是什么样子？'],
    intro: ['Social contract thinkers imagined a “state of nature” before any state existed, to work out why we should obey one. Two of them drew opposite pictures.',
      '社会契约论者设想出一种在任何国家存在之前的“自然状态”，以弄清我们为什么应当服从国家。其中两位描绘了截然相反的图景。'],
    a: { p: 'hobbes', stance: ['A war of all against all. Only a strong sovereign can save us from it.', '一场所有人反对所有人的战争。只有强大的主权者才能使我们免于此。'],
      points: [
        ['People are roughly equal in strength, so anyone can kill anyone. Competition, fear and the desire for glory make each person a threat to every other.', '人在力量上大致平等，所以任何人都能杀死任何人。竞争、恐惧和对荣誉的渴望使每个人都对其他人构成威胁。'],
        ['Without a common power to keep everyone in awe, there is no industry, no culture and no safety.', '没有一个使所有人都敬畏的共同权力，就没有产业、没有文化，也没有安全。'],
        ['Rational people would therefore give up their natural liberty to an absolute sovereign, the “Leviathan”, in exchange for peace.', '因此，理性的人会把自己的自然自由交给一个绝对的主权者，即“利维坦”，以换取和平。']],
      quote: { t: ['…and the life of man, solitary, poor, nasty, brutish, and short.', '……人的生活孤独、贫困、卑污、残忍而短寿。'], w: ['Leviathan (1651), chapter 13', '《利维坦》（1651年）第十三章'] } },
    b: { p: 'rousseau', stance: ['Fairly peaceful. It is society, with property and inequality, that corrupts us.', '相当和平。是带有财产与不平等的社会腐化了我们。'],
      points: [
        ['Natural humans were solitary but not warlike: they had self-love (amour de soi) and pity for others’ suffering.', '自然状态中的人是孤独的，但并不好战：他们有自爱（amour de soi），也会怜悯他人的痛苦。'],
        ['The trouble began when someone first fenced off land and said “This is mine”, and others believed him. Property brought inequality, vanity (amour-propre) and conflict.', '麻烦始于有人第一次圈起一块地，说“这是我的”，而别人竟然相信了他。财产带来了不平等、虚荣（amour-propre）和冲突。'],
        ['The answer is not a master but a just social contract in which each person obeys the general will and so remains as free as before.', '出路不是一个主人，而是一个公正的社会契约：每个人都服从公意，因而依然像以前一样自由。']],
      quote: { t: ['Man is born free, and everywhere he is in chains.', '人生而自由，却无往不在枷锁之中。'], w: ['The Social Contract (1762), book 1, chapter 1', '《社会契约论》（1762年）第一卷第一章'] } } },

  { id: 'justice-redistribution', c: 'political', k: ['veil-of-ignorance', 'difference-principle', 'entitlement-theory', 'libertarianism'],
    q: ['Is it just for the state to tax the rich to help the poor?', '国家向富人征税来帮助穷人是正义的吗？'],
    intro: ['Two Harvard colleagues gave the most influential answers of the twentieth century: Rawls in A Theory of Justice (1971) and Nozick in Anarchy, State, and Utopia (1974).',
      '两位哈佛同事给出了二十世纪最具影响力的回答：罗尔斯的《正义论》（1971年）和诺齐克的《无政府、国家与乌托邦》（1974年）。'],
    a: { p: 'rawls', stance: ['Yes, within limits. Inequalities are just only if they benefit the worst off.', '是的，在一定限度内。不平等只有在有利于最不利者时才是正义的。'],
      points: [
        ['Imagine choosing the rules of society behind a “veil of ignorance”, not knowing whether you will be rich or poor, talented or not.', '想象你在“无知之幕”背后选择社会规则，不知道自己将是富是穷、是否有天赋。'],
        ['You would choose equal basic liberties for all, fair equality of opportunity, and the difference principle: inequalities only if they make the least advantaged better off.', '你会选择人人享有平等的基本自由、公平的机会平等，以及差别原则：只有在使最不利者境况更好时，不平等才被允许。'],
        ['No one deserves their natural talents or the family they were born into, so the rewards they bring are not simply theirs by right.', '没有人应得自己的天赋或出身家庭，所以这些东西带来的回报并不单纯是他们理所应得的。']],
      quote: { t: ['Justice is the first virtue of social institutions, as truth is of systems of thought.', '正义是社会制度的首要德性，正如真理是思想体系的首要德性。'], w: ['A Theory of Justice (1971), section 1', '《正义论》（1971年）第一节'] } },
    b: { p: 'nozick', stance: ['No. Taxing earnings to redistribute them violates people’s rights.', '不。为再分配而对收入征税侵犯了人们的权利。'],
      points: [
        ['A distribution is just if it arose from just acquisition and voluntary transfers, whatever pattern results (the entitlement theory).', '只要一种分配源于正当的获取和自愿的转让，无论结果呈现何种模式，它都是正义的（资格理论）。'],
        ['The Wilt Chamberlain example: if fans freely pay to watch a great player and he becomes rich, no one has been wronged. Keeping any pattern would require constantly interfering with free choices.', '张伯伦的例子：如果球迷自愿付钱观看一位伟大的球员，他因此变得富有，没有人受到不公。要维持任何一种模式，就需要不断干涉自由选择。'],
        ['Taxation of earnings from labour is on a par with forced labour, because it takes the fruits of some of a person’s hours of work.', '对劳动所得征税等同于强迫劳动，因为它拿走了一个人若干小时劳动的成果。']],
      quote: { t: ['Individuals have rights, and there are things no person or group may do to them (without violating their rights).', '个人拥有权利，有些事情是任何人或任何群体都不能对他们做的（否则就会侵犯他们的权利）。'], w: ['Anarchy, State, and Utopia (1974), preface', '《无政府、国家与乌托邦》（1974年）序言'] } } },

  { id: 'innate-ideas', c: 'epistemology', k: ['innate-ideas', 'tabula-rasa', 'rationalism', 'empiricism'],
    q: ['Are we born with some knowledge?', '我们生来就拥有某些知识吗？'],
    intro: ['The great split of early modern philosophy: rationalists held that reason gives us knowledge independent of experience; empiricists held that all our ideas come from experience.',
      '近代早期哲学的大分裂：理性主义者认为理性给予我们独立于经验的知识；经验主义者认为我们所有的观念都来自经验。'],
    a: { p: 'descartes', stance: ['Yes. Some ideas, like God, the self and mathematical truths, are innate.', '是的。有些观念，例如上帝、自我和数学真理，是天赋的。'],
      points: [
        ['The senses can deceive us; only clear and distinct ideas grasped by reason are certain.', '感官会欺骗我们；只有理性把握的清楚明白的观念才是确定的。'],
        ['The idea of a perfect, infinite God could not have come from finite experience, so it must have been placed in us.', '一个完满、无限的上帝的观念不可能来自有限的经验，所以它必定是被放在我们心中的。'],
        ['A piece of wax changes shape, smell and colour by the fire, yet we know it is the same wax. That knowledge comes from the mind, not the senses.', '一块蜡在火边改变了形状、气味和颜色，但我们知道它还是同一块蜡。这种认识来自心灵，而不是感官。']] },
    b: { p: 'locke', stance: ['No. The mind starts as blank paper; all ideas come from experience.', '不。心灵最初是一张白纸；一切观念都来自经验。'],
      points: [
        ['If there were innate principles, children and “idiots” would know them, but they plainly do not.', '如果存在天赋原则，儿童和“白痴”就会知道它们，但他们显然不知道。'],
        ['All ideas come from sensation (the outer senses) or reflection (noticing the workings of our own mind).', '一切观念都来自感觉（外部感官）或反省（觉察我们自己心灵的运作）。'],
        ['Complex ideas, even that of God, are built by the mind out of simple ideas from experience.', '复杂观念，甚至上帝的观念，都是心灵用来自经验的简单观念构造出来的。']],
      quote: { t: ['Let us then suppose the mind to be, as we say, white paper, void of all characters, without any ideas.', '那么让我们假设心灵如我们所说的，是一张白纸，没有任何字迹，没有任何观念。'], w: ['An Essay Concerning Human Understanding (1689), book 2, chapter 1', '《人类理解论》（1689年）第二卷第一章'] } } },

  { id: 'mind-body', c: 'mind', k: ['substance-dualism', 'ghost-in-the-machine', 'behaviourism', 'physicalism'],
    q: ['Is the mind something separate from the body?', '心灵是独立于身体的东西吗？'],
    intro: ['Descartes set the terms of the mind–body problem in 1641. Three centuries later Gilbert Ryle called his picture “the dogma of the Ghost in the Machine”.',
      '笛卡尔在1641年确立了心身问题的框架。三个世纪后，吉尔伯特·赖尔把他的图景称为“机器中的幽灵的教条”。'],
    a: { p: 'descartes', stance: ['Yes. The mind is a thinking thing, distinct from the extended body.', '是的。心灵是一个思维的东西，区别于有广延的身体。'],
      points: [
        ['I can doubt that I have a body, but I cannot doubt that I think. So my essence is thinking.', '我可以怀疑自己有身体，但我不能怀疑自己在思考。所以我的本质是思维。'],
        ['The body is divisible into parts; the mind is not. Things with different properties cannot be the same thing.', '身体可以分割成部分；心灵则不能。具有不同属性的东西不可能是同一个东西。'],
        ['Mind and body still interact closely: I am not in my body like a pilot in a ship, but joined to it very closely.', '心灵与身体仍然紧密互动：我不像领航员在船里那样在我的身体里，而是与它紧密结合在一起。']] },
    b: { p: 'ryle', stance: ['No. Talk of a separate mind is a “category mistake”.', '不。谈论一个独立的心灵是一种“范畴错误”。'],
      points: [
        ['A visitor shown the colleges, libraries and labs of Oxford who then asks “But where is the University?” makes a category mistake. So does someone who looks for the mind as an extra thing beside behaviour.', '一位参观者看过了牛津的学院、图书馆和实验室后问：“可是大学在哪里？”他犯了范畴错误。把心灵当作行为之外的另一样东西来寻找的人，也犯了同样的错误。'],
        ['To say someone is intelligent or vain is to say how they tend to act in various situations, not to describe hidden inner events.', '说某人聪明或虚荣，是在说他在各种情境中倾向于如何行动，而不是在描述隐藏的内在事件。'],
        ['The Cartesian picture makes it a mystery how we ever know other people’s minds; on Ryle’s view, we see them in what people do.', '笛卡尔的图景使我们如何认识他人的心灵成了一个谜；在赖尔看来，我们在人们的所作所为中就能看到他们的心灵。']],
      quote: { t: ['…the dogma of the Ghost in the Machine.', '……机器中的幽灵的教条。'], w: ['The Concept of Mind (1949), chapter 1', '《心的概念》（1949年）第一章'] } } },

  { id: 'problem-of-evil-debate', c: 'religion', k: ['problem-of-evil', 'theodicy', 'best-possible-world'],
    q: ['Can a good God allow so much suffering?', '一位善良的上帝能允许如此多的苦难吗？'],
    intro: ['Leibniz coined the word “theodicy” for his defence of God in 1710. Hume put the problem in its sharpest form in his Dialogues, published in 1779, three years after his death.',
      '莱布尼茨在1710年为他对上帝的辩护创造了“神义论”一词。休谟在1779年（他去世三年后）出版的《自然宗教对话录》中把这个问题表述得最为尖锐。'],
    a: { p: 'leibniz', stance: ['Yes. This is the best of all possible worlds, evils included.', '能。这是所有可能世界中最好的一个，恶也包括在内。'],
      points: [
        ['God, being perfectly wise, good and powerful, must have chosen the best possible world from among all the worlds he could create.', '上帝是全智、全善、全能的，必定从他能创造的一切世界中选择了最好的那个。'],
        ['A world with some evil may be better overall than any world without it, just as a shadow can make a painting more beautiful.', '一个含有某些恶的世界在整体上可能比任何没有恶的世界都更好，正如阴影能使一幅画更美。'],
        ['We see only a tiny part of the universe and cannot judge the whole from it.', '我们只看到宇宙的极小部分，无法以此判断整体。']] },
    b: { p: 'hume', stance: ['Doubtful. The world we see gives no grounds to infer a good and powerful God.', '值得怀疑。我们看到的世界并不能让我们推断出一位善良而全能的上帝。'],
      points: [
        ['Philo repeats Epicurus’s old questions: Is God willing to prevent evil but not able? Then he is impotent. Able but not willing? Then he is malevolent. Both? Whence then is evil?', '斐罗重复了伊壁鸠鲁的老问题：上帝愿意阻止恶却不能吗？那他就是无能的。能却不愿意吗？那他就是恶意的。既能又愿意吗？那么恶从何而来？'],
        ['Even if suffering could be reconciled with God, we could never infer a good God from a world so full of it.', '即使苦难能与上帝相调和，我们也永远无法从一个充满苦难的世界推断出一位善良的上帝。'],
        ['Much suffering seems unnecessary: the world could run on general laws with less pain, fewer disasters and kinder natures.', '许多苦难似乎是不必要的：世界可以按照一般法则运行，而痛苦更少、灾难更少、天性更仁慈。']],
      quote: { t: ['Is he willing to prevent evil, but not able? then is he impotent. Is he able, but not willing? then is he malevolent. Is he both able and willing? whence then is evil?', '他愿意阻止恶却不能吗？那他就是无能的。他能却不愿意吗？那他就是恶意的。他既能又愿意吗？那么恶从何而来？'], w: ['Dialogues Concerning Natural Religion (1779), part 10, spoken by Philo', '《自然宗教对话录》（1779年）第十部分，斐罗所说'] } } },

  { id: 'pushpin-poetry', c: 'ethics', k: ['higher-pleasures', 'hedonic-calculus', 'utilitarianism'],
    q: ['Are some pleasures better than others?', '有些快乐比另一些更好吗？'],
    intro: ['The two great classical utilitarians, Bentham the founder and Mill his successor, both said we should maximise happiness. They disagreed about whether the kind of pleasure matters or only the amount.',
      '古典功利主义的两位代表人物，创始人边沁和继承者密尔，都说我们应当使幸福最大化。他们的分歧在于快乐的种类是否重要，还是只有数量重要。'],
    a: { p: 'bentham', stance: ['No. Only the quantity of pleasure counts.', '不。只有快乐的数量才重要。'],
      points: [
        ['Pleasures differ only in intensity, duration, certainty, nearness, fruitfulness, purity and extent, which can in principle be added up.', '快乐的差别只在于强度、持续时间、确定性、远近、丰度、纯度和范围，这些原则上都可以加总。'],
        ['If a simple game gives people as much pleasure as poetry, it is just as valuable.', '如果一个简单的游戏给人带来的快乐和诗歌一样多，它就同样有价值。'],
        ['Bentham did not rank pleasures by their source: what matters morally is how much pleasure or pain an act produces for everyone affected.', '边沁不按来源给快乐排等级：在道德上重要的是一个行为给所有相关者带来多少快乐或痛苦。']],
      quote: { t: ['Prejudice apart, the game of push-pin is of equal value with the arts and sciences of music and poetry.', '撇开偏见不谈，推钉游戏与音乐和诗歌的艺术和科学具有同等的价值。'], w: ['The Rationale of Reward (1825)', '《奖赏的理由》（1825年）'] } },
    b: { p: 'mill', stance: ['Yes. Pleasures of the intellect and feeling are higher in quality.', '是的。理智与情感的快乐在质量上更高。'],
      points: [
        ['The test is competent judges: of two pleasures, the one preferred by almost everyone who has experienced both is the more desirable.', '检验标准是有资格的评判者：在两种快乐中，几乎所有体验过两者的人都偏爱的那种更值得追求。'],
        ['Few people who know both would trade the life of a thinking person for the life of an animal, however contented.', '很少有了解两者的人会用一个思考者的生活去换一只动物的生活，无论它多么满足。'],
        ['A sense of dignity makes the higher pleasures part of human happiness, even when they bring more discontent.', '尊严感使高级快乐成为人类幸福的一部分，即使它们带来更多的不满足。']],
      quote: { t: ['It is better to be a human being dissatisfied than a pig satisfied; better to be Socrates dissatisfied than a fool satisfied.', '做一个不满足的人胜过做一头满足的猪；做不满足的苏格拉底胜过做一个满足的傻瓜。'], w: ['Utilitarianism (1861), chapter 2', '《功利主义》（1861年）第二章'] } } },

  { id: 'fear-of-death', c: 'ancient', k: ['death-is-nothing', 'being-towards-death', 'epicureanism'],
    q: ['Is death bad for the one who dies?', '死亡对死者来说是坏事吗？'],
    intro: ['An ancient argument says death cannot harm us. In 1970 the American philosopher Thomas Nagel replied in a famous essay simply titled “Death”.',
      '一个古老的论证说，死亡不能伤害我们。1970年，美国哲学家托马斯·内格尔在一篇题为《死亡》的著名文章中作出了回应。'],
    a: { p: 'epicurus', stance: ['No. Death is nothing to us, so fearing it is irrational.', '不是。死亡与我们无关，所以害怕它是不理性的。'],
      points: [
        ['Good and bad consist in sensation, and death is the end of all sensation.', '善与恶在于感觉，而死亡是一切感觉的终结。'],
        ['While we exist, death is not present; when death is present, we no longer exist. So it never touches us.', '我们存在时，死亡不在场；死亡在场时，我们已不存在。所以它从未触及我们。'],
        ['Lucretius added the symmetry argument: we do not mourn the eternity before we were born, so why mourn the eternity after we die?', '卢克莱修补充了对称论证：我们不会为出生前的永恒而悲伤，那又何必为死后的永恒悲伤？']],
      quote: { t: ['Death, therefore, the most awful of evils, is nothing to us, seeing that, when we are, death is not come, and, when death is come, we are not.', '所以，死亡这最可怕的恶，与我们毫不相干，因为当我们存在时，死亡尚未到来；而当死亡到来时，我们已不存在。'], w: ['Letter to Menoeceus, in Diogenes Laertius, Lives of the Eminent Philosophers 10 (tr. R. D. Hicks)', '《致美诺寇的信》，见第欧根尼·拉尔修《名哲言行录》第十卷'] } },
    b: { p: 'nagel', stance: ['Yes. Death is bad because it deprives us of the goods of life.', '是的。死亡之所以是坏事，是因为它剥夺了我们生命中的美好。'],
      points: [
        ['Something can be bad for you without your experiencing it, such as being betrayed behind your back or ridiculed without your knowing.', '有些事即使你没有经历到，也可能对你不好，例如背地里被背叛或在你不知情时被嘲笑。'],
        ['An intelligent adult reduced by brain injury to the condition of a contented infant has suffered a great misfortune, even though he does not mind.', '一个聪明的成年人因脑损伤而变成一个心满意足的婴儿般的状态，他遭受了巨大的不幸，即使他自己并不在意。'],
        ['Death is bad because of what it takes away: all the further life the person would otherwise have had.', '死亡之所以坏，在于它所夺走的东西：这个人本来还能拥有的全部生命。']] } },

  { id: 'faith-or-revolt', c: 'existentialism', k: ['leap-of-faith', 'absurdism', 'philosophical-suicide', 'myth-of-sisyphus'],
    q: ['Facing a world without clear meaning, should we take a leap of faith?', '面对一个没有明确意义的世界，我们应当作出信仰的跳跃吗？'],
    intro: ['Both thinkers start from the gap between our longing for meaning and what reason can show. Camus wrote The Myth of Sisyphus (1942) partly against Kierkegaard’s answer.',
      '两位思想家都从我们对意义的渴望与理性所能证明的东西之间的鸿沟出发。加缪写《西西弗神话》（1942年），部分是为了反对克尔凯郭尔的答案。'],
    a: { p: 'kierkegaard', stance: ['Yes. Truth that matters is found in a passionate commitment of faith.', '是的。重要的真理存在于充满激情的信仰委身之中。'],
      points: [
        ['Reason and objective proof can never settle the deepest questions of how to live.', '理性与客观证明永远无法解决如何生活这一最深刻的问题。'],
        ['“Subjectivity is truth”: what matters is how a person relates to what they believe, with inwardness and passion.', '“主观性即真理”：重要的是一个人以内在性和激情与其所信之物建立的关系。'],
        ['Abraham, ready to sacrifice Isaac in Fear and Trembling (1843), shows a faith that goes beyond ethics and understanding.', '在《恐惧与战栗》（1843年）中，准备献祭以撒的亚伯拉罕展现了一种超越伦理与理解的信仰。']] },
    b: { p: 'camus', stance: ['No. The leap is “philosophical suicide”. We should live with the absurd, in revolt.', '不。这种跳跃是“哲学自杀”。我们应当在反抗中与荒诞共存。'],
      points: [
        ['The absurd is the clash between our demand for meaning and the silence of the world. Neither side can be dropped.', '荒诞是我们对意义的要求与世界的沉默之间的冲突。双方都不能被抛弃。'],
        ['Leaping to God or any final answer escapes the absurd by giving up on lucid reason.', '跳向上帝或任何终极答案，都是以放弃清醒理性的方式逃避荒诞。'],
        ['We should live without appeal, with revolt, freedom and passion. Sisyphus, conscious of his fate, can be happy.', '我们应当毫无寄托地生活，怀着反抗、自由与激情。清醒地意识到自己命运的西西弗可以是幸福的。']],
      quote: { t: ['There is but one truly serious philosophical problem, and that is suicide.', '真正严肃的哲学问题只有一个，那就是自杀。'], w: ['The Myth of Sisyphus (1942), opening line', '《西西弗神话》（1942年）开篇第一句'] } } },

  { id: 'animals-matter', c: 'applied', k: ['animal-rights', 'speciesism', 'animal-automata'],
    q: ['Do we have duties to animals themselves?', '我们对动物本身负有义务吗？'],
    intro: ['Kant thought morality is grounded in rational agency. Singer’s Animal Liberation (1975) argued that the capacity to suffer is what counts.',
      '康德认为道德的基础在于理性的能动性。辛格的《动物解放》（1975年）则主张，真正重要的是感受痛苦的能力。'],
    a: { p: 'kant', stance: ['Not directly. Our duties concerning animals are really duties to ourselves and other humans.', '不是直接的。我们关于动物的义务，实际上是对我们自己和他人的义务。'],
      points: [
        ['Only rational beings are ends in themselves; animals lack rational self-consciousness.', '只有理性存在者才是目的本身；动物缺乏理性的自我意识。'],
        ['Cruelty to animals is still wrong, because it damages our own humanity and makes us harder towards people.', '虐待动物仍然是错误的，因为它损害了我们自己的人性，使我们对人也变得冷酷。'],
        ['So kindness to animals is required, but as an indirect duty.', '所以善待动物是必需的，但这是一种间接义务。']] },
    b: { p: 'singer', stance: ['Yes. Animal suffering counts equally with similar human suffering.', '是的。动物的痛苦与人类相似的痛苦同样重要。'],
      points: [
        ['The principle of equal consideration of interests: similar suffering counts equally, whoever suffers.', '利益平等考虑原则：相似的痛苦，无论是谁承受，都同等重要。'],
        ['Favouring our own species just because it is ours is “speciesism”, a prejudice like racism or sexism.', '仅仅因为是我们自己的物种就偏袒它，这是“物种歧视”，一种类似种族主义或性别歧视的偏见。'],
        ['This means we should end most factory farming and much animal experimentation.', '这意味着我们应当终止大部分工厂化养殖和许多动物实验。']],
      quote: { t: ['The question is not, Can they reason? nor, Can they talk? but, Can they suffer?', '问题不在于它们能推理吗？也不在于它们能说话吗？而在于它们能感受痛苦吗？'], w: ['Jeremy Bentham, Introduction to the Principles of Morals and Legislation (1789), quoted by Singer in Animal Liberation', '杰里米·边沁《道德与立法原理导论》（1789年），辛格在《动物解放》中引用'] } } },

  { id: 'forms-or-things', c: 'metaphysics', k: ['theory-of-forms', 'hylomorphism', 'four-causes'],
    q: ['Are the most real things in this world or beyond it?', '最真实的东西存在于这个世界，还是在它之外？'],
    intro: ['Aristotle studied in Plato’s Academy for about twenty years and then disagreed with his teacher on the most basic question of all.',
      '亚里士多德在柏拉图的学园学习了大约二十年，之后在最根本的问题上与老师产生了分歧。'],
    a: { p: 'plato', stance: ['Beyond it. The eternal Forms are more real than the changing things we see.', '在它之外。永恒的理型比我们看到的变化之物更真实。'],
      points: [
        ['Beautiful things fade and change, but Beauty itself does not. Only the unchanging can truly be known.', '美的事物会凋谢和变化，但美本身不会。只有不变的东西才能被真正认识。'],
        ['Physical things are copies that “participate” in the Forms, as shadows depend on objects in the allegory of the cave.', '物质事物是“分有”理型的摹本，正如洞穴寓言中的影子依赖于实物。'],
        ['Knowledge is recollection: the soul knew the Forms before birth, which is why we can recognise perfect equality though we never see it.', '知识是回忆：灵魂在出生前就认识理型，这就是为什么我们虽然从未见过完美的相等，却能认出它。']] },
    b: { p: 'aristotle', stance: ['In it. Forms exist only in particular things.', '在它之中。形式只存在于个别事物之中。'],
      points: [
        ['The primary realities are individual substances, this horse, this person. Form and matter are found together in them (hylomorphism).', '首要的实在是个别实体，这匹马、这个人。形式与质料在它们身上结合在一起（形质论）。'],
        ['Separate Forms explain nothing about change, and lead to an infinite regress (the “third man” argument).', '分离的理型对变化毫无解释，还会导致无穷倒退（“第三人”论证）。'],
        ['We learn universals by observing many particulars, so careful study of nature is the path to knowledge.', '我们通过观察许多个别事物来认识共相，所以仔细研究自然才是通往知识的道路。']] } },

  { id: 'dao-or-ritual', c: 'eastern', k: ['wu-wei', 'li', 'ren', 'dao'],
    q: ['Does a good life come from cultivated ritual, or from letting go?', '美好生活来自礼的修养，还是来自放下？'],
    intro: ['The two great traditions of ancient Chinese thought gave different answers about how people and states become well ordered.',
      '中国古代思想的两大传统，对人与国家如何变得井然有序给出了不同的答案。'],
    a: { p: 'confucius', stance: ['Ritual and learning. We become good by practising the rites and cultivating virtue.', '礼与学。我们通过践行礼仪、修养德性而成为善人。'],
      points: [
        ['Ritual propriety (li) shapes our feelings and actions, from greeting a guest to mourning a parent.', '礼塑造我们的情感与行为，从接待客人到为父母守丧。'],
        ['Rulers should lead by virtue and ritual rather than by laws and punishments, so that people develop a sense of shame.', '统治者应当以德和礼来引导，而不是靠政令和刑罚，这样人民才会有羞耻之心。'],
        ['Becoming humane (ren) takes lifelong effort in study and self-examination.', '成为仁者需要一生在学习和自省上下功夫。']],
      quote: { t: ['To restrain oneself and return to ritual is humaneness.', '克己复礼为仁。'], w: ['Analects 12.1', '《论语·颜渊》'] } },
    b: { p: 'laozi', stance: ['Letting go. Act through non-action (wu wei) and return to simplicity.', '放下。以无为而为，回归朴素。'],
      points: [
        ['The Dao cannot be captured in words or rules; trying to force things makes them worse.', '道无法用言语或规则捕捉；强求只会让事情更糟。'],
        ['Moral rules and rituals appear only when natural goodness has been lost.', '只有在自然的善已经丧失时，道德规范和礼仪才会出现。'],
        ['The best ruler is barely known to the people; like water, the soft and yielding overcomes the hard.', '最好的统治者，人民几乎不知道他的存在；如水一般，柔弱胜刚强。']],
      quote: { t: ['When the great Dao is abandoned, there are humaneness and righteousness.', '大道废，有仁义。'], w: ['Daodejing, chapter 18', '《道德经》第十八章'] } } },

  { id: 'reason-passion', c: 'metaethics', k: ['moral-sentimentalism', 'is-ought', 'categorical-imperative'],
    q: ['Does morality come from reason or from feeling?', '道德来自理性还是情感？'],
    intro: ['Hume’s Treatise (1739–40) argued that reason alone cannot move us to act. Kant, who said Hume woke him from his “dogmatic slumber” on other questions, built his ethics on pure practical reason.',
      '休谟的《人性论》（1739至1740年）论证说，单凭理性无法驱动我们行动。康德说休谟在其他问题上把他从“独断论的迷梦”中唤醒，却把自己的伦理学建立在纯粹实践理性之上。'],
    a: { p: 'hume', stance: ['Feeling. Moral distinctions come from sentiment, not reason.', '情感。道德区分来自情感，而不是理性。'],
      points: [
        ['Reason tells us what is true and how to get what we want, but it cannot by itself make us want anything.', '理性告诉我们什么是真的，以及如何得到我们想要的东西，但它本身无法让我们想要任何东西。'],
        ['Look at a wilful murder as hard as you like: you will find only facts until you turn to the feeling of disapproval in your own breast.', '你可以尽力审视一桩蓄意谋杀：你只会发现事实，直到你转向自己内心的不赞同之情。'],
        ['You cannot get an “ought” from an “is” by reasoning alone.', '单凭推理，你无法从“是”推出“应当”。']],
      quote: { t: ['Reason is, and ought only to be the slave of the passions.', '理性是并且应当仅仅是激情的奴隶。'], w: ['A Treatise of Human Nature (1739–40), book 2, part 3, section 3', '《人性论》（1739至1740年）第二卷第三部分第三节'] } },
    b: { p: 'kant', stance: ['Reason. The moral law is given by reason and binds every rational being.', '理性。道德法则由理性给出，约束每一个理性存在者。'],
      points: [
        ['Feelings vary between people and moments; morality must hold necessarily and universally.', '情感因人因时而异；道德必须必然而普遍地成立。'],
        ['An action has moral worth only when done from duty, not from inclination, however kind.', '一个行为只有出于义务而非出于偏好（无论多么善良的偏好）时，才具有道德价值。'],
        ['Reason gives itself the moral law: this autonomy is the source of human dignity.', '理性为自己立法：这种自律是人的尊严之源。']],
      quote: { t: ['Act only in accordance with that maxim through which you can at the same time will that it become a universal law.', '要只按照你同时能够意愿它成为普遍法则的那个准则去行动。'], w: ['Groundwork of the Metaphysics of Morals (1785), section 2', '《道德形而上学奠基》（1785年）第二章'] } } },

  { id: 'free-will-debate', c: 'metaphysics', k: ['compatibilism', 'determinism', 'radical-freedom', 'bad-faith'],
    q: ['Are we truly free?', '我们真的自由吗？'],
    intro: ['Hume called the free will question “the most contentious question of metaphysics”. Sartre, two centuries later, made freedom the centre of what it is to be human.',
      '休谟称自由意志问题为“形而上学中最有争议的问题”。两个世纪后，萨特把自由视为人之为人的核心。'],
    a: { p: 'hume', stance: ['Yes, in the only sense that matters: we can act as we choose, even though our choices are caused.', '是的，在唯一重要的意义上：我们能够按照自己的选择行动，尽管我们的选择是有原因的。'],
      points: [
        ['Human actions follow regular patterns like the rest of nature; we rely on this every day when we predict how people will behave.', '人的行为和自然的其他部分一样遵循规律；我们每天都依赖这一点来预测人们会如何行事。'],
        ['Liberty means a power of acting or not acting according to the determinations of the will, the opposite of being forced, not the opposite of being caused.', '自由意味着根据意志的决定来行动或不行动的能力，它的反面是被强迫，而不是有原因。'],
        ['If actions were not caused by character, we could not hold people responsible for them.', '如果行为不是由品格引起的，我们就无法让人们为其负责。']] },
    b: { p: 'sartre', stance: ['Yes, radically. We are “condemned to be free” and fully responsible for what we make of ourselves.', '是的，而且是彻底的。我们“被判定为自由的”，要为我们把自己造成什么样子负全部责任。'],
      points: [
        ['For human beings “existence precedes essence”: there is no fixed human nature that decides what we are.', '对人来说，“存在先于本质”：没有固定的人性来决定我们是什么。'],
        ['Even refusing to choose is a choice; blaming circumstances or our nature is bad faith.', '即使拒绝选择也是一种选择；把责任推给环境或天性就是自欺。'],
        ['In choosing for ourselves we choose an image of what humanity should be, which brings anguish.', '在为自己选择时，我们也选择了人应当成为什么样子的形象，这带来了焦虑。']],
      quote: { t: ['Man is condemned to be free.', '人是被判定为自由的。'], w: ['Existentialism Is a Humanism (1946)', '《存在主义是一种人道主义》（1946年）'] } } }
];
