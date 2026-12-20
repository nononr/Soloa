import { ACCOUNT_LIST, AccountType, AppLanguage } from '../types';

interface AccountTranslation {
  en: string;
  ko: string;
  zh: string;
  enDesc: string;
  koDesc: string;
  zhDesc: string;
}

const ACCOUNT_TRANSLATIONS: Record<string, AccountTranslation> = {
  // Assets
  '現金': {
    en: 'Cash',
    ko: '현금',
    zh: '现金',
    enDesc: 'Cash on hand and business petty cash',
    koDesc: '수중 현금, 소액 현금, 사업용 지갑 현금',
    zhDesc: '手头现金、零用金及业务现金',
  },
  '普通預金': {
    en: 'Bank Account',
    ko: '보통예금',
    zh: '活期存款',
    enDesc: 'Business checking or ordinary bank account',
    koDesc: '사업용 은행 보통예금 계좌',
    zhDesc: '业务专用银行活期账户',
  },
  '売掛金': {
    en: 'Accounts Receivable',
    ko: '외상매출금',
    zh: '应收账款',
    enDesc: 'Uncollected sales and invoiced revenue',
    koDesc: '미회수 매출금, 납품 완료된 미청구 매출',
    zhDesc: '尚未收回的销售款与已交付未收款项',
  },
  '立替金': {
    en: 'Advances Paid',
    ko: '선급대납금',
    zh: '代垫款',
    enDesc: 'Temporary payments made on behalf of others',
    koDesc: '타인의 비용을 일시적으로 대신 지급한 금액',
    zhDesc: '临时替他人垫付的款项',
  },
  '前払金': {
    en: 'Prepaid Deposits',
    ko: '선급금',
    zh: '预付款',
    enDesc: 'Advance deposits paid before service delivery',
    koDesc: '서비스 제공 전 미리 지급한 계약금 및 선급 비용',
    zhDesc: '在服务交付前预先支付的定金或费用',
  },
  '仮払消費税': {
    en: 'Input Consumption Tax',
    ko: '가지급 소비세',
    zh: '待抵扣消费税',
    enDesc: 'Consumption tax paid on purchases (tax-exclusive accounting)',
    koDesc: '세별 경리 방식에서 경비·매입 시 지급한 소비세(유동자산)',
    zhDesc: '不含税记账方式下采购或费用支付的消费税（流动资产）',
  },
  '商品': {
    en: 'Inventory / Merchandise',
    ko: '상품(재고)',
    zh: '库存商品',
    enDesc: 'Unsold merchandise held at year-end',
    koDesc: '기말 시점에 남아 있는 판매용 상품(재고자산)',
    zhDesc: '期末尚未售出的待售商品（存货）',
  },
  '工具器具備品': {
    en: 'Equipment & Fixtures',
    ko: '공구기구비품',
    zh: '工具器具及设备',
    enDesc: 'Fixed assets such as PCs, cameras, and furniture (¥100k+)',
    koDesc: '10만 엔 이상(특례 제외) PC·카메라·집기 등의 고정자산',
    zhDesc: '10万日元以上（非特例）的电脑、相机、办公设备等固定资产',
  },

  // Liabilities
  '買掛金': {
    en: 'Accounts Payable',
    ko: '외상매입금',
    zh: '应付账款',
    enDesc: 'Unpaid balances for inventory and merchandise purchases',
    koDesc: '후불로 매입한 상품·원재료의 미지급 대금',
    zhDesc: '赊购商品或原材料的未付款项',
  },
  '未払金': {
    en: 'Other Payables',
    ko: '미지급금',
    zh: '其他应付款',
    enDesc: 'Credit card balances and unpaid non-inventory expenses',
    koDesc: '신용카드 이용분, 장비 구입 및 서비스 미지급 경비',
    zhDesc: '信用卡账单、设备采购及非进货类未付费用',
  },
  '借入金': {
    en: 'Loans Payable',
    ko: '차입금',
    zh: '借款',
    enDesc: 'Business loans from banks or financial institutions',
    koDesc: '사업을 위해 은행 등에서 빌린 자금',
    zhDesc: '因业务需要向银行等机构借入的资金',
  },
  '預り金': {
    en: 'Deposits Received',
    ko: '예수금',
    zh: '代扣代缴款',
    enDesc: 'Withholding tax or social insurance temporarily held',
    koDesc: '직원·외주처로부터 일시적으로 원천징수한 세금·보험료',
    zhDesc: '暂时代扣的员工或外包源泉所得税、社保费等',
  },
  '仮受消費税': {
    en: 'Output Consumption Tax',
    ko: '가수 소비세',
    zh: '销项消费税',
    enDesc: 'Consumption tax collected on sales (tax-exclusive accounting)',
    koDesc: '세별 경리 방식에서 매출 시 수취한 소비세(유동부채)',
    zhDesc: '不含税记账方式下销售收取的消费税（流动负债）',
  },

  // Equity
  '元入金': {
    en: 'Opening Capital',
    ko: '기초자본금(元入金)',
    zh: '期初资本金(元入金)',
    enDesc: 'Sole proprietor opening capital carried forward each year',
    koDesc: '개인사업자의 기초 자본금(개업 자금·이월 순자산)',
    zhDesc: '个体经营者的期初资本金（开业资金及结转净资产）',
  },
  '事業主借': {
    en: 'Owner Contributions',
    ko: '사업주차입',
    zh: '业主垫款(事业主借)',
    enDesc: 'Personal funds contributed to pay business expenses',
    koDesc: '개인 자금으로 사업 경비를 지출하거나 입금한 금액',
    zhDesc: '使用个人资金支付业务费用或转入业务账户的款项',
  },
  '事業主貸': {
    en: 'Owner Drawings',
    ko: '사업주대여',
    zh: '业主提款(事业主贷)',
    enDesc: 'Business funds withdrawn for personal living expenses',
    koDesc: '사업 계좌·현금에서 개인 생활비나 사적 지출로 인출한 금액',
    zhDesc: '从业务账户或现金中提取用于个人生活或私用的款项',
  },

  // Revenue
  '売上': {
    en: 'Sales Revenue',
    ko: '매출',
    zh: '销售收入',
    enDesc: 'Primary business sales and service fees',
    koDesc: '본업에 의한 사업 매출 및 서비스 제공 대가',
    zhDesc: '主营业务销售与服务收入',
  },
  '売上高': {
    en: 'Sales Revenue',
    ko: '매출액',
    zh: '销售额',
    enDesc: 'Primary business sales and service fees',
    koDesc: '본업에 의한 사업 매출',
    zhDesc: '主营业务销售收入',
  },
  '雑収入': {
    en: 'Miscellaneous Income',
    ko: '잡수입',
    zh: '杂项收入',
    enDesc: 'Secondary income such as affiliate rewards or bank interest',
    koDesc: '본업 외 수입(제휴 수익, 환급 가산금, 이자 등)',
    zhDesc: '主营以外收入（联盟佣金、退税利息、存款利息等）',
  },

  // Expenses
  '仕入': {
    en: 'Purchases / COGS',
    ko: '매입',
    zh: '进货成本',
    enDesc: 'Goods and raw materials purchased for resale',
    koDesc: '판매 목적으로 매입한 상품 및 원재료 대금',
    zhDesc: '以销售为目的采购的商品或原材料成本',
  },
  '外注費': {
    en: 'Outsourcing',
    ko: '외주비',
    zh: '外包费',
    enDesc: 'Fees paid to external contractors and freelancers',
    koDesc: '외부 프리랜서나 업체에 업무를 위탁한 비용',
    zhDesc: '委托外部自由职业者或合作方的费用',
  },
  '給料賃金': {
    en: 'Salaries & Wages',
    ko: '급여임금',
    zh: '工资薪金',
    enDesc: 'Wages paid to employees and part-time staff',
    koDesc: '고용한 직원·아르바이트에게 지급하는 급여',
    zhDesc: '支付给雇员及兼职人员的薪资',
  },
  '専従者給与': {
    en: 'Family Employee Salary',
    ko: '전종자 급여',
    zh: '专职家属工资',
    enDesc: 'Registered Blue Return family employee salary',
    koDesc: '청색사업 전종자(신고된 가족 직원)에게 지급하는 급여',
    zhDesc: '支付给已申报青色事业专职家属的工资',
  },
  '旅費交通費': {
    en: 'Travel & Transport',
    ko: '여비교통비',
    zh: '差旅交通费',
    enDesc: 'Business train, bus, taxi, hotel, and fuel costs',
    koDesc: '업무용 전철·버스·택시·숙박·주유비',
    zhDesc: '业务相关的电车、公交、出租车、住宿及油费',
  },
  '通信費': {
    en: 'Communication',
    ko: '통신비',
    zh: '通讯费',
    enDesc: 'Business phone, internet, postage, and cloud servers',
    koDesc: '업무용 휴대폰, 인터넷, 우편, 서버·클라우드 요금',
    zhDesc: '业务用手机费、宽带、邮寄及云服务器费',
  },
  '広告宣伝費': {
    en: 'Advertising',
    ko: '광고선전비',
    zh: '广告宣传费',
    enDesc: 'Online ads, flyers, signage, and website promotion',
    koDesc: '간판, 전단지, 온라인 광고, 자사 웹사이트 제작·유지비',
    zhDesc: '广告投放、传单、招牌及官网制作维护费',
  },
  '接待交際費': {
    en: 'Entertainment',
    ko: '접대교제비',
    zh: '业务招待费',
    enDesc: 'Client meals, business gifts, and ceremonial expenses',
    koDesc: '거래처 회식, 선물, 경조사비 등 접대 비용',
    zhDesc: '客户宴请、商务礼品及礼仪往来费用',
  },
  '会議費': {
    en: 'Meeting Expenses',
    ko: '회의비',
    zh: '会议费',
    enDesc: 'Client coffee meetings, rental meeting rooms, light refreshments',
    koDesc: '미팅 시 카페 비용, 회의실 대여료, 소액 다과비',
    zhDesc: '商务洽谈咖啡费、会议室租赁及小额茶点费',
  },
  '荷造運賃': {
    en: 'Shipping & Packing',
    ko: '포장운반비',
    zh: '包装运费',
    enDesc: 'Packaging supplies, boxes, and courier/shipping fees',
    koDesc: '상품 포장용 박스, 택배·우체국 배송료',
    zhDesc: '商品包装耗材、纸箱及快递物流费用',
  },
  '修繕費': {
    en: 'Repairs & Maintenance',
    ko: '수선비',
    zh: '维修费',
    enDesc: 'Repair and maintenance of PCs, vehicles, and office equipment',
    koDesc: '차량, 사무실 PC, 에어컨, 건물 수리·유지보수 비용',
    zhDesc: '车辆、办公电脑、空调及设施的维修保养费',
  },
  '水道光熱費': {
    en: 'Utilities',
    ko: '수도광열비',
    zh: '水电燃气费',
    enDesc: 'Electricity, gas, and water bills for office/workspace',
    koDesc: '업무용 사무실·작업장의 전기·가스·수도 요금',
    zhDesc: '办公室或工作室的电费、燃气费及水费',
  },
  '新聞図書費': {
    en: 'Books & Subscriptions',
    ko: '도서인쇄비',
    zh: '书报资料费',
    enDesc: 'Business books, magazines, and paid news/research media',
    koDesc: '업무 관련 도서·잡지 구입, 온라인 뉴스·미디어 구독료',
    zhDesc: '业务所需的书籍、杂志及付费资讯订阅费',
  },
  '事務用品費': {
    en: 'Office Supplies',
    ko: '사무용품비',
    zh: '办公用品费',
    enDesc: 'Stationery, copy paper, and minor office items under ¥100k',
    koDesc: '10만 엔 미만 문구류, 복사 용지, 사무용 소품',
    zhDesc: '10万日元以下的文具、打印纸及小型办公用品',
  },
  '消耗品費': {
    en: 'Supplies & Consumables',
    ko: '소모품비',
    zh: '消耗品费',
    enDesc: 'PCs, software, and equipment under ¥100k (or ¥300k Blue Return)',
    koDesc: '10만 엔 미만(청색 특례 30만 엔 미만) PC·앱·비품류',
    zhDesc: '10万日元以下（青色特例30万以下）电脑、软件及耗材',
  },
  '減価償却費': {
    en: 'Depreciation',
    ko: '감가상각비',
    zh: '折旧费',
    enDesc: 'Annual depreciation of fixed assets over useful life',
    koDesc: '고정자산의 취득가액을 내용연수에 따라 분할 계상하는 비용',
    zhDesc: '固定资产按折旧年限分期计入的折旧费用',
  },
  '福利厚生費': {
    en: 'Employee Welfare',
    ko: '복리후생비',
    zh: '福利费',
    enDesc: 'Employee health checkups and workplace welfare costs',
    koDesc: '직원 건강검진, 경조금, 사무실 상비약 등',
    zhDesc: '员工体检、慰问金及办公常备药品等福利支出',
  },
  '地代家賃': {
    en: 'Rent',
    ko: '지대임차료',
    zh: '场地租金',
    enDesc: 'Office rent, monthly parking, and coworking space fees',
    koDesc: '사무실 월세, 월주차비, 코워킹 스페이스 이용료',
    zhDesc: '办公室房租、月租车位及共享办公空间费用',
  },
  '支払手数料': {
    en: 'Bank & Service Fees',
    ko: '지급수수료',
    zh: '手续费',
    enDesc: 'Wire transfer fees, platform fees, and payment processing fees',
    koDesc: '은행 이체 수수료, 플랫폼 중개·결제(Stripe 등) 수수료',
    zhDesc: '银行转账费、平台佣金及支付渠道手续费',
  },
  '租税公課': {
    en: 'Taxes & Dues',
    ko: '세금과공과',
    zh: '税金及附加',
    enDesc: 'Business tax, fixed asset tax, stamp duty, and public dues',
    koDesc: '개인사업세, 고정자산세, 인지세 등 사업 관련 세금',
    zhDesc: '个人事业税、固定资产税、印花税等业务税费',
  },
  '損害保険料': {
    en: 'Insurance',
    ko: '손해보험료',
    zh: '财产保险费',
    enDesc: 'Fire, liability, and business vehicle insurance premiums',
    koDesc: '사무실·매장·업무 차량의 화재·배상책임 보험료',
    zhDesc: '办公场所、店铺及业务车辆的火灾和责任保险费',
  },
  '雑費': {
    en: 'Miscellaneous',
    ko: '잡비',
    zh: '杂费',
    enDesc: 'Minor or one-off business expenses not fitting other categories',
    koDesc: '다른 과목에 해당하지 않는 소액·임시 업무 지출',
    zhDesc: '不属于其他科目的小额或临时业务支出',
  },
  '青色申告特別控除前の所得金額': {
    en: 'Pre-Deduction Net Income',
    ko: '청색신고 특별공제 전 소득금액',
    zh: '青色申报特别扣除前所得',
    enDesc: 'Net income transferred from Profit & Loss',
    koDesc: '손익계산서(P/L)에서 이기된 당기순이익',
    zhDesc: '由损益表(P/L)结转的当期净利润',
  },
};

export function getLocalizedAccountName(canonicalName: string, lang: AppLanguage): string {
  if (lang === 'ja') return canonicalName;
  const entry = ACCOUNT_TRANSLATIONS[canonicalName];
  return entry ? entry[lang] : canonicalName;
}

export function getLocalizedAccountDesc(canonicalName: string, lang: AppLanguage): string {
  if (lang === 'ja') {
    return ACCOUNT_LIST.find((a) => a.name === canonicalName)?.description || '';
  }
  const entry = ACCOUNT_TRANSLATIONS[canonicalName];
  if (!entry) return ACCOUNT_LIST.find((a) => a.name === canonicalName)?.description || '';
  if (lang === 'en') return entry.enDesc;
  if (lang === 'ko') return entry.koDesc;
  return entry.zhDesc;
}

export function getLocalizedAccountGroupLabel(type: AccountType, lang: AppLanguage): string {
  const map: Record<AppLanguage, Record<AccountType, string>> = {
    ja: {
      asset: '資産の部',
      liability: '負債の部',
      equity: '純資産（事業主勘定）',
      revenue: '売上・収入',
      expense: '経費の部',
    },
    en: {
      asset: 'Assets',
      liability: 'Liabilities',
      equity: 'Equity / Owner Accounts',
      revenue: 'Revenue',
      expense: 'Expenses',
    },
    ko: {
      asset: '자산',
      liability: '부채',
      equity: '순자산 (사업주 계정)',
      revenue: '매출 · 수입',
      expense: '경비',
    },
    zh: {
      asset: '资产类',
      liability: '负债类',
      equity: '净资产（业主科目）',
      revenue: '收入类',
      expense: '费用类',
    },
  };
  return map[lang][type];
}
