import type { AppLanguage } from '../types/ledger.ts';

export interface TranslationStrings {
  tagline: string;
  nav: {
    dashboard: string;
    customers: string;
    transactions: string;
    settings: string;
    newEntry: string;
  };
  dashboard: {
    welcome: string;
    totalOutstanding: string;
    customers: string;
    todayCredit: string;
    todayCollections: string;
    recentTransactions: string;
    viewAll: string;
    noTransactions: string;
    sampleNotice: string;
    clearSample: string;
    resetSample: string;
    quickCredit: string;
    quickRepayment: string;
    quickCustomer: string;
  };
  voice: {
    title: string;
    subtitle: string;
    tapToSpeak: string;
    listening: string;
    tapToStop: string;
    unavailableTitle: string;
    unavailableDesc: string;
    transcriptLabel: string;
    transcriptPlaceholder: string;
    parseCommand: string;
    tryExamples: string;
    kaviUnderstood: string;
    customerLabel: string;
    transactionLabel: string;
    amountLabel: string;
    notesLabel: string;
    confirm: string;
    edit: string;
    cancel: string;
    saving: string;
    voiceOn: string;
    voiceMuted: string;
    creditPurchase: string;
    repayment: string;
    balanceQuery: string;
    historyQuery: string;
    customerLookup: string;
    undoLast: string;
    clarifyTitle: string;
    unknownCustomerMsg: string;
    createCustomerAndContinue: string;
    selectCustomer: string;
    missingAmountMsg: string;
    ambiguousCustomerMsg: string;
    unclearIntentMsg: string;
    overpaymentTitle: string;
    confirmOverpayment: string;
    viewHistory: string;
    openCustomer: string;
    confirmUndo: string;
    speakAgain: string;
  };
  customers: {
    title: string;
    subtitle: string;
    addCustomer: string;
    searchPlaceholder: string;
    nameLabel: string;
    phoneLabel: string;
    optional: string;
    saveCustomer: string;
    editCustomer: string;
    deleteCustomer: string;
    deleteConfirm: string;
    outstandingBalance: string;
    totalCredit: string;
    totalRepayments: string;
    settled: string;
    backToList: string;
    noCustomers: string;
    noCustomersDesc: string;
    recordCredit: string;
    recordRepayment: string;
    historyTitle: string;
  };
  transactions: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    allCustomers: string;
    allTypes: string;
    creditGiven: string;
    moneyReceived: string;
    dateFrom: string;
    dateTo: string;
    clearFilters: string;
    amount: string;
    customer: string;
    type: string;
    dateTime: string;
    status: string;
    confirmed: string;
    undone: string;
    undo: string;
    undoConfirm: string;
    noTransactions: string;
    noTransactionsDesc: string;
    increasesBalance: string;
    decreasesBalance: string;
    detailsTitle: string;
    descriptionLabel: string;
  };
  settings: {
    title: string;
    subtitle: string;
    shopName: string;
    preferredLanguage: string;
    speechLanguage: string;
    saveSettings: string;
    savedMessage: string;
    voiceSupportTitle: string;
    speechRecognition: string;
    speechSynthesis: string;
    supported: string;
    fallbackActive: string;
    dataManagement: string;
    clearDemoTitle: string;
    clearDemoDesc: string;
    clearDemoBtn: string;
    resetDemoTitle: string;
    resetDemoDesc: string;
    resetDemoBtn: string;
    resetAllTitle: string;
    resetAllDesc: string;
    resetAllBtn: string;
    resetAllConfirm: string;
  };
  common: {
    save: string;
    cancel: string;
    delete: string;
    confirm: string;
    close: string;
    loading: string;
    retry: string;
    amountRupees: string;
    manualEntryTitle: string;
    selectCustomerPlaceholder: string;
  };
}

export const translations: Record<AppLanguage, TranslationStrings> = {
  en: {
    tagline: 'Your Everyday World, Just a Conversation Away.',
    nav: {
      dashboard: 'Dashboard',
      customers: 'Customers',
      transactions: 'Transactions',
      settings: 'Settings',
      newEntry: 'New Entry',
    },
    dashboard: {
      welcome: 'Daily Credit Ledger',
      totalOutstanding: 'Total Outstanding',
      customers: 'Customers',
      todayCredit: "Today's Credit",
      todayCollections: "Today's Collections",
      recentTransactions: 'Recent Activity',
      viewAll: 'View all',
      noTransactions: 'No transactions recorded yet.',
      sampleNotice: 'Showing sample shop data for demonstration.',
      clearSample: 'Clear sample data',
      resetSample: 'Reset sample',
      quickCredit: 'Add Credit',
      quickRepayment: 'Record Payment',
      quickCustomer: 'Add Customer',
    },
    voice: {
      title: 'Speak to KAVI',
      subtitle: 'Record credit purchases, repayments, or ask for a customer balance.',
      tapToSpeak: 'Tap to speak',
      listening: 'Listening… speak naturally',
      tapToStop: 'Tap to stop',
      unavailableTitle: 'Voice input is unavailable in this browser',
      unavailableDesc: 'Type any command below or use the manual entry buttons anytime.',
      transcriptLabel: 'Voice Transcript / Command',
      transcriptPlaceholder: 'Try: "Ramesh bought groceries worth 500 rupees on credit" or type in Tamil…',
      parseCommand: 'Check Command',
      tryExamples: 'Try a sample command',
      kaviUnderstood: 'KAVI Understood',
      customerLabel: 'Customer',
      transactionLabel: 'Entry Type',
      amountLabel: 'Amount',
      notesLabel: 'Notes',
      confirm: 'Confirm & Save',
      edit: 'Edit',
      cancel: 'Cancel',
      saving: 'Saving…',
      voiceOn: 'Spoken replies on',
      voiceMuted: 'Spoken replies muted',
      creditPurchase: 'Credit given',
      repayment: 'Money received',
      balanceQuery: 'Customer balance',
      historyQuery: 'Transaction history',
      customerLookup: 'Customer lookup',
      undoLast: 'Undo last transaction',
      clarifyTitle: 'Needs your clarification',
      unknownCustomerMsg: 'Customer not found in your ledger yet.',
      createCustomerAndContinue: 'Create customer & continue',
      selectCustomer: 'Choose existing customer',
      missingAmountMsg: 'Please enter the exact rupee amount before saving.',
      ambiguousCustomerMsg: 'Multiple customers match that name. Please select one:',
      unclearIntentMsg: 'Please specify whether this is credit given, money received, or a balance check.',
      overpaymentTitle: 'Payment exceeds balance',
      confirmOverpayment: 'Confirm Overpayment',
      viewHistory: 'View History',
      openCustomer: 'Open Customer',
      confirmUndo: 'Confirm Undo',
      speakAgain: 'Speak Again',
    },
    customers: {
      title: 'Customers',
      subtitle: 'Balances are calculated automatically from confirmed entries.',
      addCustomer: 'Add Customer',
      searchPlaceholder: 'Search by customer name or phone…',
      nameLabel: 'Customer Name',
      phoneLabel: 'Phone Number',
      optional: 'Optional',
      saveCustomer: 'Save Customer',
      editCustomer: 'Edit Customer',
      deleteCustomer: 'Delete Customer',
      deleteConfirm: 'Delete this customer and all their transaction history? This cannot be undone.',
      outstandingBalance: 'Amount Owed',
      totalCredit: 'Total Credit Given',
      totalRepayments: 'Total Money Received',
      settled: 'Settled',
      backToList: 'Back to Customers',
      noCustomers: 'No customers found',
      noCustomersDesc: 'Add your first customer or speak a credit entry on the dashboard.',
      recordCredit: 'Add Credit',
      recordRepayment: 'Record Payment',
      historyTitle: 'Customer Ledger History',
    },
    transactions: {
      title: 'Transactions',
      subtitle: 'Complete audit trail of credit given and money received.',
      searchPlaceholder: 'Search customer or notes…',
      allCustomers: 'All Customers',
      allTypes: 'All Types',
      creditGiven: 'Credit given',
      moneyReceived: 'Money received',
      dateFrom: 'From date',
      dateTo: 'To date',
      clearFilters: 'Clear filters',
      amount: 'Amount',
      customer: 'Customer',
      type: 'Type',
      dateTime: 'Date & Time',
      status: 'Status',
      confirmed: 'Confirmed',
      undone: 'Undone',
      undo: 'Undo',
      undoConfirm: 'Undo this transaction? The entry remains visible in audit history but will be excluded from the balance.',
      noTransactions: 'No matching transactions',
      noTransactionsDesc: 'Try adjusting your filters or record a new entry.',
      increasesBalance: 'Increases balance owed',
      decreasesBalance: 'Decreases balance owed',
      detailsTitle: 'Transaction Details',
      descriptionLabel: 'Notes',
    },
    settings: {
      title: 'Settings',
      subtitle: 'Configure your shop profile, language, and ledger data.',
      shopName: 'Shop Name',
      preferredLanguage: 'Display Language',
      speechLanguage: 'Voice Input & Speech Language',
      saveSettings: 'Save Settings',
      savedMessage: 'Settings saved.',
      voiceSupportTitle: 'Browser Voice Capability',
      speechRecognition: 'Speech Recognition (Microphone)',
      speechSynthesis: 'Spoken Responses (Audio)',
      supported: 'Supported in this browser',
      fallbackActive: 'Unavailable — manual typing fallback ready',
      dataManagement: 'Ledger Data Controls',
      clearDemoTitle: 'Clear sample data',
      clearDemoDesc: 'Remove pre-loaded sample customers and transactions while keeping your real entries.',
      clearDemoBtn: 'Clear Sample Data',
      resetDemoTitle: 'Restore sample data',
      resetDemoDesc: 'Load the 5 sample customers (Ramesh, Kumar, Priya, Lakshmi, Suresh) for demonstration.',
      resetDemoBtn: 'Restore Sample Data',
      resetAllTitle: 'Reset all ledger data',
      resetAllDesc: 'Permanently delete all customers and transactions to start fresh.',
      resetAllBtn: 'Reset All Data',
      resetAllConfirm: 'Are you sure you want to delete ALL customers and transactions? This cannot be undone.',
    },
    common: {
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      confirm: 'Confirm',
      close: 'Close',
      loading: 'Loading…',
      retry: 'Retry',
      amountRupees: 'Amount (₹)',
      manualEntryTitle: 'Record Transaction Manually',
      selectCustomerPlaceholder: 'Select customer…',
    },
  },
  ta: {
    tagline: 'உங்கள் அன்றாட கணக்கு, ஒரே உரையாடலில்.',
    nav: {
      dashboard: 'முகப்பு',
      customers: 'வாடிக்கையாளர்கள்',
      transactions: 'பரிவர்த்தனைகள்',
      settings: 'அமைப்புகள்',
      newEntry: 'புதிய பதிவு',
    },
    dashboard: {
      welcome: 'தினசரி கடன் கணக்குப் புத்தகம்',
      totalOutstanding: 'மொத்த பாக்கி',
      customers: 'வாடிக்கையாளர்கள்',
      todayCredit: 'இன்றைய கடன்',
      todayCollections: 'இன்றைய வசூல்',
      recentTransactions: 'சமீபத்திய பதிவுகள்',
      viewAll: 'அனைத்தையும் பார்',
      noTransactions: 'இதுவரை பதிவுகள் இல்லை.',
      sampleNotice: 'இது மாதிரி கடை விவரங்கள் ஆகும்.',
      clearSample: 'மாதிரி தரவை நீக்கு',
      resetSample: 'மாதிரி தரவை மீட்டமை',
      quickCredit: 'கடன் சேர்',
      quickRepayment: 'பணம் வரவு',
      quickCustomer: 'புதிய வாடிக்கையாளர்',
    },
    voice: {
      title: 'கவியிடம் பேசுங்கள்',
      subtitle: 'கடன், பணம் வரவு அல்லது பாக்கி விவரத்தைச் சொல்லுங்கள்.',
      tapToSpeak: 'பேச அழுத்தவும்',
      listening: 'கேட்கிறது… இயல்பாகப் பேசுங்கள்',
      tapToStop: 'நிறுத்த அழுத்தவும்',
      unavailableTitle: 'இந்த உலாவியில் குரல் உள்ளீடு இல்லை',
      unavailableDesc: 'கீழே தட்டச்சு செய்யலாம் அல்லது கைமுறை பொத்தான்களைப் பயன்படுத்தலாம்.',
      transcriptLabel: 'குரல் உரை / கட்டளை',
      transcriptPlaceholder: 'உதாரணம்: "ரமேஷ் 500 ரூபாய்க்கு கடன் வாங்கினார்" அல்லது ஆங்கிலத்தில் தட்டச்சு செய்யவும்…',
      parseCommand: 'சரிபார்',
      tryExamples: 'மாதிரி கட்டளையை முயற்சிக்கவும்',
      kaviUnderstood: 'கவி புரிந்துகொண்டது',
      customerLabel: 'வாடிக்கையாளர்',
      transactionLabel: 'பதிவு வகை',
      amountLabel: 'தொகை',
      notesLabel: 'குறிப்பு',
      confirm: 'உறுதி செய்து சேமி',
      edit: 'திருத்து',
      cancel: 'ரத்து',
      saving: 'சேமிக்கிறது…',
      voiceOn: 'குரல் பதில் இயக்கத்தில்',
      voiceMuted: 'குரல் பதில் அமைதி',
      creditPurchase: 'கடன் வழங்கியது',
      repayment: 'பணம் பெற்றது',
      balanceQuery: 'பாக்கி விவரம்',
      historyQuery: 'பரிவர்த்தனை வரலாறு',
      customerLookup: 'வாடிக்கையாளர் தேடல்',
      undoLast: 'கடைசி பதிவை ரத்து செய்',
      clarifyTitle: 'உங்கள் உறுதிப்படுத்தல் தேவை',
      unknownCustomerMsg: 'இந்த வாடிக்கையாளர் பட்டியலில் இல்லை.',
      createCustomerAndContinue: 'புதிய வாடிக்கையாளராக சேர்த்து தொடர்',
      selectCustomer: 'உள்ள வாடிக்கையாளரைத் தேர்ந்தெடு',
      missingAmountMsg: 'சேமிப்பதற்கு முன் சரியான தொகையை உள்ளிடவும்.',
      ambiguousCustomerMsg: 'ஒரே பெயரில் பலர் உள்ளனர். ஒருவரைத் தேர்ந்தெடுக்கவும்:',
      unclearIntentMsg: 'இது கடன், பணம் வரவு அல்லது பாக்கி விசாரணையா என்பதைத் தெளிவுபடுத்தவும்.',
      overpaymentTitle: 'பாக்கியை விட அதிக தொகை',
      confirmOverpayment: 'அதிகத் தொகையை உறுதி செய்',
      viewHistory: 'வரலாற்றைப் பார்',
      openCustomer: 'வாடிக்கையாளர் பக்கம்',
      confirmUndo: 'ரத்து செய்வதை உறுதி செய்',
      speakAgain: 'மீண்டும் பேசு',
    },
    customers: {
      title: 'வாடிக்கையாளர்கள்',
      subtitle: 'உறுதி செய்யப்பட்ட பதிவுகளில் இருந்து பாக்கி தானாகக் கணக்கிடப்படும்.',
      addCustomer: 'வாடிக்கையாளர் சேர்',
      searchPlaceholder: 'பெயர் அல்லது தொலைபேசி எண்ணால் தேடு…',
      nameLabel: 'வாடிக்கையாளர் பெயர்',
      phoneLabel: 'தொலைபேசி எண்',
      optional: 'விருப்பம்',
      saveCustomer: 'சேமி',
      editCustomer: 'பெயரைத் திருத்து',
      deleteCustomer: 'வாடிக்கையாளரை நீக்கு',
      deleteConfirm: 'இந்த வாடிக்கையாளரையும் அனைத்து பதிவுகளையும் நீக்கவா? இதைத் திரும்பப் பெற முடியாது.',
      outstandingBalance: 'தர வேண்டிய பாக்கி',
      totalCredit: 'மொத்த கடன்',
      totalRepayments: 'மொத்த வரவு',
      settled: 'கணக்கு தீர்ந்தது',
      backToList: 'பட்டியலுக்குத் திரும்பு',
      noCustomers: 'வாடிக்கையாளர்கள் இல்லை',
      noCustomersDesc: 'முதல் வாடிக்கையாளரைச் சேர்க்கவும் அல்லது முகப்பில் குரல் மூலம் பதிவு செய்யவும்.',
      recordCredit: 'கடன் சேர்',
      recordRepayment: 'பணம் வரவு',
      historyTitle: 'பரிவர்த்தனை வரலாறு',
    },
    transactions: {
      title: 'பரிவர்த்தனைகள்',
      subtitle: 'கடன் மற்றும் பண வரவுகளின் முழுமையான பதிவு.',
      searchPlaceholder: 'வாடிக்கையாளர் அல்லது குறிப்பு தேடு…',
      allCustomers: 'அனைத்து வாடிக்கையாளர்கள்',
      allTypes: 'அனைத்து வகைகள்',
      creditGiven: 'கடன் வழங்கியது',
      moneyReceived: 'பணம் பெற்றது',
      dateFrom: 'தொடக்க தேதி',
      dateTo: 'இறுதி தேதி',
      clearFilters: 'வடிகட்டலை நீக்கு',
      amount: 'தொகை',
      customer: 'வாடிக்கையாளர்',
      type: 'வகை',
      dateTime: 'தேதி & நேரம்',
      status: 'நிலை',
      confirmed: 'உறுதி செய்யப்பட்டது',
      undone: 'ரத்து செய்யப்பட்டது',
      undo: 'ரத்து செய்',
      undoConfirm: 'இந்தப் பதிவை ரத்து செய்யவா? பதிவு வரலாற்றில் இருக்கும், ஆனால் பாக்கியில் சேர்க்கப்படாது.',
      noTransactions: 'பதிவுகள் எதுவும் இல்லை',
      noTransactionsDesc: 'வடிகட்டலை மாற்றவும் அல்லது புதிய பதிவைச் சேர்க்கவும்.',
      increasesBalance: 'பாக்கியை அதிகரிக்கும்',
      decreasesBalance: 'பாக்கியைக் குறைக்கும்',
      detailsTitle: 'பரிவர்த்தனை விவரம்',
      descriptionLabel: 'குறிப்பு',
    },
    settings: {
      title: 'அமைப்புகள்',
      subtitle: 'கடை பெயர், மொழி மற்றும் தரவு அமைப்புகள்.',
      shopName: 'கடை பெயர்',
      preferredLanguage: 'திரை மொழி',
      speechLanguage: 'குரல் உள்ளீடு மற்றும் பதில் மொழி',
      saveSettings: 'அமைப்புகளைச் சேமி',
      savedMessage: 'அமைப்புகள் சேமிக்கப்பட்டன.',
      voiceSupportTitle: 'உலாவி குரல் வசதி நிலை',
      speechRecognition: 'குரல் அறிதல் (மைக்ரோஃபோன்)',
      speechSynthesis: 'குரல் பதில் (ஒலி)',
      supported: 'இந்த உலாவியில் செயல்படுகிறது',
      fallbackActive: 'இல்லை — கைமுறை தட்டச்சு வசதி உள்ளது',
      dataManagement: 'தரவு மேலாண்மை',
      clearDemoTitle: 'மாதிரி தரவை நீக்கு',
      clearDemoDesc: 'உங்கள் உண்மையான பதிவுகளை வைத்துக்கொண்டு மாதிரி வாடிக்கையாளர்களை மட்டும் நீக்கவும்.',
      clearDemoBtn: 'மாதிரி தரவை நீக்கு',
      resetDemoTitle: 'மாதிரி தரவை மீட்டமை',
      resetDemoDesc: '5 மாதிரி வாடிக்கையாளர்களை (ரமேஷ், குமார், பிரியா, லட்சுமி, சுரேஷ்) மீண்டும் ஏற்றவும்.',
      resetDemoBtn: 'மாதிரி தரவை மீட்டமை',
      resetAllTitle: 'அனைத்து தரவையும் அழி',
      resetAllDesc: 'அனைத்து வாடிக்கையாளர்களையும் பதிவுகளையும் நிரந்தரமாக நீக்கவும்.',
      resetAllBtn: 'அனைத்தையும் அழி',
      resetAllConfirm: 'அனைத்து வாடிக்கையாளர்கள் மற்றும் பதிவுகளையும் அழிக்கவா? இதைத் திரும்பப் பெற முடியாது.',
    },
    common: {
      save: 'சேமி',
      cancel: 'ரத்து',
      delete: 'நீக்கு',
      confirm: 'உறுதி செய்',
      close: 'மூடு',
      loading: 'ஏற்றுகிறது…',
      retry: 'மீண்டும் முயற்சி',
      amountRupees: 'தொகை (₹)',
      manualEntryTitle: 'கைமுறையாகப் பதிவு செய்',
      selectCustomerPlaceholder: 'வாடிக்கையாளரைத் தேர்ந்தெடுக்கவும்…',
    },
  },
};

export function formatRupees(amount: number): string {
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(amount);
  return `₹${formatted}`;
}

export function formatDateTime(iso: string, lang: AppLanguage): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat(lang === 'ta' ? 'ta-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}

export function formatTodayHeader(lang: AppLanguage): string {
  return new Intl.DateTimeFormat(lang === 'ta' ? 'ta-IN' : 'en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}
