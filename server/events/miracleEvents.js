// server/events/miracleEvents.js
// 🌟 เครื่องยนต์ปาฏิหาริย์, กับดักความโลภ, กระเป๋าหล่น, ตรรกะวิบัติ & มัลติเพลเยอร์ (Revamp STEAL_SULTAN -> Safe Cracker 3 ชั้น)

const { BASE_ECONOMIC_UNIT, ABSURD_DUAL_TUPLE } = require('./absurdAndMeta');
const {
  pickRandom,
  randInt,
  formatFriendTitle,
  computeRiskRefBase,
  mutDelta,
  mutSetWallet,
  pack,
  recordLostWallet
} = require('./eventHelpers');

const generateMiracleChaosEvent = (startBal, startBank, activePlayerId, roster, worldState) => {
  const otherPlayers = roster.filter((p) => p.userId !== activePlayerId);
  const activePlayerObj = roster.find((p) => p.userId === activePlayerId);
  const isBotPlayer =
    activePlayerObj?.accountType === 'bot' || String(activePlayerId || '').startsWith('bot_');
  const myTitle = formatFriendTitle(activePlayerObj);
  const refBase = computeRiskRefBase(startBal, startBank);
  const totalNetWorth = startBal + startBank;

  // สาย 1A: สุ่มเข้า 34 อีเวนต์ตรรกะวิบัติ
  if (Math.random() < 0.34) {
    const wantNegative = Math.random() < 0.62;
    const indexed = ABSURD_DUAL_TUPLE.map((item, idx) => ({ item, idx }));
    const filtered = indexed.filter((x) => (wantNegative ? !x.item[0] : Boolean(x.item[0])));
    const picked = pickRandom(filtered.length > 0 ? filtered : indexed);
    const tupleIdx = picked.idx;
    const [isPos, rangeOrPct, calcMode, [i1, l1, s1], [i2, l2, s2], [i3, s3], catHdr, headline, msg, eqFn] =
      picked.item;
    const stampId = 'AB_' + String(tupleIdx + 1).padStart(2, '0');
    let amt = 0;
    let pctOrDiv = 0;

    if (calcMode === 'DIV') {
      pctOrDiv = pickRandom(rangeOrPct);
      amt = Math.max(50, Math.round(refBase * (1 - 1 / pctOrDiv)));
    } else if (calcMode === 'MULT') {
      pctOrDiv = pickRandom(rangeOrPct);
      const gainBase = startBal > 0 ? startBal : BASE_ECONOMIC_UNIT;
      amt = Math.min(3200, Math.max(220, Math.round(gainBase * (pctOrDiv - 1))));
    } else if (calcMode === true) {
      pctOrDiv = pickRandom(rangeOrPct);
      if (isPos) {
        const gainBase = startBal > 0 ? startBal : BASE_ECONOMIC_UNIT;
        amt = Math.min(2600, Math.max(40, Math.round((gainBase * pctOrDiv) / 100)));
      } else {
        amt = Math.max(50, Math.round((refBase * pctOrDiv) / 100));
      }
    } else {
      amt = randInt(rangeOrPct[0], rangeOrPct[1]);
      if (amt >= 30) amt = Math.round(amt / 5) * 5;
      if (!isPos) amt = Math.round((amt * 1.2) / 5) * 5;
    }

    const netDelta = isPos ? amt : -amt;
    const label3 =
      calcMode === 'DIV'
        ? `÷${pctOrDiv}`
        : calcMode === 'MULT'
          ? `×${pctOrDiv}`
          : calcMode === true
            ? `${isPos ? '+' : '-'}${pctOrDiv}%`
            : `${isPos ? '+' : '-'}${amt.toLocaleString()}`;

    return pack(
      isPos ? 'MIRACLE' : amt >= 300 ? 'DIVIDER' : 'THEFT',
      catHdr,
      headline,
      msg,
      netDelta,
      `ฐานประเมิน ${refBase.toLocaleString()} ➔ ${eqFn(amt, pctOrDiv)} = ${
        netDelta >= 0 ? 'ยอดได้รับสุทธิ +' + netDelta.toLocaleString() : 'ยอดหักสุทธิ ' + netDelta.toLocaleString()
      } เหรียญทอง`,
      [
        [i1, l1, s1, 'zero'],
        [i2, l2, s2, isPos ? 'miracle' : 'tax'],
        [i3, label3, s3, isPos ? 'miracle' : 'divide']
      ],
      undefined,
      { stampId }
    );
  }

  // กรองเฉพาะอีเวนท์ที่เข้าเงื่อนไขจริงก่อนสุ่ม (อุดรูรั่ว Fall-through)
  const hasOthers = otherPlayers.length > 0;
  const hasRichSultan = otherPlayers.some((p) => p.walletBalance > 50);
  const hasGoliath = otherPlayers.some(
    (p) => Number(p.walletBalance || 0) + Math.max(0, Number(p.bankBalance || 0)) > 150
  );
  const canCapsule = Boolean(worldState.timeCapsule) || startBal > 100;
  const sortedAllForSwap = [...roster].sort((a, b) => b.walletBalance - a.walletBalance);
  const canRankSwap =
    sortedAllForSwap.length >= 2 &&
    sortedAllForSwap[0].userId !== sortedAllForSwap[sortedAllForSwap.length - 1].userId &&
    sortedAllForSwap[0].walletBalance !== sortedAllForSwap[sortedAllForSwap.length - 1].walletBalance;
  const sortedOthersForWant = [...otherPlayers].sort((a, b) => b.walletBalance - a.walletBalance);
  const canWantSwap =
    sortedOthersForWant.length > 0 &&
    (startBal !== sortedOthersForWant[0].walletBalance ||
      startBal !== sortedOthersForWant[sortedOthersForWant.length - 1].walletBalance);

  const rawPool = [
    'GREED_TRAP',
    'GREED_TRAP',
    'ALESTIA_SEIZURE',
    'ALESTIA_SEIZURE',
    'LOST_AND_FOUND_WALLET',
    'LOST_AND_FOUND_WALLET',
    'LOST_AND_FOUND_WALLET',
    ...(hasOthers
      ? [
          'RANDOM_WALLET_SWAP',
          'RANDOM_WALLET_SWAP',
          'COMMUNITY_TAX_MAGNET',
          'COMMUNITY_TAX_MAGNET',
          'DEBT_TIME_BOMB',
          'SOUL_BOND_TWINS',
          'SPREAD_THE_LOVE_DEBT',
          'COMMUNISM_EQUALIZER',
          'MIRROR_COPY_CAT'
        ]
      : []),
    ...(hasRichSultan ? ['STEAL_SULTAN', 'STEAL_SULTAN', 'STEAL_SULTAN'] : []),
    ...(hasGoliath ? ['DAVID_VS_GOLIATH', 'DAVID_VS_GOLIATH'] : []),
    ...(otherPlayers.length >= 3 ? ['RUSSIAN_ROULETTE', 'RUSSIAN_ROULETTE'] : []),
    ...(canRankSwap ? ['REVERSE_RANK_SWAP'] : []),
    ...(canWantSwap ? ['WANT_RICH_POOR'] : []),
    ...(canCapsule ? ['TIME_CAPSULE_VAULT'] : []),
    'QUANTUM_MULTIPLIER_DICE',
    'TIP_JAR_SMASH',
    'BEGGAR_BILLIONAIRE',
    'POLARITY_FLIP',
    'ALESTIA_DEBT_CLEAR',
    'CAFE_LOTTO_777',
    'ROBIN_HOOD',
    'DEBT_INSURANCE',
    'ALESTIA_RAIN_MAKER'
  ];

  const chosen = pickRandom(rawPool);

  // 🔥 กับดักความโลภ (BR_12)
  if (chosen === 'GREED_TRAP') {
    if (totalNetWorth >= 1200) {
      const greedPct = totalNetWorth >= 6000 ? pickRandom([45, 50, 60]) : pickRandom([30, 38, 45]);
      const penalty = Math.max(250, Math.round((totalNetWorth * greedPct) / 100));
      const poorFriend = [...otherPlayers].sort(
        (a, b) => a.walletBalance + (a.bankBalance || 0) - (b.walletBalance + (b.bankBalance || 0))
      )[0];
      const donateAmt = poorFriend ? Math.min(800, Math.round(penalty * 0.25)) : 0;
      const burnedAmt = penalty - donateAmt;
      const pTitle = poorFriend ? formatFriendTitle(poorFriend) : '';

      return pack(
        'DIVIDER',
        '😈 บทลงโทษแห่งความโลภ',
        `โลภมากลาภหาย! ถือทรัพย์สินรวม ${totalNetWorth.toLocaleString()} โดนฟ้าผ่าหัก -${greedPct}% (-${penalty.toLocaleString()} เหรียญ)!`,
        `เทพธิดาคาเฟ่จับได้ว่าคุณกำลังหน้ามืดตามัวปั่นกอบโกยไม่หยุด! เลยปล่อยสายฟ้าแห่งความโลภผ่ากลางโต๊ะ หักทรัพย์สินรวมของคุณไป ${greedPct}% ทันที (ทะลุถึงธนาคาร!)${
          poorFriend ? ` แถมแบ่งเงินสงเคราะห์ให้ "${pTitle}" ไป +${donateAmt.toLocaleString()} เหรียญด้วยค่ะ` : ''
        }`,
        -penalty,
        `ทรัพย์สินรวม ${totalNetWorth.toLocaleString()} ➔ ติดกับดักความโลภโดนหัก -${greedPct}% เป็นเงิน -${penalty.toLocaleString()} เหรียญ${
          poorFriend ? ` (สงเคราะห์ ${pTitle} +${donateAmt.toLocaleString()} • เผาทิ้ง ${burnedAmt.toLocaleString()})` : ''
        } = ยอดหักสุทธิ -${penalty.toLocaleString()} เหรียญทอง`,
        [
          ['😈', 'โลภมากลาภหาย!', `มีรวม ${totalNetWorth.toLocaleString()}`, 'tax'],
          ['⚡', `ฟ้าผ่า -${greedPct}%!`, 'ทะลุทั้งกระเป๋า & ธนาคาร', 'divide'],
          ['💸', `-${penalty.toLocaleString()}`, 'บทเรียนคนรวย!', 'divide']
        ],
        poorFriend
          ? [mutDelta(poorFriend, donateAmt, `⚡ รับเงินสงเคราะห์จากสายฟ้าลงโทษความโลภของ ${myTitle}`, false, 'FRIEND_IN')]
          : undefined,
        { stampId: 'BR_12', burnedExtra: burnedAmt, skipTipJarSink: Boolean(poorFriend) }
      );
    }
    const mercyGift = randInt(25, 55) * 10;
    return pack(
      'MIRACLE',
      '🕊️ เมตตาผู้ไร้ความโลภ',
      `ตรวจสอบแล้วคุณยังจนอยู่! รับเงินปลอบขวัญ +${mercyGift.toLocaleString()} เหรียญ!`,
      `สายฟ้าแห่งความโลภสแกนดูบัญชีคุณแล้วพบว่าทรัพย์สินรวมยังไม่ถึงเกณฑ์คนรวย เทพธิดาเลยสงสารโปรยเหรียญปลอบขวัญมาให้ตั้งตัว +${mercyGift.toLocaleString()} เหรียญค่ะ`,
      mercyGift,
      `ทรัพย์สินรวม ${totalNetWorth.toLocaleString()} (ไม่เข้าข่ายคนโลภ) ➔ รับเงินปลอบขวัญ +${mercyGift.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${mercyGift.toLocaleString()} เหรียญทอง`,
      [
        ['🕊️', 'สแกนความโลภ', 'ผ่านฉลุยเพราะยังจน!', 'win'],
        ['✨', 'เทพธิดาเมตตา', 'มอบทุนตั้งตัวให้', 'miracle'],
        ['🪙', `+${mercyGift.toLocaleString()}`, 'รับไปสู้ชีวิตต่อ!', 'miracle']
      ],
      undefined,
      { stampId: 'BR_12' }
    );
  }

  // 👛 กระเป๋าตังค์หล่นหาย & เก็บกระเป๋าตังค์ได้
  if (chosen === 'LOST_AND_FOUND_WALLET') {
    const lostWallets = worldState.lostWallets || [];
    if (startBal > 0 && (lostWallets.length === 0 || Math.random() < 0.80)) {
      const lostAmount = startBal;
      const recoverableAmt = Math.max(1, Math.round(lostAmount * 0.70));
      const bankSafeNote =
        startBank > 0 ? ` (โชคดีที่เงินในธนาคาร ${startBank.toLocaleString()} เหรียญยังรอด!)` : '';
      const loseScenarios = [
        [
          'MC_LOST_DANCE',
          '👛 วิกฤตกระเป๋าตังค์หล่นหายกลางทาง',
          'มัวแต่เดินเต้นดุ๊กดิ๊ก ทำกระเป๋าตังค์หล่นหาย เงินในกระเป๋ากลายเป็น 0 ทันที!',
          `คุณเดินเต้นดุ๊กดิ๊กฮัมเพลงออกจากคาเฟ่จนกระเป๋าตังค์ที่มีเงินอยู่ ${lostAmount.toLocaleString()} เหรียญทองกระเด็นหลุดหายไปทั้งใบ เงินติดตัวกลายเป็น 0 ทันทีค่ะ${bankSafeNote}`,
          'ทำตกไว้ตอนเดินเต้นดุ๊กดิ๊กหน้าร้าน',
          ['🕺', 'เดินเต้นดุ๊กดิ๊ก', `มี ${lostAmount.toLocaleString()} เหรียญ`]
        ],
        [
          'MC_LOST_TAXI',
          '🚕 วิกฤตลืมกระเป๋าตังค์ไว้บนหลังคาแท็กซี่',
          'วางกระเป๋าตังค์ไว้บนหลังคารถแท็กซี่แล้วรถออกตัว เงินในกระเป๋ากลายเป็น 0 ทันที!',
          `คุณเผลอวางกระเป๋าตังค์ที่มีเงิน ${lostAmount.toLocaleString()} เหรียญพักไว้บนหลังคารถแท็กซี่แล้วรถซิ่งออกไปเลยค่ะ เหลือเงินติดตัว 0 เหรียญถ้วน${bankSafeNote}`,
          'วางลืมไว้บนหลังคารถแท็กซี่จนปลิวตกถนน',
          ['🚕', 'วางบนหลังคาแท็กซี่', `มี ${lostAmount.toLocaleString()} เหรียญ`]
        ],
        [
          'MC_LOST_TRASH',
          '🗑️ วิกฤตเบลอจัดทิ้งกระเป๋าตังค์ลงถังขยะ',
          'ถือกระเป๋าตังค์คู่กับซองขนม เผลอโยนกระเป๋าตังค์ทิ้งถังขยะเหลือ 0 เหรียญ!',
          `ความเบลอเป็นเหตุ! คุณดันโยนกระเป๋าตังค์ที่มีเงิน ${lostAmount.toLocaleString()} เหรียญทิ้งลงถังขยะแทนซองลูกอม เงินในกระเป๋ากลายเป็น 0 ทันที${bankSafeNote}`,
          'เผลอโยนทิ้งสลับกับซองขนมหน้าคาเฟ่',
          ['🗑️', 'โยนผิดมือ!', `มี ${lostAmount.toLocaleString()} เหรียญ`]
        ],
        [
          'MC_LOST_WIND',
          '🌪️ วิกฤตลมสลาตันพัดกระเป๋าตังค์ปลิวหาย',
          'ลมพายุหมุนพัดกระเป๋าตังค์หลุดมือลอยหายขึ้นฟ้า เงินในกระเป๋ากลายเป็น 0 ทันที!',
          `ลมพายุหมุนลูกจิ๋วพัดโฉบมาหอบกระเป๋าตังค์ที่มีเงิน ${lostAmount.toLocaleString()} เหรียญของคุณลอยหายวับไปต่อหน้าต่อตา เหลือ 0 เหรียญในกระเป๋าทันที${bankSafeNote}`,
          'โดนลมพายุหมุนพัดปลิวไปตกพุ่มไม้หน้าร้าน',
          ['🌪️', 'พายุหมุนโฉบ!', `มี ${lostAmount.toLocaleString()} เหรียญ`]
        ]
      ];
      const [stampId, hdr, head, msg, reason, s1] = pickRandom(loseScenarios);
      recordLostWallet(worldState, myTitle, recoverableAmt, reason);
      return pack(
        'DIVIDER',
        hdr,
        head,
        msg,
        -lostAmount,
        `กระเป๋ามี ${lostAmount.toLocaleString()} ➔ ทำกระเป๋าตังค์หล่นหาย -100% เป็นเงิน -${lostAmount.toLocaleString()} เหรียญ (เงินฝากธนาคารปลอดภัย 100%) = ยอดหักสุทธิ -${lostAmount.toLocaleString()} เหรียญทอง`,
        [
          [s1[0], s1[1], s1[2], 'win'],
          ['👛', 'กระเป๋าหล่นหาย!', 'เงินในธนาคารยังรอด!', 'tax'],
          ['🕳️', 'กระเป๋าเหลือ 0!', 'จะมีใครเดินมาเก็บไหมเนี่ย', 'divide']
        ],
        undefined,
        { stampId, walletOnly: true, skipTipJarSink: true, burnedExtra: lostAmount - recoverableAmt }
      );
    }
    if (lostWallets.length > 0) {
      const fw = lostWallets.pop();
      const foundAmt = fw.amount;
      const prevOwner = fw.ownerName;
      const lostWhy = fw.lostReason || 'ทำตกไว้หน้าร้าน';
      return pack(
        'MIRACLE',
        '👛 ปาฏิหาริย์เก็บกระเป๋าตังค์ได้',
        `เปิดเจอกระเป๋าตังค์ของ "${prevOwner}" ที่เพิ่งทำหาย รับเงินสด +${foundAmt.toLocaleString()} เหรียญ!`,
        `สวรรค์เข้าข้างคนสู้ชีวิต! คุณเดินไปเตะเจอกระเป๋าตังค์ตุงๆ ของ "${prevOwner}" ที่เจ้าตัวเพิ่ง${lostWhy} ข้างในมีเงินอยู่ถึง ${foundAmt.toLocaleString()} เหรียญทอง เลยเก็บเข้ากระเป๋าตัวเองทันทีเลยค่ะ`,
        foundAmt,
        `กระเป๋ามี ${startBal.toLocaleString()} ➔ เก็บกระเป๋าตังค์ที่ ${prevOwner} ทำตกไว้ได้ รับเงิน +${foundAmt.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${foundAmt.toLocaleString()} เหรียญทอง`,
        [
          ['👀', 'ก้มมองพื้นร้าน', 'เจอกระเป๋าตังค์ตกอยู่!', 'zero'],
          ['👛', `ของ ${prevOwner}`, lostWhy, 'miracle'],
          ['🤑', `+${foundAmt.toLocaleString()}`, 'หวานเจี๊ยบรับยกซอง!', 'miracle']
        ],
        undefined,
        { stampId: 'MC_FOUND_FRIEND' }
      );
    }
    const mysteryAmt = randInt(35, 95) * 10;
    return pack(
      'MIRACLE',
      '👛 ปาฏิหาริย์พบกระเป๋าตังค์ปริศนา',
      `เปิดพรมเช็ดเท้าเจอกระเป๋าตังค์ปริศนาซ่อนอยู่ รับทรัพย์ +${mysteryAmt.toLocaleString()} เหรียญ!`,
      `คุณเดินสะดุดพรมเช็ดเท้าหน้าประตูคาเฟ่ พอเลิกพรมดูดันเจอกระเป๋าตังค์ปริศนาที่วางลืมไว้ ข้างในมีเหรียญทอง +${mysteryAmt.toLocaleString()} เหรียญให้เอาไปตั้งตัวค่ะ`,
      mysteryAmt,
      `กระเป๋ามี ${startBal.toLocaleString()} ➔ พบกระเป๋าตังค์ปริศนาใต้พรมเช็ดเท้ารับเงิน +${mysteryAmt.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${mysteryAmt.toLocaleString()} เหรียญทอง`,
      [
        ['🧶', 'สะดุดพรมเช็ดเท้า', 'เลิกพรมขึ้นมาดู', 'zero'],
        ['👛', 'พบกระเป๋าปริศนา!', 'ซ่อนอยู่ใต้พรม', 'miracle'],
        ['💰', `+${mysteryAmt.toLocaleString()}`, 'รับทรัพย์เข้ากระเป๋า!', 'miracle']
      ],
      undefined,
      { stampId: 'MC_FOUND_MAT' }
    );
  }

  // 🍪 กระป๋องคุกกี้แดงฝังดิน
  if (chosen === 'TIME_CAPSULE_VAULT') {
    if (!worldState.timeCapsule && startBal > 100) {
      const buriedAmt = Math.max(60, Math.round(startBal * 0.45));
      worldState.timeCapsule = { ownerName: myTitle, amount: buriedAmt };
      return pack(
        'DIVIDER',
        '🍪 อีเวนต์ซ่อนตังค์ในกระป๋องคุกกี้แดง',
        'แอบแบ่งเงินในกระเป๋า -45% ใส่กระป๋องคุกกี้สีแดงไปฝังดินไว้ใต้ต้นไม้ แต่ดันลืมพิกัด!',
        `คุณแบ่งเหรียญทองในกระเป๋า 45% จำนวน ${buriedAmt.toLocaleString()} เหรียญ ใส่กระป๋องคุกกี้สีแดงไปขุดหลุมฝังไว้ใต้ต้นไม้หน้าคาเฟ่ แต่พอเดินกลับมาดันลืมว่าฝังไว้ต้นไหน จะมีใครไปขุดเจอไหมคะเนี่ย`,
        -buriedAmt,
        `กระเป๋ามี ${startBal.toLocaleString()} ➔ ฝังกระป๋องคุกกี้ไว้ -45% เป็นเงิน -${buriedAmt.toLocaleString()} เหรียญ = ยอดหักสุทธิ -${buriedAmt.toLocaleString()} เหรียญทอง`,
        [
          ['🍪', 'กระป๋องคุกกี้แดง', 'ไม่ใช่คุกกี้แต่เป็นตังค์!', 'zero'],
          ['🌳', 'เอาไปฝังไว้ -45%!', 'ดันลืมว่าฝังไว้ต้นไหน', 'tax'],
          ['🕳️', `-${buriedAmt.toLocaleString()}`, 'จะมีใครมาขุดเจอไหมเนี่ย!', 'divide']
        ],
        undefined,
        { stampId: 'MC_COOKIE_BURY', walletOnly: true, skipTipJarSink: true }
      );
    }
    if (worldState.timeCapsule) {
      const cap = worldState.timeCapsule;
      const maturedAmt = Math.round(cap.amount * 1.25);
      worldState.timeCapsule = null;
      return pack(
        'MIRACLE',
        '🍪 ปาฏิหาริย์ขุดเจอกระป๋องคุกกี้แดง',
        `ขุดเจอกระป๋องคุกกี้แดงของ "${cap.ownerName}" ที่ฝังลืมไว้ รับเงินคูณ ×1.25 เท่า!`,
        `คุณเดินไปสะดุดดินนูนๆ ใต้ต้นไม้หน้าคาเฟ่ ดันเจอกระป๋องคุกกี้สีแดงที่ "${cap.ownerName}" เอาเงินไปฝังซ่อนไว้ ${cap.amount.toLocaleString()} เหรียญ แถมงอกเงยเป็น ×1.25 เท่า รับไปเต็มๆ ${maturedAmt.toLocaleString()} เหรียญเลยค่ะ`,
        maturedAmt,
        `ขุดเจอกระป๋องคุกกี้ของ ${cap.ownerName} ยอดเดิม ${cap.amount.toLocaleString()} × 1.25 = ยอดได้รับสุทธิ +${maturedAmt.toLocaleString()} เหรียญทอง`,
        [
          ['⛏️', 'สะดุดโคนต้นไม้', `กระป๋องของ ${cap.ownerName}`, 'zero'],
          ['🍪', 'เปิดมาเจอตังค์ ×1.25!', `จากเดิม ${cap.amount.toLocaleString()}`, 'miracle'],
          ['💎', `+${maturedAmt.toLocaleString()}`, 'หวานเจี๊ยบรับยกกระป๋อง!', 'miracle']
        ],
        undefined,
        { stampId: 'MC_COOKIE_DIG' }
      );
    }
  }

  // 🎲 ลูกเต๋าทองคำวัดใจบาริสต้า
  if (chosen === 'QUANTUM_MULTIPLIER_DICE') {
    const factor = pickRandom([2, 3]);
    if (Math.random() < 0.40) {
      const gainBase = startBal > 0 ? startBal : BASE_ECONOMIC_UNIT;
      const gain = Math.min(3000, Math.max(220, Math.round(gainBase * (factor - 0.5))));
      return pack(
        'JACKPOT',
        '🎲 ปาฏิหาริย์ลูกเต๋าทองคำทวีคูณ',
        `ทอยลูกเต๋าทองคำออกแต้มคูณ ×${factor} รับทรัพย์พุ่ง +${gain.toLocaleString()} เหรียญ!`,
        `อเลสเทียชวนคุณทอยลูกเต๋าทองคำเสี่ยงทายบนเคาน์เตอร์บาริสต้า ลูกเต๋าหมุนติ้วแล้วหยุดที่หน้าตัวคูณ ×${factor} พอดีเป๊ะ รับรางวัลเข้ากระเป๋าทันทีค่ะ`,
        gain,
        `ทอยลูกเต๋าทองคำออกหน้า ×${factor} รับเงินรางวัลเพิ่ม +${gain.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${gain.toLocaleString()} เหรียญทอง`,
        [
          ['🎲', 'ทอยเต๋าทองคำ', 'ลุ้นแต้มหน้าเคาน์เตอร์', 'win'],
          ['⚡', 'ออกแต้มมงคล!', 'อเลสเทียปรบมือรัวๆ', 'miracle'],
          ['🚀', `×${factor}`, `รับทรัพย์ +${gain.toLocaleString()}!`, 'miracle']
        ],
        undefined,
        { stampId: 'MC_DICE_MULT' }
      );
    }
    const cut = Math.max(70, Math.round(refBase * (1 - 1 / factor)));
    return pack(
      'DIVIDER',
      '🎲 วิกฤตลูกเต๋าอาถรรพ์ผ่ากระเป๋า',
      `ทอยลูกเต๋าวัดดวงพลาดท่า ออกหน้าหาร ÷${factor} โดนหักเงินทันที!`,
      `ลูกเต๋าไม้โบราณกลิ้งไปหยุดที่หน้าหาร ÷${factor} พอดีเป๊ะ เลยต้องควักเหรียญทองจ่ายค่าต๋งตามฐานทรัพย์สินเลยค่ะ`,
      -cut,
      `ฐานทรัพย์สินประเมิน ${refBase.toLocaleString()} ➔ ทอยลูกเต๋าออกหน้า ÷${factor} หักไป -${cut.toLocaleString()} เหรียญ = ยอดหักสุทธิ -${cut.toLocaleString()} เหรียญทอง`,
      [
        ['🎲', 'ทอยเต๋าวัดดวง', 'ลูกเต๋ากลิ้งตกขอบโต๊ะ', 'tax'],
        ['😱', 'ออกหน้าหารเฉยเลย!', 'เสียค่าต๋งตามกติกา', 'divide'],
        ['🪓', `÷${factor}`, `หักไป -${cut.toLocaleString()}!`, 'divide']
      ],
      undefined,
      { stampId: 'MC_DICE_DIV' }
    );
  }

  // 🐷 ทุบกระปุกหมูหน้าเคาน์เตอร์
  if (chosen === 'TIP_JAR_SMASH') {
    const jarLoot = Math.max(300, Number(worldState.cursedTipJar || 400));
    worldState.cursedTipJar = 250;
    return pack(
      'MIRACLE',
      '🐷 ปาฏิหาริย์กระปุกหมูหน้าเคาน์เตอร์แตก',
      `เผลอปัดกระปุกออมสินหมูของร้านแตก กวาดเหรียญสะสมมา +${jarLoot.toLocaleString()} เหรียญ!`,
      `ข้อศอกคุณเผลอไปชนกระปุกออมสินหมูทองคำที่เพื่อนๆ โดนหักเงินหยอดสะสมไว้จนแตกกระจาย เหรียญทองไหลทะลักเข้ากระเป๋าคุณทั้งหมด ${jarLoot.toLocaleString()} เหรียญเลยค่ะ`,
      jarLoot,
      `เผลอปัดกระปุกหมูสะสมของคาเฟ่แตก กวาดเงินสะสมทั้งหมด +${jarLoot.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${jarLoot.toLocaleString()} เหรียญทอง`,
      [
        ['🐷', 'กระปุกหมูคาเฟ่', 'สะสมเงินคนโดนปรับ', 'win'],
        ['🔨', 'เผลอปัดแตกโพละ!', 'เหรียญทะลักเต็มพื้นร้าน', 'miracle'],
        ['🤑', `+${jarLoot.toLocaleString()}`, 'กวาดเรียบเข้ากระเป๋า!', 'miracle']
      ],
      undefined,
      { stampId: 'MC_TIP_JAR' }
    );
  }

  // 🧲 แม่เหล็กดึงดูดทรัพย์
  if (chosen === 'COMMUNITY_TAX_MAGNET' && hasOthers) {
    const pct = randInt(8, 15);
    const mutations = [];
    let totalSucked = 0;
    otherPlayers.forEach((p) => {
      if (p.walletBalance > 20) {
        const drain = Math.max(10, Math.round((p.walletBalance * pct) / 100));
        totalSucked += drain;
        mutations.push(mutDelta(p, -drain, `🧲 โดนแม่เหล็กของ ${myTitle} ดูดเงิน ${pct}%`, true));
      }
    });
    if (totalSucked === 0) totalSucked = randInt(25, 55) * 10;
    return pack(
      'MIRACLE',
      '🧲 ปาฏิหาริย์แม่เหล็กดึงดูดทรัพย์',
      `ดูดเงินจากกระเป๋าเพื่อนทั้งเซิร์ฟเวอร์คนละ ${pct}% เข้ากระเป๋าคุณสำเร็จ!`,
      'ปั่นเจอแม่เหล็กนีโอไดเมียมทรงพลัง! ดูดเหรียญทองจากกระเป๋าเพื่อนๆ ทั้งเซิร์ฟเวอร์ปลิววืดมาเข้ากระเป๋าคุณคนเดียวเลยค่ะ เตรียมตัวโดนรุมทวงในแชทได้เลยนะคะ',
      totalSucked,
      `เปิดเครื่องแม่เหล็กดูดเงินในกระเป๋าเพื่อนทั้งร้านคนละ ${pct}% จำนวน ${mutations.length} คน รวมได้เงิน +${totalSucked.toLocaleString()} = ยอดได้รับสุทธิ +${totalSucked.toLocaleString()} เหรียญทอง`,
      [
        ['🧲', `ดูด ${pct}%!`, 'แม่เหล็กนีโอไดเมียม', 'miracle'],
        ['🌪️', `${mutations.length} กระเป๋า`, 'เหรียญปลิวว่อนทั้งร้าน', 'miracle'],
        ['💰', `+${totalSucked.toLocaleString()}`, 'เข้ากระเป๋าคุณคนเดียว!', 'miracle']
      ],
      mutations,
      { stampId: 'MC_MAGNET' }
    );
  }

  // 🪓 ลูกกระจ๊อกล้มยักษ์
  if (chosen === 'DAVID_VS_GOLIATH' && hasGoliath) {
    const top3 = [...otherPlayers]
      .filter((p) => Number(p.walletBalance || 0) + Math.max(0, Number(p.bankBalance || 0)) > 150)
      .sort((a, b) => b.walletBalance + (b.bankBalance || 0) - (a.walletBalance + (a.bankBalance || 0)))
      .slice(0, 3);
    let totalSeized = 0;
    const mutations = [];
    const names = [];
    top3.forEach((s) => {
      const sRef = computeRiskRefBase(s.walletBalance, s.bankBalance);
      const cut = Math.min(1800, Math.max(40, Math.round(sRef * 0.35)));
      totalSeized += cut;
      names.push(formatFriendTitle(s));
      mutations.push(mutDelta(s, -cut, `🪓 โดน ${myTitle} ปฏิวัติยึดทรัพย์สุลต่าน 35%`, false));
    });
    const myShare = Math.round(totalSeized * 0.85);
    const burnedRevolution = totalSeized - myShare;
    return pack(
      'MIRACLE',
      '🪓 ปาฏิหาริย์ลูกกระจ๊อกล้มยักษ์',
      `ยึดทรัพย์ 35% จากสุลต่าน 3 อันดับแรกมาเข้ากระเป๋าคุณ +${myShare.toLocaleString()} เหรียญ!`,
      'ประกายไฟแห่งการปฏิวัติจุดติดแล้ว! ปั่นเจอตรากองกำลังโค่นล้มมหาเศรษฐี ยึดทรัพย์สุลต่านอันดับต้นๆ ในร้าน (ทะลุถึงธนาคาร!) มาแบ่งให้คุณเน้นๆ เลยค่ะ',
      myShare,
      `ยึดทรัพย์ 35% จากสุลต่าน ${names.join(' และ ')} รวม ${totalSeized.toLocaleString()} เหรียญ (ค่าปฏิวัติเผาทิ้ง ${burnedRevolution.toLocaleString()}) ➔ คุณได้รับสุทธิ +${myShare.toLocaleString()} เหรียญทอง`,
      [
        ['🚩', 'ปฏิวัติ!', 'ลูกกระจ๊อกล้มยักษ์', 'miracle'],
        ['👑', 'ยึดสุลต่าน 35%', 'โค่นบัลลังก์มหาเศรษฐี', 'miracle'],
        ['💎', `+${myShare.toLocaleString()}`, 'รับส่วนแบ่งเต็มๆ!', 'miracle']
      ],
      mutations,
      { stampId: 'MC_GOLIATH', burnedExtra: burnedRevolution }
    );
  }

  // 💣 ระเบิดเวลาสลับหนี้
  if (chosen === 'DEBT_TIME_BOMB' && hasOthers) {
    const v = pickRandom(otherPlayers);
    const vTitle = formatFriendTitle(v);
    if (startBal < 0) {
      const debtAmt = Math.abs(startBal);
      return pack(
        'MIRACLE',
        '💣 ปาฏิหาริย์ระเบิดเวลาสลับหนี้',
        `โยนหนี้ทั้งหมดไปให้ "${vTitle}" รับจบแทนสำเร็จ!`,
        `วิชามารสะท้อนกลับ! อเลสเทียเสกระเบิดเวลาหนี้สินผูกติดเอว "${vTitle}" แล้วปลดหนี้ให้คุณเป็น 0 ป่านนี้เพื่อนคงนั่งร้องไห้โฮแล้วค่ะ`,
        debtAmt,
        `โยนหนี้ทั้งหมด -${debtAmt.toLocaleString()} ไปใส่บัญชีของ ${vTitle} ส่วนกระเป๋าคุณล้างหนี้เป็น 0 = ยอดได้รับสุทธิ +${debtAmt.toLocaleString()} เหรียญทอง`,
        [
          ['💸', `${startBal.toLocaleString()}`, 'หนี้สินเดิมของคุณ', 'tax'],
          ['💣', 'โยนระเบิดหนี้!', `เป้าหมายคือ ${vTitle}`, 'miracle'],
          ['✨', 'เหลือ 0!', `${vTitle} รับหนี้แทน!`, 'miracle']
        ],
        [mutDelta(v, -debtAmt, `💣 โดน ${myTitle} โยนระเบิดหนี้ใส่`, false)],
        { stampId: 'MC_BOMB_DEBT' }
      );
    }
    return pack(
      'MIRACLE',
      '💣 ปาฏิหาริย์ระเบิดเวลาดูดทรัพย์',
      `ปาระเบิดใส่บัญชี "${vTitle}" กวาดเหรียญมา +450 เหรียญสำเร็จ!`,
      `เพราะคุณไม่มีหนี้ให้โยน อเลสเทียเลยดัดแปลงระเบิดเวลาไปผูกติดบัญชีของ "${vTitle}" แทน พอระเบิดทำงาน เหรียญทองของเขาก็กระเด็นเข้ากระเป๋าคุณ 450 เหรียญทันทีค่ะ`,
      450,
      `ปาระเบิดเวลาใส่บัญชีของ ${vTitle} ดูดเงินมา +450 เหรียญ หักจากเพื่อนจริง! = ยอดได้รับสุทธิ +450 เหรียญทอง`,
      [
        ['💣', 'ตั้งเวลา!', 'ระเบิดดูดทรัพย์สิน', 'miracle'],
        ['💥', vTitle, 'กระเป๋าฉีกกระจาย', 'miracle'],
        ['🪙', '+450', 'เหรียญกระเด็นเข้ามือคุณ!', 'miracle']
      ],
      [mutDelta(v, -450, `💣 โดน ${myTitle} ปาระเบิดดูดทรัพย์`, false)],
      { stampId: 'MC_BOMB_LOOT' }
    );
  }

  // 🪞 กระจกเงาสะท้อนดวง
  if (chosen === 'MIRROR_COPY_CAT' && hasOthers) {
    const t = pickRandom(otherPlayers);
    const tTitle = formatFriendTitle(t);
    const copiedBal = Number(t.walletBalance || 0);
    const netDelta = copiedBal - startBal;
    return pack(
      netDelta >= 0 ? 'MIRACLE' : 'DIVIDER',
      '🪞 ปาฏิหาริย์กระจกเงาสะท้อนดวง',
      `ก็อปปี้ยอดกระเป๋าตังค์ของ "${tTitle}" มาเป็นของคุณสำเร็จ!`,
      `คุณใช้กระจกเวทมนตร์ส่องกระเป๋าตังค์ของ "${tTitle}" แล้วก็อปปี้ตัวเลขเงินสดของเขามาเป็นของคุณเป๊ะๆ โดยที่เงินเพื่อนและเงินธนาคารไม่กระทบเลยค่ะ`,
      netDelta,
      `กระเป๋ามี ${startBal.toLocaleString()} ➔ ก็อปปี้ยอดกระเป๋าของ ${tTitle} (${copiedBal.toLocaleString()}) = ${
        netDelta >= 0 ? 'ยอดได้รับสุทธิ +' + netDelta.toLocaleString() : 'ยอดหักสุทธิ ' + netDelta.toLocaleString()
      } เหรียญทอง`,
      [
        ['🪞', 'กระจกเวทมนตร์', `ส่องกระเป๋า ${tTitle}`, 'miracle'],
        ['📋', 'คัดลอกตัวเลข!', 'เงินเพื่อนไม่ลดลงเลย!', 'miracle'],
        ['✨', `= ${copiedBal.toLocaleString()}`, 'ก็อปปี้ยอดกระเป๋าสำเร็จ!', 'miracle']
      ],
      undefined,
      { stampId: 'MC_MIRROR', walletOnly: true, skipTipJarSink: true }
    );
  }

  // 🦈 ปลาดุกยิงหนี้กระจาย
  if (chosen === 'SPREAD_THE_LOVE_DEBT' && hasOthers) {
    const totalDebt = startBal < 0 ? Math.abs(startBal) : randInt(25, 50) * 10;
    const share = Math.max(15, Math.round(totalDebt / otherPlayers.length));
    return pack(
      'MIRACLE',
      '🦈 ปาฏิหาริย์ปลาดุกยิงหนี้กระจาย',
      `หั่นบิลค่าใช้จ่ายแจกเพื่อนทั้งร้านช่วยกันจ่ายคนละ ${share.toLocaleString()} เหรียญ!`,
      'ปลาดุกเวทมนตร์ช่วยหั่นบิลหนี้สินเป็นชิ้นเล็กชิ้นน้อยแล้วโปรยแจกเพื่อนๆ ทุกคนในร้านช่วยกันจ่ายคนละนิดคนละหน่อย น้ำใจคนไทยน่ารักจังเลยนะคะ',
      totalDebt,
      `กระจายภาระให้เพื่อน ${otherPlayers.length} คน ช่วยกันรับไปคนละ -${share.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${totalDebt.toLocaleString()} เหรียญทอง`,
      [
        ['🦈', 'ปลาดุกยิงหนี้!', `ยอดรวม ${totalDebt.toLocaleString()}`, 'miracle'],
        ['🍕', `หาร ${otherPlayers.length} คน`, `คนละ -${share.toLocaleString()} เหรียญ`, 'miracle'],
        ['🕊️', `+${totalDebt.toLocaleString()}`, 'เพื่อนรับจบให้ทั้งร้าน!', 'miracle']
      ],
      otherPlayers.map((p) => mutDelta(p, -share, `🦈 โดนปลาดุกของ ${myTitle} แบ่งบิลมาให้ช่วยจ่าย`, false)),
      { stampId: 'MC_CATFISH' }
    );
  }

  // ⚖️ สรรพากรเฉลี่ยสุข
  if (chosen === 'COMMUNISM_EQUALIZER' && hasOthers) {
    const allSum = roster.reduce((acc, p) => acc + Number(p.walletBalance || 0), 0);
    const eqShare = Math.round(allSum / roster.length);
    const netDelta = eqShare - startBal;
    return pack(
      netDelta >= 0 ? 'MIRACLE' : 'DIVIDER',
      '⚖️ ปาฏิหาริย์สรรพากรเฉลี่ยสุข',
      `จับเงินในกระเป๋าทุกคนมารวมกันแล้วหารเฉลี่ยคนละ ${eqShare.toLocaleString()} เหรียญเท่ากันทั้งร้าน!`,
      'อเลสเทียสวมหมวกสรรพากร กวาดเหรียญทองในกระเป๋าของทุกคนมากองรวมกันแล้วเทหารเท่ากันเป๊ะ! (ส่วนใครฝากธนาคารไว้ยังรอดปลอดภัยค่ะ)',
      netDelta,
      `รวมเงินในกระเป๋าทั้งร้านได้ ${allSum.toLocaleString()} เหรียญ ➔ หารเฉลี่ย ${roster.length} คน ได้คนละ ${eqShare.toLocaleString()} เหรียญ! = ${
        netDelta >= 0 ? 'ยอดได้รับสุทธิ +' + netDelta.toLocaleString() : 'ยอดหักสุทธิ ' + netDelta.toLocaleString()
      } เหรียญทอง`,
      [
        ['⚖️', 'รวมกองกลาง!', `${allSum.toLocaleString()} เหรียญ`, 'miracle'],
        ['🤝', `หาร ${roster.length} ชีวิต`, 'เฉพาะเงินในกระเป๋า', 'miracle'],
        ['🌟', `= ${eqShare.toLocaleString()}`, 'เท่ากันทุกคนทั้งร้าน!', 'miracle']
      ],
      otherPlayers.map((p) => mutSetWallet(p, eqShare, `⚖️ สรรพากรเฉลี่ยสุขโดย ${myTitle}`)),
      { stampId: 'MC_COMMUNISM', walletOnly: true, skipTipJarSink: true }
    );
  }

  // 🎰 รัสเซียนรูเล็ตต์กระเป๋าตังค์
  if (chosen === 'RUSSIAN_ROULETTE' && otherPlayers.length >= 3) {
    const threeFriends = [...otherPlayers].sort(() => Math.random() - 0.5).slice(0, 3);
    const selfObj = activePlayerObj || {
      userId: activePlayerId,
      displayName: 'คุณ',
      walletBalance: startBal,
      bankBalance: startBank
    };
    const loser = Math.random() < 0.40 ? selfObj : pickRandom(threeFriends);
    const loserRef = computeRiskRefBase(loser.walletBalance, loser.bankBalance);
    const pot = Math.max(350, Math.round(loserRef * 0.75));
    const share = Math.round(pot / 3);
    if (loser.userId === activePlayerId) {
      return pack(
        'DIVIDER',
        '🎰 วิกฤตรัสเซียนรูเล็ตต์กระเป๋าตังค์',
        `กระสุนตกที่คุณพอดี! โดนริบทรัพย์ -${pot.toLocaleString()} ไปแบ่งให้เพื่อน 3 คน!`,
        'หมุนวงล้อรัสเซียนรูเล็ตต์คาเฟ่! น่าเสียดายที่กระสุนสุ่มมาตกที่คุณพอดี โดนริบทรัพย์นำไปแบ่งเค้กแจกจ่ายให้ผู้รอดชีวิตอีก 3 คนทันทีค่ะ',
        -pot,
        `เข้าวงล้อรัสเซียนรูเล็ตต์ 4 คน ➔ คุณเป็นผู้โชคร้ายโดนริบ -${pot.toLocaleString()} แบ่งให้เพื่อน 3 คน คนละ +${share.toLocaleString()} เหรียญ = ยอดหักสุทธิ -${pot.toLocaleString()} เหรียญทอง`,
        [
          ['🔫', 'ผู้ท้าชิง 4 คน', 'หมุนลูกโม่วัดดวง', 'tax'],
          ['💥', 'ปัง! โดนคุณเต็มๆ', 'ริบทรัพย์เข้ากองกลาง', 'divide'],
          ['💸', `-${pot.toLocaleString()}`, 'แบ่งให้เพื่อน 3 คนรอดชีวิต!', 'divide']
        ],
        threeFriends.map((f) => mutDelta(f, share, `🎰 ชนะรัสเซียนรูเล็ตต์รับส่วนแบ่งจาก ${myTitle}`, false)),
        { stampId: 'MC_ROULETTE_LOSE' }
      );
    }
    const loserTitle = formatFriendTitle(loser);
    return pack(
      'MIRACLE',
      '🎰 ปาฏิหาริย์รัสเซียนรูเล็ตต์กระเป๋าตังค์',
      `"${loserTitle}" โดนริบทรัพย์มาแบ่งให้คุณและเพื่อน +${share.toLocaleString()} เหรียญ!`,
      'หมุนวงล้อรัสเซียนรูเล็ตต์คาเฟ่! กระสุนสุ่มไปตกที่เป้าหมายดวงซวย โดนริบทรัพย์มาแบ่งเค้กให้คุณและผู้รอดชีวิตที่เหลือทันทีค่ะ',
      share,
      `กระสุนตกที่ ${loserTitle} ถูกริบ ${pot.toLocaleString()} เหรียญ แบ่งผู้รอดชีวิต 3 คน = ยอดได้รับสุทธิ +${share.toLocaleString()} เหรียญทอง`,
      [
        ['🔫', 'ผู้ท้าชิง 4 คน', 'หมุนลูกโม่วัดดวง', 'miracle'],
        ['🎯', `โดน ${loserTitle}!`, 'ถูกริบทรัพย์เข้ากองกลาง', 'miracle'],
        ['🍰', `+${share.toLocaleString()}`, 'ส่วนแบ่งผู้รอดชีวิต!', 'miracle']
      ],
      threeFriends.map((f) =>
        f.userId === loser.userId
          ? mutDelta(f, -pot, `🎰 แพ้รัสเซียนรูเล็ตต์ (วงของ ${myTitle})`, false)
          : mutDelta(f, share, `🎰 รอดชีวิตรัสเซียนรูเล็ตต์รับส่วนแบ่งจาก ${loserTitle}`, false)
      ),
      { stampId: 'MC_ROULETTE_WIN' }
    );
  }

  // 💸 มหาทานบาริสต้า
  if (chosen === 'ALESTIA_RAIN_MAKER') {
    const rainGift = randInt(2, 6) * 100;
    return pack(
      'MIRACLE',
      '💸 ปาฏิหาริย์มหาทานบาริสต้า',
      `อเลสเทียโปรยเงินแจกทุกคนในเซิร์ฟเวอร์คนละ +${rainGift.toLocaleString()} เหรียญ!`,
      'อเลสเทียอารมณ์ดีขนถุงทองคำขึ้นชั้นลอยแล้วโปรยเหรียญลงมารดหัวทุกคนในคาเฟ่ ได้รับเงินขวัญถุงกันถ้วนหน้าเลยค่ะ',
      rainGift,
      `อเลสเทียโปรยทานแจกผู้เล่นทั้งร้าน ${roster.length} คน คนละ +${rainGift.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${rainGift.toLocaleString()} เหรียญทอง`,
      [
        ['☕', 'ยอดขายทะลุเป้า!', 'อเลสเทียอารมณ์ดีจัด', 'miracle'],
        ['🌧️', 'ฝนเหรียญทองคำ!', `โปรยแจกทั้งร้าน ${roster.length} คน`, 'miracle'],
        ['💸', `+${rainGift.toLocaleString()}`, 'รวยถ้วนหน้าทั้งเซิร์ฟเวอร์!', 'miracle']
      ],
      otherPlayers.map((p) => mutDelta(p, rainGift, `🌧️ รับฝนเหรียญมหาทานบาริสต้า (จากรอบของ ${myTitle})`, false)),
      { stampId: 'MC_RAIN_MAKER' }
    );
  }

  // ⛓️ สัญญาผูกมิตรโซ่ล่ามชะตา
  if (chosen === 'SOUL_BOND_TWINS' && hasOthers) {
    const partner = pickRandom(otherPlayers);
    const partnerTitle = formatFriendTitle(partner);
    const bondBonus = randInt(20, 45) * 10;
    if (!worldState.soulBonds || typeof worldState.soulBonds !== 'object') worldState.soulBonds = {};
    worldState.soulBonds[activePlayerId] = partner.userId;
    worldState.soulBonds[partner.userId] = activePlayerId;
    return pack(
      'MIRACLE',
      '⛓️ สัญญาผูกมิตรโซ่ล่ามชะตา',
      `ร้อยด้ายแดงผูกดวงร่วมกับ "${partnerTitle}" สำเร็จ!`,
      `รอบสล็อตนี้ผูกดวงของคุณเข้ากับ "${partnerTitle}" ในการปั่นรอบถัดไป 1 ครั้ง ไม่ว่าใครจะได้หรือเสียหนักแค่ไหน อีกฝ่ายจะรับผล 50% ตามไปด้วยทันทีค่ะ`,
      bondBonus,
      `ผูกโซ่ล่ามชะตากับ ${partnerTitle} แชร์ผลบวกและลบ 50% ในรอบถัดไป ➔ รับโบนัสคนละ +${bondBonus.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${bondBonus.toLocaleString()} เหรียญทอง`,
      [
        ['🧶', 'ด้ายแดงทำงาน!', 'มีผล 1 ครั้งในรอบถัดไป', 'miracle'],
        ['⛓️', partnerTitle, 'แชร์ผลบวกและลบ 50%!', 'miracle'],
        ['💞', `+${bondBonus.toLocaleString()}`, 'รับโบนัสคู่หูชะตาแฝด!', 'miracle']
      ],
      [mutDelta(partner, bondBonus, `⛓️ รับโบนัสผูกโซ่ล่ามชะตากับ ${myTitle}`, false)],
      { isNewSoulBond: true, stampId: 'MC_SOUL_BOND' }
    );
  }

  // 🔄 ยืนสลับตำแหน่งย้อนศร
  if (chosen === 'REVERSE_RANK_SWAP' && canRankSwap) {
    const top1 = sortedAllForSwap[0];
    const botLast = sortedAllForSwap[sortedAllForSwap.length - 1];
    const topTitle = formatFriendTitle(top1);
    const botTitle = formatFriendTitle(botLast);
    const topOld = top1.walletBalance;
    const botOld = botLast.walletBalance;
    let myNetDelta = 300;
    let mutations = [
      mutSetWallet(top1, botOld, `🔄 สลับกระเป๋าอันดับ 1 กับ ${botTitle}`),
      mutSetWallet(botLast, topOld, `🔄 สลับกระเป๋าอันดับบ๊วยกับ ${topTitle}`)
    ];
    if (activePlayerId === top1.userId) {
      myNetDelta = botOld - startBal;
      mutations = [mutSetWallet(botLast, topOld, `🔄 สลับกระเป๋าอันดับบ๊วยกับ ${topTitle}`)];
    } else if (activePlayerId === botLast.userId) {
      myNetDelta = topOld - startBal;
      mutations = [mutSetWallet(top1, botOld, `🔄 สลับกระเป๋าอันดับ 1 กับ ${botTitle}`)];
    }
    return pack(
      myNetDelta >= 0 ? 'MIRACLE' : 'DIVIDER',
      '🔄 ปาฏิหาริย์ยืนสลับตำแหน่งย้อนศร',
      `สลับกระเป๋าอันดับ 1 "${topTitle}" กับอันดับสุดท้าย "${botTitle}" ทันที!`,
      'เทพธิดาจับกระเป๋าตังค์อันดับ 1 คว่ำลง แล้วยกอันดับบ๊วยสุดขึ้นมานั่งแทนที่ สลับยอดกระเป๋ากันแบบสายฟ้าแลบ (ส่วนเงินในธนาคารยังปลอดภัยค่ะ)',
      myNetDelta,
      `สลับยอดกระเป๋าของ ${topTitle} (${topOld.toLocaleString()}) กับ ${botTitle} (${botOld.toLocaleString()}) = ${
        myNetDelta >= 0 ? 'ยอดได้รับสุทธิ +' + myNetDelta.toLocaleString() : 'ยอดหักสุทธิ ' + myNetDelta.toLocaleString()
      } เหรียญทอง`,
      [
        ['👑', topTitle, `เดิมมี ${topOld.toLocaleString()}`, 'miracle'],
        ['🔄', 'สลับขั้วกระเป๋า!', 'เงินธนาคารยังปลอดภัย', 'miracle'],
        ['🚀', botTitle, 'สลับยอดสำเร็จทันที!', 'miracle']
      ],
      mutations,
      { stampId: 'MC_RANK_SWAP', walletOnly: true, skipTipJarSink: true }
    );
  }

  // 🔄 สลับกระเป๋าตังค์แบบสุ่ม
  if (chosen === 'RANDOM_WALLET_SWAP' && hasOthers) {
    const diffCandidates = otherPlayers.filter((p) => p.walletBalance !== startBal);
    const f = pickRandom(diffCandidates.length > 0 ? diffCandidates : otherPlayers);
    const fTitle = formatFriendTitle(f);
    const fOld = Number(f.walletBalance || 0);
    const netDelta = fOld - startBal;
    return pack(
      'MIRACLE',
      '🔄 ปาฏิหาริย์สลับกระเป๋าตังค์',
      `สลับกระเป๋าตังค์กับ "${fTitle}" แบบสดๆ สำเร็จ!`,
      `อเลสเทียแอบหยิบกระเป๋าตังค์ของคุณไปสลับกับของ "${fTitle}" ที่วางอยู่บนโต๊ะข้างๆ (ส่วนเงินที่ฝากไว้ในธนาคารจะไม่ถูกสลับไปด้วยค่ะ)`,
      netDelta,
      `สลับกระเป๋าตังค์กับ ${fTitle} ที่มี ${fOld.toLocaleString()} เหรียญ (เงินธนาคารปลอดภัย) = ${
        netDelta >= 0 ? 'ยอดได้รับสุทธิ +' + netDelta.toLocaleString() : 'ยอดหักสุทธิ ' + netDelta.toLocaleString()
      } เหรียญทอง`,
      [
        ['👛', `${startBal.toLocaleString()}`, 'กระเป๋าเดิมของคุณ', 'zero'],
        ['🔄', 'สลับกระเป๋า!', `คู่กรณีคือ ${fTitle}`, 'miracle'],
        ['🎭', `${fOld.toLocaleString()}`, `ได้กระเป๋า ${fTitle}!`, 'miracle']
      ],
      [mutSetWallet(f, startBal, `🎭 โดน ${myTitle} สลับกระเป๋าตังค์`)],
      { stampId: 'MC_WALLET_SWAP', walletOnly: true, skipTipJarSink: true }
    );
  }

  // 🥷🔐 ปฏิบัติการปล้นสุลต่านอันดับ 1 (Revamp -> มินิเกมงัดตู้เซฟจับจังหวะ 3 ชั้น • บอทปล้นอัตโนมัติเหมือนเดิม)
  if (chosen === 'STEAL_SULTAN' && hasRichSultan) {
    const topSultan = [...otherPlayers].sort((a, b) => b.walletBalance - a.walletBalance)[0];
    const sTitle = formatFriendTitle(topSultan);

    if (isBotPlayer) {
      const stealPct = pickRandom([25, 35, 45]);
      const stolenAmt = Math.max(40, Math.round((topSultan.walletBalance * stealPct) / 100));
      return pack(
        'MIRACLE',
        '🥷 ปฏิบัติการปล้นสุลต่านอันดับ 1',
        `บุกขโมยเงินจากกระเป๋าของ "${sTitle}" สำเร็จ +${stolenAmt.toLocaleString()} เหรียญ!`,
        `สวมหน้ากากจอมโจรย่องเข้าห้อง VIP ของสุลต่าน "${sTitle}" แล้วกวาดเหรียญทองในกระเป๋าของเขามาถึง ${stealPct}% โอนเข้ากระเป๋าแบบเนียนกริบเลยค่ะ`,
        stolenAmt,
        `สุลต่าน ${sTitle} มีในกระเป๋า ${topSultan.walletBalance.toLocaleString()} ➔ ฉกมา ${stealPct}% ได้เงิน +${stolenAmt.toLocaleString()} เหรียญ! = ยอดได้รับสุทธิ +${stolenAmt.toLocaleString()} เหรียญทอง`,
        [
          ['👑', sTitle, `มี ${topSultan.walletBalance.toLocaleString()} เหรียญ`, 'win'],
          ['🥷', `ฉกมา ${stealPct}%!`, 'ปฏิบัติการปล้นสุลต่าน', 'miracle'],
          ['💰', `+${stolenAmt.toLocaleString()}`, 'โอนเข้ากระเป๋า!', 'miracle']
        ],
        [mutDelta(topSultan, -stolenAmt, `🥷 โดน ${myTitle} ย่องปล้นกระเป๋าสุลต่าน ${stealPct}%`, true)],
        { stampId: 'MC_STEAL_SULTAN' }
      );
    }

    return pack(
      'MIRACLE',
      '🔐 ปฏิบัติการงัดตู้เซฟสุลต่านอันดับ 1',
      `แอบย่องถึงหน้าตู้เซฟของ "${sTitle}" แล้ว! เตรียมงัด 3 ชั้นชิงสูงสุด 55%!`,
      `คุณสวมหน้ากากจอมโจรบุกถึงห้อง VIP ของสุลต่าน "${sTitle}" ที่มีเงินสด ${Number(
        topSultan.walletBalance || 0
      ).toLocaleString()} เหรียญ! เตรียมจับจังหวะงัดล็อก 3 ชั้น (20% ➔ 35% ➔ 55%) ระวังสัญญาณกันขโมยปรับ -250 เหรียญนะคะ`,
      0,
      `บุกตู้เซฟของ ${sTitle} (กระเป๋ามี ${Number(
        topSultan.walletBalance || 0
      ).toLocaleString()} เหรียญ) ➔ เปิดมินิเกมงัดเซฟ 3 ชั้น (20% / 35% / 55% • พลาดโดนปรับ -250 เหรียญ!) = รอผลปฏิบัติการ`,
      [
        ['👑', sTitle, `มี ${Number(topSultan.walletBalance || 0).toLocaleString()} เหรียญ`, 'win'],
        ['🔐', 'ตู้เซฟ 3 ชั้น!', '20% ➔ 35% ➔ 55%', 'miracle'],
        ['🥷', 'งัดเซฟใน 2.8 วิ!', 'พลาดโดนปรับ -250!', 'mult']
      ],
      undefined,
      {
        stampId: 'MC_STEAL_SULTAN',
        triggerSafeCracker: true,
        safeTarget: {
          userId: topSultan.userId,
          displayName: topSultan.displayName,
          nickname: topSultan.nickname || '',
          avatar: topSultan.avatar || '',
          walletBalance: Math.max(0, Number(topSultan.walletBalance || 0))
        }
      }
    );
  }

  // 🤪/🤩 รู้สึกว่าอยากจน / อยากรวย
  if (chosen === 'WANT_RICH_POOR' && canWantSwap) {
    const richest = sortedOthersForWant[0];
    const poorest = sortedOthersForWant[sortedOthersForWant.length - 1];
    const pickPoor = Math.random() < 0.60 ? startBal !== poorest.walletBalance : startBal === richest.walletBalance;
    if (pickPoor) {
      const pTitle = formatFriendTitle(poorest);
      const pOld = Number(poorest.walletBalance || 0);
      const netDelta = pOld - startBal;
      return pack(
        'DIVIDER',
        '🤪 อีเวนต์ปาฏิหาริย์กลับตาลปัตร',
        `อยู่ดีๆ ก็รู้สึกว่าอยากจน เลยสลับกระเป๋ากับ "${pTitle}" ทันที!`,
        `คุณบ่นพึมพำว่าอยากลองใช้ชีวิตแบบคนจนดูบ้าง เทพธิดาเลยสลับกระเป๋าตังค์ของคุณกับ "${pTitle}" ทันทีเลยค่ะ (เงินในธนาคารไม่ถูกสลับ)`,
        netDelta,
        `สลับกระเป๋ากับ ${pTitle} ที่มี ${pOld.toLocaleString()} เหรียญ = ${
          netDelta >= 0 ? 'ยอดได้รับสุทธิ +' + netDelta.toLocaleString() : 'ยอดหักสุทธิ ' + netDelta.toLocaleString()
        } เหรียญทอง`,
        [
          ['🥂', `${startBal.toLocaleString()}`, 'กระเป๋าเดิมของคุณ', 'win'],
          ['🤪', 'อยากจน!', `สลับกับ ${pTitle}`, 'divide'],
          ['🥣', `${pOld.toLocaleString()}`, 'สลับกระเป๋าสำเร็จ!', 'divide']
        ],
        [mutSetWallet(poorest, startBal, `🤪 โดน ${myTitle} (ติสต์อยากจน) สลับกระเป๋าตังค์`)],
        { stampId: 'MC_WANT_POOR', walletOnly: true, skipTipJarSink: true }
      );
    }
    const rTitle = formatFriendTitle(richest);
    const rOld = Number(richest.walletBalance || 0);
    const netDelta = rOld - startBal;
    return pack(
      'MIRACLE',
      '🤩 ปาฏิหาริย์ฟ้าประทานสลับบัลลังก์',
      `ตะโกนว่าอยากรวย เลยได้สลับกระเป๋ากับสุลต่าน "${rTitle}" ทันที!`,
      `คุณตะโกนลั่นร้านว่าอยากรวย! สวรรค์เลยสั่งสลับกระเป๋าตังค์ของคุณกับคนที่พกเงินสดเยอะที่สุดอย่าง "${rTitle}" ทันทีค่ะ (เงินในธนาคารไม่ถูกสลับ)`,
      netDelta,
      `สลับกระเป๋ากับสุลต่าน ${rTitle} ที่มี ${rOld.toLocaleString()} เหรียญ = ${
        netDelta >= 0 ? 'ยอดได้รับสุทธิ +' + netDelta.toLocaleString() : 'ยอดหักสุทธิ ' + netDelta.toLocaleString()
      } เหรียญทอง`,
      [
        ['🙏', `${startBal.toLocaleString()}`, 'ตะโกนว่าอยากรวย!', 'zero'],
        ['🤩', 'สลับสุลต่าน!', `ยึดกระเป๋า ${rTitle}`, 'miracle'],
        ['👑', `${rOld.toLocaleString()}`, 'กลายเป็นเศรษฐีทันที!', 'miracle']
      ],
      [mutSetWallet(richest, startBal, `🤩 โดน ${myTitle} (ตะโกนอยากรวย) สลับกระเป๋าตังค์`)],
      { stampId: 'MC_WANT_RICH', walletOnly: true, skipTipJarSink: true }
    );
  }

  // 👑 ขอทานเศรษฐี
  if (chosen === 'BEGGAR_BILLIONAIRE') {
    const megaGrant = randInt(9, 22) * 100;
    const debtForgiven = startBal < 0 ? Math.abs(startBal) : 0;
    const netDelta = debtForgiven + megaGrant;
    return pack(
      'MIRACLE',
      '👑 ปาฏิหาริย์ขอทานเศรษฐี',
      'มหาเศรษฐีลึกลับโยนหีบทองคำแท้ใส่ตัก รับทรัพย์ล้นกระเป๋า!',
      'มหาเศรษฐีลึกลับเดินผ่านโต๊ะของคุณแล้วโยนหีบทองคำแท้ใส่ตักให้ไปตั้งตัวเลยค่ะ',
      netDelta,
      debtForgiven > 0
        ? `ล้างหนี้ +${debtForgiven.toLocaleString()} จนเป็น 0 ➔ แถมขุมทรัพย์ +${megaGrant.toLocaleString()} = ยอดได้รับสุทธิ +${netDelta.toLocaleString()} เหรียญทอง`
        : `ได้รับหีบทองคำขอทานเศรษฐี +${megaGrant.toLocaleString()} = ยอดได้รับสุทธิ +${megaGrant.toLocaleString()} เหรียญทอง`,
      [
        ['🥣', 'โชคชะตา...', 'จุดเปลี่ยนแห่งชีวิต', 'zero'],
        ['⚡', 'ปาฏิหาริย์!', 'ฟ้าผ่ากลางคาเฟ่', 'miracle'],
        ['👑', `+${megaGrant.toLocaleString()}`, 'ขอทานเศรษฐี!', 'miracle']
      ],
      undefined,
      { stampId: 'MC_BEGGAR_KING' }
    );
  }

  // ☯️ ชะตาเล่นตลก
  if (chosen === 'POLARITY_FLIP') {
    if (startBal === 0) {
      const chaosVal = Math.random() < 0.4 ? 555 : -555;
      return pack(
        chaosVal > 0 ? 'MIRACLE' : 'DIVIDER',
        '☯️ ปาฏิหาริย์ชะตาเล่นตลก',
        `เสกเลขตองเสียงหัวเราะ ${chaosVal > 0 ? '+555' : '-555'} ใส่กระเป๋าตังค์!`,
        'เปิดมาเจอกระเป๋าว่างเปล่า 0 เหรียญ ชะตาเลยหัวเราะ 555 แล้วเสกเหรียญเลขตองใส่กระเป๋าแทนค่ะ',
        chaosVal,
        `กระเป๋ามี 0 เหรียญ ➔ ชะตาเสกเลขตอง ${chaosVal > 0 ? '+555' : '-555'} = ${
          chaosVal > 0 ? 'ยอดได้รับสุทธิ +555' : 'ยอดหักสุทธิ -555'
        } เหรียญทอง`,
        [
          ['🎭', '0', 'กระเป๋าว่างเปล่า', 'zero'],
          ['🌀', 'พลิกขั้ว!', 'ชะตาเล่นตลก', 'miracle'],
          ['🃏', `${chaosVal > 0 ? '+555' : '-555'}`, 'เสียงหัวเราะแห่งโชค!', 'miracle']
        ],
        undefined,
        { stampId: 'MC_POLARITY_ZERO', walletOnly: true }
      );
    }
    const flippedBal = -startBal;
    const netDelta = flippedBal - startBal;
    return pack(
      startBal < 0 ? 'MIRACLE' : 'DIVIDER',
      '☯️ ปาฏิหาริย์ชะตาเล่นตลก',
      startBal < 0
        ? 'พลิกขั้วหนี้สินติดลบทั้งหมดให้กลายเป็นเงินสดเต็มจำนวน!'
        : 'เงินบวกในกระเป๋าถูกกระจกมนตราพลิกกลับด้านกลายเป็นหนี้!',
      startBal < 0
        ? 'กระจกเวทมนตร์สะท้อนยอดหนี้ติดลบของคุณให้พลิกกลับขั้วกลายเป็นเงินบวกเต็มจำนวน ยิ่งเคยเป็นหนี้เยอะยิ่งรวยเละค่ะ'
        : 'โชคชะตาเล่นตลกร้าย เสกให้เงินบวกในกระเป๋าของคุณพลิกกลับด้านกลายเป็นหนี้ในพริบตา (ส่วนเงินในธนาคารยังปลอดภัยดีค่ะ)',
      netDelta,
      startBal < 0
        ? `พลิกหนี้ ${startBal.toLocaleString()} กลายเป็นเงินสด +${flippedBal.toLocaleString()} = ยอดได้รับสุทธิ +${netDelta.toLocaleString()} เหรียญทอง`
        : `พลิกเงินในกระเป๋า +${startBal.toLocaleString()} กลับด้านเป็น ${flippedBal.toLocaleString()} (เงินธนาคารปลอดภัย) = ยอดหักสุทธิ ${netDelta.toLocaleString()} เหรียญทอง`,
      [
        ['🪞', `${startBal.toLocaleString()}`, 'ขั้วการเงินเดิม', startBal < 0 ? 'tax' : 'win'],
        ['☯️', 'สลับขั้ว!', 'เฉพาะเงินในกระเป๋า', 'miracle'],
        ['⚡', `${flippedBal > 0 ? '+' : ''}${flippedBal.toLocaleString()}`, 'ชะตาเล่นตลก!', 'miracle']
      ],
      undefined,
      { stampId: startBal < 0 ? 'MC_POLARITY_PLUS' : 'MC_POLARITY_MINUS', walletOnly: true, skipTipJarSink: true }
    );
  }

  // 👼 อเลสเทียปลดหนี้
  if (chosen === 'ALESTIA_DEBT_CLEAR') {
    if (startBal < 0) {
      const debtCleared = Math.abs(startBal);
      return pack(
        'MIRACLE',
        '👼 ปาฏิหาริย์อเลสเทียปลดหนี้',
        'อเลสเทียเผาสมุดบัญชีหนี้ทิ้ง ล้างหนี้เป็น 0 ทันที!',
        'อเลสเทียทนเห็นคุณแบกหนี้ไม่ไหว เลยแอบเอาสมุดบัญชีหนี้ของคุณไปเผาไฟทิ้งให้ทั้งหมดแล้วค่ะ เริ่มต้นชีวิตใหม่แบบไร้หนี้กันนะคะ',
        debtCleared,
        `อเลสเทียล้างหนี้ทั้งหมด +${debtCleared.toLocaleString()} เหรียญ เหลือ 0 ทันที! = ยอดได้รับสุทธิ +${debtCleared.toLocaleString()} เหรียญทอง`,
        [
          ['💸', `${startBal.toLocaleString()}`, 'หนี้สินคงค้าง', 'tax'],
          ['🔥', 'เผาสัญญา!', 'อเลสเทียเมตตา', 'miracle'],
          ['👼', 'ปลดหนี้ 100%', 'ล้างหนี้เป็น 0 ทันที!', 'miracle']
        ],
        undefined,
        { stampId: 'MC_DEBT_CLEAR' }
      );
    }
    return pack(
      'ZERO',
      '👼 อีเวนต์อเลสเทียปลดหนี้',
      'สิทธิ์ปลดหนี้ไร้ผลเนื่องจากคุณไม่ได้เป็นหนี้ค่ะ!',
      'เปิดดูสมุดบัญชีแล้วคุณไม่ได้ติดหนี้คาเฟ่เลยแม้แต่เหรียญเดียว สล็อตรอบนี้จึงไร้ผลค่ะ',
      0,
      'ไม่ได้ติดหนี้คาเฟ่เลยสักเหรียญ ➔ อเลสเทียเก็บยางลบตามเดิม = ยอดได้รับสุทธิ 0 เหรียญทอง',
      [
        ['✨', `${startBal.toLocaleString()}`, 'ไร้หนี้สิน', 'win'],
        ['👼', 'ปลดหนี้', 'ตรวจสอบบัญชี...', 'miracle'],
        ['🫧', 'ไร้ผล 0', 'คุณไม่ได้เป็นหนี้ค่ะ!', 'zero']
      ],
      undefined,
      { stampId: 'MC_DEBT_NOOP' }
    );
  }

  // 🔨 อเลสเทียยึดทรัพย์สิน (ยึดเฉพาะทรัพย์ที่เป็นบวก ห้ามลบหนี้)
  if (chosen === 'ALESTIA_SEIZURE') {
    const seizedWallet = startBal > 1 ? startBal - 1 : 0;
    const totalSeized = seizedWallet + startBank;

    if (totalSeized > 0) {
      let droppedAmt = 0;
      let burnedAmt = totalSeized;
      if (totalSeized > 100) {
        droppedAmt = Math.round(totalSeized * 0.30);
        burnedAmt = totalSeized - droppedAmt;
        recordLostWallet(worldState, myTitle, droppedAmt, 'โดนอเลสเทียอายัดทรัพย์แล้วทำหล่นไว้หน้าเคาน์เตอร์');
      }

      const walletTouched = seizedWallet > 0;
      const bankTouched = startBank > 0;
      const isInDebt = startBal < 0;

      const headline =
        walletTouched && bankTouched
          ? 'อายัดทั้งกระเป๋าและบัญชีธนาคารเข้าคลังคาเฟ่ เหลือติดตัว 1 เหรียญทันที!'
          : walletTouched
            ? 'ยึดทรัพย์ในกระเป๋าเข้าคลังคาเฟ่ เหลือติดตัวไว้ดูต่างหน้า 1 เหรียญทันที!'
            : isInDebt
              ? `อายัดบัญชีธนาคาร -${startBank.toLocaleString()} เหรียญจนเกลี้ยง (หนี้ในกระเป๋ายังอยู่ครบ)!`
              : `อายัดบัญชีธนาคาร -${startBank.toLocaleString()} เหรียญเข้าคลังคาเฟ่จนเกลี้ยง!`;

      const message = walletTouched
        ? `ประกาศกฎอัยการศึกประจำคาเฟ่ค่ะ! อเลสเทียสั่งยึดทรัพย์สินในกระเป๋า${
            bankTouched ? ` พร้อมอายัดบัญชีธนาคาร -${startBank.toLocaleString()} เหรียญจนเกลี้ยง` : ''
          }เข้าคลังหลวงทั้งหมด (เผาลดเงินเฟ้อ 70%) แล้วเหลือเหรียญทองติดก้นถุงไว้ให้ดูต่างหน้า 1 เหรียญถ้วนนะคะ อิอิ`
        : isInDebt
          ? `ประกาศกฎอัยการศึกประจำคาเฟ่ค่ะ! อเลสเทียบุกเจาะอายัดเงินฝากธนาคารของคุณ -${startBank.toLocaleString()} เหรียญเข้าคลังหลวงจนเกลี้ยง ส่วนหนี้สินในกระเป๋า ${startBal.toLocaleString()} เหรียญไม่ขอลบให้นะคะ เก็บไว้จ่ายเองค่ะ อิอิ`
          : `ประกาศกฎอัยการศึกประจำคาเฟ่ค่ะ! อเลสเทียสั่งอายัดเงินฝากในบัญชีธนาคารของคุณทั้งหมด -${startBank.toLocaleString()} เหรียญเข้าคลังหลวง (เผาลดเงินเฟ้อ 70%) จนตู้เซฟเกลี้ยงเลยค่ะ`;

      const eqText = walletTouched
        ? `กระเป๋า ${startBal.toLocaleString()} + ธนาคาร ${startBank.toLocaleString()} ➔ ยึดทรัพย์รวม -${totalSeized.toLocaleString()} เหรียญ เหลือติดกระเป๋า 1 เหรียญ และธนาคาร 0 เหรียญ! = ยอดหักสุทธิ -${totalSeized.toLocaleString()} เหรียญทอง`
        : `กระเป๋า ${startBal.toLocaleString()} (คงเดิมไม่แตะหนี้) + ยึดธนาคาร -${startBank.toLocaleString()} ➔ ธนาคารเหลือ 0 เหรียญ! = ยอดหักสุทธิ -${totalSeized.toLocaleString()} เหรียญทอง`;

      return pack(
        'DIVIDER',
        '🔨 คำสั่งเด็ดขาดอเลสเทียยึดทรัพย์สิน',
        headline,
        message,
        -totalSeized,
        eqText,
        [
          [
            '🚨',
            'กฎอัยการศึก!',
            walletTouched && bankTouched
              ? 'อายัดทั้งกระเป๋า & ธนาคาร'
              : bankTouched
                ? 'อายัดบัญชีธนาคาร!'
                : 'ยึดทรัพย์ในกระเป๋า!',
            'tax'
          ],
          ['🏦', bankTouched ? `ริบเซฟ -${startBank.toLocaleString()}` : 'กวาดกระเป๋าเรียบ!', 'หนีไม่พ้นคำสั่งยึดทรัพย์', 'divide'],
          [
            '🔨',
            walletTouched ? 'เหลือ 1 เหรียญ' : isInDebt ? 'หนี้ยังอยู่ครบ!' : 'เซฟเหลือ 0!',
            walletTouched ? 'ไว้ดูต่างหน้าค่ะ!' : 'ยึดเฉพาะทรัพย์บวก!',
            'divide'
          ]
        ],
        undefined,
        { stampId: 'MC_SEIZURE', seizeBank: true, txType: 'SEIZURE', skipTipJarSink: true, burnedExtra: burnedAmt }
      );
    }

    const fineAmt = randInt(10, 20) * 10;
    const isInDebt = startBal < 0;
    return pack(
      'TAX',
      '🔨 คำสั่งเด็ดขาดอเลสเทียยึดทรัพย์สิน',
      `ไม่มีทรัพย์ให้ยึด! โดนอเลสเทียปรับค่าเสียเวลาตรวจค้น -${fineAmt.toLocaleString()} เหรียญ!`,
      isInDebt
        ? `อเลสเทียบุกมาประกาศกฎอัยการศึก แต่เปิดค้นทั้งกระเป๋าและตู้เซฟเจอแต่บิลหนี้ ${startBal.toLocaleString()} เหรียญเต็มไปหมด! อเลสเทียไม่ลบล้างหนี้ให้นะคะ แถมเก็บค่าเสียเวลาบุกตรวจค้นเพิ่มอีก -${fineAmt.toLocaleString()} เหรียญค่ะ`
        : `อเลสเทียบุกมาประกาศกฎอัยการศึก แต่เปิดค้นทั้งกระเป๋าและตู้เซฟแทบไม่มีอะไรให้ยึดเลย! เลยโดนเก็บค่าเสียเวลาบุกตรวจค้น -${fineAmt.toLocaleString()} เหรียญไปตามระเบียบค่ะ`,
      -fineAmt,
      `กระเป๋า ${startBal.toLocaleString()} + ธนาคาร 0 (ไม่มีทรัพย์ให้ยึด • ไม่ลบหนี้) ➔ ปรับค่าเสียเวลาตรวจค้น -${fineAmt.toLocaleString()} เหรียญ = ยอดหักสุทธิ -${fineAmt.toLocaleString()} เหรียญทอง`,
      [
        ['🚨', 'กฎอัยการศึก!', 'บุกตรวจค้นทั้งสองบัญชี', 'tax'],
        ['🕸️', isInDebt ? 'เจอแต่บิลหนี้!' : 'กระเป๋าว่างเปล่า!', 'ไม่ลบหนี้ให้เด็ดขาด', 'tax'],
        ['🔨', `ปรับ -${fineAmt.toLocaleString()}`, 'ค่าเสียเวลาตรวจค้น!', 'divide']
      ],
      undefined,
      { stampId: 'MC_SEIZURE', seizeBank: false, walletOnly: true, txType: 'SEIZURE' }
    );
  }

  // 🎰 สล็อตเรียงตอง 777
  if (chosen === 'CAFE_LOTTO_777') {
    const prize = Math.random() < 0.25 ? 4777 : 2222;
    return pack(
      'JACKPOT',
      '🎰 ปาฏิหาริย์สล็อตเรียงตอง 777',
      `ปั่นเจอเลขตองมงคล 777 รับทรัพย์ก้อนใหญ่ +${prize.toLocaleString()} เหรียญทอง!`,
      'เสียงระฆังทองคำดังลั่นร้าน! คุณปั่นสล็อตเจอเลขตองมงคลประจำคาเฟ่ Horizon รับเงินรางวัลแจ็กพอตใหญ่ไปนอนกอดได้เลยค่ะ',
      prize,
      `ปั่นเจอเลขตองมงคลครบ 3 ช่อง ➔ รับรางวัลแจ็กพอต +${prize.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${prize.toLocaleString()} เหรียญทอง`,
      [
        ['7️⃣', 'LUCKY', 'เรียงตองช่องที่ 1', 'mult'],
        ['7️⃣', 'TRIPLE', 'เรียงตองช่องที่ 2', 'mult'],
        ['7️⃣', `+${prize.toLocaleString()}`, 'แจ็กพอตตองแตก!', 'miracle']
      ],
      undefined,
      { stampId: 'MC_LOTTO_777' }
    );
  }

  // 🛡️ เคลมประกันภัยคาเฟ่
  if (chosen === 'DEBT_INSURANCE') {
    const clearAmt = startBal < 0 ? Math.abs(startBal) : 0;
    const netDelta = clearAmt + 777;
    return pack(
      'MIRACLE',
      '🛡️ ปาฏิหาริย์เคลมประกันภัยคาเฟ่',
      clearAmt > 0
        ? 'อนุมัติสินไหมล้างหนี้หมดจด แถมเงินขวัญถุง +777 เหรียญทอง!'
        : 'รับเงินปันผลกรมธรรม์เลขมงคล +777 เหรียญทอง!',
      'บริษัทประกันภัย Horizon อนุมัติสินไหมทดแทนพิเศษให้คุณแล้วค่ะ! มอบเงินขวัญถุง 777 เหรียญทองเข้ากระเป๋าทันทีค่ะ',
      netDelta,
      clearAmt > 0
        ? `ประกันเคลมหนี้ +${clearAmt.toLocaleString()} จนเป็น 0 ➔ แถมขวัญถุง +777 = ยอดได้รับสุทธิ +${netDelta.toLocaleString()} เหรียญทอง`
        : 'ได้รับเงินปันผลกรมธรรม์ +777 เหรียญ = ยอดได้รับสุทธิ +777 เหรียญทอง',
      [
        ['🏥', 'เคลมประกัน!', clearAmt > 0 ? `ล้างหนี้ +${clearAmt.toLocaleString()}` : 'โบนัสกรมธรรม์', 'miracle'],
        ['🛡️', 'อนุมัติ 100%', 'กองทุนช่วยเหลือ', 'miracle'],
        ['🧧', '+777', 'รับเงินขวัญถุง!', 'miracle']
      ],
      undefined,
      { stampId: 'MC_INSURANCE' }
    );
  }

  // 🏹 กองทุนโรบินฮู้ด
  const aidAmt = randInt(5, 11) * 100;
  return pack(
    'MIRACLE',
    '🏹 ปาฏิหาริย์กองทุนโรบินฮู้ด',
    `รับถุงเงินกระจายความมั่งคั่ง +${aidAmt.toLocaleString()} เหรียญทอง!`,
    'จอมโจรโรบินฮู้ดแห่งคาเฟ่แอบโปรยถุงเหรียญทองลงมาจากชั้นลอย โชคดีที่หล่นใส่ตักคุณพอดิบพอดีเลยค่ะ',
    aidAmt,
    `ถุงเงินของโรบินฮู้ดหล่นใส่ตักพอดี รับไป +${aidAmt.toLocaleString()} เหรียญ = ยอดได้รับสุทธิ +${aidAmt.toLocaleString()} เหรียญทอง`,
    [
      ['🏹', 'โรบินฮู้ด', 'โปรยทานกลางคาเฟ่', 'miracle'],
      ['✨', 'รับเต็มๆ!', 'หล่นใส่ตักพอดี', 'miracle'],
      ['🎁', `+${aidAmt.toLocaleString()}`, 'รับทรัพย์ก้อนโต!', 'miracle']
    ],
    undefined,
    { stampId: 'MC_ROBIN_HOOD' }
  );
};

module.exports = {
  generateMiracleChaosEvent
};