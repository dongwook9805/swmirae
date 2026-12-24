// 오늘 밤 별자리: 홈페이지 「질문 하나가 앱이 돼요」 구역에서 돌아가는 수업 예시 작품.
// 한국 날짜로 오늘 밤 9시, 김해(북위 35.18°, 동경 128.81°)에서 보이는 별의 방향과 높이를 계산해 그린다.
// 좌우로 끌면 동서남북을 둘러보고, 별자리를 누르면 이름이 나온다. 실행 중에 내려받거나 보내는 것은 없다.
//
// 계산: 율리우스일 → 항성시 → 별마다 방위각·고도 → 평사 투영. 별자리표는 2000년 기준이라 올해 자리로 옮겨(세차) 쓴다.
//   행성과 달은 넣지 않았다. 아래쪽 언덕과 사람은 장식이고 실제 지형이 아니다.
// 별 자료(아래 S): HYG Database v4.1 (David Nash, astronexus)에서 4.6등급보다 밝은 별과 별자리 선에 쓰는 별 897개를 뽑아
//   위치·밝기를 정수로 줄인 것이다. https://codeberg.org/astronexus/hyg (2026-12-25 확인)
//   이용 조건 CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/deed.ko
//   → 출처를 이 자리에 남겨 두고, S 표를 고쳐 나눠 줄 때는 같은 조건으로 나눠 준다.
// 별자리 선(아래 F): 널리 쓰는 모양을 따라 직접 이은 연결표.
(function () {
  'use strict';
  // 별: 적경(0.01°), 적위(0.01°), 등급×10 이 밝은 순서로 이어진다.
  const S = [10129,-1672,-14,9599,-5270,-6,21392,1918,0,27923,3878,0,7917,4600,1,7863,-820,2,11483,522,4,8879,741,4,29770,887,8,6898,1651,9,20130,-1116,10,24735,-2643,11,11633,2803,12,34441,-2962,12,31036,4528,12,15209,1197,14,10466,-2897,15,11365,3189,16,26340,-3710,16,8128,635,16,
    8157,2861,16,8405,-120,17,33206,-4696,17,8519,-194,17,12238,-4734,18,19351,5596,18,5108,4986,18,27604,-3438,18,16593,6175,18,10710,-2639,18,20689,4931,18,26433,-4300,19,8988,4495,19,9943,1640,19,13118,-5471,19,3795,8926,20,9567,-1796,20,14190,-866,20,3179,2346,20,15499,1984,20,
    1090,-1799,20,28382,-2630,20,21167,-3637,21,210,2909,21,1743,3562,21,8694,-967,21,22268,7416,21,34067,-4688,21,26373,1256,21,4704,4096,21,3097,4233,21,17726,1457,21,1418,6072,22,19038,-4896,22,12090,-4000,22,23367,2671,22,13700,-4343,22,20098,5493,22,30556,4026,22,1013,5654,22,
    26915,5149,22,8300,-30,22,229,5915,23,20497,-5347,23,24008,-2262,23,25254,-3429,23,22048,-4739,23,21888,-4216,23,16546,5638,23,22125,2707,24,32605,988,24,26562,-3903,24,657,-4231,24,17846,5369,24,25759,-1572,24,34594,2808,24,11102,-2930,24,31964,6259,24,31155,3397,25,34619,1521,25,
    4557,409,25,24929,-1057,25,20889,-4729,26,16853,2052,26,24136,-1981,26,8318,-1782,26,18209,-5072,26,18395,-1754,26,28565,-2988,26,22925,-938,26,23607,643,26,2866,2081,26,8491,-3407,26,8993,3721,26,18860,-2340,26,2145,6024,27,20867,1840,27,22463,-4313,27,7425,3317,27,16169,-4942,27,
    26269,-3730,27,10929,-3710,27,27525,-2983,27,29656,1061,27,24359,-369,27,24600,6151,27,19042,-145,27,8386,-591,28,20015,-3671,28,22272,-1604,28,26587,457,28,7696,-509,28,24756,2149,28,25866,1439,28,26261,5230,28,23379,-4117,28,8206,-2076,28,25032,3160,28,24897,-2822,28,27699,-2542,28,
    331,1518,28,12189,-2430,28,5853,3188,28,26296,-4988,28,5687,2411,28,19554,1096,28,32676,-1613,28,29624,4513,29,9574,2251,29,4457,-4030,29,28744,-2102,29,11179,829,29,19401,3832,29,23971,-2611,29,5946,4001,29,24530,-2559,29,32289,-557,29,4620,5351,29,34075,3022,29,10248,-5061,29,
    18747,-1652,29,33145,-32,30,5951,-1351,30,8441,2114,30,14646,2377,30,27145,-3042,30,19973,-2317,30,26690,-4013,30,28635,1386,30,3239,3499,30,16742,4450,30,23018,7183,30,25297,-3805,30,32848,-3736,30,5573,4779,30,9508,-3006,30,10576,-2383,30,18253,-2262,30,7549,4382,30,21802,3831,30,
    29268,2796,30,30525,-1478,30,10098,2513,31,15558,4150,31,28814,6766,31,27441,-3676,31,13385,595,31,16241,-1619,31,30939,-4729,31,8774,-3577,31,13480,4804,31,25876,2484,31,22479,-4210,31,14026,3439,31,25876,3681,32,9944,-4320,32,14322,5168,32,25720,6571,32,28141,-2699,32,7663,4123,32,
    7246,696,32,7637,-2237,32,25442,938,32,26746,-3704,32,31823,3023,32,35484,7763,32,23034,-4065,32,24458,-469,32,27533,-290,32,32216,7056,32,30283,-82,32,11231,-4330,32,21159,-2668,32,22602,-2528,32,28474,3269,32,983,3086,33,26050,-2500,33,34366,-1582,33,7823,-1621,33,23123,5897,33,
    9372,2251,33,1652,-4672,33,4629,3884,33,18386,5703,33,25804,-4324,33,26976,-977,33,28674,-2767,33,16856,1543,33,11732,-2486,33,2860,6367,34,8112,-240,34,10132,1290,34,12757,6072,34,29137,311,34,23067,-4469,34,13169,642,34,20367,-60,34,8378,993,34,19390,340,34,33271,5820,34,
    6717,1587,34,2209,-4332,34,6017,1249,34,20738,-4169,34,22807,-5210,34,31132,6184,34,34037,1083,34,2827,2958,34,24003,-3840,34,26661,2772,34,15417,2342,34,28656,-488,34,15427,4291,34,1227,5782,35,1715,-1018,35,11919,-5298,35,22888,3331,35,4083,324,35,20740,-4247,35,15183,1676,35,
    25072,3892,35,2602,-1594,35,10543,-2793,35,16962,3309,35,22549,4039,35,27674,-4597,35,34214,-5132,35,10246,-3251,35,11003,2198,35,34242,6620,35,29969,1949,35,34250,2460,35,5581,-976,35,14529,989,35,14922,-5457,35,28252,3336,35,28443,-2111,35,33255,620,35,6715,1918,35,12413,919,35,
    17325,-3186,35,23741,-343,35,26440,-1540,35,6447,-3380,36,8674,-1482,36,21485,-4606,36,27526,7273,36,486,-882,36,3413,-5151,36,16984,-1478,36,25308,-3802,36,11611,2440,36,13591,4716,36,21796,3037,36,23045,-3626,36,10952,1654,36,30451,-1254,36,2450,4863,36,7940,-684,36,8612,-2245,36,
    17767,176,36,2101,-818,36,10320,3396,36,13007,-5292,36,14268,-4047,36,23426,-2814,36,4250,2726,36,5120,903,36,15265,-1235,36,2287,1535,36,5729,2405,36,11631,-3797,36,25365,-4236,36,34548,4233,36,30939,1460,36,6495,1563,36,14288,6306,36,23655,1542,36,27166,-5009,36,33721,-2,36,
    23196,2911,37,23466,-2978,37,21110,6438,37,7280,561,37,13090,-3319,37,29685,1853,37,34736,-2117,37,924,5390,37,2899,-5161,37,7562,4108,37,17651,4778,37,32502,-1666,37,4988,-2176,37,26944,2925,37,34929,328,37,7356,244,37,8910,-1417,37,11805,-4058,37,23770,448,37,27184,956,37,
    29883,641,37,5323,-946,37,5622,2411,37,8988,5428,37,31623,4393,37,5179,973,37,22156,189,37,26838,5687,37,34315,-758,37,2787,-1034,37,24548,1915,37,31870,3805,37,13604,-4710,38,26697,271,38,8783,-2088,38,9720,-703,38,28617,-2174,38,29243,5173,38,33782,5028,38,4267,5590,38,
    5630,4258,38,6573,1754,38,8469,-260,38,13016,-4665,38,30991,1591,38,32167,-2241,38,33175,2535,38,11143,2780,38,14775,5904,38,22029,1373,38,31192,-950,38,4737,4486,38,16333,3421,38,4802,-2899,38,11471,-2680,38,23370,1054,38,28928,5337,38,30341,4674,38,6889,-3056,38,23569,2630,38,
    35439,4646,38,3051,276,38,13971,3680,38,17285,6933,38,24773,198,38,26487,4601,38,15652,-1684,38,20957,-4210,38,5608,3229,38,6714,1596,38,15820,931,38,15933,-4823,38,27189,2876,38,27344,-2106,38,29704,7027,38,6350,-4229,38,8682,-5107,38,9553,-3344,38,15368,-4212,38,18837,6979,38,
    18943,-4854,38,23911,1566,38,27592,2177,38,27880,-824,38,1419,3850,39,6955,-1430,39,8280,-3547,39,26906,3725,39,33541,-139,39,5646,2437,39,13151,-4604,39,20967,-4480,39,22077,-566,39,23922,-2921,39,29812,101,39,235,-4575,39,2838,1929,39,14819,2601,39,22798,-4874,39,34759,-4525,39,
    4411,-890,39,10353,-2418,39,13859,231,39,18498,-67,39,29908,3508,39,14496,-114,39,17025,-5449,39,20276,-3941,39,6079,599,39,12642,-391,39,18701,-5023,39,22628,-4705,39,23388,-1479,39,24494,4631,39,25507,3093,39,29042,-1785,39,31896,525,39,655,-4368,39,2281,-4907,39,4356,5276,39,
    6908,-335,39,24170,-2067,39,27016,293,39,11531,-955,39,11595,-2895,39,13117,1815,39,31429,4117,39,3086,7242,40,9917,-1926,40,6217,4771,40,8979,-4282,40,13516,4178,40,29066,-4446,40,29097,-4062,40,30387,4771,40,35074,-2010,40,6601,-3402,40,8787,3915,40,13003,-3531,40,18291,-5237,40,
    23774,-3363,40,33732,-4350,40,34163,2357,40,5974,3579,40,32350,4559,40,3000,-2108,40,9371,-627,40,20131,5499,40,17098,1053,40,24300,-1946,40,2592,5069,40,7138,-325,40,10603,2057,40,10870,-2677,40,22049,-3779,40,24047,5857,40,24496,-5016,40,30735,3037,40,13263,-2771,40,18210,-2473,40,
    28491,1507,40,28542,-574,40,3433,3385,40,7585,6044,40,13167,2876,40,27136,250,40,30830,1130,40,35983,686,40,6297,-684,40,17646,653,40,21630,5185,40,33884,-12,40,4727,4961,40,13110,-4265,40,17028,603,40,20737,1580,40,21514,-3789,40,21947,-4943,40,34240,-1359,40,7409,1351,41,
    11398,2690,41,17122,-1768,41,22091,-3517,41,25490,-5316,41,21400,-600,41,22721,-4528,41,33729,5842,41,1183,2427,41,3987,33,41,4560,-2362,41,10355,-1204,41,16494,-1830,41,28383,4395,41,31649,-1723,41,32052,1980,41,8423,929,41,23718,1814,41,2420,4141,41,4105,4923,41,11731,-4637,41,
    27721,-4907,41,28751,-3934,41,4017,-3986,41,10594,-1563,41,12941,-4299,41,14787,-1485,41,28737,-3790,41,34522,-5275,41,6372,4841,41,9060,965,41,18130,873,41,29882,-4187,41,31296,-2692,41,33744,-4375,41,8099,-781,41,9724,2021,41,23846,-1673,41,31152,-2527,41,35499,563,41,5272,1294,41,
    5658,2395,41,12941,570,41,23323,3136,41,23940,2688,41,32616,2565,41,33399,3775,41,10797,-49,42,26092,3715,42,35510,4433,42,9103,2326,42,11228,3178,42,26159,-2418,42,825,6293,42,5736,-3620,42,33421,-778,42,21322,-1027,42,21410,4609,42,24909,-3526,42,33376,5704,42,34016,-2704,42,
    20736,-3445,42,28142,2055,42,8270,595,42,11921,-2288,42,15697,3671,42,24853,4244,42,34167,1217,42,34399,-3254,42,5227,5994,42,6634,2229,42,25149,8204,42,30740,6299,42,4265,3832,42,5671,-2325,42,11833,-4810,42,24165,-3680,42,24676,-1846,42,27519,7134,42,28179,-475,42,28363,3690,42,
    31142,3072,42,31935,3939,42,34858,-605,42,11583,2888,42,19797,2788,42,20642,-3304,42,21041,154,42,24219,4493,42,28660,-3706,42,32588,5878,42,32670,4931,42,1718,8626,42,3675,-4770,42,4103,-1386,42,18844,4136,42,24785,-3470,42,26535,-1288,42,34897,-909,42,6165,5035,42,6891,1016,42,
    6917,4126,42,7729,-875,42,12571,4319,42,19336,-4018,42,21688,7570,42,32636,6112,42,1738,4724,43,2635,916,43,4998,-4307,43,5345,-2163,43,6401,-5149,43,7351,6634,43,13462,1186,43,26414,-3864,43,27038,2160,43,33095,6463,43,1574,789,43,4124,1011,43,6388,889,43,6954,1251,43,
    7056,2296,43,19673,-4991,43,22963,-4788,43,29080,-4480,43,31166,1612,43,35199,638,43,6658,2281,43,14427,8133,43,15679,-3107,43,26184,-2987,43,30335,5657,43,32056,-1683,43,33250,3318,43,34672,-4352,43,5422,40,43,7989,-1318,43,17823,-3391,43,23601,7779,43,24778,-1661,43,33161,-1387,43,
    33788,-3235,43,35453,4327,43,1465,-2936,43,3704,846,43,5630,2447,43,5715,-3762,43,6637,1793,43,8998,4594,43,13081,340,43,16390,2475,43,17424,-82,43,18802,-1620,43,30441,-1251,43,23112,3738,43,24185,-2087,43,30958,-111,43,5412,4819,43,7011,-1967,43,8305,1859,43,9384,2950,43,
    13159,-1355,43,14293,2297,43,19750,1753,43,20796,-3299,43,22291,-4358,43,26021,-1285,43,11204,893,43,19328,-4894,43,21655,-4538,43,25884,-2660,43,27497,3606,43,16955,3153,43,922,3372,43,964,2931,43,1778,5515,43,9796,-2342,43,14421,-4936,43,21043,-4560,43,23451,-4257,43,26163,414,43,
    28119,3761,43,28176,1818,43,32613,1735,43,33738,4771,43,4791,1973,44,7265,890,44,9874,-5298,44,10432,5842,44,13211,584,44,18673,2827,44,22946,-3015,44,26305,8659,44,28909,3813,44,32624,-3303,44,3325,885,44,5264,4800,44,6117,2208,44,7322,-545,44,7831,-1294,44,8938,-3528,44,
    10403,-1705,44,12215,-298,44,21151,-4118,44,29418,-129,44,49,-601,44,9414,-3514,44,10968,-2495,44,16504,-4223,44,27219,2081,44,29993,-3528,44,19749,-554,44,30222,7771,44,35151,-2064,44,35324,-3782,44,2841,-4630,44,5738,6553,44,8371,949,44,8860,2028,44,9594,459,44,12057,233,44,
    15198,1000,44,22573,209,44,25350,1017,44,26025,-2111,44,29502,1801,44,29526,1748,44,31997,-5345,44,1430,2342,44,11702,-2594,44,12226,-1925,44,32948,-5499,44,10246,-5362,44,10778,3025,44,21576,-3951,44,26268,2611,44,26963,3019,44,31948,3490,44,34697,7539,44,34948,-918,44,34971,-3253,44,
    9189,1477,44,9947,-1824,44,10838,-4464,44,10856,-2635,44,12351,-4035,44,16558,2018,44,22257,-2796,44,23661,735,44,27044,131,44,33589,5223,44,35134,2340,44,5654,-1210,44,6382,-765,44,7432,5375,44,28844,3915,44,30066,-2771,44,30597,3219,44,31086,1507,44,31193,-503,44,366,-1893,44,
    1217,759,44,7014,-4186,44,9491,5901,44,11351,-2230,44,12284,-3962,44,12464,-3666,44,21815,-5046,44,29218,2466,44,2536,549,44,4227,-3241,44,7807,-1187,44,9298,1421,44,12969,334,44,13502,-4125,44,16917,-365,44,24803,-2147,44,28889,7336,44,29352,738,44,3727,6740,45,5857,-295,45,
    7832,286,45,13722,5160,45,16791,-2283,45,18202,-5066,45,24680,-4755,45,34313,-3288,45,4128,-1857,45,5008,2905,45,7464,171,45,9704,-3258,45,9823,733,45,11956,-4924,45,14116,2618,45,14371,5205,45,17779,-4517,45,21867,2975,45,22430,-435,45,31862,1001,45,33153,-3954,45,1118,4828,45,
    6659,1562,45,10197,241,45,15198,-37,45,24603,-2004,45,34597,382,45,34667,-2374,45,3049,7091,45,6838,-2977,45,10100,1323,45,10814,-4676,45,11816,-3886,45,15186,3524,45,22018,1642,45,29411,5022,45,31678,-2501,45,32604,2874,45,35551,178,45,35568,-1454,45,8480,412,45,17700,2022,45,
    20682,1746,45,30394,2781,45,31740,-1137,45,32218,-2181,45,33210,-3299,45,33347,3971,45,34013,4428,45,458,3679,45,1792,3009,45,8729,3918,45,14231,-3595,45,23539,1967,45,30070,6787,45,31101,-5192,45,32427,-1947,45,35860,5750,45,4198,2925,45,21478,-1337,45,22611,2695,45,27281,-4595,45,
    29043,-1596,45,31134,5758,45,32249,2364,45,33762,4312,45,1245,4108,45,9001,-307,45,11434,-3497,45,21337,5179,45,26166,-509,45,26689,-2783,45,31185,3649,45,34814,4941,45,7954,3337,45,9876,-2296,45,14300,-118,45,14356,3640,45,14362,6983,45,22285,1910,45,22806,-1979,45,23079,-3686,45,
    29924,-2717,45,34675,941,45,35229,1276,45,93,-1734,46,5248,5888,46,7610,-3548,46,10502,7698,46,11245,1201,46,14803,5406,46,23397,-4496,46,24516,-2417,46,27202,-2846,46,32548,7131,46,33526,4654,46,33613,4948,46,4288,3506,46,8833,2761,46,13663,3845,46,16880,2310,46,21653,-4522,46,
    26391,-4651,46,31303,2710,46,31665,4765,46,5427,-4027,46,24635,1403,46,24640,-2345,46,26548,7215,46,28369,2265,46,28709,-4050,46,29837,2408,46,8385,-484,46,14792,-4655,46,20786,6472,46,24308,-2793,46,26446,-812,46,35016,2374,46,1033,-4609,46,5571,-3731,46,5759,7133,46,8171,310,46,
    13005,6433,46,14229,-277,46,23740,2607,46,23840,-2533,46,28109,3961,46,29418,-2488,46,35723,-2813,46,6456,5030,46,15128,-1306,46,16418,-3714,46,22131,1696,46,23133,-3873,46,23817,4245,46,29017,6571,46,7372,1015,46,24438,7576,50,24036,2985,50];
  // 별자리: [이름, 대표 별 이름, 대표 별 번호, [이어 그리는 획(별 번호)…]]
  const F = [
    ['오리온자리','베텔게우스',7,[[5,45,23,7,217,19,61,5],[23,21,61],[19,180],[894,665,180,303,315,768]]],
    ['북두칠성','두베',28,[[30,57,25,203,73,68,28,203]]],
    ['백조자리','데네브',14,[[14,58,404,160],[356,337,127,58,78,184]]],
    ['전갈자리','안타레스',11,[[84,64,133],[64,135,11,118,65,152,292,204,31,147,71,18]]],
    ['사자자리','레굴루스',15,[[144,397,230,39,239,15,207,51,83,39],[83,207]]],
    ['카시오페이아자리','셰다르',59,[[62,59,52,95,209]]],
    ['거문고자리','베가',3,[[3,660,559,194,255,660]]],
    ['황소자리','알데바란',9,[[143,9,220,295,341,258,20],[295,222,325,287]]],
    ['쌍둥이자리','폴룩스',12,[[200,128,162,712,17],[712,480,12],[480,248,452,33],[480,271]]],
    ['페가수스자리','마르카브',79,[[79,75,43,120,79],[79,226,257,70],[75,138]]],
    ['안드로메다자리','미라크',44,[[43,195,44,50],[44,384,824]]],
    ['페르세우스자리','알골',49,[[339,137,26,154,134,443,122],[26,351,49,202]]],
    ['마차부자리','카펠라',4,[[4,32,93,20,98,179,158,4]]],
    ['큰개자리','시리우스',0,[[36,0,156,29,76],[29,16],[0,680,503,0]]],
    ['작은개자리','프로키온',6,[[6,131]]],
    ['목동자리','아르크투루스',2,[[2,69,236,244,159,273,2],[2,96]]],
    ['처녀자리','스피카',10,[[10,106,403,280],[125,218,106],[218,216,10]]],
    ['독수리자리','알타이르',8,[[148,103,8,320,190,394,213,231],[213,148]]],
    ['궁수자리','눈키',41,[[119,178,41,206,88,27,102,119],[178,88],[102,145,27]]],
    ['헤르쿨레스자리','',112,[[174,240,117,414,174],[117,112,330],[414,171,113],[240,545,413],[174,527]]],
    ['북쪽왕관자리','',55,[[522,300,55,359,882,523,896]]],
    ['작은곰자리','북극성',35,[[35,671,550,617,46,151,895,617]]],
    ['케페우스자리','',77,[[77,189,185,249,219,77],[189,249]]],
    ['까마귀자리','',87,[[87,157,94,140,87]]],
    ['양자리','하말',38,[[396,91,38]]],
    ['땅꾼자리','',48,[[48,110,74,81,187,104,182,48]]]
  ];
  const FIRST = ['오리온자리', '북두칠성', '백조자리', '전갈자리', '사자자리', '카시오페이아자리', '거문고자리', '황소자리', '쌍둥이자리', '페가수스자리'];
  const DIR = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
  const LAT = 35.18, LON = 128.81;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const INK = '#14161A', YELLOW = '#FFC21F', TOP = [14, 42, 110], LOW = [45, 98, 211];
  const R = Math.PI / 180, N = S.length / 3;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const out = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const mod = (a, n) => ((a % n) + n) % n;
  const turn = (a, b) => mod(b - a + 180, 360) - 180; // a에서 b까지 가까운 쪽으로 도는 각도

  // ── 하늘 계산 ──
  // 한국 날짜의 밤 9시 = 같은 날 세계시 12시. 보는 사람 기기의 시간대는 쓰지 않는다.
  function tonight(ms) {
    const k = new Date(ms + 9 * 3600e3), y = k.getUTCFullYear(), m = k.getUTCMonth(), d = k.getUTCDate();
    return { jd: Date.UTC(y, m, d, 12) / 864e5 + 2440587.5, label: (m + 1) + '월 ' + d + '일' };
  }
  const vec = (az, alt) => { const c = Math.cos(alt * R); return [c * Math.sin(az * R), c * Math.cos(az * R), Math.sin(alt * R)]; }; // 동, 북, 위
  // 적경·적위(2000년, 도) → [방위각, 고도]
  function horizontal(ra, dec, jd) {
    const d = jd - 2451545, T = d / 36525, z = 0.6406 * T * R, q = 0.5567 * T * R;
    const a = ra * R + z, s = Math.sin(dec * R), c = Math.cos(dec * R);
    const x = Math.cos(q) * c * Math.cos(a) - Math.sin(q) * s, y = c * Math.sin(a), w = Math.sin(q) * c * Math.cos(a) + Math.cos(q) * s;
    const h = (280.46061837 + 360.98564736629 * d + LON) * R - Math.atan2(y, x) - z, e = Math.asin(clamp(w, -1, 1)), p = LAT * R;
    const alt = Math.asin(Math.sin(p) * Math.sin(e) + Math.cos(p) * Math.cos(e) * Math.cos(h));
    const az = Math.atan2(-Math.cos(e) * Math.sin(h), Math.sin(e) * Math.cos(p) - Math.cos(e) * Math.sin(p) * Math.cos(h));
    return [mod(az / R, 360), alt / R];
  }

  function mount(cv) {
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    let W = 0, H = 0, wide = false, k = 1, bar = 22, midX = 0, midY = 0, dpr = 1;
    let day = null, V = new Float64Array(N * 3), figs = [], tour = [];
    const cam = { az: 180, alt: 35, z: 5 }; let B = null; // 보는 방향과 1°당 픽셀
    let hero = null, heroT = 0, prev = null, prevT = 9, clock = 0;
    let mode = 'hold', modeT = 0, from = null, to = null, next = null, spin = 0, idle = 0;
    let visible = !('IntersectionObserver' in window), last = 0, running = false, fresh = true;

    // ── 투영 ──
    function aim() {
      const a = cam.az * R, e = cam.alt * R, sa = Math.sin(a), ca = Math.cos(a), se = Math.sin(e), ce = Math.cos(e);
      B = { fx: ce * sa, fy: ce * ca, fz: se, rx: ca, ry: -sa, ux: -se * sa, uy: -se * ca, uz: ce, s: 2 * cam.z / R };
    }
    // 하늘을 올려다보는 그림이라 방위각이 커질수록 오른쪽이다(남쪽을 보면 동쪽이 왼쪽).
    function put(x, y, z) {
      const f = 1 + B.fx * x + B.fy * y + B.fz * z;
      if (f < 0.35) return null;
      const s = B.s / f;
      return [midX + (B.rx * x + B.ry * y) * s, midY - (B.ux * x + B.uy * y + B.uz * z) * s];
    }
    const star = i => put(V[i * 3], V[i * 3 + 1], V[i * 3 + 2]);
    function look(px, py) { // 화면 위치 → [방위각, 고도]
      const x = (px - midX) / B.s, y = (midY - py) / B.s, q = x * x + y * y, f = (1 - q) / (1 + q), g = 2 / (1 + q);
      const e = f * B.fx + g * (x * B.rx + y * B.ux), n = f * B.fy + g * (x * B.ry + y * B.uy), u = f * B.fz + g * y * B.uz;
      return [mod(Math.atan2(e, n) / R, 360), Math.asin(clamp(u, -1, 1)) / R];
    }
    function box(f) {
      let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
      for (const i of f.ids) { const p = star(i); if (!p) return null; a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); }
      return [a, b, c, d];
    }

    // ── 오늘 밤 하늘 한 번 계산 ──
    function setDay() {
      const t = tonight(Date.now());
      if (day && day.jd === t.jd) return false;
      day = t;
      const up = new Float64Array(N);
      for (let i = 0; i < N; i++) {
        const h = horizontal(S[i * 3] / 100, S[i * 3 + 1] / 100, t.jd), v = vec(h[0], h[1]);
        V[i * 3] = v[0]; V[i * 3 + 1] = v[1]; V[i * 3 + 2] = v[2]; up[i] = h[1];
      }
      figs = F.map(([name, starName, main, strokes]) => {
        const segs = []; strokes.forEach(s => { for (let i = 1; i < s.length; i++) if (up[s[i - 1]] > 0 && up[s[i]] > 0) segs.push([s[i - 1], s[i]]); });
        const ids = [...new Set(strokes.flat())], on = new Map();
        segs.forEach(([a, b], n) => { if (!on.has(a)) on.set(a, n); if (!on.has(b)) on.set(b, n + 1); });
        const c = [0, 0, 0]; ids.forEach(i => { for (let j = 0; j < 3; j++) c[j] += V[i * 3 + j]; });
        const l = Math.hypot(...c);
        return { name, starName, main, segs, ids, on, c: c.map(v => v / l), alt: Math.asin(c[2] / l) / R, low: Math.min(...ids.map(i => up[i])), per: Math.min(0.09, 1.3 / Math.max(1, segs.length)) };
      });
      return true;
    }
    // 별자리마다 화면에 알맞게 차는 방향과 배율을 정한다.
    function plan() {
      const old = { ...cam };
      figs.forEach(f => {
        cam.az = mod(Math.atan2(f.c[0], f.c[1]) / R, 360); cam.alt = f.alt; cam.z = 4; aim();
        const b = box(f), bw = wide ? W * 0.34 : W * 0.7, bh = wide ? H * 0.58 : H * 0.42;
        const z = clamp(4 * Math.min(bw / (b[2] - b[0]), bh / (b[3] - b[1])), (wide ? 2.4 : 3) * k, (wide ? 5.6 : 7.2) * k);
        const a = look((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
        f.view = { az: a[0], alt: a[1], z };
        cam.az = a[0]; cam.alt = a[1]; cam.z = z; aim(); f.side = labelSide(f);
      });
      tour = figs.filter(f => f.alt >= 15 && f.alt <= 80 && f.low > 6 && f.segs.length > 3).sort((a, b) => a.view.az - b.view.az);
      Object.assign(cam, old); aim();
    }
    const first = () => FIRST.map(n => tour.find(f => f.name === n && f.alt >= 20)).find(Boolean) || tour[0];

    // ── 이름표 자리: 별과 선을 가장 적게 가리는 쪽 ──
    const size = () => ({ name: Math.max(13, (wide ? 17 : 16) * Math.min(k, 1.15)), star: Math.max(11, 11.5 * Math.min(k, 1.15)) });
    function width(s, px, w) { ctx.font = w + ' ' + px + 'px ' + FONT; return ctx.measureText(s).width; }
    function nameAt(f, b, side) {
      const s = size().name, w = width(f.name, s, 800), g = 13 * Math.min(k, 1.1);
      let x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2; // 0 아래 1 위 2 오른쪽 3 왼쪽 4 왼쪽 아래 5 오른쪽 아래 6 오른쪽 낮게 7 왼쪽 낮게
      if (side === 4 || side === 5) x = side === 4 ? Math.min(x, b[0] + w * 0.3) : Math.max(x, b[2] - w * 0.3);
      if (side > 5) { y = b[3] - s * 0.7; x = side === 6 ? b[2] + g + w / 2 : b[0] - g - w / 2; } else if (side === 0 || side > 3) y = b[3] + g + s / 2; else if (side === 1) y = b[1] - g - s / 2; else if (side === 2) x = b[2] + g + w / 2; else x = b[0] - g - w / 2;
      return { x: clamp(x, w / 2 + 8, W - w / 2 - 8), y, w, h: s };
    }
    function starAt(f, side) {
      const p = star(f.main); if (!p) return null;
      const s = size().star, w = width(f.starName, s, 700), dx = side % 2 ? -(w / 2 + 9) : w / 2 + 9, dy = side < 2 ? -4 : 7;
      return { x: p[0] + dx, y: p[1] + dy, w, h: s };
    }
    const hit = (r, x, y, m) => Math.abs(x - r.x) < r.w / 2 + m && Math.abs(y - r.y) < r.h / 2 + m;
    function cost(f, r) {
      let c = 0;
      if (r.x - r.w / 2 < 6 || r.x + r.w / 2 > W - 6) c += 60;
      if (r.y + r.h / 2 > H - bar - 12 * k) c += 80;
      if (wide ? r.x - r.w / 2 < 118 * k && r.y - r.h / 2 < 54 * k || r.x + r.w / 2 > W - 88 * k && r.y - r.h / 2 < 32 * k : r.y - r.h / 2 < 54 * k) c += 50;
      if (r.y - r.h / 2 < 4) c += 80;
      f.segs.forEach(([i, j]) => { const p = star(i), q = star(j); if (p && q) for (let t = 0; t <= 1; t += 0.1) if (hit(r, lerp(p[0], q[0], t), lerp(p[1], q[1], t), 2)) c += 4; });
      for (let i = 0; i < N; i++) { if (S[i * 3 + 2] > 35) break; if (V[i * 3 + 2] < 0) continue; const p = star(i); const big = S[i * 3 + 2] < 10; if (p && hit(r, p[0], p[1], big ? 9 : 2)) c += big ? 45 : (40 - S[i * 3 + 2]) / 6; }
      return c;
    }
    function labelSide(f) {
      // 별자리 이름 8자리와 별 이름 4자리를 짝지어 보고 가장 덜 가리는 짝을 고른다.
      const b = box(f), names = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const r = nameAt(f, b, i); return [r, cost(f, r) + (wide ? [8, 8, 0, 3, 9, 9, 4, 6] : [0, 5, 30, 30, 4, 4, 34, 34])[i]]; });
      const stars = f.starName ? [0, 1, 2, 3].map(i => { const r = starAt(f, i); return [r, cost(f, r) + i]; }) : [[null, 0]];
      let bc = 1e9, pick = [0, 0];
      names.forEach(([n, c], i) => stars.forEach(([q, d], j) => { const t = c + d + (q && Math.abs(q.x - n.x) < (q.w + n.w) / 2 + 3 && Math.abs(q.y - n.y) < (q.h + n.h) / 2 + 2 ? 90 : 0); if (t < bc) { bc = t; pick = [i, j]; } }));
      return pick;
    }

    // ── 진행 ──
    function choose(f, delay) { if (hero === f) return; if (hero) { prev = hero; prevT = 0; } hero = f; heroT = reduce ? 99 : -(delay || 0); }
    const drawn = f => f.segs.length * f.per; // 선을 다 긋는 데 걸리는 시간
    function travel(f, sec, way) { from = { ...cam }; to = f.view; next = f; const d = way > 0 ? mod(to.az - from.az, 360) : way < 0 ? -mod(from.az - to.az, 360) : turn(from.az, to.az); from.turn = d; mode = 'travel'; modeT = 0; from.sec = sec; }
    function neighbor(way) {
      const l = tour.length, i = tour.indexOf(hero);
      if (i >= 0) return tour[mod(i + way, l)];
      return tour.slice().sort((a, b) => mod(way * (a.view.az - cam.az), 360) - mod(way * (b.view.az - cam.az), 360))[0];
    }
    const seen = new Set();
    function onward() { // 아직 안 본 것 가운데 하늘에서 가장 가까운 별자리로. 다 보면 처음부터
      const at = hero && mode === 'hold' ? hero.c : vec(cam.az, cam.alt); if (hero) seen.add(hero.name);
      let left = tour.filter(f => !seen.has(f.name)); if (!left.length) { seen.clear(); left = tour.filter(f => f !== hero); }
      return left.map(f => [f.c[0] * at[0] + f.c[1] * at[1] + f.c[2] * at[2], f]).sort((a, b) => b[0] - a[0])[0][1];
    }
    function nearest() { // 화면 가운데에서 가장 가까운 별자리
      let best = null, bd = 1e9;
      figs.forEach(f => { if (f.low < 0 || f.alt < 10) return; const p = put(f.c[0], f.c[1], f.c[2]); if (!p) return; const d = Math.hypot((p[0] - midX) * 1.25, p[1] - midY) - (f === hero ? 10 * k : 0); if (d < bd) { bd = d; best = f; } });
      return bd < Math.max(W, H) * 0.32 ? best : null;
    }
    function update(dt) {
      clock += dt; prevT += dt; heroT += dt; modeT += dt;
      if (mode === 'hold') {
        const p = 1 - out((clock) / 2.2); cam.z = hero.view.z * (1 - 0.16 * p); // 처음 한 번만 살짝 다가간다
        cam.az = hero.view.az; cam.alt = hero.view.alt;
        if (heroT > drawn(hero) + 3.85 && tour.length > 1) { const f = onward(), v = f.view, far = Math.hypot(turn(cam.az, v.az) * Math.cos((cam.alt + v.alt) / 2 * R), v.alt - cam.alt); travel(f, clamp(1.7 + far / 32, 2.2, 4)); prev = hero; prevT = 0; hero = null; }
      } else if (mode === 'travel') {
        const t = clamp(modeT / from.sec, 0, 1), e = ease(t), dip = clamp(Math.abs(from.turn) / 70, 0, 1) * 0.3;
        cam.az = mod(from.az + from.turn * e, 360); cam.alt = lerp(from.alt, to.alt, e);
        cam.z = lerp(from.z, to.z, e) * (1 - dip * Math.sin(Math.PI * e));
        if (hero !== next && t > 0.86) choose(next);
        if (t >= 1) { mode = 'hold'; modeT = 0; }
      } else if (mode === 'free') {
        idle += dt;
        if (Math.abs(spin) > 0.5) { cam.az = mod(cam.az + spin * dt, 360); spin *= Math.exp(-3.2 * dt); idle = 0; roam(dt); } else spin = 0;
        if (idle > (hero ? 4 : 1.2)) { const f = nearest(); if (tour.includes(f)) travel(f, 1.6); else travel(onward(), 2.8); }
      } else if (mode === 'drag') roam(dt);
      aim();
    }
    // 손으로 둘러보는 동안: 넓게 보고, 가운데 온 별자리에 불을 켠다.
    function roam(dt) {
      const q = 1 - Math.exp(-4 * dt);
      cam.alt = lerp(cam.alt, clamp(cam.alt, 30, 46), q); cam.z = lerp(cam.z, (wide ? 3.6 : 5) * k, q); aim();
      const f = nearest(); if (f && f !== hero) choose(f);
      else if (!f && hero) { const p = put(hero.c[0], hero.c[1], hero.c[2]); if (!p || p[0] < 0 || p[0] > W || p[1] > H - bar) { prev = hero; prevT = 0; hero = null; } } // 화면 밖으로 나간 별자리는 끈다
    }

    // ── 그리기 ──
    const mix = (a, y) => { const t = clamp(y / H, 0, 1); return 'rgba(' + TOP.map((c, i) => Math.round(lerp(c, LOW[i], t))).join() + ',' + a + ')'; };
    function words(s, x, y, px, w, color, align, halo) {
      ctx.font = w + ' ' + px + 'px ' + FONT; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
      if (halo) { ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = mix(0.9, y); ctx.strokeText(s, x, y); }
      ctx.fillStyle = color; ctx.fillText(s, x, y);
    }
    function line(p, q, t) { ctx.moveTo(p[0], p[1]); ctx.lineTo(lerp(p[0], q[0], t), lerp(p[1], q[1], t)); }
    function spark(x, y, r, a) { // 1등급보다 밝은 별의 가는 십자 빛살
      ctx.globalAlpha = a; ctx.beginPath();
      const s = r * 0.32; ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.4, x + r, y); ctx.quadraticCurveTo(x + s * 0.4, y + s * 0.4, x, y + r); ctx.quadraticCurveTo(x - s * 0.4, y + s * 0.4, x - r, y); ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.4, x, y - r); ctx.fill();
    }
    const kr = () => clamp(k, 0.85, 1.35);
    const radius = m => clamp(2.6 - 0.48 * m, 0.6, 3) * kr();

    function grid() { // 고도 30°·60° 둥근 선과 방위 30°마다 세로 선
      ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.lineWidth = 1; ctx.beginPath();
      const go = (n, f) => { let pen = false; for (let i = 0; i <= n; i++) { const v = f(i), p = put(v[0], v[1], v[2]); if (p && p[0] > -60 && p[0] < W + 60 && p[1] > -60 && p[1] < H + 60) { if (pen) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); pen = true; } else pen = false; } };
      for (const a of [30, 60]) go(72, i => vec(i * 5, a));
      for (let a = 0; a < 360; a += 30) go(18, i => vec(a, i * 5));
      ctx.stroke();
    }
    function sky() {
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0E2A6E'); g.addColorStop(1, '#2D62D3');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); grid();
      ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1; ctx.globalAlpha = reduce ? 1 : clamp(clock / 0.7, 0, 1); ctx.beginPath();
      figs.forEach(f => { if (f !== hero) f.segs.forEach(([a, b]) => { const p = star(a), q = star(b); if (p && q && (p[0] > 0 || q[0] > 0) && (p[0] < W || q[0] < W)) line(p, q, 1); }); });
      ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff';
      for (let i = 0; i < N; i++) {
        if (V[i * 3 + 2] < 0) continue;
        const p = star(i); if (!p || p[0] < -12 || p[0] > W + 12 || p[1] < -12 || p[1] > H) continue;
        const m = S[i * 3 + 2] / 10, r = radius(m);
        let a = m < 2 ? 1 : clamp(1 - (m - 2) * 0.17, 0.55, 0.9);
        if (!reduce) { a *= clamp((clock - (m + 1.5) * 0.085) / 0.2, 0, 1); if (m < 2.6) a *= 0.92 + 0.08 * Math.sin(clock * (2 + i % 5 * 0.5) + i * 2.4); }
        if (m < 1) spark(p[0], p[1], r * 3.6, a * 0.8);
        ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    function figure(f, t, alpha) { // 노랑 선이 한 획씩 이어지고, 선이 닿은 별이 켜진다
      const n = f.segs.length, at = clamp(t / f.per, 0, n); if (at <= 0 || alpha <= 0) return;
      ctx.globalAlpha = alpha; ctx.strokeStyle = YELLOW; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 1.7 * kr(); ctx.beginPath();
      let tip = null;
      f.segs.forEach(([a, b], i) => { if (i >= at) return; const p = star(a), q = star(b), u = Math.min(1, at - i); if (!p || !q) return; line(p, q, u); if (u < 1) tip = [lerp(p[0], q[0], u), lerp(p[1], q[1], u)]; });
      ctx.stroke(); ctx.fillStyle = YELLOW;
      f.on.forEach((step, i) => {
        const since = t - step * f.per; if (since < 0) return;
        const p = star(i); if (!p) return;
        const m = S[i * 3 + 2] / 10, pop = reduce ? 0 : Math.max(0, 1 - since / 0.4), r = Math.max(1.9 * kr(), radius(m) * 1.12);
        if (pop && m < 2.3) { ctx.globalAlpha = alpha * pop; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(p[0], p[1], r + 2 + (1 - pop) * 7 * kr(), 0, 7); ctx.stroke(); }
        if (m < 1) spark(p[0], p[1], r * 4, alpha);
        ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(p[0], p[1], r * (1 + pop * 0.5), 0, 7); ctx.fill();
      });
      if (tip) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(tip[0], tip[1], 2.4 * kr(), 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    function labels() {
      if (!hero) return;
      const t = heroT - drawn(hero); if (t <= 0) return;
      const b = box(hero); if (!b) return;
      const e = out(t / 0.25), n = nameAt(hero, b, hero.side[0]), s = size();
      const edge = clamp(Math.min((b[0] + b[2]) / 2, W - (b[0] + b[2]) / 2) / 24, 0, 1) * clamp((H - bar - b[3]) / (14 * k) + 1, 0, 1) * clamp((n.y - 6) / 10, 0, 1);
      ctx.globalAlpha = e * edge; words(hero.name, n.x, n.y + 6 * (1 - e), s.name, 800, '#fff', 'center', true);
      const q = hero.starName && W > 190 && starAt(hero, hero.side[1]);
      if (q && t > 0.2 && q.x > q.w / 2 + 2 && q.x < W - q.w / 2 - 2) { ctx.globalAlpha = out((t - 0.2) / 0.25) * edge; words(hero.starName, q.x, q.y, s.star, 700, 'rgba(255,255,255,.92)', 'center', true); }
      ctx.globalAlpha = 1;
    }
    const hill = az => (Math.sin(az * 6 * R) * 3.2 + Math.sin(az * 15 * R + 1) * 2 + Math.sin(az * 34 * R + 2) * 0.9 + 6.5);
    function ground() {
      const top = H - bar, g = clamp(k, 0.8, 1.2);
      // 먼 능선: 방위에 붙어 같이 돈다. 지평선이 화면 안에 들어오면 그 자리까지 올라온다.
      ctx.fillStyle = '#0E2A6E'; ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W + 4; x += 4) { const a = look(x, top); let y = top - hill(a[0]) * g; if (a[1] < 0) { const v = vec(a[0], 0), p = put(v[0], v[1], v[2]); if (p) y = Math.min(y, p[1] - hill(a[0]) * 0.6 * g); } ctx.lineTo(x, y); }
      ctx.lineTo(W, H); ctx.fill();
      // 앞 언덕과 별을 보는 두 사람(장식)
      const mx = wide ? W * 0.13 : W * 0.17, mw = 46 * g, mh = 7 * g;
      ctx.fillStyle = INK; ctx.fillRect(0, top, W, bar);
      ctx.beginPath(); ctx.moveTo(mx - mw, top + 0.5); ctx.bezierCurveTo(mx - mw * 0.45, top, mx - mw * 0.4, top - mh, mx, top - mh); ctx.bezierCurveTo(mx + mw * 0.4, top - mh, mx + mw * 0.45, top, mx + mw, top + 0.5); ctx.fill();
      person(mx - 5 * g, top - mh + 1, 17 * g, 0); person(mx + 6 * g, top - mh + 1, 12 * g, 1);
      // 방위 눈금: 이 높이에서 실제로 보는 방위 자리에 찍는다.
      const y = H - bar / 2 + 0.5; let a0 = look(0, y)[0];
      const px = Math.max(11, 11.5 * g); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1; ctx.beginPath(); const names = [];
      for (let x = 3; x <= W + 3; x += 3) {
        const a1 = look(x, y)[0], d = turn(a0, a1);
        if (d > 0) for (let t = Math.ceil(a0 / 5) * 5; t <= a0 + d; t += 5) { const q = x - 3 + 3 * (t - a0) / d; if (t % 45 === 0) names.push([q, DIR[mod(t / 45, 8)]]); else { const l = t % 15 ? 2 : 4; ctx.moveTo(q, y - l); ctx.lineTo(q, y + l); } }
        a0 = a1;
      }
      ctx.stroke();
      names.forEach(([x, s]) => { const w = width(s, px, 800) + 8; ctx.fillStyle = INK; ctx.fillRect(x - w / 2, y - bar / 2, w, bar); ctx.globalAlpha = clamp((Math.min(x, W - x) - w / 2 + 4) / 10, 0, 1); words(s, x, y, px, 800, '#fff', 'center'); ctx.globalAlpha = 1; });
    }
    function person(x, y, h, point) { // 고개를 든 작은 뒷모습
      const r = h * 0.17; ctx.beginPath(); ctx.arc(x + r * 0.25, y - h + r, r, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - h * 0.2, y); ctx.lineTo(x - h * 0.17, y - h * 0.48); ctx.quadraticCurveTo(x - h * 0.15, y - h * 0.66, x, y - h * 0.66); ctx.quadraticCurveTo(x + h * 0.15, y - h * 0.66, x + h * 0.17, y - h * 0.48); ctx.lineTo(x + h * 0.2, y); ctx.fill();
      if (point) { ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineWidth = h * 0.13; ctx.beginPath(); ctx.moveTo(x + h * 0.08, y - h * 0.55); ctx.lineTo(x + h * 0.48, y - h * 0.92); ctx.stroke(); }
    }
    function veil() {
      // 머리글 뒤로 온 별은 하늘색으로 옅게 덮는다. 세로형은 위쪽 전체, 가로형은 왼쪽 위 모서리만.
      const top = (wide ? 74 : 66) * clamp(k, 0.8, 1.3); ctx.save(); let g;
      if (wide) { ctx.scale(top / 74 * 2.5, top / 74); g = ctx.createRadialGradient(8, 24, 0, 8, 22, 52); } else g = ctx.createLinearGradient(0, 0, 0, top);
      g.addColorStop(0, mix(0.92, 14)); g.addColorStop(wide ? 0.55 : 0.72, mix(0.84, 34)); g.addColorStop(1, mix(0, top));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, top); ctx.restore();
    }
    let pill = null;
    function head() {
      const q = clamp(k, 0.72, 1.2), x = Math.max(9, 12 * q), s1 = Math.max(11, 12 * q), s2 = Math.max(14, 17 * q), sp = Math.max(11, 11.5 * q);
      const dir = DIR[mod(Math.round(cam.az / 45), 8)] + '쪽', pw = width('남동쪽', sp, 800) + 32 * Math.max(0.9, q), ph = Math.max(18, 20 * q), px = W - x - pw, py = Math.max(8, 9 * q);
      pill = [px, py, pw, ph];
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1; ctx.fillStyle = mix(0.6, py); ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, ph / 2); else ctx.rect(px, py, pw, ph); ctx.fill(); ctx.stroke();
      words(dir, px + pw / 2, py + ph / 2 + 0.5, sp, 800, '#fff', 'center');
      ctx.strokeStyle = YELLOW; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
      [[px + 7.5, 1], [px + pw - 7.5, -1]].forEach(([c, d]) => { const y = py + ph / 2, u = 2.8; ctx.moveTo(c + d * u / 2, y - u); ctx.lineTo(c - d * u / 2, y); ctx.lineTo(c + d * u / 2, y + u); }); ctx.stroke();
      const full = day.label + ' 김해 하늘', sub = x + width(full, s1, 600) < px - 6 ? full : '김해 하늘';
      words(sub, x, py + ph / 2, s1, 600, 'rgba(255,255,255,.82)');
      words('오늘 밤 9시', x - 0.5, py + ph / 2 + s1 * 0.5 + s2 * 0.62 + 3 * q, s2, 800, '#fff');
    }
    function draw() {
      if (!W || !hero && !prev) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); aim(); sky(); veil();
      if (prev && prev !== hero && prevT < 0.6 && !reduce) figure(prev, 99, 1 - prevT / 0.6);
      if (hero) figure(hero, heroT, 1);
      labels(); ground(); head();
    }

    // ── 크기·깨우기 ──
    function resize() {
      const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return false;
      W = r.width; H = r.height; dpr = Math.min(2, window.devicePixelRatio || 1); wide = W / H > 1.3; k = W / (wide ? 330 : 218);
      bar = Math.max(20, 22 * Math.min(k, 1.2)); midX = wide ? W * 0.55 : W / 2; midY = wide ? (H - bar) * 0.53 : (H - bar) * 0.55;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); return true;
    }
    function layout() { plan(); if (fresh || !hero && mode === 'hold') { fresh = false; clock = 0; hero = null; prev = null; choose(first(), 0.7); mode = 'hold'; Object.assign(cam, hero.view); } else if (mode === 'travel') { to = next.view; } else if (reduce && mode === 'hold') Object.assign(cam, hero.view); }
    function start() { if (!resize()) return; if (setDay()) fresh = true; layout(); draw(); wake(); }
    function frame(now) {
      if (!visible || document.hidden) { running = false; return; }
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; update(dt); draw(); requestAnimationFrame(frame);
    }
    function wake() {
      if (!W || !visible || document.hidden) return;
      if (setDay()) { fresh = true; layout(); draw(); } // 날짜가 바뀌었으면 하늘도 새로
      if (running || reduce) return; running = true; last = 0; requestAnimationFrame(frame);
    }

    // ── 만지기: 좌우로 끌면 둘러보기, 누르면 별자리 고르기. 위아래로 쓸면 페이지가 내려간다. ──
    cv.style.touchAction = 'pan-y'; cv.style.cursor = 'grab';
    let grab = null;
    const local = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button) return; const p = local(e); grab = { id: e.pointerId, x: p[0], y: p[1], lx: p[0], lt: e.timeStamp, v: 0, moved: false }; });
    cv.addEventListener('pointermove', e => {
      if (!grab || e.pointerId !== grab.id) return;
      if (e.pointerType === 'mouse' && !e.buttons) { drop(e); return; } // 칸 밖에서 단추를 뗀 경우
      const [x, y] = local(e);
      if (!grab.moved) { grab.far = Math.max(grab.far || 0, Math.hypot(x - grab.x, y - grab.y)); if (Math.abs(x - grab.x) < 5 || Math.abs(x - grab.x) < Math.abs(y - grab.y)) return; grab.moved = true; mode = 'drag'; spin = 0; cv.style.cursor = 'grabbing'; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 이미 손을 뗀 경우 */ } }
      const d = -(x - grab.lx) / cam.z / Math.max(0.35, Math.cos(cam.alt * R)), t = Math.max(1, e.timeStamp - grab.lt);
      cam.az = mod(cam.az + d, 360); grab.v = lerp(grab.v, d / t * 1000, 0.4); grab.lx = x; grab.lt = e.timeStamp;
      if (reduce) { roam(0.05); draw(); }
    });
    const drop = e => {
      if (!grab || e.pointerId !== grab.id) return; const g = grab; grab = null; cv.style.cursor = 'grab';
      if (g.moved) { mode = 'free'; idle = 0; spin = reduce || e.timeStamp - g.lt > 80 ? 0 : clamp(g.v, -160, 160); return; }
      if (e.type === 'pointerup' && !(g.far > 9)) tap(g.x, g.y);
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => cv.addEventListener(n, drop));
    function tap(x, y) {
      let f = null;
      if (pill && x > pill[0] - 10 && y < pill[1] + pill[3] + 12) f = neighbor(x < pill[0] + pill[2] / 2 ? -1 : 1);
      else {
        let bd = 36 * Math.max(1, kr());
        figs.forEach(g => { if (g.low < 0) return; const p = put(g.c[0], g.c[1], g.c[2]); if (!p) return; let d = Math.hypot(p[0] - x, p[1] - y); g.segs.forEach(([a, b]) => { const u = star(a), w = star(b); if (u && w) d = Math.min(d, Math.hypot((u[0] + w[0]) / 2 - x, (u[1] + w[1]) / 2 - y) + 6); }); if (d < bd) { bd = d; f = g; } });
      }
      if (!f) return;
      if (f === hero && !reduce) { heroT = 0; if (mode === 'free') idle = 0; return; } // 같은 별자리를 누르면 한 번 더 그려 준다
      if (reduce) { choose(f); mode = 'hold'; Object.assign(cam, f.view); draw(); } else { choose(f); travel(f, 1.1); }
    }

    if ('ResizeObserver' in window) new ResizeObserver(start).observe(cv); else window.addEventListener('resize', start);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; wake(); }).observe(cv);
    document.addEventListener('visibilitychange', wake);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) { plan(); draw(); } });
    start();
  }
  document.querySelectorAll('canvas[data-star-app]').forEach(mount);
})();
