/* "Which philosopher are you?": a light personality quiz. Each answer adds points to thinkers whose
   views it echoes; the result shows the closest thinker and the runner-up, with a short, accurate
   summary of why. It is for fun: real thinkers are subtler than any quiz. */
EM.whichQuiz = {
  questions: [
    { q: ['A friend asks you to judge whether a plan is right. What do you look at first?', '朋友请你判断一个计划是否正确。你首先看什么？'],
      o: [
        { t: ['How much happiness and suffering it will cause for everyone affected', '它会给所有相关者带来多少幸福与痛苦'], w: { mill: 3, epicurus: 1 } },
        { t: ['Whether it treats people with respect and could be a rule for everyone', '它是否尊重他人，能否成为人人适用的规则'], w: { kant: 3, rawls: 1 } },
        { t: ['What a person of good character would do', '一个品格良好的人会怎么做'], w: { aristotle: 3, confucius: 2 } },
        { t: ['Whether it is truly yours, not just what everyone expects', '它是否真正属于你，而不只是别人对你的期望'], w: { kierkegaard: 2, nietzsche: 2, beauvoir: 1 } }
      ] },
    { q: ['Your perfect free afternoon?', '你理想中的空闲下午？'],
      o: [
        { t: ['A long conversation with friends that turns into an argument about big questions', '和朋友长谈，最后变成一场关于大问题的争论'], w: { socrates: 3, aristotle: 1 } },
        { t: ['A simple meal in a garden with people I love', '在花园里和所爱的人吃一顿简单的饭'], w: { epicurus: 3 } },
        { t: ['A quiet walk in nature, with no plan at all', '在大自然中安静地散步，毫无计划'], w: { laozi: 3, buddha: 1 } },
        { t: ['Working alone on something difficult until I get it right', '独自钻研一件难事，直到把它弄对'], w: { descartes: 3, kant: 1, nietzsche: 1 } }
      ] },
    { q: ['Something bad happens that you cannot change. You…', '发生了一件你无法改变的坏事。你……'],
      o: [
        { t: ['Remind myself to focus only on what is in my control', '提醒自己只关注自己能控制的事'], w: { 'marcus-aurelius': 3, epicurus: 1 } },
        { t: ['Accept that everything passes, including this pain', '接受一切都会过去，包括这份痛苦'], w: { buddha: 3, laozi: 1 } },
        { t: ['Rebel against it and keep living fully anyway', '反抗它，并依然全力地活下去'], w: { camus: 3, nietzsche: 1 } },
        { t: ['Ask what it teaches me and how it can make me stronger', '想想它教会了我什么，如何让我更坚强'], w: { nietzsche: 3, 'marcus-aurelius': 1 } }
      ] },
    { q: ['How do we really know things?', '我们究竟如何知道事物？'],
      o: [
        { t: ['By careful reasoning from what cannot be doubted', '从无可怀疑之处出发，仔细推理'], w: { descartes: 3, kant: 1 } },
        { t: ['By experience and observation; reason alone gets you little', '通过经验和观察；单靠理性所获甚少'], w: { hume: 3, aristotle: 1 } },
        { t: ['By admitting how little I know and asking better questions', '承认自己所知甚少，然后提出更好的问题'], w: { socrates: 3, hume: 1 } },
        { t: ['Much of what matters cannot be put into words at all', '许多重要的东西根本无法言说'], w: { laozi: 3, kierkegaard: 1 } }
      ] },
    { q: ['What is wrong with the world, mostly?', '这个世界的问题主要出在哪里？'],
      o: [
        { t: ['A system that lets a few own almost everything', '一个让少数人占有几乎一切的制度'], w: { marx: 3, rawls: 2 } },
        { t: ['People are not taught to be good, respectful and responsible', '人们没有被教导成为善良、有礼、负责的人'], w: { confucius: 3, aristotle: 1 } },
        { t: ['People are not free to live their own way', '人们无法自由地按自己的方式生活'], w: { mill: 3, beauvoir: 1 } },
        { t: ['Craving and attachment make everyone suffer', '贪爱与执着让每个人都受苦'], w: { buddha: 3, epicurus: 1 } }
      ] },
    { q: ['What makes a society fair?', '什么让一个社会公平？'],
      o: [
        { t: ['Rules you would accept without knowing whether you would be rich or poor', '在不知道自己会富还是穷时你也会接受的规则'], w: { rawls: 3 } },
        { t: ['That it produces the greatest well-being overall', '它能带来最大的整体福祉'], w: { mill: 3 } },
        { t: ['That workers control what they produce', '劳动者掌控自己所生产的东西'], w: { marx: 3 } },
        { t: ['That leaders set a good example and everyone knows their duties', '领导者以身作则，每个人都明白自己的责任'], w: { confucius: 3, aristotle: 1 } }
      ] },
    { q: ['Which sentence sounds most like you?', '哪句话最像你？'],
      o: [
        { t: ['“I want to become who I really am.”', '“我想成为真正的自己。”'], w: { nietzsche: 3, kierkegaard: 1 } },
        { t: ['“I want to understand how everything fits together.”', '“我想弄明白一切是如何相互联系的。”'], w: { aristotle: 3, kant: 1 } },
        { t: ['“I want to be free, and I want others to be free too.”', '“我想要自由，也希望别人自由。”'], w: { beauvoir: 3, mill: 1 } },
        { t: ['“I want peace of mind.”', '“我想要内心的平静。”'], w: { epicurus: 3, 'marcus-aurelius': 3 } }
      ] },
    { q: ['Life’s meaning is…', '人生的意义是……'],
      o: [
        { t: ['…not given; we have to create it ourselves', '……不是给定的；我们必须自己创造它'], w: { beauvoir: 2, camus: 2, nietzsche: 1 } },
        { t: ['…to live well and flourish as a human being', '……活得好，作为人而繁荣'], w: { aristotle: 3, confucius: 1 } },
        { t: ['…found in a personal leap of faith and passion', '……存在于个人的信仰的跳跃与激情之中'], w: { kierkegaard: 3 } },
        { t: ['…to be free from suffering, for myself and others', '……让自己和他人摆脱痛苦'], w: { buddha: 3, epicurus: 1 } }
      ] },
    { q: ['You find out a famous expert disagrees with you. You…', '你发现一位著名专家与你意见相左。你……'],
      o: [
        { t: ['Go and question them until one of us sees the mistake', '去追问他，直到我们之中有一个人看出错误'], w: { socrates: 3 } },
        { t: ['Check the evidence again; experts can be wrong, and so can I', '重新检查证据；专家可能出错，我也可能出错'], w: { hume: 3, mill: 1 } },
        { t: ['Think for myself and have the courage to use my own reason', '独立思考，有勇气运用自己的理性'], w: { kant: 2, descartes: 2 } },
        { t: ['Ask whose interests the expert’s view serves', '追问这位专家的观点服务于谁的利益'], w: { marx: 3, nietzsche: 1 } }
      ] },
    { q: ['Pick a place to think.', '选一个思考的地方。'],
      o: [
        { t: ['A busy market square', '热闹的集市广场'], w: { socrates: 3 } },
        { t: ['A warm room by a stove, alone', '火炉边温暖的房间，独自一人'], w: { descartes: 3 } },
        { t: ['A mountain path above the clouds', '云端之上的山间小路'], w: { nietzsche: 2, laozi: 2 } },
        { t: ['A café full of writers arguing', '坐满争论不休的作家的咖啡馆'], w: { beauvoir: 3, camus: 2 } }
      ] },
    { q: ['What do you owe to strangers far away?', '你对远方的陌生人负有什么义务？'],
      o: [
        { t: ['As much as to anyone: suffering counts the same wherever it is', '和对任何人一样多：无论痛苦在哪里，都同样重要'], w: { mill: 3, buddha: 1 } },
        { t: ['Respect for their dignity and their rights', '尊重他们的尊严与权利'], w: { kant: 2, rawls: 2 } },
        { t: ['Care starts with family and spreads outward, step by step', '关爱从家人开始，一步步向外推及'], w: { confucius: 3, aristotle: 1 } },
        { t: ['Solidarity: their struggle is connected to ours', '团结：他们的斗争与我们的斗争相连'], w: { marx: 2, camus: 2 } }
      ] },
    { q: ['Your motto?', '你的座右铭？'],
      o: [
        { t: ['“Know thyself.”', '“认识你自己。”'], w: { socrates: 3 } },
        { t: ['“Dare to know!”', '“要敢于求知！”'], w: { kant: 3 } },
        { t: ['“The way that can be spoken is not the constant Way.”', '“道可道，非常道。”'], w: { laozi: 3 } },
        { t: ['“One must imagine Sisyphus happy.”', '“应当想象西西弗是幸福的。”'], w: { camus: 3 } }
      ] },
    { q: ['What do you trust most when deciding how to act?', '决定如何行动时，你最信任什么？'],
      o: [
        { t: ['Custom and common sense: they usually work', '习惯与常识：它们通常管用'], w: { hume: 3 } },
        { t: ['Duty: do your part, whatever others do', '责任：尽你的本分，不管别人怎么做'], w: { 'marcus-aurelius': 3, kant: 1 } },
        { t: ['My own passion and commitment', '我自己的激情与投入'], w: { kierkegaard: 3, nietzsche: 1 } },
        { t: ['Fair rules that everyone could accept', '人人都能接受的公平规则'], w: { rawls: 3, kant: 1 } }
      ] },
    { q: ['A friend is grieving. You…', '一位朋友正处在悲伤中。你……'],
      o: [
        { t: ['Invite them over for a simple meal: friendship is the best comfort', '请他来吃一顿简单的饭：友谊是最好的安慰'], w: { epicurus: 3 } },
        { t: ['Gently remind them that what we love was never ours to keep forever', '温和地提醒他：我们所爱的东西从来不是我们能永远拥有的'], w: { 'marcus-aurelius': 3, buddha: 1 } },
        { t: ['Simply share their sadness and stay close', '只是分担他的悲伤，陪在他身边'], w: { hume: 3, beauvoir: 1 } },
        { t: ['Help them honour the dead with the proper rites of mourning', '帮助他以恰当的丧礼来纪念逝者'], w: { confucius: 3 } }
      ] }
  ],
  // Why each thinker fits, in two short sentences. Every claim here matches the thinker's dictionary entries.
  results: {
    socrates: ['You love questions more than answers, and you would rather find your own mistake than win an argument. Like Socrates, you think the unexamined life is not worth living.', '你爱问题胜过爱答案，宁可发现自己的错误也不愿赢得争论。和苏格拉底一样，你认为未经审视的人生不值得过。'],
    aristotle: ['You want to understand how everything fits together and you believe a good life is built from good habits. Like Aristotle, you look for the mean between extremes and for human flourishing (eudaimonia).', '你想弄明白一切如何相互联系，并相信美好生活由良好习惯构成。和亚里士多德一样，你在两个极端之间寻找中道，追求人的繁荣（幸福）。'],
    epicurus: ['You value friendship, simple pleasures and peace of mind over wealth and fame. Like Epicurus, you think the good life is calm and free from fear.', '你看重友谊、简单的快乐和内心的平静，胜过财富与名声。和伊壁鸠鲁一样，你认为美好生活是平静而无所畏惧的。'],
    'marcus-aurelius': ['You stay calm by separating what you can control from what you cannot. Like the Stoic emperor Marcus Aurelius, you try to meet every day with duty, reason and composure.', '你通过区分能控制和不能控制的事来保持冷静。和斯多葛派皇帝马可·奥勒留一样，你努力以责任、理性与沉着面对每一天。'],
    confucius: ['You believe good people and good societies are made through relationships, respect and learning. Like Confucius, you think leaders should lead by example and care starts at home.', '你相信好人和好社会是通过人际关系、尊重和学习造就的。和孔子一样，你认为领导者应以身作则，关爱始于家庭。'],
    laozi: ['You trust simplicity and flow more than force and plans. Like Laozi, you think the softest things can overcome the hardest, and that the deepest truths are hard to put into words.', '你信任简朴与顺其自然，胜过强力与筹划。和老子一样，你认为天下之至柔能驰骋天下之至坚，而最深刻的真理难以言说。'],
    buddha: ['You see how craving and attachment cause suffering, and you want freedom from it for everyone. Like the Buddha, you look for a middle way between indulgence and harsh self-denial.', '你看到贪爱与执着如何导致痛苦，并希望所有人都能从中解脱。和佛陀一样，你在放纵与严苛的自我否定之间寻找中道。'],
    descartes: ['You want certainty and are willing to doubt everything to find it. Like Descartes, you trust careful reasoning, step by step, from foundations that cannot be shaken.', '你想要确定性，并愿意为此怀疑一切。和笛卡尔一样，你信任从不可动摇的基础出发、一步步进行的审慎推理。'],
    hume: ['You trust experience over grand theories and you are sceptical of anything that claims too much. Like Hume, you think reason alone cannot move us; feeling and habit do much of the work.', '你信任经验胜过宏大理论，对任何夸大其词的说法都持怀疑态度。和休谟一样，你认为单靠理性无法驱动我们；情感和习惯承担了大部分工作。'],
    kant: ['You think some things are right or wrong no matter the consequences, and that every person must be treated with dignity. Like Kant, you believe in thinking for yourself: “Dare to know!”', '你认为有些事无论后果如何都是对或错的，每个人都必须被尊严地对待。和康德一样，你相信独立思考：“要敢于求知！”'],
    mill: ['You judge actions by how much good they do for everyone, and you prize individual freedom. Like John Stuart Mill, you think people should be free to live as they choose as long as they do not harm others.', '你根据行为对所有人带来多少好处来判断它，并珍视个人自由。和约翰·斯图尔特·密尔一样，你认为只要不伤害他人，人们就应当自由地按自己的选择生活。'],
    nietzsche: ['You question inherited values and want to live a life that is fully your own. Like Nietzsche, you would rather say yes to life, struggles included, than follow the crowd.', '你质疑继承下来的价值，想过一种完全属于自己的生活。和尼采一样，你宁愿对生活说“是”，包括其中的挣扎，也不愿随波逐流。'],
    kierkegaard: ['You care about what is true for you, lived with passion, more than about abstract systems. Like Kierkegaard, you think the most important choices cannot be made by reasoning alone.', '你在乎的是对你而言为真、并怀着激情去活出的东西，而不是抽象的体系。和克尔凯郭尔一样，你认为最重要的选择无法仅靠推理做出。'],
    camus: ['You know the universe offers no ready-made meaning, and you choose to live fully anyway. Like Camus, you answer the absurd with revolt, freedom and passion, not despair.', '你知道宇宙不提供现成的意义，却仍选择全力地活。和加缪一样，你用反抗、自由与激情而非绝望来回应荒诞。'],
    beauvoir: ['You believe we make ourselves through our choices, and that real freedom means wanting others to be free too. Like Simone de Beauvoir, you see how society shapes who people are allowed to become.', '你相信我们通过自己的选择塑造自己，而真正的自由意味着也希望他人自由。和西蒙娜·德·波伏娃一样，你看到社会如何塑造人们被允许成为的样子。'],
    marx: ['You look at who holds power and who does the work, and you want a world where people are not alienated from their labour. Like Marx, you think philosophers should not only interpret the world but change it.', '你关注谁掌握权力、谁在劳动，并希望建立一个人们不再与自己的劳动相异化的世界。和马克思一样，你认为哲学家不应只解释世界，而应改变世界。'],
    rawls: ['You think a fair society is one you would choose without knowing your place in it. Like Rawls, you would let inequalities exist only if they help the worst off.', '你认为公平的社会是你在不知道自己将处于何种位置时也会选择的社会。和罗尔斯一样，你只在不平等有利于最不利者时才允许它存在。']
  }
};
